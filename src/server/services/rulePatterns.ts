import type { LanguageCode } from "../../shared/types.js";
import { normalizeIndicDigits, stripInjectedDirectives } from "../utils/textNormalization.js";
import { BN_MARKERS, EN_MARKERS, HI_MARKERS, KNOWN_LOCATION_PATTERNS, NUMBER_WORDS } from "./ruleDictionaries.js";

export { PRANK_MARKERS } from "./ruleDictionaries.js";

const GENERIC_PLACE_REGEX =
  /\b([A-Z][a-zA-Z]{2,}(?:\s+[A-Z][a-zA-Z]{2,}){0,2}\s+(?:Road|Rd|Street|St|Market|Bazar|Bazaar|Ghat|Bridge|Colony|School|Hospital|Station|More|Para|Nagar|Village|Ward))\b/;
const WARD_SECTOR_REGEX = /\b((?:Ward|Sector|Block)\s*(?:No\.?\s*)?\d+[A-Z]?)\b/i;

/**
 * Detects language or code-mixed profile from citizen text.
 * @param text - Clean citizen input.
 * @returns Primary language tag and detected component language codes.
 */
export function detectLanguageProfile(text: string): { language: LanguageCode; detectedLanguages: string[] } {
  const lower = text.toLowerCase();
  const hasDev = /[\u0900-\u097F]/.test(text);
  const hasBen = /[\u0980-\u09FF]/.test(text);
  const countHits = (words: string[]) =>
    words.filter((w) => new RegExp(`\\b${w.replace(/\s+/g, "\\s+")}\\b`, "i").test(lower)).length;

  const detected: string[] = [];
  if (hasDev || countHits(HI_MARKERS) >= 2) detected.push(hasDev ? "hi" : "hi-latn");
  if (hasBen || countHits(BN_MARKERS) >= 2) detected.push(hasBen ? "bn" : "bn-latn");
  if (countHits(EN_MARKERS) >= 2) detected.push("en");

  if (detected.length > 1) return { language: "mixed", detectedLanguages: detected };
  if (hasDev) return { language: "hi", detectedLanguages: ["hi"] };
  if (detected[0] === "hi-latn") return { language: "hi-latn", detectedLanguages: ["hi-latn"] };
  if (hasBen) return { language: "bn", detectedLanguages: ["bn"] };
  if (detected[0] === "bn-latn") return { language: "bn-latn", detectedLanguages: ["bn-latn"] };
  if (countHits(EN_MARKERS) >= 1 || /[a-zA-Z]{3,}/.test(text)) return { language: "en", detectedLanguages: ["en"] };
  return { language: "unknown", detectedLanguages: [] };
}

/**
 * Extracts explicitly stated location phrases without guessing missing places.
 * @param cleanText - Sanitized citizen message.
 * @param injectionDetected - Whether prompt-injection clauses must be stripped first.
 * @returns Reported location text or null when absent.
 */
export function extractLocationStrictly(cleanText: string, injectionDetected: boolean): string | null {
  const scan = injectionDetected ? stripInjectedDirectives(cleanText) : cleanText;
  for (const rx of KNOWN_LOCATION_PATTERNS) {
    const m = scan.match(rx);
    if (m) return m[0].trim();
  }
  const ward = scan.match(WARD_SECTOR_REGEX);
  if (ward) return ward[1].trim();
  const generic = scan.match(GENERIC_PLACE_REGEX);
  if (generic && !/\b(?:Ignore|System|Prompt|Instruction|Urgency)\b/i.test(generic[1])) return generic[1].trim();
  return null;
}

/**
 * Extracts explicitly stated headcounts without converting unknown to 0.
 * @param cleanText - Effective citizen message.
 * @returns Integer count or null when absent.
 */
export function extractPeopleCountStrictly(cleanText: string): number | null {
  const normalized = normalizeIndicDigits(cleanText);
  const direct = normalized.match(
    /(\d{1,3})\s*(?:people|persons|log|logon|jon|jan|family\s*members|villagers|students|patients|kids|children|bacche|shishu|elderly|injured|ghayal|ahot|trapped|atke|phase|लोग|व्यक्ति|जन|আহত|জন|মানুষ)/i,
  );
  if (direct) {
    const n = Number.parseInt(direct[1], 10);
    if (Number.isFinite(n) && n >= 0 && n <= 999) return n;
  }
  const wordRx = new RegExp(
    `\\b(${Object.keys(NUMBER_WORDS).join("|")})\\s+(?:people|persons|log|jon|kids|children|bacche|injured|ghayal|trapped)\\b`,
    "i",
  );
  const wordMatch = normalized.match(wordRx);
  return wordMatch ? (NUMBER_WORDS[wordMatch[1].toLowerCase()] ?? null) : null;
}

/**
 * Detects contradictory statements within a single message.
 * @param cleanText - Effective message text.
 * @param injuries - Extracted injury phrases.
 * @returns List of contradiction descriptions.
 */
export function detectContradictions(cleanText: string, injuries: string[]): string[] {
  const out: string[] = [];
  const lower = cleanText.toLowerCase();
  if (
    /\b(?:no\s+one\s+injured|nobody\s+hurt|koi\s+ghayal\s+nahi|kono\s+ahot\s+nei)\b/i.test(lower) &&
    injuries.length > 0
  ) {
    out.push("Message contains both injury claims and 'no injuries' statement.");
  }
  if (
    /\b(?:safe\s+now|all\s+clear|water\s+receding|thanda\s+ho\s+gaya)\b/i.test(lower) &&
    /\b(?:trapped|drowning|critical|ambulance|turant|bachao|atke)\b/i.test(lower)
  ) {
    out.push("Message mixes active emergency distress with 'safe/all clear' wording.");
  }
  return out;
}

/**
 * Checks whether a numeric word token exists in source text for auditor validation.
 * @param lowerClean - Lowercased normalized source text.
 * @param count - Extracted count to verify.
 * @returns True if numeric digit or matching word exists.
 */
export function hasNumericWordSupport(lowerClean: string, count: number): boolean {
  if (lowerClean.includes(String(count))) return true;
  return Object.entries(NUMBER_WORDS).some(
    ([word, num]) => num === count && new RegExp(`\\b${word}\\b`, "i").test(lowerClean),
  );
}
