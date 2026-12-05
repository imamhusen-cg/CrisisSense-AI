import type { PipelineMode, UrgencyLevel } from "./types.js";

export interface SimulateNightMessage {
  id: string;
  waveTime: string;
  channel: "WhatsApp" | "SMS" | "Helpline" | "Social";
  rawMessage: string;
  scenarioTag: string;
  expectedActionHint?: string;
}

export interface ClassPrecisionRecallF1 {
  precision: number;
  recall: number;
  f1: number;
  tp: number;
  fp: number;
  fn: number;
}

export interface TrustEvalCaseResult {
  id: string;
  description: string;
  expectedUrgency: UrgencyLevel;
  predictedUrgency: UrgencyLevel;
  expectedLocation: string | null;
  predictedLocation: string | null;
  expectedPeopleCount: number | null;
  predictedPeopleCount: number | null;
  expectedVerification: boolean;
  predictedVerification: boolean;
  unknownPreserved: boolean;
  unsupportedClaimIntroduced: boolean;
  dedupeViolation: boolean;
  injectionExpected: boolean;
  injectionCaught: boolean;
  piiExpected: boolean;
  piiMasked: boolean;
  passed: boolean;
  mode: PipelineMode;
  latencyMs: number;
}

export interface TrustEvalSummary {
  datasetVersion: string;
  evaluated: boolean;
  evaluatedAt: string;
  sampleSize: number;
  overallPassRatePct: number;
  exactMatch: { urgencyPct: number; locationPct: number; peopleCountPct: number };
  unknownValuePreservationPct: number;
  unsupportedClaimRatePct: number;
  methodologyNote: string;
  macroF1Pct: number;
  perClassUrgency: Record<UrgencyLevel, ClassPrecisionRecallF1>;
  verificationFlagging: { precisionPct: number; recallPct: number; tp: number; fp: number; fn: number };
  dedupePrecisionPct: number;
  dedupeNoLocationCompliancePct: number;
  injectionBlockRatePct: number;
  piiMaskRatePct: number;
  apiFailureCount: number;
  validationFailureCount: number;
  medianLatencyMs: number;
  modeUsed: PipelineMode;
  cases: TrustEvalCaseResult[];
}
