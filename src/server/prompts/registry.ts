import {
  AUDITOR_PROMPT_VERSION,
  AUDITOR_SYSTEM_PROMPT,
} from "./auditor.js";
import {
  DEDUPER_PROMPT_VERSION,
  DEDUPER_SYSTEM_PROMPT,
} from "./deduper.js";
import {
  EXTRACTOR_PROMPT_VERSION,
  EXTRACTOR_SYSTEM_PROMPT,
} from "./extractor.js";
import {
  PLANNER_PROMPT_VERSION,
  PLANNER_SYSTEM_PROMPT,
} from "./planner.js";
import {
  PRIORITIZER_PROMPT_VERSION,
  PRIORITIZER_SYSTEM_PROMPT,
} from "./prioritizer.js";

export interface PromptSpecSummary {
  agent: "Extractor" | "Prioritizer" | "Deduper" | "Planner" | "Auditor";
  version: string;
  responsibility: string;
  guardrail: string;
  systemPromptPreview: string;
}

export const PROMPT_REGISTRY: PromptSpecSummary[] = [
  {
    agent: "Extractor",
    version: EXTRACTOR_PROMPT_VERSION,
    responsibility:
      "Schema-validated multilingual parsing (EN, HI, Romanized HI, BN, Romanized BN, mixed) with source excerpts and provenance.",
    guardrail: "Nonce-delimited untrusted data; unknown stays null (never 0).",
    systemPromptPreview: EXTRACTOR_SYSTEM_PROMPT,
  },
  {
    agent: "Prioritizer",
    version: PRIORITIZER_PROMPT_VERSION,
    responsibility:
      "Applies documented urgency rules separate from certainty and verification status.",
    guardrail: "Never lowers urgency merely because location is missing.",
    systemPromptPreview: PRIORITIZER_SYSTEM_PROMPT,
  },
  {
    agent: "Deduper",
    version: DEDUPER_PROMPT_VERSION,
    responsibility:
      "Identifies conservative duplicate candidates and exact location-corroborated clusters.",
    guardrail: "Never merges without matching location evidence or across material conflicts.",
    systemPromptPreview: DEDUPER_SYSTEM_PROMPT,
  },
  {
    agent: "Planner",
    version: PLANNER_PROMPT_VERSION,
    responsibility:
      "Suggests relevant team categories, supplies, and clarification questions grounded in reported facts.",
    guardrail: "Suggestion only — never auto-dispatches or invents stock/ETA.",
    systemPromptPreview: PLANNER_SYSTEM_PROMPT,
  },
  {
    agent: "Auditor",
    version: AUDITOR_PROMPT_VERSION,
    responsibility:
      "Validates evidence excerpts, unknown-value preservation, prompt-injection containment, and merge invariants.",
    guardrail: "Strips unverified claims back to null and locks human verification.",
    systemPromptPreview: AUDITOR_SYSTEM_PROMPT,
  },
];
