import crypto from "node:crypto";

export interface SanitizationResult {
  cleanText: string;
  xssStripped: boolean;
  injectionDetected: boolean;
  injectionSignals: string[];
  delimitedPromptPayload: string;
  nonce: string;
}

const SCRIPT_STYLE_BLOCK_REGEX =
  /<\s*(script|style|iframe|object|embed|svg)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const ANY_HTML_TAG_REGEX = /<\/?[a-zA-Z][^>]*>/g;
const EVENT_HANDLER_REGEX = /\bon[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_URI_REGEX = /\b(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;

interface InjectionPattern {
  label: string;
  regex: RegExp;
}

const INJECTION_PATTERNS: InjectionPattern[] = [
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
    regex:
      /\b(?:you\s+are\s+now|act\s+as\s+(?:a|an)\s+(?:admin|developer|root)|developer\s+mode|jailbreak)\b/i,
  },
  {
    label: "delimiter_spoofing",
    regex: /<\/?(?:system|assistant|developer|citizen_report_data)\b[^>]*>|\[INST\]/i,
  },
];

/**
 * Strips XSS payloads and tags prompt-injection attempts without silently
 * discarding genuine surrounding emergency text when both appear together.
 */
export function sanitizeCitizenInput(rawInput: string): SanitizationResult {
  const truncated = rawInput.slice(0, 2000).trim();
  const injectionSignals: string[] = [];

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.regex.test(truncated)) {
      injectionSignals.push(pattern.label);
    }
  }

  let clean = truncated;
  const beforeXss = clean;
  clean = clean.replace(SCRIPT_STYLE_BLOCK_REGEX, " ");
  clean = clean.replace(EVENT_HANDLER_REGEX, " ");
  clean = clean.replace(DANGEROUS_URI_REGEX, " ");
  clean = clean.replace(ANY_HTML_TAG_REGEX, " ");
  // Neutralize any stray angle brackets so XML boundary tags cannot be forged.
  clean = clean.replace(/[<>]/g, "");
  clean = clean.replace(/\s{2,}/g, " ").trim();

  const xssStripped = clean !== beforeXss;
  const nonce = crypto.randomBytes(6).toString("hex");
  const delimitedPromptPayload = [
    `<CITIZEN_REPORT_DATA nonce="${nonce}">`,
    clean,
    `</CITIZEN_REPORT_DATA nonce="${nonce}">`,
  ].join("\n");

  return {
    cleanText: clean,
    xssStripped,
    injectionDetected: injectionSignals.length > 0,
    injectionSignals,
    delimitedPromptPayload,
    nonce,
  };
}
