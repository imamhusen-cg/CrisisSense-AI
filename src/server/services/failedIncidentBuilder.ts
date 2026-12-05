import crypto from "node:crypto";
import { SCHEMA_VERSION } from "../../shared/schemas.js";
import type { IncidentRecord, PipelineMode } from "../../shared/types.js";
import { EXTRACTOR_PROMPT_VERSION } from "../prompts/extractor.js";
import { PRIORITIZER_PROMPT_VERSION, PRIORITY_RULE_VERSION } from "../prompts/prioritizer.js";

export interface FailedIncidentParams {
  nowIso: string;
  channel: string;
  idempotencyKey: string | null;
  maskedMessage: string;
  piiMaskCount: number;
  piiTypesMasked: string[];
  injectionDetected: boolean;
  injectionSignals: string[];
  xssStripped: boolean;
  failureReason: string;
  isSyntheticDemo: boolean;
  latencyMs: number;
}

/**
 * Constructs an honest failed/manual-review IncidentRecord when Gemini is unavailable
 * or returns invalid output, preserving the raw message without fabricating AI values.
 * @param params - Sanitized message metadata and failure message.
 * @returns IncidentRecord marked failed and queued for human review.
 */
export function buildFailedApiIncident(params: FailedIncidentParams): IncidentRecord {
  const id = `INC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const msgId = `MSG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  return {
    id,
    schemaVersion: SCHEMA_VERSION,
    processingStatus: "failed",
    failureReason: params.failureReason,
    createdAt: params.nowIso,
    updatedAt: params.nowIso,
    channel: params.channel,
    idempotencyKey: params.idempotencyKey,
    maskedMessage: params.maskedMessage,
    piiMaskCount: params.piiMaskCount,
    piiTypesMasked: params.piiTypesMasked,
    injectionDetected: params.injectionDetected,
    injectionSignals: params.injectionSignals,
    xssStripped: params.xssStripped,
    language: "unknown",
    detectedLanguages: [],
    location: null,
    normalizedLocation: null,
    peopleCount: null,
    injuries: [],
    resourcesNeeded: [],
    resourceDetails: [],
    fieldProvenance: {
      location: "unknown",
      peopleCount: "unknown",
      injuries: "unknown",
      resourcesNeeded: "unknown",
      urgency: "unknown",
    },
    evidence: [],
    missingInformation: ["AI extraction failed — manual review required"],
    contradictions: [],
    suspiciousIndicators: params.injectionDetected ? ["Prompt injection pattern detected"] : [],
    modelProposedUrgency: "Medium",
    modelReason: "Gemini extraction unavailable; no AI prediction fabricated.",
    urgency: "High",
    priorityScore: 65,
    certaintyBand: "Uncertain",
    confidenceLimitationNote: "AI extraction failed. Message preserved safely for manual operator review.",
    reason: "Processing failed cleanly without fabricating AI fields. Review original message or retry AI extraction.",
    suggestedPlan: {
      suggestions: [
        {
          rank: 1,
          category: "Manual Triage",
          unitType: "Operator Manual Extraction / Callback Review",
          quantity: 1,
          supportingFacts: ["Original citizen message preserved safely"],
          missingInfoImpact: "All structured fields pending human verification or retry.",
          priorityOfReview: "Review First",
          rationale: "AI provider failed; operator must inspect raw text directly.",
        },
      ],
      followUpQuestions: ["Verify situation manually from original message or retry AI call."],
      advisoryNote:
        "Suggestion only — no dispatch initiated. AI extraction failed cleanly without fabricating outputs.",
      operatorStaged: false,
    },
    verificationStatus: "needs_human_verification",
    verificationReasons: [`AI extraction failed (${params.failureReason}) — manual verification or retry required`],
    coordinates: null,
    locationVerified: false,
    locationSource: "none",
    operatorNote: null,
    verifiedByOperatorLabel: null,
    verifiedAt: null,
    mergedReports: [
      {
        id: `LNK-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        sourceMessageId: msgId,
        maskedMessage: params.maskedMessage,
        channel: params.channel,
        language: "unknown",
        timestamp: params.nowIso,
        piiMaskCount: params.piiMaskCount,
        linkType: "primary",
        active: true,
      },
    ],
    agentTrace: [
      {
        agentName: "Extractor",
        promptVersion: EXTRACTOR_PROMPT_VERSION,
        status: "failed",
        mode: "manual_review_pending" as PipelineMode,
        latencyMs: params.latencyMs,
        summary: "AI extraction failed — message preserved without fabricating fields",
        checks: [params.failureReason, "Zero hallucination preserved"],
      },
    ],
    pipelineMode: "manual_review_pending",
    promptVersions: {
      Extractor: EXTRACTOR_PROMPT_VERSION,
      Prioritizer: PRIORITIZER_PROMPT_VERSION,
      Rules: PRIORITY_RULE_VERSION,
    },
    isSyntheticDemo: params.isSyntheticDemo,
  };
}
