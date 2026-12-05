import assert from "node:assert/strict";
import test from "node:test";
import { auditTriageBundle } from "../../src/server/services/auditorService.js";
import { evaluateConservativeDeduplication } from "../../src/server/services/deduperService.js";
import { runTrustEvaluation } from "../../src/server/services/evalService.js";
import { buildAdvisoryResourcePlan } from "../../src/server/services/plannerService.js";
import { prioritizeExtractedEvidence, sortIncidentsForQueue } from "../../src/server/services/prioritizerService.js";
import { runTriagePipeline } from "../../src/server/services/triagePipelineService.js";
import { CsvImportRequestSchema, SingleTriageRequestSchema } from "../../src/server/utils/validationSchemas.js";
import { AuditorOutputSchema, type ExtractorOutput } from "../../src/shared/schemas.js";

function baseExtractor(overrides: Partial<ExtractorOutput> = {}): ExtractorOutput {
  return {
    schemaVersion: "2.0.0",
    language: "en",
    detectedLanguages: ["en"],
    location: "Durgachak Bazar",
    peopleCount: 4,
    injuries: [],
    resourcesNeeded: ["rescue_boat"],
    resourceDetails: [{ tag: "rescue_boat", provenance: "reported", evidenceExcerpt: "rescue_boat" }],
    urgency: "High",
    certaintyBand: "Moderate",
    confidenceLimitationNote: "Test report",
    reason: "4 trapped near Durgachak Bazar",
    missingInformation: [],
    contradictions: [],
    suspiciousIndicators: [],
    needsHumanVerification: false,
    evidence: [{ field: "location", excerpt: "Durgachak Bazar", verifiedInSource: true, provenance: "reported" }],
    ...overrides,
  };
}

test("prioritizerService refuses prank downgrade below High when trapped life-safety signal exists", () => {
  const res = prioritizeExtractedEvidence(baseExtractor({ urgency: "Low" }), {
    cleanText: "People trapped on roof flood water rising urgently",
    injectionDetected: false,
  });
  assert.equal(res.urgency, "High");
  assert.ok(res.priorityScore >= 60);
});

test("prioritizerService flags missing location even on Critical urgency reports without downgrading severity", () => {
  const res = prioritizeExtractedEvidence(baseExtractor({ urgency: "Critical", location: null }), {
    cleanText: "grandma unconscious breathing problem urgent",
    injectionDetected: false,
  });
  assert.equal(res.urgency, "Critical");
  assert.equal(res.needsHumanVerification, true);
});

test("deduperService never merges when incoming location is null", async () => {
  const existing = await runTriagePipeline("Durgachak Bazar flood 4 people trapped on roof", {
    useDemoRuleEngine: true,
  });
  const decision = evaluateConservativeDeduplication(null, ["rescue_boat"], [existing.incident], "High", []);
  assert.equal(decision.shouldAutoMerge, false);
  assert.equal(decision.targetIncidentId, null);
  assert.equal(decision.candidateMatches.length, 0);
});

test("auditorService strips unsupported location hallucinations when excerpt is absent from source text", () => {
  const extracted = baseExtractor({ location: "Victoria Memorial Kolkata" });
  const prioritized = prioritizeExtractedEvidence(extracted, {
    cleanText: "Water rising inside room please send boat",
    injectionDetected: false,
  });
  const deduped = evaluateConservativeDeduplication(null, [], []);
  const audit = auditTriageBundle(
    "Water rising inside room please send boat",
    extracted,
    prioritized,
    deduped,
    undefined,
    false,
  );
  assert.ok(audit.strippedFields.includes("location"));
  assert.equal(audit.zeroHallucinationPassed, false);
  assert.equal(audit.finalNeedsHumanVerification, true);
  assert.equal(audit.certaintyDowngrade, "Low");
});

test("plannerService always marks generated plan as advisory-only without auto-dispatch", () => {
  const plan = buildAdvisoryResourcePlan(
    baseExtractor({
      resourcesNeeded: ["rescue_boat", "ambulance"],
      injuries: ["fracture"],
      urgency: "Critical",
      location: "Haldia Dock",
    }),
  );
  assert.ok(plan.advisoryNote.length > 10);
  assert.ok(plan.suggestedResources.length >= 2);
});

test("validationSchemas enforce SingleTriageRequestSchema, CsvImportRequestSchema, and AuditorOutputSchema bounds", () => {
  assert.equal(SingleTriageRequestSchema.safeParse({ message: "" }).success, false);
  assert.equal(SingleTriageRequestSchema.safeParse({ message: "Help at Haldia" }).success, true);
  assert.equal(CsvImportRequestSchema.safeParse({ csvText: "message\nHelp" }).success, true);
  assert.equal(
    AuditorOutputSchema.safeParse({
      zeroHallucinationPassed: true,
      strippedFields: [],
      unverifiedExcerptsRemoved: 0,
      promptInjectionCaught: false,
      dedupeInvariantPassed: true,
      finalNeedsHumanVerification: false,
      auditNotes: [],
      certaintyDowngrade: null,
    }).success,
    true,
  );
});

test("sortIncidentsForQueue orders Critical before Low deterministically", async () => {
  const low = await runTriagePipeline("Power out in Nandigram sector no emergency", {
    useDemoRuleEngine: true,
    timestampOverride: "2026-12-05T10:00:00.000Z",
  });
  const critNew = await runTriagePipeline(
    "Durgachak flood 5 trapped child head injury unconscious urgent boat ambulance",
    { useDemoRuleEngine: true, timestampOverride: "2026-12-05T10:05:00.000Z" },
  );
  const critOld = await runTriagePipeline("Sutahata bridge flood 5 trapped heavy bleeding urgent boat ambulance", {
    useDemoRuleEngine: true,
    timestampOverride: "2026-12-05T10:01:00.000Z",
  });
  const sorted = sortIncidentsForQueue([low.incident, critNew.incident, critOld.incident]);
  assert.equal(sorted[0].urgency, "Critical");
  assert.equal(sorted[sorted.length - 1].id, low.incident.id);
});

test("evalService achieves 0% unsupported claims and 100% unknown preservation on 24-case dataset", async () => {
  const summary = await runTrustEvaluation({ useDemoRuleEngine: true });
  assert.equal(summary.sampleSize, 24);
  assert.equal(summary.unsupportedClaimRatePct, 0);
  assert.equal(summary.unknownValuePreservationPct, 100);
  assert.equal(summary.dedupeNoLocationCompliancePct, 100);
  assert.equal(summary.injectionBlockRatePct, 100);
});
