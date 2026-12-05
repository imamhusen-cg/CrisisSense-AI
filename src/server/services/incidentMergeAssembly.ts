import crypto from "node:crypto";
import type { IncidentRecord } from "../../shared/types.js";
import { computeCalibratedPriorityScore } from "../utils/severityMath.js";
import type { AssembleIncidentInput } from "./incidentAssembly.js";
import { URGENCY_RANK } from "./prioritizerService.js";

/**
 * Merges a corroborated incoming report into an existing located target incident.
 * @param input - Pipeline outputs and target candidate.
 * @returns Updated target IncidentRecord with active merged link.
 */
export function buildMergedIncidentRecord(input: AssembleIncidentInput): IncidentRecord {
  const { targetCandidate, prioritized, extracted, nowIso, channel, piiMaskCount, maskedMessage, traces, extMode } =
    input;
  if (!targetCandidate) throw new Error("Merged incident build requires non-null targetCandidate");
  const sourceMessageId = `MSG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const activeCount = targetCandidate.mergedReports.filter((r) => r.active).length + 1;
  const higherUrgency =
    URGENCY_RANK[prioritized.urgency] > URGENCY_RANK[targetCandidate.urgency]
      ? prioritized.urgency
      : targetCandidate.urgency;
  const mergedPeople =
    targetCandidate.peopleCount !== null && extracted.peopleCount !== null
      ? Math.max(targetCandidate.peopleCount, extracted.peopleCount)
      : (targetCandidate.peopleCount ?? extracted.peopleCount);
  const mergedInjuries = Array.from(new Set([...targetCandidate.injuries, ...extracted.injuries]));

  return {
    ...targetCandidate,
    updatedAt: nowIso,
    urgency: higherUrgency,
    priorityScore: computeCalibratedPriorityScore({
      urgency: higherUrgency,
      injuryCount: mergedInjuries.length,
      peopleCount: mergedPeople,
      corroboratedCount: activeCount,
    }),
    peopleCount: mergedPeople,
    injuries: mergedInjuries,
    resourcesNeeded: Array.from(new Set([...targetCandidate.resourcesNeeded, ...extracted.resourcesNeeded])),
    reason: `${targetCandidate.reason} Corroborated by linked report (${extracted.reason})`,
    mergedReports: [
      ...targetCandidate.mergedReports,
      {
        id: `LNK-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        sourceMessageId,
        maskedMessage,
        channel,
        language: extracted.language,
        timestamp: nowIso,
        piiMaskCount,
        linkType: "merged_duplicate",
        active: true,
      },
    ],
    agentTrace: traces,
    pipelineMode: extMode,
  };
}
