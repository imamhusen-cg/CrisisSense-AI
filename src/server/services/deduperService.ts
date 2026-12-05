import type { DeduperOutput } from "../../shared/schemas.js";
import type { IncidentRecord, UrgencyLevel } from "../../shared/types.js";
import { normalizeLocationKey } from "../repositories/gazetteerRepository.js";

/**
 * Evaluates conservative duplicate matching across active incidents.
 * Never merges when location evidence is missing on either side or when material conflicts exist.
 * @param incomingLocation - Extracted location string or null.
 * @param incomingResources - Extracted normalized resource tags.
 * @param existingIncidents - Active incidents to compare against.
 * @param incomingUrgency - Incoming evaluated urgency tier.
 * @param incomingContradictions - Incoming contradiction flags.
 * @returns DeduperOutput with auto-merge decision or pending human-review candidates.
 */
export function evaluateConservativeDeduplication(
  incomingLocation: string | null,
  incomingResources: string[],
  existingIncidents: IncidentRecord[],
  incomingUrgency?: UrgencyLevel,
  incomingContradictions: string[] = [],
): DeduperOutput {
  const incomingNorm = normalizeLocationKey(incomingLocation);
  if (!incomingLocation || !incomingNorm) {
    return {
      shouldAutoMerge: false,
      candidateMatches: [],
      targetIncidentId: null,
      locationMatchNormalized: null,
      reason: "Blocked merge: incoming report lacks location evidence.",
    };
  }

  const candidates: DeduperOutput["candidateMatches"] = [];

  for (const existing of existingIncidents) {
    if (existing.verificationStatus === "rejected") continue;
    if (!existing.location || !existing.normalizedLocation) continue;
    if (existing.normalizedLocation !== incomingNorm) continue;

    const conflictFlags: string[] = [];
    if (incomingContradictions.length > 0 || existing.contradictions.length > 0) {
      conflictFlags.push("Contradictory report facts present");
    }
    const severityMismatch =
      existing.urgency === "Critical" &&
      existing.injuries.length > 0 &&
      (incomingUrgency === "Medium" || incomingUrgency === "Low");
    if (severityMismatch) {
      conflictFlags.push("Distinct hazard severity (Critical trauma vs routine request)");
    }

    const resourceOverlap =
      incomingResources.length === 0 ||
      existing.resourcesNeeded.length === 0 ||
      incomingResources.some((r) => existing.resourcesNeeded.includes(r));

    if (resourceOverlap && conflictFlags.length === 0) {
      return {
        shouldAutoMerge: true,
        candidateMatches: [
          {
            targetIncidentId: existing.id,
            locationMatched: true,
            similarityNote: `Matched normalized location '${incomingNorm}' and compatible hazard needs.`,
            conflictFlags: [],
          },
        ],
        targetIncidentId: existing.id,
        locationMatchNormalized: incomingNorm,
        reason: `Corroborated location key '${incomingNorm}' and compatible emergency needs with incident ${existing.id}.`,
      };
    }

    candidates.push({
      targetIncidentId: existing.id,
      locationMatched: true,
      similarityNote: `Same location key '${incomingNorm}' with differing hazard profile; held for operator review.`,
      conflictFlags:
        conflictFlags.length > 0
          ? conflictFlags
          : ["Different resource/hazard profile — human review required before merge"],
    });
  }

  return {
    shouldAutoMerge: false,
    candidateMatches: candidates,
    targetIncidentId: null,
    locationMatchNormalized: incomingNorm,
    reason:
      candidates.length > 0
        ? `Found ${candidates.length} same-location candidate(s) with non-identical profiles; kept separate.`
        : "No matching active incident at the same location.",
  };
}
