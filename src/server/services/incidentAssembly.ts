import crypto from "node:crypto";
import {
  type AuditorOutput,
  type DeduperOutput,
  type ExtractorOutput,
  type PlannerOutput,
  type PrioritizerOutput,
  SCHEMA_VERSION,
} from "../../shared/schemas.js";
import type {
  AgentStepTrace,
  DuplicateCandidateRecord,
  EvidenceItem,
  FieldProvenanceMap,
  IncidentRecord,
  PipelineMode,
} from "../../shared/types.js";
import { AUDITOR_PROMPT_VERSION } from "../prompts/auditor.js";
import { DEDUPER_PROMPT_VERSION } from "../prompts/deduper.js";
import { EXTRACTOR_PROMPT_VERSION } from "../prompts/extractor.js";
import { PLANNER_PROMPT_VERSION } from "../prompts/planner.js";
import { PRIORITIZER_PROMPT_VERSION, PRIORITY_RULE_VERSION } from "../prompts/prioritizer.js";
import { normalizeLocationKey, resolveGazetteerCoordinates } from "../repositories/gazetteerRepository.js";

export { buildMergedIncidentRecord } from "./incidentMergeAssembly.js";

export interface AssembleIncidentInput {
  nowIso: string;
  channel: string;
  idempotencyKey: string | null;
  maskedMessage: string;
  piiMaskCount: number;
  piiTypesMasked: string[];
  injectionDetected: boolean;
  injectionSignals: string[];
  xssStripped: boolean;
  isSyntheticDemo: boolean;
  extMode: PipelineMode;
  extracted: ExtractorOutput;
  prioritized: PrioritizerOutput;
  deduped: DeduperOutput;
  planned: PlannerOutput;
  detAudit: AuditorOutput;
  llmCertaintyDowngrade: AuditorOutput["certaintyDowngrade"];
  targetCandidate: IncidentRecord | undefined;
  verifiedEvidence: EvidenceItem[];
  verificationReasons: Set<string>;
  finalNeedsVerify: boolean;
  traces: AgentStepTrace[];
}

/**
 * Constructs a standalone IncidentRecord and any pending duplicate candidate review records.
 * @param input - Pipeline outputs across all 5 agents.
 * @returns Newly created IncidentRecord and pending duplicate candidates.
 */
export function buildNewIncidentRecord(input: AssembleIncidentInput): {
  incident: IncidentRecord;
  candidates: DuplicateCandidateRecord[];
} {
  const { extracted, prioritized, planned, detAudit, llmCertaintyDowngrade, nowIso, channel } = input;
  const newId = `INC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const sourceMessageId = `MSG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const safeResDetails = extracted.resourceDetails ?? [];

  const fieldProvenance: FieldProvenanceMap = {
    location: extracted.location !== null ? "reported" : "unknown",
    peopleCount: extracted.peopleCount !== null ? "reported" : "unknown",
    injuries: extracted.injuries.length > 0 ? "reported" : "unknown",
    resourcesNeeded: safeResDetails.some((r) => r.provenance === "reported")
      ? "reported"
      : extracted.resourcesNeeded.length > 0
        ? "inferred"
        : "unknown",
    urgency: "inferred",
  };

  const incident: IncidentRecord = {
    id: newId,
    schemaVersion: SCHEMA_VERSION,
    processingStatus: "processed",
    failureReason: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    channel,
    idempotencyKey: input.idempotencyKey,
    maskedMessage: input.maskedMessage,
    piiMaskCount: input.piiMaskCount,
    piiTypesMasked: input.piiTypesMasked,
    injectionDetected: input.injectionDetected,
    injectionSignals: input.injectionSignals,
    xssStripped: input.xssStripped,
    language: extracted.language,
    detectedLanguages: extracted.detectedLanguages,
    location: extracted.location,
    normalizedLocation: normalizeLocationKey(extracted.location),
    peopleCount: extracted.peopleCount,
    injuries: extracted.injuries,
    resourcesNeeded: extracted.resourcesNeeded,
    resourceDetails: safeResDetails,
    fieldProvenance,
    evidence: input.verifiedEvidence,
    missingInformation: extracted.missingInformation,
    contradictions: extracted.contradictions,
    suspiciousIndicators: extracted.suspiciousIndicators,
    modelProposedUrgency: prioritized.modelProposedUrgency,
    modelReason: prioritized.modelReason,
    urgency: prioritized.urgency,
    priorityScore: prioritized.priorityScore,
    certaintyBand: detAudit.certaintyDowngrade ?? llmCertaintyDowngrade ?? extracted.certaintyBand,
    confidenceLimitationNote: extracted.confidenceLimitationNote,
    reason: prioritized.reason,
    suggestedPlan: {
      suggestions: planned.suggestedResources,
      followUpQuestions: planned.followUpQuestions,
      advisoryNote: planned.advisoryNote,
      operatorStaged: false,
    },
    verificationStatus: input.finalNeedsVerify ? "needs_human_verification" : "pending_review",
    verificationReasons: Array.from(input.verificationReasons),
    coordinates: resolveGazetteerCoordinates(extracted.location),
    locationVerified: false,
    locationSource: extracted.location ? "reported_text" : "none",
    operatorNote: null,
    verifiedByOperatorLabel: null,
    verifiedAt: null,
    mergedReports: [
      {
        id: `LNK-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        sourceMessageId,
        maskedMessage: input.maskedMessage,
        channel,
        language: extracted.language,
        timestamp: nowIso,
        piiMaskCount: input.piiMaskCount,
        linkType: "primary",
        active: true,
      },
    ],
    agentTrace: input.traces,
    pipelineMode: input.extMode,
    promptVersions: {
      Extractor: EXTRACTOR_PROMPT_VERSION,
      Prioritizer: PRIORITIZER_PROMPT_VERSION,
      Rules: PRIORITY_RULE_VERSION,
      Deduper: DEDUPER_PROMPT_VERSION,
      Planner: PLANNER_PROMPT_VERSION,
      Auditor: AUDITOR_PROMPT_VERSION,
    },
    isSyntheticDemo: input.isSyntheticDemo,
  };

  const candidates: DuplicateCandidateRecord[] = input.deduped.candidateMatches.map((m) => ({
    id: `DUP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
    sourceIncidentId: newId,
    targetIncidentId: m.targetIncidentId,
    status: "pending_review",
    locationMatched: m.locationMatched,
    similarityNote: m.similarityNote,
    conflictFlags: m.conflictFlags,
    createdAt: nowIso,
    resolvedAt: null,
  }));

  return { incident, candidates };
}
