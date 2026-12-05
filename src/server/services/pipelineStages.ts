import {
  type AuditorOutput,
  AuditorOutputSchema,
  type DeduperOutput,
  DeduperOutputSchema,
  type ExtractorOutput,
  type PlannerOutput,
  PlannerOutputSchema,
  type PrioritizerOutput,
} from "../../shared/schemas.js";
import type { IncidentRecord, PipelineMode } from "../../shared/types.js";
import { AUDITOR_SYSTEM_PROMPT, buildAuditorUserPrompt } from "../prompts/auditor.js";
import { buildDeduperUserPrompt, DEDUPER_SYSTEM_PROMPT } from "../prompts/deduper.js";
import { buildPlannerUserPrompt, PLANNER_SYSTEM_PROMPT } from "../prompts/planner.js";
import { normalizeLocationKey } from "../repositories/gazetteerRepository.js";
import { callGeminiStructured } from "../repositories/geminiRepository.js";
import { auditTriageBundle } from "./auditorService.js";
import { evaluateConservativeDeduplication } from "./deduperService.js";
import { AUDITOR_JSON_SCHEMA, DEDUPER_JSON_SCHEMA, PLANNER_JSON_SCHEMA } from "./geminiSchemas.js";
import { runStage } from "./pipelineContracts.js";
import { buildAdvisoryResourcePlan } from "./plannerService.js";

/**
 * Executes downstream Deduper, Planner, and Auditor agents sequentially on validated extractions.
 */
export async function runDownstreamAgents(params: {
  extMode: PipelineMode;
  extracted: ExtractorOutput;
  prioritized: PrioritizerOutput;
  existing: IncidentRecord[];
  cleanText: string;
  injectionDetected: boolean;
}) {
  const located = params.existing.filter((i) => i.verificationStatus !== "rejected" && i.location !== null);
  const dedRes = await runStage<DeduperOutput>(
    params.extMode === "gemini_live" && params.extracted.location !== null && located.length > 0,
    () =>
      callGeminiStructured({
        systemPrompt: DEDUPER_SYSTEM_PROMPT,
        userPrompt: buildDeduperUserPrompt(
          JSON.stringify({
            location: params.extracted.location,
            normalizedLocation: normalizeLocationKey(params.extracted.location),
            resourcesNeeded: params.extracted.resourcesNeeded,
          }),
          JSON.stringify(
            located.map((c) => ({
              id: c.id,
              location: c.location,
              normalizedLocation: c.normalizedLocation,
              resourcesNeeded: c.resourcesNeeded,
              urgency: c.urgency,
            })),
          ),
        ),
        jsonSchema: DEDUPER_JSON_SCHEMA,
        zodSchema: DeduperOutputSchema,
        temperature: 0,
      }),
    () =>
      evaluateConservativeDeduplication(
        params.extracted.location,
        params.extracted.resourcesNeeded,
        params.existing,
        params.prioritized.urgency,
        params.extracted.contradictions,
      ),
  );

  let deduped = dedRes.output;
  let targetCandidate = deduped.targetIncidentId
    ? params.existing.find((i) => i.id === deduped.targetIncidentId)
    : undefined;
  if (
    deduped.shouldAutoMerge &&
    (params.extracted.location === null ||
      !targetCandidate ||
      targetCandidate.location === null ||
      params.extracted.contradictions.length > 0 ||
      targetCandidate.contradictions.length > 0)
  ) {
    deduped = {
      ...deduped,
      shouldAutoMerge: false,
      targetIncidentId: null,
      reason: "Hard invariant blocked merge: missing location or material conflict.",
    };
    targetCandidate = undefined;
  }

  const plnRes = await runStage<PlannerOutput>(
    params.extMode === "gemini_live",
    () =>
      callGeminiStructured({
        systemPrompt: PLANNER_SYSTEM_PROMPT,
        userPrompt: buildPlannerUserPrompt(
          JSON.stringify({
            location: params.extracted.location,
            peopleCount: params.extracted.peopleCount,
            injuries: params.extracted.injuries,
            resourcesNeeded: params.extracted.resourcesNeeded,
            urgency: params.prioritized.urgency,
          }),
        ),
        jsonSchema: PLANNER_JSON_SCHEMA,
        zodSchema: PlannerOutputSchema,
        temperature: 0.2,
      }),
    () => buildAdvisoryResourcePlan(params.extracted),
  );

  const detAudit = auditTriageBundle(
    params.cleanText,
    params.extracted,
    params.prioritized,
    deduped,
    targetCandidate,
    params.injectionDetected,
  );
  const audRes = await runStage<AuditorOutput>(
    params.extMode === "gemini_live" && (params.injectionDetected || params.extracted.location !== null),
    () =>
      callGeminiStructured({
        systemPrompt: AUDITOR_SYSTEM_PROMPT,
        userPrompt: buildAuditorUserPrompt(
          JSON.stringify({
            sanitizedMessage: params.cleanText,
            injectionDetected: params.injectionDetected,
            extracted: params.extracted,
            prioritized: params.prioritized,
            deduped,
          }),
        ),
        jsonSchema: AUDITOR_JSON_SCHEMA,
        zodSchema: AuditorOutputSchema,
        temperature: 0,
      }),
    () => detAudit,
  );
  return { dedRes, deduped, targetCandidate, plnRes, detAudit, audRes };
}
