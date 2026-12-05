import { z } from "zod";

export const SCHEMA_VERSION = "2.0.0" as const;

export const LanguageCodeSchema = z.enum([
  "en",
  "hi",
  "hi-latn",
  "bn-latn",
  "bn",
  "mixed",
  "unknown",
]);
export type LanguageCode = z.infer<typeof LanguageCodeSchema>;

export const UrgencyLevelSchema = z.enum(["Critical", "High", "Medium", "Low"]);
export type UrgencyLevel = z.infer<typeof UrgencyLevelSchema>;

export const CertaintyBandSchema = z.enum(["High", "Moderate", "Low", "Uncertain"]);
export type CertaintyBand = z.infer<typeof CertaintyBandSchema>;

export const ProvenanceTagSchema = z.enum([
  "reported",
  "inferred",
  "unknown",
  "human_confirmed",
]);
export type ProvenanceTag = z.infer<typeof ProvenanceTagSchema>;

export const VerificationStatusSchema = z.enum([
  "pending_review",
  "verified",
  "needs_human_verification",
  "needs_more_info",
  "rejected",
]);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const ProcessingStatusSchema = z.enum([
  "processed",
  "failed",
  "pending_manual_review",
]);
export type ProcessingStatus = z.infer<typeof ProcessingStatusSchema>;

export const PipelineModeSchema = z.enum([
  "gemini_live",
  "demo_rule_engine",
  "manual_review_pending",
]);
export type PipelineMode = z.infer<typeof PipelineModeSchema>;

export const EvidenceItemSchema = z.object({
  field: z.string().min(1),
  excerpt: z.string().min(1),
  verifiedInSource: z.boolean().default(true),
  provenance: ProvenanceTagSchema.default("reported"),
});
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

export const ResourceNeedItemSchema = z.object({
  tag: z.string().min(1),
  provenance: z.enum(["reported", "inferred"]).default("reported"),
  evidenceExcerpt: z.string().nullable().default(null),
});
export type ResourceNeedItem = z.infer<typeof ResourceNeedItemSchema>;

export const ExtractorOutputSchema = z.object({
  schemaVersion: z.string().default(SCHEMA_VERSION),
  language: LanguageCodeSchema,
  detectedLanguages: z.array(z.string()).default([]),
  location: z.string().nullable(),
  peopleCount: z.number().int().nonnegative().nullable(),
  injuries: z.array(z.string()).default([]),
  resourcesNeeded: z.array(z.string()).default([]),
  resourceDetails: z.array(ResourceNeedItemSchema).default([]),
  urgency: UrgencyLevelSchema,
  certaintyBand: CertaintyBandSchema.default("Moderate"),
  confidenceLimitationNote: z
    .string()
    .default("Qualitative band reflects textual clarity only; not a calibrated probability."),
  reason: z.string().min(1),
  missingInformation: z.array(z.string()).default([]),
  contradictions: z.array(z.string()).default([]),
  suspiciousIndicators: z.array(z.string()).default([]),
  needsHumanVerification: z.boolean().default(false),
  evidence: z.array(EvidenceItemSchema).default([]),
});
export type ExtractorOutput = z.infer<typeof ExtractorOutputSchema>;

export const PrioritizerOutputSchema = z.object({
  urgency: UrgencyLevelSchema,
  modelProposedUrgency: UrgencyLevelSchema,
  priorityScore: z.number().min(0).max(100),
  reason: z.string().min(1),
  modelReason: z.string().min(1),
  ruleVersion: z.string().default("rules@2.0.0"),
  needsHumanVerification: z.boolean(),
  verificationReasons: z.array(z.string()).default([]),
});
export type PrioritizerOutput = z.infer<typeof PrioritizerOutputSchema>;

export const DeduperOutputSchema = z.object({
  shouldAutoMerge: z.boolean(),
  candidateMatches: z
    .array(
      z.object({
        targetIncidentId: z.string(),
        locationMatched: z.boolean(),
        similarityNote: z.string(),
        conflictFlags: z.array(z.string()).default([]),
      }),
    )
    .default([]),
  targetIncidentId: z.string().nullable(),
  locationMatchNormalized: z.string().nullable(),
  reason: z.string().min(1),
});
export type DeduperOutput = z.infer<typeof DeduperOutputSchema>;

export const SuggestedResourceSchema = z.object({
  rank: z.number().int().min(1),
  category: z.string().min(1),
  unitType: z.string().min(1),
  quantity: z.number().int().min(1),
  supportingFacts: z.array(z.string()).default([]),
  missingInfoImpact: z.string().nullable().default(null),
  priorityOfReview: z.string().default("Immediate"),
  rationale: z.string().min(1),
});
export type SuggestedResource = z.infer<typeof SuggestedResourceSchema>;

export const PlannerOutputSchema = z.object({
  suggestedResources: z.array(SuggestedResourceSchema),
  followUpQuestions: z.array(z.string()).default([]),
  advisoryNote: z.string().min(1),
});
export type PlannerOutput = z.infer<typeof PlannerOutputSchema>;

