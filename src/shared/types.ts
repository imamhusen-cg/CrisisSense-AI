export type LanguageCode = "en" | "hi" | "hi-latn" | "bn-latn" | "bn" | "mixed" | "unknown";

export type UrgencyLevel = "Critical" | "High" | "Medium" | "Low";
export type CertaintyBand = "High" | "Moderate" | "Low" | "Uncertain";
export type ProvenanceTag = "reported" | "inferred" | "unknown" | "human_confirmed";
export type VerificationStatus =
  | "pending_review"
  | "verified"
  | "needs_human_verification"
  | "needs_more_info"
  | "rejected";
export type ProcessingStatus = "processed" | "failed" | "pending_manual_review";
export type PipelineMode = "gemini_live" | "demo_rule_engine" | "manual_review_pending";

export interface EvidenceItem {
  field: string;
  excerpt: string;
  verifiedInSource: boolean;
  provenance: ProvenanceTag;
}

export interface ResourceNeedItem {
  tag: string;
  provenance: "reported" | "inferred";
  evidenceExcerpt: string | null;
}

export interface SuggestedResource {
  rank: number;
  category: string;
  unitType: string;
  quantity: number;
  supportingFacts: string[];
  missingInfoImpact: string | null;
  priorityOfReview: string;
  rationale: string;
}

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
  maskedMessage: string;
  piiMaskCount: number;
  piiTypesMasked: string[];
  injectionDetected: boolean;
  injectionSignals: string[];
  xssStripped: boolean;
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
  verificationStatus: VerificationStatus;
  verificationReasons: string[];
  coordinates: GeoCoordinate | null;
  locationVerified: boolean;
  locationSource: "none" | "reported_text" | "gazetteer_verified" | "operator_pinned";
  operatorNote: string | null;
  verifiedByOperatorLabel: string | null;
  verifiedAt: string | null;
  mergedReports: MergedReportItem[];
  agentTrace: AgentStepTrace[];
  pipelineMode: PipelineMode;
  promptVersions: Record<string, string>;
  isSyntheticDemo: boolean;
}

export * from "./evalTypes.js";
