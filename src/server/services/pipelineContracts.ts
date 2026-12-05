import crypto from "node:crypto";
import type { AuditEventRecord, DuplicateCandidateRecord, IncidentRecord, PipelineMode } from "../../shared/types.js";
import { buildFailedApiIncident } from "./failedIncidentBuilder.js";

export interface TriageOptions {
  existingIncidents?: IncidentRecord[];
  useDemoRuleEngine?: boolean;
  simulateApiFailure?: boolean;
  channel?: string;
  idempotencyKey?: string | null;
  timestampOverride?: string;
  isSyntheticDemo?: boolean;
}

export interface TriageOutcome {
  incident: IncidentRecord;
  mergedIntoExisting: boolean;
  newDuplicateCandidates: DuplicateCandidateRecord[];
  pipelineMode: PipelineMode;
  auditEvents: AuditEventRecord[];
  apiErrorMessage: string | null;
}

/**
 * Normalizes LLM string literals representing missing locations into genuine null.
 */
export function normalizeNullLocation(loc: string | null): string | null {
  if (!loc) return null;
  const trimmed = loc.trim();
  return /^(?:null|none|unknown|n\/a|not\s+mentioned|not\s+stated)$/i.test(trimmed) ? null : trimmed;
}

/**
 * Executes a pipeline stage in live Gemini mode with clean deterministic fallback.
 */
export async function runStage<T>(
  useLive: boolean,
  liveFn: () => Promise<T>,
  fallbackFn: () => T,
): Promise<{ output: T; mode: PipelineMode; latencyMs: number }> {
  const t0 = performance.now();
  if (!useLive) {
    return {
      output: fallbackFn(),
      mode: "demo_rule_engine",
      latencyMs: Math.max(1, Math.round(performance.now() - t0)),
    };
  }
  try {
    return { output: await liveFn(), mode: "gemini_live", latencyMs: Math.max(1, Math.round(performance.now() - t0)) };
  } catch {
    return {
      output: fallbackFn(),
      mode: "demo_rule_engine",
      latencyMs: Math.max(1, Math.round(performance.now() - t0)),
    };
  }
}

/**
 * Produces an explicit manual-review-pending failure outcome without inventing AI claims.
 */
export function makeFailureOutcome(
  nowIso: string,
  channel: string,
  idempotencyKey: string | null,
  maskedMessage: string,
  piiMaskCount: number,
  piiTypesMasked: string[],
  injectionDetected: boolean,
  injectionSignals: string[],
  xssStripped: boolean,
  failureReason: string,
  isSyntheticDemo: boolean,
  latencyMs: number,
): TriageOutcome {
  const failed = buildFailedApiIncident({
    nowIso,
    channel,
    idempotencyKey,
    maskedMessage,
    piiMaskCount,
    piiTypesMasked,
    injectionDetected,
    injectionSignals,
    xssStripped,
    failureReason,
    isSyntheticDemo,
    latencyMs,
  });
  return {
    incident: failed,
    mergedIntoExisting: false,
    newDuplicateCandidates: [],
    pipelineMode: "manual_review_pending",
    auditEvents: [
      {
        id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        incidentId: failed.id,
        actorLabel: "System Pipeline",
        eventType: "processing_failed",
        summary: `AI unavailable (${failureReason}); message preserved.`,
        createdAt: nowIso,
      },
    ],
    apiErrorMessage: failureReason,
  };
}
