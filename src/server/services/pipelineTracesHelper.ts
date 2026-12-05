import type {
  AuditorOutput,
  DeduperOutput,
  ExtractorOutput,
  PlannerOutput,
  PrioritizerOutput,
} from "../../shared/schemas.js";
import type { AgentStepTrace, PipelineMode } from "../../shared/types.js";
import { AUDITOR_PROMPT_VERSION } from "../prompts/auditor.js";
import { DEDUPER_PROMPT_VERSION } from "../prompts/deduper.js";
import { EXTRACTOR_PROMPT_VERSION } from "../prompts/extractor.js";
import { PLANNER_PROMPT_VERSION } from "../prompts/planner.js";
import { PRIORITIZER_PROMPT_VERSION, PRIORITY_RULE_VERSION } from "../prompts/prioritizer.js";

/**
 * Builds the ordered 5-agent execution trace for full operator observability.
 */
export function buildAgentStepTraces(params: {
  extMode: PipelineMode;
  extLatencyMs: number;
  priLatencyMs: number;
  extracted: ExtractorOutput;
  prioritized: PrioritizerOutput;
  dedRes: { mode: PipelineMode; latencyMs: number };
  deduped: DeduperOutput;
  plnRes: { output: PlannerOutput; mode: PipelineMode; latencyMs: number };
  detAudit: AuditorOutput;
  audRes: { mode: PipelineMode; latencyMs: number };
  piiMaskCount: number;
  xssStripped: boolean;
  injectionDetected: boolean;
  injectionSignals: string[];
  strippedCount: number;
}): AgentStepTrace[] {
  const { extracted, prioritized, deduped, detAudit } = params;
  return [
    {
      agentName: "Extractor",
      promptVersion: EXTRACTOR_PROMPT_VERSION,
      status: params.injectionDetected ? "flagged" : "ok",
      mode: params.extMode,
      latencyMs: params.extLatencyMs,
      summary: `Lang=${extracted.language}, Location=${extracted.location ?? "null"}, People=${extracted.peopleCount ?? "null"}`,
      checks: [
        `PII masked: ${params.piiMaskCount}`,
        `XSS stripped: ${params.xssStripped}`,
        `Injection: ${params.injectionSignals.join(", ") || "none"}`,
      ],
    },
    {
      agentName: "Prioritizer",
      promptVersion: `${PRIORITIZER_PROMPT_VERSION} + ${PRIORITY_RULE_VERSION}`,
      status: prioritized.needsHumanVerification ? "flagged" : "ok",
      mode: params.extMode,
      latencyMs: params.priLatencyMs,
      summary: `${prioritized.urgency} — score ${prioritized.priorityScore}`,
      checks: prioritized.verificationReasons.length ? prioritized.verificationReasons : ["Passed certainty checks"],
    },
    {
      agentName: "Deduper",
      promptVersion: DEDUPER_PROMPT_VERSION,
      status: "ok",
      mode: params.dedRes.mode,
      latencyMs: params.dedRes.latencyMs,
      summary: deduped.shouldAutoMerge ? `Merged into ${deduped.targetIncidentId}` : "Kept separate",
      checks: [`Location present: ${extracted.location !== null}`],
    },
    {
      agentName: "Planner",
      promptVersion: PLANNER_PROMPT_VERSION,
      status: "ok",
      mode: params.plnRes.mode,
      latencyMs: params.plnRes.latencyMs,
      summary: `${params.plnRes.output.suggestedResources.length} advisory suggestion(s)`,
      checks: ["Suggestion only — no dispatch initiated"],
    },
    {
      agentName: "Auditor",
      promptVersion: AUDITOR_PROMPT_VERSION,
      status: params.strippedCount > 0 || params.injectionDetected ? "flagged" : "ok",
      mode: params.audRes.mode,
      latencyMs: params.audRes.latencyMs,
      summary: params.strippedCount === 0 && !params.injectionDetected ? "Checks passed" : "Safety flags applied",
      checks: detAudit.auditNotes.length ? detAudit.auditNotes : ["All facts verified against source"],
    },
  ];
}
