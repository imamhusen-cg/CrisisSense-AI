export interface PiiMaskResult {
  maskedText: string;
  piiMaskCount: number;
  piiTypesMasked: string[];
}

const PHONE_REGEX =
  /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b|\b0[1-9]\d{2,4}[\s-]?\d{6,8}\b/g;
const LABELED_SHORT_PHONE_REGEX =
  /\b(?:call|ph|phone|mob|mobile|whatsapp|contact|no\.?)\s*[:=-]?\s*\d{7,12}\b/gi;
const AADHAAR_REGEX = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b|\b\d{12}\b/g;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const SELF_NAME_REGEX =
  /\b(my name is|i am|mera naam|amar naam|naam)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)(?=\s*(?:,|hai|ache|from|at|near|calling|\.|$))/gi;

/**
 * Redacts personal identifiers (phone numbers, Aadhaar/12-digit IDs, emails,
 * and explicit self-introduced names) while preserving geographic landmarks
 * required for emergency response.
 */
export function maskPii(input: string): PiiMaskResult {
  let maskedText = input;
  let piiMaskCount = 0;
  const types = new Set<string>();

  const replaceWithTag = (
    regex: RegExp,
    tag: string,
    typeLabel: string,
    replacer?: (...args: string[]) => string,
  ) => {
    maskedText = maskedText.replace(regex, (...matchArgs) => {
      piiMaskCount += 1;
      types.add(typeLabel);
      if (replacer) {
        return replacer(...(matchArgs as string[]));
      }
      return tag;
    });
  };

  replaceWithTag(EMAIL_REGEX, "[EMAIL_REDACTED]", "email");
  replaceWithTag(AADHAAR_REGEX, "[ID_REDACTED]", "national_id");
  replaceWithTag(PHONE_REGEX, "[PHONE_REDACTED]", "phone");
  replaceWithTag(
    LABELED_SHORT_PHONE_REGEX,
    "[PHONE_REDACTED]",
    "phone",
    (full) => {
      const prefixMatch = full.match(
        /^(?:call|ph|phone|mob|mobile|whatsapp|contact|no\.?)\s*[:=-]?\s*/i,
      );
      return `${prefixMatch ? prefixMatch[0] : ""}[PHONE_REDACTED]`;
    },
  );
  replaceWithTag(
    SELF_NAME_REGEX,
    "[NAME_REDACTED]",
    "personal_name",
    (_full, intro) => `${intro} [NAME_REDACTED]`,
  );

  return {
    maskedText,
    piiMaskCount,
    piiTypesMasked: Array.from(types),
  };
}
