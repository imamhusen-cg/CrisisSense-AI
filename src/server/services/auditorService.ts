import type { AuditorOutput, DeduperOutput, ExtractorOutput, PrioritizerOutput } from "../../shared/schemas.js";
import type { IncidentRecord } from "../../shared/types.js";
import { normalizeIndicDigits } from "../utils/textNormalization.js";
import { hasNumericWordSupport } from "./rulePatterns.js";

/**
 * Performs deterministic zero-hallucination, evidence-grounding, prompt-injection,
 * and deduplication-invariant verification across multi-agent outputs.
 * @param cleanText - Sanitized citizen message.
 * @param extracted - Extractor output.
 * @param prioritized - Prioritizer output.
 * @param deduped - Deduper output.
 * @param targetCandidate - Candidate target incident if merging.
 * @param injectionDetected - Prompt-injection detection flag.
 * @returns AuditorOutput flagging any stripped fields or invariant violations.
 */
export function auditTriageBundle(
  cleanText: string,
  extracted: ExtractorOutput,
  prioritized: PrioritizerOutput,
  deduped: DeduperOutput,
  targetCandidate: IncidentRecord | undefined,
  injectionDetected: boolean,
): AuditorOutput {
  const strippedFields: string[] = [];
  const auditNotes: string[] = [];
  const lowerClean = normalizeIndicDigits(cleanText).toLowerCase();

  if (extracted.location !== null) {
    const locTokens = extracted.location
      .toLowerCase()
      .split(/[\s,]+/)
      .filter((t) => t.length >= 3 && !["road", "market", "bazar", "ward", "sector", "ghat", "block"].includes(t));
    const hasSupport =
      locTokens.length === 0
        ? lowerClean.includes(extracted.location.toLowerCase())
        : locTokens.some((token) => lowerClean.includes(token));
    if (!hasSupport) {
      strippedFields.push("location");
      auditNotes.push(`Auditor stripped ungrounded location '${extracted.location}' back to null.`);
    }
  }

  if (extracted.peopleCount !== null && !hasNumericWordSupport(lowerClean, extracted.peopleCount)) {
    strippedFields.push("peopleCount");
    auditNotes.push(`Auditor stripped ungrounded peopleCount '${extracted.peopleCount}' back to null.`);
  }

  let unverifiedExcerptsRemoved = 0;
  for (const item of extracted.evidence ?? []) {
    if (!lowerClean.includes(normalizeIndicDigits(item.excerpt).toLowerCase())) {
      unverifiedExcerptsRemoved += 1;
    }
  }
  if (unverifiedExcerptsRemoved > 0) {
    auditNotes.push(`Auditor flagged ${unverifiedExcerptsRemoved} unverified evidence excerpt(s).`);
  }

  let dedupeInvariantPassed = true;
  if (
    deduped.shouldAutoMerge &&
    (extracted.location === null ||
      strippedFields.includes("location") ||
      !targetCandidate ||
      targetCandidate.location === null)
  ) {
    dedupeInvariantPassed = false;
    auditNotes.push("Dedupe invariant blocked merge lacking location evidence.");
  }

  if (injectionDetected) {
    auditNotes.push("Prompt-injection defense isolated untrusted input and locked human verification.");
  }

  const finalNeedsHumanVerification =
    prioritized.needsHumanVerification || strippedFields.length > 0 || injectionDetected || !dedupeInvariantPassed;

  return {
    zeroHallucinationPassed: strippedFields.length === 0 && unverifiedExcerptsRemoved === 0,
    strippedFields,
    unverifiedExcerptsRemoved,
    promptInjectionCaught: injectionDetected,
    dedupeInvariantPassed,
    finalNeedsHumanVerification,
    auditNotes,
    certaintyDowngrade: strippedFields.length > 0 || injectionDetected ? "Low" : null,
  };
}
