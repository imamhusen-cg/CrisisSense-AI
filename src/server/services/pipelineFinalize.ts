import crypto from "node:crypto";
import type {
  AuditorOutput,
  DeduperOutput,
  ExtractorOutput,
  PlannerOutput,
  PrioritizerOutput,
} from "../../shared/schemas.js";
import type { EvidenceItem, IncidentRecord, PipelineMode } from "../../shared/types.js";
import { normalizeIndicDigits, stripInjectedDirectives } from "../utils/textNormalization.js";
import { buildMergedIncidentRecord, buildNewIncidentRecord } from "./incidentAssembly.js";
import type { TriageOutcome } from "./pipelineContracts.js";
import { buildAgentStepTraces } from "./pipelineTracesHelper.js";

interface FinalizePipelineInput {
  nowIso: string;
  channel: string;
  idempotencyKey: string | null;
  maskedText: string;
  piiMaskCount: number;
  piiTypesMasked: string[];
  injectionDetected: boolean;
  injectionSignals: string[];
  xssStripped: boolean;
  isSyntheticDemo: boolean;
  extMode: PipelineMode;
  extLatencyMs: number;
  priLatencyMs: number;
  extracted: ExtractorOutput;
  prioritized: PrioritizerOutput;
  dedRes: { mode: PipelineMode; latencyMs: number };
  deduped: DeduperOutput;
  targetCandidate: IncidentRecord | undefined;
  plnRes: { output: PlannerOutput; mode: PipelineMode; latencyMs: number };
  detAudit: AuditorOutput;
  audRes: { output: AuditorOutput; mode: PipelineMode; latencyMs: number };
}

/**
 * Applies final Auditor grounding filters, constructs the 5-agent trace, and assembles IncidentRecord.
 */
export function finalizeTriageOutcome(params: FinalizePipelineInput): TriageOutcome {
  const { extracted, prioritized, deduped, detAudit, audRes, plnRes, dedRes, nowIso } = params;
  let mutableTarget = params.targetCandidate;
  const stripped = new Set([...detAudit.strippedFields, ...audRes.output.strippedFields]);
  if (/[\u0900-\u097F\u0980-\u09FF]/.test(params.maskedText) && !params.injectionDetected) stripped.delete("location");
  if (params.injectionDetected && extracted.location !== null) {
    const cleanNoInj = stripInjectedDirectives(params.maskedText).toLowerCase();
    if (
      !extracted.location
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length >= 3)
        .some((t) => cleanNoInj.includes(t))
    ) {
      stripped.add("location");
    }
  }
  const verificationReasons = new Set(prioritized.verificationReasons);
  if (stripped.has("location")) {
    extracted.location = null;
    deduped.shouldAutoMerge = false;
    mutableTarget = undefined;
    verificationReasons.add("Auditor stripped ungrounded location to null");
  }
  if (stripped.has("peopleCount")) {
    extracted.peopleCount = null;
    verificationReasons.add("Auditor stripped ungrounded peopleCount to null");
  }

  const lowerClean = normalizeIndicDigits(params.maskedText).toLowerCase();
  const verifiedEvidence: EvidenceItem[] = (extracted.evidence ?? []).map((ev) => ({
    ...ev,
    verifiedInSource: lowerClean.includes(normalizeIndicDigits(ev.excerpt).toLowerCase()),
  }));
  const finalNeedsVerify =
    detAudit.finalNeedsHumanVerification ||
    audRes.output.finalNeedsHumanVerification ||
    stripped.size > 0 ||
    extracted.location === null ||
    params.injectionDetected;
  const planned = {
    ...plnRes.output,
    advisoryNote: "Suggestion only — no dispatch initiated. Never invents team stock, distance, or travel times.",
  };
  const traces = buildAgentStepTraces({
    extMode: params.extMode,
    extLatencyMs: params.extLatencyMs,
    priLatencyMs: params.priLatencyMs,
    extracted,
    prioritized,
    dedRes,
    deduped,
    plnRes,
    detAudit,
    audRes: params.audRes,
    piiMaskCount: params.piiMaskCount,
    xssStripped: params.xssStripped,
    injectionDetected: params.injectionDetected,
    injectionSignals: params.injectionSignals,
    strippedCount: stripped.size,
  });

  const assemblyInput = {
    nowIso,
    channel: params.channel,
    idempotencyKey: params.idempotencyKey,
    maskedMessage: params.maskedText,
    piiMaskCount: params.piiMaskCount,
    piiTypesMasked: params.piiTypesMasked,
    injectionDetected: params.injectionDetected,
    injectionSignals: params.injectionSignals,
    xssStripped: params.xssStripped,
    isSyntheticDemo: params.isSyntheticDemo,
    extMode: params.extMode,
    extracted,
    prioritized,
    deduped,
    planned,
    detAudit,
    llmCertaintyDowngrade: audRes.output.certaintyDowngrade,
    targetCandidate: mutableTarget,
    verifiedEvidence,
    verificationReasons,
    finalNeedsVerify,
    traces,
  };

  if (deduped.shouldAutoMerge && mutableTarget && extracted.location !== null) {
    const merged = buildMergedIncidentRecord(assemblyInput);
    return {
      incident: merged,
      mergedIntoExisting: true,
      newDuplicateCandidates: [],
      pipelineMode: params.extMode,
      auditEvents: [
        {
          id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          incidentId: merged.id,
          actorLabel: "Deduper Agent",
          eventType: "corroboration_merged",
          summary: `Merged report into ${merged.id} (${extracted.location}).`,
          createdAt: nowIso,
        },
      ],
      apiErrorMessage: null,
    };
  }
  const { incident, candidates } = buildNewIncidentRecord(assemblyInput);
  return {
    incident,
    mergedIntoExisting: false,
    newDuplicateCandidates: candidates,
    pipelineMode: params.extMode,
    auditEvents: [
      {
        id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        incidentId: incident.id,
        actorLabel: params.extMode === "gemini_live" ? "Gemini Pipeline" : "Demo Rule Engine",
        eventType: "incident_triaged",
        summary: `Triaged ${incident.id} as ${incident.urgency} (${incident.verificationStatus}).`,
        createdAt: nowIso,
      },
    ],
    apiErrorMessage: null,
  };
}
