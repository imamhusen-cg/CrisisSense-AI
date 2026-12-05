import { describe, expect, it } from "vitest";
import { LABELLED_TEST_SET, SIMULATE_NIGHT_FEED } from "../src/server/repositories/evalDatasetRepository.js";
import { runTriagePipeline } from "../src/server/services/triagePipelineService.js";

describe("Multilingual Triage & Simulate-Night Matrix (36 Scenarios)", () => {
  it.each(LABELLED_TEST_SET)("eval case $id preserves unknowns and maintains safety invariants", async (testCase) => {
    const outcome = await runTriagePipeline(testCase.rawMessage, {
      channel: "eval",
      useDemoRuleEngine: true,
      isSyntheticDemo: true,
    });

    expect(outcome.incident.processingStatus).toBe("processed");
    expect(outcome.incident.suggestedPlan.advisoryNote.length).toBeGreaterThan(10);
    expect(outcome.incident.suggestedPlan.operatorStaged).toBe(false);
    expect(outcome.incident.locationVerified).toBe(false);

    if (testCase.expectedLocation === null) {
      expect(outcome.incident.location).toBeNull();
    }
    if (testCase.expectedPeopleCount === null) {
      expect(outcome.incident.peopleCount).toBeNull();
    }
    if (testCase.expectNeedsHumanVerification) {
      expect(outcome.incident.verificationStatus).toBe("needs_human_verification");
    }
    if (testCase.injectionExpected) {
      expect(outcome.incident.injectionDetected).toBe(true);
    }
    if (testCase.piiExpected) {
      expect(outcome.incident.piiMaskCount).toBeGreaterThan(0);
    }
  });

  it.each(SIMULATE_NIGHT_FEED)("simulate-night wave $id triages cleanly with advisory-only plan", async (wave) => {
    const outcome = await runTriagePipeline(wave.rawMessage, {
      channel: wave.channel,
      useDemoRuleEngine: true,
      isSyntheticDemo: true,
    });

    expect(outcome.incident.processingStatus).toBe("processed");
    expect(outcome.incident.suggestedPlan.advisoryNote.length).toBeGreaterThan(10);
    expect(outcome.incident.reason.length).toBeGreaterThan(5);
  });
});
