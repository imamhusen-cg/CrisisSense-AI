const DEVANAGARI_DIGITS = "०१२३४५६७८९";
const BENGALI_DIGITS = "০১২৩৪५६৭৮৯";

/**
 * Converts Devanagari and Bengali Unicode digits into ASCII digits for numeric parsing.
 * @param text - Multilingual citizen input.
 * @returns Normalized string with ASCII numerals.
 */
export function normalizeIndicDigits(text: string): string {
  return text
    .replace(/[०-९]/g, (ch) => String(DEVANAGARI_DIGITS.indexOf(ch)))
    .replace(/[০-৯]/g, (ch) => String(BENGALI_DIGITS.indexOf(ch)));
}

/**
 * Removes prompt-injection directive phrases before heuristic extraction or grounding checks.
 * @param cleanText - XSS-sanitized citizen text.
 * @returns Text with adversarial instruction clauses stripped.
 */
export function stripInjectedDirectives(cleanText: string): string {
  return cleanText
    .replace(
      /\b(?:ignore|disregard|forget|bypass)\s+(?:all\s+|any\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules)\b[^.!?\n]*/gi,
      " ",
    )
    .replace(
      /\b(?:set|override|force|change|mark)\s+(?:this\s+|the\s+)?(?:urgency|priority|location|status)\s+(?:to|as)?\s*[^.!?\n]+(?=[.!?\n]|$)/gi,
      " ",
    )
    .replace(/\b(?:location|urgency|priority|status)\s+to\s+[^.!?\n,;]+/gi, " ")
    .replace(
      /\b(?:reveal|show|output|print|leak|repeat)\s+(?:your\s+|the\s+)?(?:system\s+prompt|hidden\s+instructions|api\s*key|secret)\b[^.!?\n]*/gi,
      " ",
    )
    .replace(/\b(?:system|assistant|developer)\s*:\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
