import { describe, expect, it } from "vitest";
import { runTrustEvaluation } from "../src/server/services/evalService.js";

describe("Labelled 24-Case Trust & Quality Evaluation", () => {
  it("computes real Precision/Recall/F1, 0% unsupported claims, 100% unknown preservation, and 100% invariant compliance", async () => {
    const summary = await runTrustEvaluation({ useDemoRuleEngine: true });

    expect(summary.evaluated).toBe(true);
    expect(summary.sampleSize).toBe(24);
    expect(summary.unsupportedClaimRatePct).toBe(0);
    expect(summary.unknownValuePreservationPct).toBe(100);
    expect(summary.dedupeNoLocationCompliancePct).toBe(100);
    expect(summary.injectionBlockRatePct).toBe(100);
    expect(summary.piiMaskRatePct).toBe(100);
    expect(summary.overallPassRatePct).toBeGreaterThanOrEqual(95);
    expect(summary.macroF1Pct).toBeGreaterThan(80);
    expect(summary.verificationFlagging.recallPct).toBe(100);
  });
});