export const AuditorOutputSchema = z.object({
  zeroHallucinationPassed: z.boolean(),
  strippedFields: z.array(z.string()).default([]),
  unverifiedExcerptsRemoved: z.number().int().nonnegative().default(0),
  promptInjectionCaught: z.boolean(),
  dedupeInvariantPassed: z.boolean(),
  finalNeedsHumanVerification: z.boolean(),
  auditNotes: z.array(z.string()).default([]),
  certaintyDowngrade: CertaintyBandSchema.nullable().default(null),
});
export type AuditorOutput = z.infer<typeof AuditorOutputSchema>;

export interface GeoCoordinate {
  sector: string;
  lat: number;
  lng: number;
  xPct: number;
  yPct: number;
}

export interface AgentStepTrace {
  agentName: "Extractor" | "Prioritizer" | "Deduper" | "Planner" | "Auditor";
  promptVersion: string;
  status: "ok" | "repaired" | "fallback" | "flagged" | "failed";
  mode: PipelineMode;
  latencyMs: number;
  summary: string;
  checks: string[];
}

export interface MergedReportItem {
  id: string;
  sourceMessageId: string;
  maskedMessage: string;
  channel: string;
  language: LanguageCode;
  timestamp: string;
  piiMaskCount: number;
  linkType: "primary" | "merged_duplicate";
  active: boolean;
}

export interface FieldProvenanceMap {
  location: ProvenanceTag;
  peopleCount: ProvenanceTag;
  injuries: ProvenanceTag;
  resourcesNeeded: ProvenanceTag;
  urgency: ProvenanceTag;
}

export interface AuditEventRecord {
  id: string;
  incidentId: string | null;
  actorLabel: string;
  eventType: string;
  summary: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface DuplicateCandidateRecord {
  id: string;
  sourceIncidentId: string;
  targetIncidentId: string;
  status: "pending_review" | "merged" | "dismissed";
  locationMatched: boolean;
  similarityNote: string;
  conflictFlags: string[];
  createdAt: string;
  resolvedAt: string | null;
}

export interface IncidentRecord {
  id: string;
  schemaVersion: string;
  processingStatus: ProcessingStatus;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
  channel: string;
  idempotencyKey: string | null;

  // Layer 1: Original reported facts (masked for PII + XSS-safe)
  maskedMessage: string;
  piiMaskCount: number;
  piiTypesMasked: string[];
  injectionDetected: boolean;
  injectionSignals: string[];
  xssStripped: boolean;

  // Layer 2: AI-extracted fields & evidence provenance
  language: LanguageCode;
  detectedLanguages: string[];
  location: string | null;
  normalizedLocation: string | null;
  peopleCount: number | null;
  injuries: string[];
  resourcesNeeded: string[];
  resourceDetails: ResourceNeedItem[];
  fieldProvenance: FieldProvenanceMap;
  evidence: EvidenceItem[];
  missingInformation: string[];
  contradictions: string[];
  suspiciousIndicators: string[];

  // Layer 3: AI-generated assessments & suggestions
  modelProposedUrgency: UrgencyLevel;
  modelReason: string;
  urgency: UrgencyLevel;
  priorityScore: number;
  certaintyBand: CertaintyBand;
  confidenceLimitationNote: string;
  reason: string;
  suggestedPlan: {
    suggestions: SuggestedResource[];
    followUpQuestions: string[];
    advisoryNote: string;
    operatorStaged: boolean;
  };

  // Layer 4: Human verification & verified map state
  verificationStatus: VerificationStatus;
  verificationReasons: string[];
  coordinates: GeoCoordinate | null;
  locationVerified: boolean;
  locationSource: "none" | "reported_text" | "gazetteer_verified" | "operator_pinned";
  operatorNote: string | null;
  verifiedByOperatorLabel: string | null;
  verifiedAt: string | null;

  // Lineage, duplicates & traces
  mergedReports: MergedReportItem[];
  agentTrace: AgentStepTrace[];
  pipelineMode: PipelineMode;
  promptVersions: Record<string, string>;
  isSyntheticDemo: boolean;
}

export interface SimulateNightMessage {
  id: string;
  waveTime: string;
  channel: "WhatsApp" | "SMS" | "Helpline" | "Social";
  rawMessage: string;
  scenarioTag: string;
  expectedActionHint?: string;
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

export interface ClassPrecisionRecallF1 {
  precision: number;
  recall: number;
  f1: number;
  tp: number;
  fp: number;
  fn: number;
}

export interface TrustEvalSummary {
  datasetVersion: string;
  evaluated: boolean;
  evaluatedAt: string;
  sampleSize: number;
  overallPassRatePct: number;
  exactMatch: {
    urgencyPct: number;
    locationPct: number;
    peopleCountPct: number;
  };
  unknownValuePreservationPct: number;
  unsupportedClaimRatePct: number;
  methodologyNote: string;
  macroF1Pct: number;
  perClassUrgency: Record<UrgencyLevel, ClassPrecisionRecallF1>;
  verificationFlagging: {
    precisionPct: number;
    recallPct: number;
    tp: number;
    fp: number;
    fn: number;
  };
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
