export interface PiiMaskResult {
  maskedText: string;
  piiMaskCount: number;
  piiTypesMasked: string[];
}

const PHONE_REGEX = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b|\b0[1-9]\d{2,4}[\s-]?\d{6,8}\b/g;
const LABELED_SHORT_PHONE_REGEX = /\b(?:call|ph|phone|mob|mobile|whatsapp|contact|no\.?)\s*[:=-]?\s*\d{7,12}\b/gi;
const AADHAAR_REGEX = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b|\b\d{12}\b/g;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const SELF_NAME_REGEX =
  /\b(my name is|i am|mera naam|amar naam|naam)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)(?=\s*(?:,|hai|ache|from|at|near|calling|\.|$))/gi;

/**
 * Redacts personal identifiers (Indian phones, Aadhaar IDs, emails, self-introduced
 * names) while preserving geographic landmarks needed for rescue operations.
 * @param input - Untrusted or sanitized citizen message text.
 * @returns Masked text, redaction count, and distinct redacted categories.
 */
export function maskPii(input: string): PiiMaskResult {
  let maskedText = input;
  let piiMaskCount = 0;
  const types = new Set<string>();

  const applyMask = (regex: RegExp, replacement: string | ((...args: string[]) => string), typeLabel: string): void => {
    maskedText = maskedText.replace(regex, (...args) => {
      piiMaskCount += 1;
      types.add(typeLabel);
      return typeof replacement === "function" ? replacement(...(args as string[])) : replacement;
    });
  };

  applyMask(EMAIL_REGEX, "[EMAIL_REDACTED]", "email");
  applyMask(AADHAAR_REGEX, "[ID_REDACTED]", "national_id");
  applyMask(PHONE_REGEX, "[PHONE_REDACTED]", "phone");
  applyMask(
    LABELED_SHORT_PHONE_REGEX,
    (full) => {
      const prefix = full.match(/^(?:call|ph|phone|mob|mobile|whatsapp|contact|no\.?)\s*[:=-]?\s*/i);
      return `${prefix ? prefix[0] : ""}[PHONE_REDACTED]`;
    },
    "phone",
  );
  applyMask(SELF_NAME_REGEX, (_full, intro) => `${intro} [NAME_REDACTED]`, "personal_name");

  return { maskedText, piiMaskCount, piiTypesMasked: Array.from(types) };
}

/**
 * Redacts secret tokens, API keys, bearer headers, and DB connection strings from logs.
 * @param rawLogMessage - Raw internal log or error message.
 * @returns Sanitized string safe for persistent error logs.
 */
export function redactSecretsForLog(rawLogMessage: string): string {
  return rawLogMessage
    .replace(/(?:AIza|AQ\.[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9_-]{8,})[^\s"']*/gi, "[REDACTED_KEY]")
    .replace(/(?:postgres(?:ql)?:\/\/|Bearer\s+)[^\s"']+/gi, "[REDACTED_CREDENTIAL]")
    .slice(0, 220);
}
