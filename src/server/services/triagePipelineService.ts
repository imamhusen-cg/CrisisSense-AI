import { type ExtractorOutput, ExtractorOutputSchema, type PrioritizerOutput } from "../../shared/schemas.js";
import type { PipelineMode } from "../../shared/types.js";
import { buildExtractorUserPrompt, EXTRACTOR_SYSTEM_PROMPT } from "../prompts/extractor.js";
import { callGeminiStructured, isGeminiConfigured } from "../repositories/geminiRepository.js";
import { maskPii } from "../utils/piiMasker.js";
import { sanitizeCitizenInput } from "../utils/sanitizer.js";
import { EXTRACTOR_JSON_SCHEMA } from "./geminiSchemas.js";
import {
  makeFailureOutcome,
  normalizeNullLocation,
  type TriageOptions,
  type TriageOutcome,
} from "./pipelineContracts.js";
import { finalizeTriageOutcome } from "./pipelineFinalize.js";
import { runDownstreamAgents } from "./pipelineStages.js";
import { prioritizeExtractedEvidence } from "./prioritizerService.js";
import { extractWithDeterministicRules } from "./ruleExtractor.js";

export type { TriageOptions, TriageOutcome };

/**
 * Executes the 5-agent triage pipeline (Extractor -> Prioritizer -> Deduper -> Planner -> Auditor).
 * Preserves raw messages honestly on AI failure without fabricating extractions.
 * @param rawMessage - Untrusted citizen distress text.
 * @param options - Context incidents, execution mode, channel, and idempotency settings.
 * @returns TriageOutcome containing enriched incident, merge flags, and audit records.
 */
export async function runTriagePipeline(rawMessage: string, options: TriageOptions = {}): Promise<TriageOutcome> {
  const existing = options.existingIncidents ?? [];
  const nowIso = options.timestampOverride || new Date().toISOString();
  const channel = options.channel ?? "web";
  const isSyntheticDemo = Boolean(options.isSyntheticDemo);
  const idempotencyKey = options.idempotencyKey ?? null;

  const sanitized = sanitizeCitizenInput(rawMessage);
  const pii = maskPii(sanitized.cleanText);
  const payload = `<CITIZEN_REPORT_DATA nonce="${sanitized.nonce}">\n${pii.maskedText}\n</CITIZEN_REPORT_DATA nonce="${sanitized.nonce}">`;
  const shouldUseLive = isGeminiConfigured() && !options.useDemoRuleEngine && !options.simulateApiFailure;
  const tExt0 = performance.now();

  if (options.simulateApiFailure) {
    return makeFailureOutcome(
      nowIso,
      channel,
      idempotencyKey,
      pii.maskedText,
      pii.piiMaskCount,
      pii.piiTypesMasked,
      sanitized.injectionDetected,
      sanitized.injectionSignals,
      sanitized.xssStripped,
      "Simulated AI API outage — extraction not fabricated",
      isSyntheticDemo,
      Math.max(1, Math.round(performance.now() - tExt0)),
    );
  }

  let extracted: ExtractorOutput;
  let extMode: PipelineMode = "demo_rule_engine";
  if (shouldUseLive) {
    try {
      extracted = await callGeminiStructured({
        systemPrompt: EXTRACTOR_SYSTEM_PROMPT,
        userPrompt: buildExtractorUserPrompt(payload, sanitized.injectionDetected),
        jsonSchema: EXTRACTOR_JSON_SCHEMA,
        zodSchema: ExtractorOutputSchema,
      });
      extMode = "gemini_live";
    } catch (err) {
      const msg = err instanceof Error ? err.message.slice(0, 140) : "Gemini request failed";
      return makeFailureOutcome(
        nowIso,
        channel,
        idempotencyKey,
        pii.maskedText,
        pii.piiMaskCount,
        pii.piiTypesMasked,
        sanitized.injectionDetected,
        sanitized.injectionSignals,
        sanitized.xssStripped,
        msg,
        isSyntheticDemo,
        Math.max(1, Math.round(performance.now() - tExt0)),
      );
    }
  } else {
    extracted = extractWithDeterministicRules(pii.maskedText, sanitized.injectionDetected);
  }
  extracted = { ...extracted, location: normalizeNullLocation(extracted.location) };
  const extLatencyMs = Math.max(1, Math.round(performance.now() - tExt0));

  const tPri0 = performance.now();
  const prioritized: PrioritizerOutput = prioritizeExtractedEvidence(extracted, {
    injectionDetected: sanitized.injectionDetected,
    cleanText: pii.maskedText,
    modelProposedUrgency: extracted.urgency,
    modelReason: extracted.reason,
  });
  const priLatencyMs = Math.max(1, Math.round(performance.now() - tPri0));

  const downstream = await runDownstreamAgents({
    extMode,
    extracted,
    prioritized,
    existing,
    cleanText: pii.maskedText,
    injectionDetected: sanitized.injectionDetected,
  });

  return finalizeTriageOutcome({
    nowIso,
    channel,
    idempotencyKey,
    maskedText: pii.maskedText,
    piiMaskCount: pii.piiMaskCount,
    piiTypesMasked: pii.piiTypesMasked,
    injectionDetected: sanitized.injectionDetected,
    injectionSignals: sanitized.injectionSignals,
    xssStripped: sanitized.xssStripped,
    isSyntheticDemo,
    extMode,
    extLatencyMs,
    priLatencyMs,
    extracted,
    prioritized,
    ...downstream,
  });
}
