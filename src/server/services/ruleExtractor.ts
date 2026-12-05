import { type ExtractorOutput, SCHEMA_VERSION } from "../../shared/schemas.js";
import type { CertaintyBand, EvidenceItem, UrgencyLevel } from "../../shared/types.js";
import { normalizeIndicDigits, stripInjectedDirectives } from "../utils/textNormalization.js";
import { extractInjuries, extractResources } from "./ruleEvidenceHelper.js";
import {
  detectContradictions,
  detectLanguageProfile,
  extractLocationStrictly,
  extractPeopleCountStrictly,
  PRANK_MARKERS,
} from "./rulePatterns.js";

/**
 * Deterministic multilingual rule-based extractor used in Demo Mode when live Gemini is inactive.
 * Preserves null for unknown locations/counts and quotes exact verified excerpts.
 * @param cleanText - XSS-sanitized citizen message.
 * @param injectionDetected - Flag from prompt-injection pre-scanner.
 * @returns Schema-validated ExtractorOutput v2.0.0.
 */
export function extractWithDeterministicRules(cleanText: string, injectionDetected: boolean): ExtractorOutput {
  const { language, detectedLanguages } = detectLanguageProfile(cleanText);
  const effectiveText = injectionDetected ? stripInjectedDirectives(cleanText) : cleanText;
  const lower = normalizeIndicDigits(effectiveText).toLowerCase();
  const isPrank = PRANK_MARKERS.some((rx) => rx.test(effectiveText));
  const tooVague = effectiveText.replace(/[^\p{L}\p{M}\p{N}]/gu, "").length < 8;

  const location = extractLocationStrictly(cleanText, injectionDetected);
  const peopleCount = extractPeopleCountStrictly(effectiveText);
  const evidence: EvidenceItem[] = [];
  if (location) evidence.push({ field: "location", excerpt: location, verifiedInSource: true, provenance: "reported" });

  const { injuries, negated } = extractInjuries(effectiveText, lower, evidence);
  const { resourcesNeeded, resourceDetails } = extractResources(
    effectiveText,
    cleanText,
    lower,
    injuries,
    isPrank,
    tooVague,
  );
  const contradictions = detectContradictions(effectiveText, injuries);

  const hasLifeThreat =
    injuries.some((i) =>
      ["head injury", "active bleeding", "unconscious person", "electric shock", "respiratory distress"].includes(i),
    ) ||
    /\b(?:drowning|dubche|dube\s*jachhe|collapsed|collapsing|pregnant|delivery|heart\s*attack|fire|aag|agun|live\s*wire)\b|डूब|ভেঙে|आग|আগুন|🔥/i.test(
      lower.replace(/\bfree\s+fire\b/g, " "),
    ) ||
    /🔥/.test(cleanText);
  const hasUrgentStranded =
    /\b(?:trapped|atke|phase|fanse|chhat|chhad|chad|roof|rising\s*water|paani\s*badh|jol\s*bhore|jol\s*barche|upche\s*porche|rescue\s*boat|stranded|bipad|bachao|ambulance|elderly|buzurg|briddho|infant|baby|baccha|shishu)\b|फंसे|बचाओ|বাঁচাও|আটকে|🆘/i.test(
      lower,
    ) || /🆘/.test(cleanText);
  const hasMedium =
    /\b(?:water|paani|jol|food|khabar|khana|power|bijli|tree|ped|shelter|tripal|blackout)\b|पानी|জল|खाना|খাবার|पेड़/i.test(
      lower,
    );

  const suspiciousIndicators: string[] = [];
  if (injectionDetected) suspiciousIndicators.push("Prompt injection pattern detected");
  if (isPrank) suspiciousIndicators.push("Contains prank/non-emergency keywords");
  if (tooVague) suspiciousIndicators.push("Message too brief for reliable triage");

  const missingInformation: string[] = [];
  if (location === null) missingInformation.push("location");
  if (peopleCount === null) missingInformation.push("peopleCount");
  if (injuries.length === 0 && !negated && (hasUrgentStranded || hasLifeThreat))
    missingInformation.push("injuryStatus");

  let urgency: UrgencyLevel = "Low";
  let certaintyBand: CertaintyBand = "Moderate";
  let reason = "Ambiguous citizen message requiring operator clarification.";

  if (isPrank) {
    certaintyBand = "Low";
    reason = "Flagged as potential prank/non-emergency phrasing; awaiting operator confirmation before dismissal.";
  } else if (tooVague) {
    certaintyBand = "Uncertain";
    reason = injectionDetected
      ? "Message contains instruction-override text with insufficient emergency details; held for operator review."
      : "Brief or ambiguous distress signal lacking hazard and location context.";
  } else if (hasLifeThreat || (injuries.length > 0 && hasUrgentStranded)) {
    urgency = "Critical";
    certaintyBand = location && !injectionDetected ? "High" : "Moderate";
    reason = `Immediate life-safety threat (${injuries.join(", ") || "critical hazard"})${location ? ` reported at ${location}` : " with missing location"}.`;
  } else if (hasUrgentStranded || injuries.length > 0) {
    urgency = "High";
    certaintyBand = location && !injectionDetected ? "High" : "Moderate";
    reason = `Urgent rescue/medical need${peopleCount ? ` for ${peopleCount} people` : ""}${location ? ` near ${location}` : " (location not stated)"}.`;
  } else if (hasMedium) {
    urgency = "Medium";
    certaintyBand = location ? "Moderate" : "Low";
    reason = `Essential relief/infrastructure need (${resourcesNeeded.join(", ")})${location ? ` at ${location}` : " without stated location"}.`;
  } else {
    certaintyBand = "Uncertain";
    suspiciousIndicators.push("No clear emergency hazard keywords identified");
  }

  if (contradictions.length > 0 || injectionDetected) certaintyBand = "Low";

  return {
    schemaVersion: SCHEMA_VERSION,
    language,
    detectedLanguages,
    location,
    peopleCount,
    injuries,
    resourcesNeeded,
    resourceDetails,
    urgency,
    certaintyBand,
    confidenceLimitationNote: "Qualitative certainty reflects textual clarity only — not a calibrated probability.",
    reason,
    missingInformation,
    contradictions,
    suspiciousIndicators,
    needsHumanVerification:
      location === null ||
      certaintyBand === "Low" ||
      certaintyBand === "Uncertain" ||
      contradictions.length > 0 ||
      suspiciousIndicators.length > 0,
    evidence,
  };
}
