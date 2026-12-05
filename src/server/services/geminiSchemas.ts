export const EXTRACTOR_JSON_SCHEMA = {
  type: "object",
  properties: {
    schemaVersion: { type: "string" },
    language: { type: "string", enum: ["en", "hi", "hi-latn", "bn-latn", "bn", "mixed", "unknown"] },
    detectedLanguages: { type: "array", items: { type: "string" } },
    location: { type: ["string", "null"] },
    peopleCount: { type: ["integer", "null"] },
    injuries: { type: "array", items: { type: "string" } },
    resourcesNeeded: { type: "array", items: { type: "string" } },
    resourceDetails: {
      type: "array",
      items: {
        type: "object",
        properties: {
          tag: { type: "string" },
          provenance: { type: "string", enum: ["reported", "inferred"] },
          evidenceExcerpt: { type: ["string", "null"] },
        },
        required: ["tag", "provenance", "evidenceExcerpt"],
      },
    },
    urgency: { type: "string", enum: ["Critical", "High", "Medium", "Low"] },
    certaintyBand: { type: "string", enum: ["High", "Moderate", "Low", "Uncertain"] },
    confidenceLimitationNote: { type: "string" },
    reason: { type: "string" },
    missingInformation: { type: "array", items: { type: "string" } },
    contradictions: { type: "array", items: { type: "string" } },
    suspiciousIndicators: { type: "array", items: { type: "string" } },
    needsHumanVerification: { type: "boolean" },
    evidence: {
      type: "array",
      items: {
        type: "object",
        properties: {
          field: { type: "string" },
          excerpt: { type: "string" },
          verifiedInSource: { type: "boolean" },
          provenance: { type: "string", enum: ["reported", "inferred", "unknown", "human_confirmed"] },
        },
        required: ["field", "excerpt", "verifiedInSource", "provenance"],
      },
    },
  },
  required: [
    "language",
    "detectedLanguages",
    "location",
    "peopleCount",
    "injuries",
    "resourcesNeeded",
    "urgency",
    "certaintyBand",
    "reason",
    "missingInformation",
    "contradictions",
    "suspiciousIndicators",
    "needsHumanVerification",
    "evidence",
  ],
};

export const DEDUPER_JSON_SCHEMA = {
  type: "object",
  properties: {
    shouldAutoMerge: { type: "boolean" },
    candidateMatches: {
      type: "array",
      items: {
        type: "object",
        properties: {
          targetIncidentId: { type: "string" },
          locationMatched: { type: "boolean" },
          similarityNote: { type: "string" },
          conflictFlags: { type: "array", items: { type: "string" } },
        },
        required: ["targetIncidentId", "locationMatched", "similarityNote", "conflictFlags"],
      },
    },
    targetIncidentId: { type: ["string", "null"] },
    locationMatchNormalized: { type: ["string", "null"] },
    reason: { type: "string" },
  },
  required: ["shouldAutoMerge", "candidateMatches", "targetIncidentId", "locationMatchNormalized", "reason"],
};

export const PLANNER_JSON_SCHEMA = {
  type: "object",
  properties: {
    suggestedResources: {
      type: "array",
      items: {
        type: "object",
        properties: {
          rank: { type: "integer" },
          category: { type: "string" },
          unitType: { type: "string" },
          quantity: { type: "integer" },
          supportingFacts: { type: "array", items: { type: "string" } },
          missingInfoImpact: { type: ["string", "null"] },
          priorityOfReview: { type: "string" },
          rationale: { type: "string" },
        },
        required: [
          "rank",
          "category",
          "unitType",
          "quantity",
          "supportingFacts",
          "missingInfoImpact",
          "priorityOfReview",
          "rationale",
        ],
      },
    },
    followUpQuestions: { type: "array", items: { type: "string" } },
    advisoryNote: { type: "string" },
  },
  required: ["suggestedResources", "followUpQuestions", "advisoryNote"],
};

export const AUDITOR_JSON_SCHEMA = {
  type: "object",
  properties: {
    zeroHallucinationPassed: { type: "boolean" },
    strippedFields: { type: "array", items: { type: "string" } },
    unverifiedExcerptsRemoved: { type: "integer" },
    promptInjectionCaught: { type: "boolean" },
    dedupeInvariantPassed: { type: "boolean" },
    finalNeedsHumanVerification: { type: "boolean" },
    auditNotes: { type: "array", items: { type: "string" } },
    certaintyDowngrade: { type: ["string", "null"], enum: ["High", "Moderate", "Low", "Uncertain", null] },
  },
  required: [
    "zeroHallucinationPassed",
    "strippedFields",
    "unverifiedExcerptsRemoved",
    "promptInjectionCaught",
    "dedupeInvariantPassed",
    "finalNeedsHumanVerification",
    "auditNotes",
    "certaintyDowngrade",
  ],
};
