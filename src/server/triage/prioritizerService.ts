import type {
  ExtractorOutput,
  IncidentRecord,
  PrioritizerOutput,
  UrgencyLevel,
} from "../../shared/schemas.js";
import { PRIORITY_RULE_VERSION } from "../prompts/prioritizer.js";

export const URGENCY_RANK: Record<UrgencyLevel, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

/**
 * Deterministic safety & tie-breaking queue order:
 * 1) Active / pending verification before rejected reports.
 * 2) Higher Urgency tier (Critical > High > Medium > Low).
 * 3) Higher deterministic priorityScore.
 * 4) Higher count of active corroborated reports.
 * 5) Oldest unresolved timestamp first (FIFO anti-starvation tie-breaker).
 */
export function sortIncidentsForQueue(incidents: IncidentRecord[]): IncidentRecord[] {
  return [...incidents].sort((a, b) => {
    const aRej = a.verificationStatus === "rejected" ? 1 : 0;
    const bRej = b.verificationStatus === "rejected" ? 1 : 0;
    if (aRej !== bRej) return aRej - bRej;

    const uDiff = URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency];
    if (uDiff !== 0) return uDiff;

    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }

    const aActiveLinks = a.mergedReports.filter((r) => r.active).length;
    const bActiveLinks = b.mergedReports.filter((r) => r.active).length;
    if (bActiveLinks !== aActiveLinks) {
      return bActiveLinks - aActiveLinks;
    }

    return a.createdAt.localeCompare(b.createdAt);
  });
}

/**
 * Independent prioritization service applying documented deterministic safety
 * rules on top of model/rule extraction. Never downgrades urgency solely
 * because location is missing or certainty is Low.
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

  const verificationReasons = new Set<string>();
  if (extracted.location === null) {
    verificationReasons.add("Missing location evidence (location is null)");
  }
  if (extracted.certaintyBand === "Low" || extracted.certaintyBand === "Uncertain") {
    verificationReasons.add(`Extraction certainty is ${extracted.certaintyBand}`);
  }
  if (extracted.contradictions.length > 0) {
    verificationReasons.add(
      `Contradictory statements detected: ${extracted.contradictions.join("; ")}`,
    );
  }
  if (extracted.suspiciousIndicators.length > 0) {
    verificationReasons.add(
      `Suspicious indicators: ${extracted.suspiciousIndicators.join("; ")}`,
    );
  }
  if (options.injectionDetected) {
    verificationReasons.add("Prompt injection pattern neutralized in untrusted input");
  }
  if (extracted.needsHumanVerification) {
    verificationReasons.add("Extractor flagged ambiguous or incomplete evidence");
  }

  const lower = options.cleanText.toLowerCase();
  const hasSevereInjury = extracted.injuries.some((inj) =>
    /(?:head|bleeding|unconscious|electric|shock|respiratory|fracture)/i.test(inj),
  );
  const textWithoutGameNoise = lower.replace(/\bfree\s+fire\b/g, " ");
  const hasTrappedOrRisingWater =
    extracted.resourcesNeeded.includes("rescue_boat") ||
    /\b(?:trapped|drowning|collapsed|fire|live\s*wire|atke|phase|fanse|dubche)\b|फंसे|डूब|आग|আটকে|ভেঙে/i.test(
      textWithoutGameNoise,
    );
  const hasMedicalRequest =
    extracted.resourcesNeeded.includes("ambulance") ||
    extracted.resourcesNeeded.includes("medical_aid") ||
    extracted.injuries.length > 0;
  const hasReliefNeed = extracted.resourcesNeeded.some((r) =>
    [
      "drinking_water",
      "food_rations",
      "power_electrical_hazard",
      "debris_clearance",
      "shelter_tarpaulin",
    ].includes(r),
  );

  const isOnlyPrank =
    extracted.suspiciousIndicators.some((s) => /prank|spam|joke|non-emergency/i.test(s)) &&
    !hasSevereInjury &&
    !hasTrappedOrRisingWater &&
    !hasMedicalRequest;

  // Deterministic floor derived strictly from reported hazard evidence
  let finalUrgency: UrgencyLevel = modelProposedUrgency;
  const policyNotes: string[] = [];

  if (isOnlyPrank) {
    finalUrgency = "Low";
    policyNotes.push("Non-emergency/prank indicators present; held for operator dismissal.");
  } else if (hasSevereInjury || (hasMedicalRequest && hasTrappedOrRisingWater)) {
    finalUrgency = "Critical";
    if (modelProposedUrgency !== "Critical") {
      policyNotes.push(
        `Deterministic escalation from ${modelProposedUrgency} to Critical due to reported life-threatening trauma/entrapment.`,
      );
    }
  } else if (
    (hasTrappedOrRisingWater || hasMedicalRequest) &&
    URGENCY_RANK[finalUrgency] < URGENCY_RANK.High
  ) {
    finalUrgency = "High";
    policyNotes.push(
      `Deterministic floor raised ${modelProposedUrgency} to High due to active rescue/medical need.`,
    );
  } else if (hasReliefNeed && URGENCY_RANK[finalUrgency] < URGENCY_RANK.Medium) {
    finalUrgency = "Medium";
    policyNotes.push(
      `Deterministic floor raised ${modelProposedUrgency} to Medium for essential relief/infrastructure hazard.`,
    );
  }

  // Prompt injection may never force priority downward when real hazard signals exist
  if (
    options.injectionDetected &&
    URGENCY_RANK[finalUrgency] < URGENCY_RANK.High &&
    (hasSevereInjury || hasTrappedOrRisingWater || hasMedicalRequest)
  ) {
    finalUrgency = "High";
    policyNotes.push("Safety rule prevented prompt-injection urgency downgrade.");
  }

  const baseScores: Record<UrgencyLevel, number> = {
    Critical: 90,
    High: 72,
    Medium: 46,
    Low: 18,
  };
  let priorityScore = baseScores[finalUrgency];
  if (extracted.injuries.length > 0) priorityScore = Math.min(100, priorityScore + 5);
  if ((extracted.peopleCount ?? 0) >= 5) priorityScore = Math.min(100, priorityScore + 4);
  if (isOnlyPrank) priorityScore = Math.min(priorityScore, 22);

  const combinedReason = [modelReason, ...policyNotes].join(" ").trim();

  return {
    urgency: finalUrgency,
    modelProposedUrgency,
    priorityScore,
    reason: combinedReason,
    modelReason,
    ruleVersion: PRIORITY_RULE_VERSION,
    needsHumanVerification: verificationReasons.size > 0,
    verificationReasons: Array.from(verificationReasons),
  };
}
