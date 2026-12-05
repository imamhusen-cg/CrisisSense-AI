import { z } from "zod";

export const SCHEMA_VERSION = "2.0.0" as const;

export const LanguageCodeSchema = z.enum(["en", "hi", "hi-latn", "bn-latn", "bn", "mixed", "unknown"]);

export const UrgencyLevelSchema = z.enum(["Critical", "High", "Medium", "Low"]);
export const CertaintyBandSchema = z.enum(["High", "Moderate", "Low", "Uncertain"]);
export const ProvenanceTagSchema = z.enum(["reported", "inferred", "unknown", "human_confirmed"]);

export const VerificationStatusSchema = z.enum([
  "pending_review",
  "verified",
  "needs_human_verification",
  "needs_more_info",
  "rejected",
]);

export const EvidenceItemSchema = z.object({
  field: z.string().min(1),
  excerpt: z.string().min(1),
  verifiedInSource: z.boolean().default(true),
  provenance: ProvenanceTagSchema.default("reported"),
});

export const ResourceNeedItemSchema = z.object({
  tag: z.string().min(1),
  provenance: z.enum(["reported", "inferred"]).default("reported"),
  evidenceExcerpt: z.string().nullable().default(null),
});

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

export * from "./types.js";
