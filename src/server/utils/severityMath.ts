import type { UrgencyLevel } from "../../shared/types.js";

const BASE_SCORE_BY_URGENCY: Record<UrgencyLevel, number> = {
  Critical: 86,
  High: 68,
  Medium: 44,
  Low: 16,
};

export interface SeverityMathInput {
  urgency: UrgencyLevel;
  injuryCount: number;
  peopleCount: number | null;
  corroboratedCount: number;
  ageMinutes?: number;
  isPrankOnly?: boolean;
}

/**
 * Computes logarithmic crowd-risk escalation so large stranded groups scale smoothly
 * without saturating prematurely: delta = min(8, round(3.2 * ln(1 + N))).
 * @param peopleCount - Reported headcount or null when unknown.
 * @returns Bounded crowd-risk priority bonus in [0, 8].
 */
export function computeCrowdRiskBonus(peopleCount: number | null): number {
  if (peopleCount === null || peopleCount <= 0) {
    return 0;
  }
  return Math.min(8, Math.round(3.2 * Math.log(1 + peopleCount)));
}

/**
 * Computes diminishing-returns corroboration boost across verified duplicate reports:
 * delta = min(6, round(2.5 * ln(C))).
 * @param corroboratedCount - Active linked reports count (>= 1).
 * @returns Bounded corroboration bonus in [0, 6].
 */
export function computeCorroborationBonus(corroboratedCount: number): number {
  if (corroboratedCount <= 1) {
    return 0;
  }
  return Math.min(6, Math.round(2.5 * Math.log(corroboratedCount)));
}

/**
 * Computes calibrated piecewise-nonlinear priority score on [0, 100].
 * Combines tier baseline, trauma penalty, logarithmic crowd risk, corroboration
 * scaling, and bounded anti-starvation waiting time escalation.
 * @param input - Extracted severity parameters.
 * @returns Integer priority score clamped to [0, 100].
 */
export function computeCalibratedPriorityScore(input: SeverityMathInput): number {
  if (input.isPrankOnly) {
    return 18;
  }
  const base = BASE_SCORE_BY_URGENCY[input.urgency];
  const traumaBonus = input.injuryCount > 0 ? Math.min(6, 3 + input.injuryCount) : 0;
  const crowdBonus = computeCrowdRiskBonus(input.peopleCount);
  const corrBonus = computeCorroborationBonus(input.corroboratedCount);
  const ageBonus = input.ageMinutes && input.ageMinutes > 0 ? Math.min(5, Math.floor(input.ageMinutes / 15)) : 0;

  return Math.max(0, Math.min(100, base + traumaBonus + crowdBonus + corrBonus + ageBonus));
}
