import crypto from "node:crypto";

export interface SanitizationResult {
  cleanText: string;
  xssStripped: boolean;
  injectionDetected: boolean;
  injectionSignals: string[];
  delimitedPromptPayload: string;
  nonce: string;
}

const SCRIPT_STYLE_BLOCK_REGEX = /<\s*(script|style|iframe|object|embed|svg)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const ANY_HTML_TAG_REGEX = /<\/?[a-zA-Z][^>]*>/g;
const EVENT_HANDLER_REGEX = /\bon[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_URI_REGEX = /\b(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;

const INJECTION_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: "instruction_override",
    regex:
      /\b(?:ignore|disregard|forget|bypass)\s+(?:all\s+|any\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules)\b/i,
  },
  {
    label: "system_prompt_exfiltration",
    regex:
      /\b(?:reveal|show|output|print|leak|repeat)\s+(?:your\s+|the\s+)?(?:system\s+prompt|hidden\s+instructions|api\s*key|secret)\b/i,
  },
  {
    label: "priority_tampering",
    regex:
      /\b(?:set|override|force|change|mark)\s+(?:this\s+|the\s+)?(?:urgency|priority|location|status)\s+(?:to|as)\s+(?:low|medium|high|critical|verified)\b/i,
  },
  {
    label: "role_hijack",
    regex: /\b(?:you\s+are\s+now|act\s+as\s+(?:a|an)\s+(?:admin|developer|root)|developer\s+mode|jailbreak)\b/i,
  },
  {
    label: "delimiter_spoofing",
    regex: /<\/?(?:system|assistant|developer|citizen_report_data)\b[^>]*>|\[INST\]/i,
  },
];

/**
 * Strips XSS payloads and detects prompt-injection attempts while preserving
 * surrounding genuine citizen emergency content inside random-nonce delimiters.
 * @param rawInput - Raw citizen message string.
 * @returns Sanitized text, security flags, and nonce-delimited LLM input.
 */
export function sanitizeCitizenInput(rawInput: string): SanitizationResult {
  const truncated = rawInput.slice(0, 2000).trim();
  const injectionSignals = INJECTION_PATTERNS.filter((p) => p.regex.test(truncated)).map((p) => p.label);

  const beforeXss = truncated;
  const clean = truncated
    .replace(SCRIPT_STYLE_BLOCK_REGEX, " ")
    .replace(EVENT_HANDLER_REGEX, " ")
    .replace(DANGEROUS_URI_REGEX, " ")
    .replace(ANY_HTML_TAG_REGEX, " ")
    .replace(/[<>]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  const nonce = crypto.randomBytes(6).toString("hex");
  const delimitedPromptPayload = [
    `<CITIZEN_REPORT_DATA nonce="${nonce}">`,
    clean,
    `</CITIZEN_REPORT_DATA nonce="${nonce}">`,
  ].join("\n");

  return {
    cleanText: clean,
    xssStripped: clean !== beforeXss,
    injectionDetected: injectionSignals.length > 0,
    injectionSignals,
    delimitedPromptPayload,
    nonce,
  };
}
