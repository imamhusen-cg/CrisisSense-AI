import type { ExtractorOutput, PrioritizerOutput } from "../../shared/schemas.js";
import type { IncidentRecord, UrgencyLevel } from "../../shared/types.js";
import { PRIORITY_RULE_VERSION } from "../prompts/prioritizer.js";
import { computeCalibratedPriorityScore } from "../utils/severityMath.js";

export const URGENCY_RANK: Record<UrgencyLevel, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

/**
 * Deterministic queue sort implementing documented tie-breaking rules:
 * active before rejected -> urgency tier -> priority score -> corroborated count -> FIFO timestamp.
 * @param incidents - Unsorted array of incident records.
 * @returns Newly sorted array of incidents.
 */
export function sortIncidentsForQueue(incidents: IncidentRecord[]): IncidentRecord[] {
  return [...incidents].sort((a, b) => {
    const aRej = a.verificationStatus === "rejected" ? 1 : 0;
    const bRej = b.verificationStatus === "rejected" ? 1 : 0;
    if (aRej !== bRej) return aRej - bRej;

    const uDiff = URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency];
    if (uDiff !== 0) return uDiff;

    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;

    const aActive = a.mergedReports.filter((r) => r.active).length;
    const bActive = b.mergedReports.filter((r) => r.active).length;
    if (bActive !== aActive) return bActive - aActive;

    return a.createdAt.localeCompare(b.createdAt);
  });
}

function collectVerificationReasons(extracted: ExtractorOutput, injectionDetected: boolean): string[] {
  const reasons = new Set<string>();
  if (extracted.location === null) reasons.add("Missing location evidence (location is null)");
  if (extracted.certaintyBand === "Low" || extracted.certaintyBand === "Uncertain") {
    reasons.add(`Extraction certainty is ${extracted.certaintyBand}`);
  }
  if (extracted.contradictions.length > 0) {
    reasons.add(`Contradictory statements detected: ${extracted.contradictions.join("; ")}`);
  }
  if (extracted.suspiciousIndicators.length > 0) {
    reasons.add(`Suspicious indicators: ${extracted.suspiciousIndicators.join("; ")}`);
  }
  if (injectionDetected) reasons.add("Prompt injection pattern neutralized in untrusted input");
  if (extracted.needsHumanVerification) reasons.add("Extractor flagged ambiguous or incomplete evidence");
  return Array.from(reasons);
}

/**
 * Evaluates extracted evidence using deterministic safety rules and calibrated
 * priority math. Never lowers urgency solely because location is missing.
 * @param extracted - Schema-validated ExtractorOutput.
 * @param options - Injection flag, clean source text, and optional model proposal.
 * @returns PrioritizerOutput separating model proposal from deterministic final decision.
 */
export function prioritizeExtractedEvidence(
  extracted: ExtractorOutput,
  options: {
    injectionDetected: boolean;
    cleanText: string;
    modelProposedUrgency?: UrgencyLevel;
    modelReason?: string;
  },
): PrioritizerOutput {
  const modelProposedUrgency = options.modelProposedUrgency ?? extracted.urgency;
  const modelReason = options.modelReason ?? extracted.reason;
  const verificationReasons = collectVerificationReasons(extracted, options.injectionDetected);

  const lower = options.cleanText.toLowerCase().replace(/\bfree\s+fire\b/g, " ");
  const hasSevereInjury = extracted.injuries.some((inj) =>
    /(?:head|bleeding|unconscious|electric|shock|respiratory|fracture)/i.test(inj),
  );
  const hasTrappedOrWater =
    extracted.resourcesNeeded.includes("rescue_boat") ||
    /\b(?:trapped|drowning|collapsed|fire|live\s*wire|atke|phase|fanse|dubche)\b|फंसे|डूब|आग|আটকে|ভেঙে/i.test(lower);
  const hasMedical =
    extracted.resourcesNeeded.includes("ambulance") ||
    extracted.resourcesNeeded.includes("medical_aid") ||
    extracted.injuries.length > 0;
  const hasRelief = extracted.resourcesNeeded.some((r) =>
    ["drinking_water", "food_rations", "power_electrical_hazard", "debris_clearance", "shelter_tarpaulin"].includes(r),
  );
  const isOnlyPrank =
    extracted.suspiciousIndicators.some((s) => /prank|spam|joke|non-emergency/i.test(s)) &&
    !hasSevereInjury &&
    !hasTrappedOrWater &&
    !hasMedical;

  let finalUrgency: UrgencyLevel = modelProposedUrgency;
  const policyNotes: string[] = [];

  if (isOnlyPrank) {
    finalUrgency = "Low";
    policyNotes.push("Non-emergency/prank indicators present; held for operator dismissal.");
  } else if (hasSevereInjury || (hasMedical && hasTrappedOrWater)) {
    finalUrgency = "Critical";
    if (modelProposedUrgency !== "Critical") {
      policyNotes.push(`Deterministic escalation from ${modelProposedUrgency} to Critical due to life-safety trauma.`);
    }
  } else if ((hasTrappedOrWater || hasMedical) && URGENCY_RANK[finalUrgency] < URGENCY_RANK.High) {
    finalUrgency = "High";
    policyNotes.push(`Deterministic floor raised ${modelProposedUrgency} to High due to active rescue/medical need.`);
  } else if (hasRelief && URGENCY_RANK[finalUrgency] < URGENCY_RANK.Medium) {
    finalUrgency = "Medium";
    policyNotes.push(`Deterministic floor raised ${modelProposedUrgency} to Medium for essential relief.`);
  }

  const priorityScore = computeCalibratedPriorityScore({
    urgency: finalUrgency,
    injuryCount: extracted.injuries.length,
    peopleCount: extracted.peopleCount,
    corroboratedCount: 1,
    isPrankOnly: isOnlyPrank,
  });

  return {
    urgency: finalUrgency,
    modelProposedUrgency,
    priorityScore,
    reason: [modelReason, ...policyNotes].join(" ").trim(),
    modelReason,
    ruleVersion: PRIORITY_RULE_VERSION,
    needsHumanVerification: verificationReasons.length > 0,
    verificationReasons,
  };
}
