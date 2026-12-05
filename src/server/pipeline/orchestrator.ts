import crypto from "node:crypto";
import {
  AuditorOutputSchema,
  DeduperOutputSchema,
  ExtractorOutputSchema,
  PlannerOutputSchema,
  SCHEMA_VERSION,
  type AgentStepTrace,
  type AuditEventRecord,
  type DeduperOutput,
  type DuplicateCandidateRecord,
  type EvidenceItem,
  type ExtractorOutput,
  type FieldProvenanceMap,
  type IncidentRecord,
  type PipelineMode,
  type PlannerOutput,
  type PrioritizerOutput,
  type UrgencyLevel,
} from "../../shared/schemas.js";
import {
  fallbackAudit,
  fallbackDedupe,
  fallbackExtract,
  fallbackPlan,
  normalizeIndicDigits,
  stripInjectedDirectives,
} from "../fallback/multilingualEngine.js";
import { callGeminiStructured, isGeminiConfigured } from "../gemini/client.js";
import {
  AUDITOR_PROMPT_VERSION,
  AUDITOR_SYSTEM_PROMPT,
  buildAuditorUserPrompt,
} from "../prompts/auditor.js";
import {
  DEDUPER_PROMPT_VERSION,
  DEDUPER_SYSTEM_PROMPT,
  buildDeduperUserPrompt,
} from "../prompts/deduper.js";
import {
  EXTRACTOR_PROMPT_VERSION,
  EXTRACTOR_SYSTEM_PROMPT,
  buildExtractorUserPrompt,
} from "../prompts/extractor.js";
import {
  PLANNER_PROMPT_VERSION,
  PLANNER_SYSTEM_PROMPT,
  buildPlannerUserPrompt,
} from "../prompts/planner.js";
import {
  PRIORITIZER_PROMPT_VERSION,
  PRIORITY_RULE_VERSION,
} from "../prompts/prioritizer.js";
import { maskPii } from "../security/piiMasker.js";
import { sanitizeCitizenInput } from "../security/sanitizer.js";
import {
  prioritizeExtractedEvidence,
  sortIncidentsForQueue,
  URGENCY_RANK,
} from "../triage/prioritizerService.js";
import {
  SECTOR_OPTIONS,
  normalizeLocationKey,
  resolveGazetteerCoordinates,
} from "./gazetteer.js";

export { sortIncidentsForQueue };

const EXTRACTOR_JSON_SCHEMA = {
  type: "object",
  properties: {
    schemaVersion: { type: "string" },
    language: {
      type: "string",
      enum: ["en", "hi", "hi-latn", "bn-latn", "bn", "mixed", "unknown"],
    },
    detectedLanguages: { type: "array", items: { type: "string" } },
    location: { type: ["string", "null"] },
    peopleCount: { type: ["integer", "null"] },
    injuries: { type: "array", items: { type: "string" } },
    resourcesNeeded: { type: "array", items: { type: "string" } },
    resourceDetails: {
      type: "array",
      items: {
        type: "object",
        properties: {
          tag: { type: "string" },
          provenance: { type: "string", enum: ["reported", "inferred"] },
          evidenceExcerpt: { type: ["string", "null"] },
        },
        required: ["tag", "provenance", "evidenceExcerpt"],
      },
    },
    urgency: { type: "string", enum: ["Critical", "High", "Medium", "Low"] },
    certaintyBand: {
      type: "string",
      enum: ["High", "Moderate", "Low", "Uncertain"],
    },
    confidenceLimitationNote: { type: "string" },
    reason: { type: "string" },
    missingInformation: { type: "array", items: { type: "string" } },
    contradictions: { type: "array", items: { type: "string" } },
    suspiciousIndicators: { type: "array", items: { type: "string" } },
    needsHumanVerification: { type: "boolean" },
    evidence: {
      type: "array",
      items: {
        type: "object",
        properties: {
          field: { type: "string" },
          excerpt: { type: "string" },
          verifiedInSource: { type: "boolean" },
          provenance: {
            type: "string",
            enum: ["reported", "inferred", "unknown", "human_confirmed"],
          },
        },
        required: ["field", "excerpt", "verifiedInSource", "provenance"],
      },
    },
  },
  required: [
    "language",
    "detectedLanguages",
    "location",
    "peopleCount",
    "injuries",
    "resourcesNeeded",
    "urgency",
    "certaintyBand",
    "reason",
    "missingInformation",
    "contradictions",
    "suspiciousIndicators",
    "needsHumanVerification",
    "evidence",
  ],
};

const DEDUPER_JSON_SCHEMA = {
  type: "object",
  properties: {
    shouldAutoMerge: { type: "boolean" },
    candidateMatches: {
      type: "array",
      items: {
        type: "object",
        properties: {
          targetIncidentId: { type: "string" },
          locationMatched: { type: "boolean" },
          similarityNote: { type: "string" },
          conflictFlags: { type: "array", items: { type: "string" } },
        },
        required: ["targetIncidentId", "locationMatched", "similarityNote", "conflictFlags"],
      },
    },
    targetIncidentId: { type: ["string", "null"] },
    locationMatchNormalized: { type: ["string", "null"] },
    reason: { type: "string" },
  },
  required: [
    "shouldAutoMerge",
    "candidateMatches",
    "targetIncidentId",
    "locationMatchNormalized",
    "reason",
  ],
};

const PLANNER_JSON_SCHEMA = {
  type: "object",
  properties: {
    suggestedResources: {
      type: "array",
      items: {
        type: "object",
        properties: {
          rank: { type: "integer" },
          category: { type: "string" },
          unitType: { type: "string" },
          quantity: { type: "integer" },
          supportingFacts: { type: "array", items: { type: "string" } },
          missingInfoImpact: { type: ["string", "null"] },
          priorityOfReview: { type: "string" },
          rationale: { type: "string" },
        },
        required: [
          "rank",
          "category",
          "unitType",
          "quantity",
          "supportingFacts",
          "missingInfoImpact",
          "priorityOfReview",
          "rationale",
        ],
      },
    },
    followUpQuestions: { type: "array", items: { type: "string" } },
    advisoryNote: { type: "string" },
  },
  required: ["suggestedResources", "followUpQuestions", "advisoryNote"],
};

const AUDITOR_JSON_SCHEMA = {
  type: "object",
  properties: {
    zeroHallucinationPassed: { type: "boolean" },
    strippedFields: { type: "array", items: { type: "string" } },
    unverifiedExcerptsRemoved: { type: "integer" },
    promptInjectionCaught: { type: "boolean" },
    dedupeInvariantPassed: { type: "boolean" },
    finalNeedsHumanVerification: { type: "boolean" },
    auditNotes: { type: "array", items: { type: "string" } },
    certaintyDowngrade: {
      type: ["string", "null"],
      enum: ["High", "Moderate", "Low", "Uncertain", null],
    },
  },
  required: [
    "zeroHallucinationPassed",
    "strippedFields",
    "unverifiedExcerptsRemoved",
    "promptInjectionCaught",
    "dedupeInvariantPassed",
    "finalNeedsHumanVerification",
    "auditNotes",
    "certaintyDowngrade",
  ],
};

export interface TriageOptions {
  existingIncidents?: IncidentRecord[];
  /** Explicit deterministic demo rule-engine mode (when no API key or demo mode chosen) */
  useDemoRuleEngine?: boolean;
  /** Simulates AI API unavailability/failure to verify honest fail-safe handling */
  simulateApiFailure?: boolean;
  channel?: string;
  idempotencyKey?: string | null;
  timestampOverride?: string;
  isSyntheticDemo?: boolean;
}

export interface TriageOutcome {
  incident: IncidentRecord;
  mergedIntoExisting: boolean;
  newDuplicateCandidates: DuplicateCandidateRecord[];
  pipelineMode: PipelineMode;
  auditEvents: AuditEventRecord[];
  apiErrorMessage: string | null;
}

function buildFailedApiIncident(params: {
  nowIso: string;
  channel: string;
  idempotencyKey: string | null;
  maskedMessage: string;
  piiMaskCount: number;
  piiTypesMasked: string[];
  injectionDetected: boolean;
  injectionSignals: string[];
  xssStripped: boolean;
  failureReason: string;
  isSyntheticDemo: boolean;
  latencyMs: number;
}): IncidentRecord {
  const id = `INC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const msgId = `MSG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  return {
    id,
    schemaVersion: SCHEMA_VERSION,
    processingStatus: "failed",
    failureReason: params.failureReason,
    createdAt: params.nowIso,
    updatedAt: params.nowIso,
    channel: params.channel,
    idempotencyKey: params.idempotencyKey,
    maskedMessage: params.maskedMessage,
    piiMaskCount: params.piiMaskCount,
    piiTypesMasked: params.piiTypesMasked,
    injectionDetected: params.injectionDetected,
    injectionSignals: params.injectionSignals,
    xssStripped: params.xssStripped,
    language: "unknown",
    detectedLanguages: [],
    location: null,
    normalizedLocation: null,
    peopleCount: null,
    injuries: [],
    resourcesNeeded: [],
    resourceDetails: [],
    fieldProvenance: {
      location: "unknown",
      peopleCount: "unknown",
      injuries: "unknown",
      resourcesNeeded: "unknown",
      urgency: "unknown",
    },
    evidence: [],
    missingInformation: ["AI extraction failed — manual review required"],
    contradictions: [],
    suspiciousIndicators: params.injectionDetected
      ? ["Prompt injection pattern detected"]
      : [],
    modelProposedUrgency: "Medium",
    modelReason: "Gemini extraction unavailable; no AI prediction fabricated.",
    urgency: "High",
    priorityScore: 65,
    certaintyBand: "Uncertain",
    confidenceLimitationNote:
      "AI extraction failed. Message preserved safely for manual operator review.",
    reason:
      "Processing failed cleanly without fabricating AI fields. Review original message or retry AI extraction.",
    suggestedPlan: {
      suggestions: [
        {
          rank: 1,
          category: "Manual Triage",
          unitType: "Operator Manual Extraction / Callback Review",
          quantity: 1,
          supportingFacts: ["Original citizen message preserved safely"],
          missingInfoImpact: "All structured fields pending human verification or retry.",
          priorityOfReview: "Review First",
          rationale: "AI provider failed; operator must inspect raw text directly.",
        },
      ],
      followUpQuestions: ["Verify situation manually from original message or retry AI call."],
      advisoryNote:
        "Suggestion only — no dispatch initiated. AI extraction failed cleanly without fabricating outputs.",
      operatorStaged: false,
    },
    verificationStatus: "needs_human_verification",
    verificationReasons: [
      `AI extraction failed (${params.failureReason}) — manual verification or retry required`,
    ],
    coordinates: null,
    locationVerified: false,
    locationSource: "none",
    operatorNote: null,
    verifiedByOperatorLabel: null,
    verifiedAt: null,
    mergedReports: [
      {
        id: `LNK-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        sourceMessageId: msgId,
        maskedMessage: params.maskedMessage,
        channel: params.channel,
        language: "unknown",
        timestamp: params.nowIso,
        piiMaskCount: params.piiMaskCount,
        linkType: "primary",
        active: true,
      },
    ],
    agentTrace: [
      {
        agentName: "Extractor",
        promptVersion: EXTRACTOR_PROMPT_VERSION,
        status: "failed",
        mode: "manual_review_pending",
        latencyMs: params.latencyMs,
        summary: "AI extraction failed — message preserved without fabricating fields",
        checks: [params.failureReason, "Zero hallucination preserved"],
      },
    ],
    pipelineMode: "manual_review_pending",
    promptVersions: {
      Extractor: EXTRACTOR_PROMPT_VERSION,
      Prioritizer: PRIORITIZER_PROMPT_VERSION,
      Rules: PRIORITY_RULE_VERSION,
    },
    isSyntheticDemo: params.isSyntheticDemo,
  };
}

export async function runTriagePipeline(
  rawMessage: string,
  options: TriageOptions = {},
): Promise<TriageOutcome> {
  const existingIncidents = options.existingIncidents ?? [];
  const nowIso = options.timestampOverride || new Date().toISOString();
  const channel = options.channel ?? "web";
  const isSyntheticDemo = Boolean(options.isSyntheticDemo);
  const idempotencyKey = options.idempotencyKey ?? null;

  const sanitized = sanitizeCitizenInput(rawMessage);
  const pii = maskPii(sanitized.cleanText);

  const safeDelimitedPayload = [
    `<CITIZEN_REPORT_DATA nonce="${sanitized.nonce}">`,
    pii.maskedText,
    `</CITIZEN_REPORT_DATA nonce="${sanitized.nonce}">`,
  ].join("\n");

  const geminiLiveAvailable = isGeminiConfigured();
  const shouldUseLiveGemini =
    geminiLiveAvailable && !options.useDemoRuleEngine && !options.simulateApiFailure;
  const shouldFailHonestly =
    Boolean(options.simulateApiFailure) ||
    (geminiLiveAvailable && !options.useDemoRuleEngine && false);

  const traces: AgentStepTrace[] = [];

  // --- AGENT 1: EXTRACTOR ---
  let extracted: ExtractorOutput;
  let extMode: PipelineMode = "demo_rule_engine";
  const tExt0 = performance.now();

  if (options.simulateApiFailure) {
    const latency = Math.max(1, Math.round(performance.now() - tExt0));
    const failedIncident = buildFailedApiIncident({
      nowIso,
      channel,
      idempotencyKey,
      maskedMessage: pii.maskedText,
      piiMaskCount: pii.piiMaskCount,
      piiTypesMasked: pii.piiTypesMasked,
      injectionDetected: sanitized.injectionDetected,
      injectionSignals: sanitized.injectionSignals,
      xssStripped: sanitized.xssStripped,
      failureReason: "Simulated AI API outage — extraction not fabricated",
      isSyntheticDemo,
      latencyMs: latency,
    });
    return {
      incident: failedIncident,
      mergedIntoExisting: false,
      newDuplicateCandidates: [],
      pipelineMode: "manual_review_pending",
      auditEvents: [
        {
          id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          incidentId: failedIncident.id,
          actorLabel: "System Pipeline",
          eventType: "processing_failed",
          summary: "AI extraction failed; message preserved for manual verification.",
          createdAt: nowIso,
        },
      ],
      apiErrorMessage: "Simulated AI API outage — extraction not fabricated",
    };
  }

  if (shouldUseLiveGemini && !shouldFailHonestly) {
    try {
      extracted = await callGeminiStructured({
        systemPrompt: EXTRACTOR_SYSTEM_PROMPT,
        userPrompt: buildExtractorUserPrompt(
          safeDelimitedPayload,
          sanitized.injectionDetected,
        ),
        jsonSchema: EXTRACTOR_JSON_SCHEMA,
        zodSchema: ExtractorOutputSchema,
        temperature: 0.1,
      });
      extMode = "gemini_live";
    } catch (err) {
      // Phase 9.5 honest failure: when live Gemini is configured and fails,
      // DO NOT silently invent a fake AI extraction! Preserve raw message for manual review.
      const reasonText =
        err instanceof Error ? err.message.slice(0, 140) : "Gemini request failed";
      const latency = Math.max(1, Math.round(performance.now() - tExt0));
      const failedIncident = buildFailedApiIncident({
        nowIso,
        channel,
        idempotencyKey,
        maskedMessage: pii.maskedText,
        piiMaskCount: pii.piiMaskCount,
        piiTypesMasked: pii.piiTypesMasked,
        injectionDetected: sanitized.injectionDetected,
        injectionSignals: sanitized.injectionSignals,
        xssStripped: sanitized.xssStripped,
        failureReason: reasonText,
        isSyntheticDemo,
        latencyMs: latency,
      });
      return {
        incident: failedIncident,
        mergedIntoExisting: false,
        newDuplicateCandidates: [],
        pipelineMode: "manual_review_pending",
        auditEvents: [
          {
            id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
            incidentId: failedIncident.id,
            actorLabel: "System Pipeline",
            eventType: "processing_failed",
            summary: `Gemini API unavailable (${reasonText}); raw message preserved for manual review.`,
            createdAt: nowIso,
          },
        ],
        apiErrorMessage: reasonText,
      };
    }
  } else {
    extracted = fallbackExtract(pii.maskedText, sanitized.injectionDetected);
    extMode = "demo_rule_engine";
  }

  const extLatency = Math.max(1, Math.round(performance.now() - tExt0));

  // Normalize "null"/"unknown" pseudo-strings cleanly to strict null
  extracted = {
    ...extracted,
    location:
      extracted.location &&
      !/^(?:null|none|unknown|n\/a|not\s+mentioned|not\s+stated)$/i.test(
        extracted.location.trim(),
      )
        ? extracted.location.trim()
        : null,
  };

  traces.push({
    agentName: "Extractor",
    promptVersion: EXTRACTOR_PROMPT_VERSION,
    status: sanitized.injectionDetected ? "flagged" : "ok",
    mode: extMode,
    latencyMs: extLatency,
    summary: `Lang=${extracted.language}, Location=${extracted.location ?? "null"}, People=${extracted.peopleCount ?? "null"}`,
    checks: [
      `PII masked: ${pii.piiMaskCount}`,
      `XSS stripped: ${sanitized.xssStripped ? "yes" : "no"}`,
      `Injection signal: ${sanitized.injectionDetected ? sanitized.injectionSignals.join(", ") : "none"}`,
    ],
  });

  // --- AGENT 2: PRIORITIZER (Dedicated Deterministic Safety Service) ---
  const tPri0 = performance.now();
  const prioritized: PrioritizerOutput = prioritizeExtractedEvidence(extracted, {
    injectionDetected: sanitized.injectionDetected,
    cleanText: pii.maskedText,
    modelProposedUrgency: extracted.urgency,
    modelReason: extracted.reason,
  });
  const priLatency = Math.max(1, Math.round(performance.now() - tPri0));

  traces.push({
    agentName: "Prioritizer",
    promptVersion: `${PRIORITIZER_PROMPT_VERSION} + ${PRIORITY_RULE_VERSION}`,
    status: prioritized.needsHumanVerification ? "flagged" : "ok",
    mode: extMode,
    latencyMs: priLatency,
    summary: `${prioritized.urgency} (model proposed ${prioritized.modelProposedUrgency}) — score ${prioritized.priorityScore}`,
    checks: prioritized.verificationReasons.length
      ? prioritized.verificationReasons
      : ["Passed certainty & completeness checks"],
  });

  // --- AGENT 3: DEDUPER (Conservative Location-Required Matching) ---
  const tDed0 = performance.now();
  const locatedCandidates = existingIncidents.filter(
    (inc) => inc.verificationStatus !== "rejected" && inc.location !== null,
  );
  let deduped: DeduperOutput;
  let dedMode: PipelineMode = extMode;

  if (extMode === "gemini_live" && extracted.location !== null && locatedCandidates.length > 0) {
    try {
      deduped = await callGeminiStructured({
        systemPrompt: DEDUPER_SYSTEM_PROMPT,
        userPrompt: buildDeduperUserPrompt(
          JSON.stringify({
            location: extracted.location,
            normalizedLocation: normalizeLocationKey(extracted.location),
            resourcesNeeded: extracted.resourcesNeeded,
            injuries: extracted.injuries,
            contradictions: extracted.contradictions,
            maskedMessage: pii.maskedText,
          }),
          JSON.stringify(
            locatedCandidates.map((c) => ({
              id: c.id,
              location: c.location,
              normalizedLocation: c.normalizedLocation,
              resourcesNeeded: c.resourcesNeeded,
              urgency: c.urgency,
              injuries: c.injuries,
              maskedMessage: c.maskedMessage,
            })),
          ),
        ),
        jsonSchema: DEDUPER_JSON_SCHEMA,
        zodSchema: DeduperOutputSchema,
        temperature: 0.0,
      });
    } catch {
      deduped = fallbackDedupe(
        extracted.location,
        extracted.resourcesNeeded,
        existingIncidents,
        prioritized.urgency,
        extracted.contradictions,
      );
      dedMode = "demo_rule_engine";
    }
  } else {
    deduped = fallbackDedupe(
      extracted.location,
      extracted.resourcesNeeded,
      existingIncidents,
      prioritized.urgency,
      extracted.contradictions,
    );
  }
  const dedLatency = Math.max(1, Math.round(performance.now() - tDed0));

  let targetCandidate = deduped.targetIncidentId
    ? existingIncidents.find((i) => i.id === deduped.targetIncidentId)
    : undefined;

  // HARD INVARIANT: Never auto-merge without verified location evidence or across conflicts
  if (
    deduped.shouldAutoMerge &&
    (extracted.location === null ||
      !targetCandidate ||
      targetCandidate.location === null ||
      extracted.contradictions.length > 0 ||
      targetCandidate.contradictions.length > 0)
  ) {
    deduped = {
      ...deduped,
      shouldAutoMerge: false,
      targetIncidentId: null,
      reason: "Hard invariant blocked merge: missing location evidence or material conflict.",
    };
    targetCandidate = undefined;
  }

  traces.push({
    agentName: "Deduper",
    promptVersion: DEDUPER_PROMPT_VERSION,
    status: "ok",
    mode: dedMode,
    latencyMs: dedLatency,
    summary: deduped.shouldAutoMerge
      ? `Corroborated & merged into ${deduped.targetIncidentId}`
      : deduped.candidateMatches.length > 0
        ? `${deduped.candidateMatches.length} potential duplicate candidate(s) queued for review`
        : "Kept as standalone incident",
    checks: [
      `Location evidence present: ${extracted.location !== null}`,
      deduped.reason,
    ],
  });

  // --- AGENT 4: PLANNER (Advisory Only) ---
  const tPln0 = performance.now();
  let planned: PlannerOutput;
  let plnMode: PipelineMode = extMode;

  if (extMode === "gemini_live") {
    try {
      planned = await callGeminiStructured({
        systemPrompt: PLANNER_SYSTEM_PROMPT,
        userPrompt: buildPlannerUserPrompt(
          JSON.stringify({
            location: extracted.location,
            peopleCount: extracted.peopleCount,
            injuries: extracted.injuries,
            resourcesNeeded: extracted.resourcesNeeded,
            urgency: prioritized.urgency,
            missingInformation: extracted.missingInformation,
          }),
        ),
        jsonSchema: PLANNER_JSON_SCHEMA,
        zodSchema: PlannerOutputSchema,
        temperature: 0.2,
      });
    } catch {
      planned = fallbackPlan(extracted);
      plnMode = "demo_rule_engine";
    }
  } else {
    planned = fallbackPlan(extracted);
  }
  const plnLatency = Math.max(1, Math.round(performance.now() - tPln0));
  planned = {
    ...planned,
    advisoryNote:
      "Suggestion only — no dispatch initiated. Never invents team stock, distance, or travel times.",
  };

  traces.push({
    agentName: "Planner",
    promptVersion: PLANNER_PROMPT_VERSION,
    status: "ok",
    mode: plnMode,
    latencyMs: plnLatency,
    summary: `${planned.suggestedResources.length} advisory resource suggestion(s) + ${planned.followUpQuestions.length} follow-up question(s)`,
    checks: [
      "Suggestion only — no dispatch initiated",
      planned.suggestedResources[0]?.unitType ?? "Manual verification",
    ],
  });

  // --- AGENT 5: AUDITOR (Evidence & Zero-Hallucination Gate) ---
  const tAud0 = performance.now();
  const deterministicAudit = fallbackAudit(
    pii.maskedText,
    extracted,
    prioritized,
    deduped,
    targetCandidate,
    sanitized.injectionDetected,
  );
  let audMode: PipelineMode = extMode;
  let finalAudit = deterministicAudit;

  if (extMode === "gemini_live" && (sanitized.injectionDetected || extracted.location !== null)) {
    try {
      const llmAudit = await callGeminiStructured({
        systemPrompt: AUDITOR_SYSTEM_PROMPT,
        userPrompt: buildAuditorUserPrompt(
          JSON.stringify({
            sanitizedMessage: pii.maskedText,
            injectionDetected: sanitized.injectionDetected,
            extracted,
            prioritized,
            deduped,
          }),
        ),
        jsonSchema: AUDITOR_JSON_SCHEMA,
        zodSchema: AuditorOutputSchema,
        temperature: 0.0,
      });
      finalAudit = {
        ...llmAudit,
        strippedFields: Array.from(
          new Set([...deterministicAudit.strippedFields, ...llmAudit.strippedFields]),
        ),
        promptInjectionCaught:
          deterministicAudit.promptInjectionCaught || llmAudit.promptInjectionCaught,
        dedupeInvariantPassed:
          deterministicAudit.dedupeInvariantPassed && llmAudit.dedupeInvariantPassed,
        finalNeedsHumanVerification:
          deterministicAudit.finalNeedsHumanVerification ||
          llmAudit.finalNeedsHumanVerification,
        auditNotes: Array.from(
          new Set([...deterministicAudit.auditNotes, ...llmAudit.auditNotes]),
        ),
      };
    } catch {
      audMode = "demo_rule_engine";
    }
  }
  const audLatency = Math.max(1, Math.round(performance.now() - tAud0));

  const hasNonLatinScript = /[\u0900-\u097F\u0980-\u09FF]/.test(pii.maskedText);
  const stripped = new Set<string>(finalAudit.strippedFields);
  if (hasNonLatinScript && !sanitized.injectionDetected) {
    // Allow valid transliteration from Devanagari/Bengali unless injection was present
    stripped.delete("location");
  }
  if (sanitized.injectionDetected && extracted.location !== null) {
    const cleanedNoInj = stripInjectedDirectives(pii.maskedText);
    const locTokens = extracted.location
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    if (!locTokens.some((t) => cleanedNoInj.toLowerCase().includes(t))) {
      stripped.add("location");
    }
  }

  const verificationReasons = new Set(prioritized.verificationReasons);
  if (stripped.has("location")) {
    extracted.location = null;
    deduped.shouldAutoMerge = false;
    deduped.targetIncidentId = null;
    targetCandidate = undefined;
    verificationReasons.add("Auditor stripped ungrounded location to null");
  }
  if (stripped.has("peopleCount")) {
    extracted.peopleCount = null;
    verificationReasons.add("Auditor stripped ungrounded peopleCount to null");
  }

  // Filter evidence list to verified excerpts present in sanitized text
  const lowerClean = normalizeIndicDigits(pii.maskedText).toLowerCase();
  const verifiedEvidence: EvidenceItem[] = (extracted.evidence ?? []).map((ev) => ({
    ...ev,
    verifiedInSource: lowerClean.includes(
      normalizeIndicDigits(ev.excerpt).toLowerCase(),
    ),
  }));

  const finalNeedsHumanVerification =
    finalAudit.finalNeedsHumanVerification ||
    stripped.size > 0 ||
    extracted.location === null ||
    sanitized.injectionDetected;

  traces.push({
    agentName: "Auditor",
    promptVersion: AUDITOR_PROMPT_VERSION,
    status:
      stripped.size > 0 || sanitized.injectionDetected ? "flagged" : "ok",
    mode: audMode,
    latencyMs: audLatency,
    summary:
      stripped.size === 0 && !sanitized.injectionDetected
        ? "Evidence, unknown preservation & safety checks passed"
        : `Safety flags: ${[...stripped, ...(sanitized.injectionDetected ? ["injection_contained"] : [])].join(", ")}`,
    checks: finalAudit.auditNotes.length
      ? finalAudit.auditNotes
      : ["All extracted facts verified against source excerpts"],
  });

  const normalizedLocation = normalizeLocationKey(extracted.location);
  const coordinates = resolveGazetteerCoordinates(extracted.location);

  const newIncidentId = `INC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const sourceMessageId = `MSG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  // Handle conservative auto-merge for verified-location corroborations
  if (deduped.shouldAutoMerge && targetCandidate && extracted.location !== null) {
    const higherUrgency =
      URGENCY_RANK[prioritized.urgency] > URGENCY_RANK[targetCandidate.urgency]
        ? prioritized.urgency
        : targetCandidate.urgency;

    const mergedPeople =
      targetCandidate.peopleCount !== null && extracted.peopleCount !== null
        ? Math.max(targetCandidate.peopleCount, extracted.peopleCount)
        : targetCandidate.peopleCount ?? extracted.peopleCount;

    const updatedIncident: IncidentRecord = {
      ...targetCandidate,
      updatedAt: nowIso,
      urgency: higherUrgency,
      priorityScore: Math.min(
        100,
        Math.max(targetCandidate.priorityScore, prioritized.priorityScore) + 3,
      ),
      peopleCount: mergedPeople,
      injuries: Array.from(new Set([...targetCandidate.injuries, ...extracted.injuries])),
      resourcesNeeded: Array.from(
        new Set([...targetCandidate.resourcesNeeded, ...extracted.resourcesNeeded]),
      ),
      reason: `${targetCandidate.reason} Corroborated by linked report (${extracted.reason})`,
      mergedReports: [
        ...targetCandidate.mergedReports,
        {
          id: `LNK-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          sourceMessageId,
          maskedMessage: pii.maskedText,
          channel,
          language: extracted.language,
          timestamp: nowIso,
          piiMaskCount: pii.piiMaskCount,
          linkType: "merged_duplicate",
          active: true,
        },
      ],
      agentTrace: traces,
      pipelineMode: extMode,
    };

    return {
      incident: updatedIncident,
      mergedIntoExisting: true,
      newDuplicateCandidates: [],
      pipelineMode: extMode,
      auditEvents: [
        {
          id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          incidentId: updatedIncident.id,
          actorLabel: "Deduper Agent",
          eventType: "corroboration_merged",
          summary: `Merged corroborating report ${sourceMessageId} into ${updatedIncident.id} (location: ${extracted.location}).`,
          createdAt: nowIso,
        },
      ],
      apiErrorMessage: null,
    };
  }

  const safeResourceDetails = extracted.resourceDetails ?? [];
  const fieldProvenance: FieldProvenanceMap = {
    location: extracted.location !== null ? "reported" : "unknown",
    peopleCount: extracted.peopleCount !== null ? "reported" : "unknown",
    injuries: extracted.injuries.length > 0 ? "reported" : "unknown",
    resourcesNeeded:
      safeResourceDetails.some((r) => r.provenance === "reported")
        ? "reported"
        : extracted.resourcesNeeded.length > 0
          ? "inferred"
          : "unknown",
    urgency: "inferred",
  };

  // Never treat AI output as human confirmation (Phase 9.1):
  // Flagged reports get "needs_human_verification"; clear reports get "pending_review"
  // until an operator explicitly clicks Confirm or Edit.
  const verificationStatus = finalNeedsHumanVerification
    ? "needs_human_verification"
    : "pending_review";

  // STRICT VERIFIED-ONLY MAP RULE (Phase 3 G):
  // Plot ONLY when an operator has explicitly verified the location (locationVerified stays false until operator Confirms/Edits!)
  const locationVerified = false;

  const newIncident: IncidentRecord = {
    id: newIncidentId,
    schemaVersion: SCHEMA_VERSION,
    processingStatus: "processed",
    failureReason: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    channel,
    idempotencyKey,
    maskedMessage: pii.maskedText,
    piiMaskCount: pii.piiMaskCount,
    piiTypesMasked: pii.piiTypesMasked,
    injectionDetected: sanitized.injectionDetected,
    injectionSignals: sanitized.injectionSignals,
    xssStripped: sanitized.xssStripped,
    language: extracted.language,
    detectedLanguages: extracted.detectedLanguages,
    location: extracted.location,
    normalizedLocation,
    peopleCount: extracted.peopleCount,
    injuries: extracted.injuries,
    resourcesNeeded: extracted.resourcesNeeded,
    resourceDetails: safeResourceDetails,
    fieldProvenance,
    evidence: verifiedEvidence,
    missingInformation: extracted.missingInformation,
    contradictions: extracted.contradictions,
    suspiciousIndicators: extracted.suspiciousIndicators,
    modelProposedUrgency: prioritized.modelProposedUrgency,
    modelReason: prioritized.modelReason,
    urgency: prioritized.urgency,
    priorityScore: prioritized.priorityScore,
    certaintyBand: finalAudit.certaintyDowngrade ?? extracted.certaintyBand,
    confidenceLimitationNote: extracted.confidenceLimitationNote,
    reason: prioritized.reason,
    suggestedPlan: {
      suggestions: planned.suggestedResources,
      followUpQuestions: planned.followUpQuestions,
      advisoryNote: planned.advisoryNote,
      operatorStaged: false,
    },
    verificationStatus,
    verificationReasons: Array.from(verificationReasons),
    coordinates,
    locationVerified,
    locationSource: extracted.location ? "reported_text" : "none",
    operatorNote: null,
    verifiedByOperatorLabel: null,
    verifiedAt: null,
    mergedReports: [
      {
        id: `LNK-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        sourceMessageId,
        maskedMessage: pii.maskedText,
        channel,
        language: extracted.language,
        timestamp: nowIso,
        piiMaskCount: pii.piiMaskCount,
        linkType: "primary",
        active: true,
      },
    ],
    agentTrace: traces,
    pipelineMode: extMode,
    promptVersions: {
      Extractor: EXTRACTOR_PROMPT_VERSION,
      Prioritizer: PRIORITIZER_PROMPT_VERSION,
      Rules: PRIORITY_RULE_VERSION,
      Deduper: DEDUPER_PROMPT_VERSION,
      Planner: PLANNER_PROMPT_VERSION,
      Auditor: AUDITOR_PROMPT_VERSION,
    },
    isSyntheticDemo,
  };

  const newDuplicateCandidates: DuplicateCandidateRecord[] =
    deduped.candidateMatches.map((m) => ({
      id: `DUP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      sourceIncidentId: newIncident.id,
      targetIncidentId: m.targetIncidentId,
      status: "pending_review",
      locationMatched: m.locationMatched,
      similarityNote: m.similarityNote,
      conflictFlags: m.conflictFlags,
      createdAt: nowIso,
      resolvedAt: null,
    }));

  return {
    incident: newIncident,
    mergedIntoExisting: false,
    newDuplicateCandidates,
    pipelineMode: extMode,
    auditEvents: [
      {
        id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        incidentId: newIncident.id,
        actorLabel: extMode === "gemini_live" ? "Gemini Pipeline" : "Demo Rule Engine",
        eventType: "incident_triaged",
        summary: `Triaged ${newIncident.id} as ${newIncident.urgency} (${newIncident.verificationStatus}).`,
        createdAt: nowIso,
      },
    ],
    apiErrorMessage: null,
  };
}

export interface OperatorVerificationPayload {
  action: "confirm" | "edit" | "reject" | "request_info" | "stage_plan";
  location?: string | null;
  sectorKey?: string | null;
  peopleCount?: number | null;
  injuries?: string[];
  resourcesNeeded?: string[];
  urgency?: UrgencyLevel;
  operatorNote?: string | null;
  operatorLabel?: string;
}

export function applyOperatorAction(
  incident: IncidentRecord,
  payload: OperatorVerificationPayload,
): { updated: IncidentRecord; auditEvent: AuditEventRecord } {
  const nowIso = new Date().toISOString();
  const actorLabel = payload.operatorLabel || "Demo Operator (Local Control Room)";

  if (payload.action === "stage_plan") {
    const updated: IncidentRecord = {
      ...incident,
      updatedAt: nowIso,
      suggestedPlan: {
        ...incident.suggestedPlan,
        operatorStaged: true,
      },
    };
    return {
      updated,
      auditEvent: {
        id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        incidentId: incident.id,
        actorLabel,
        eventType: "plan_staged",
        summary: `Operator staged advisory resource suggestions for ${incident.id} (no auto-dispatch).`,
        createdAt: nowIso,
      },
    };
  }

  if (payload.action === "reject") {
    const updated: IncidentRecord = {
      ...incident,
      updatedAt: nowIso,
      verificationStatus: "rejected",
      locationVerified: false,
      operatorNote: payload.operatorNote ?? "Rejected during operator review",
      verifiedByOperatorLabel: actorLabel,
      verifiedAt: nowIso,
    };
    return {
      updated,
      auditEvent: {
        id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        incidentId: incident.id,
        actorLabel,
        eventType: "operator_rejected",
        summary: `Rejected ${incident.id}: ${updated.operatorNote}`,
        createdAt: nowIso,
      },
    };
  }

  if (payload.action === "request_info") {
    const updated: IncidentRecord = {
      ...incident,
      updatedAt: nowIso,
      verificationStatus: "needs_more_info",
      locationVerified: false,
      operatorNote:
        payload.operatorNote ?? "Requested follow-up location/casualty clarification",
      verifiedByOperatorLabel: actorLabel,
      verifiedAt: nowIso,
    };
    return {
      updated,
      auditEvent: {
        id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        incidentId: incident.id,
        actorLabel,
        eventType: "more_info_requested",
        summary: `Marked ${incident.id} as needing additional information: ${updated.operatorNote}`,
        createdAt: nowIso,
      },
    };
  }

  if (payload.action === "confirm") {
    const coordinates =
      incident.coordinates ?? resolveGazetteerCoordinates(incident.location);
    const hasVerifiedCoords = Boolean(incident.location && coordinates);
    const updated: IncidentRecord = {
      ...incident,
      updatedAt: nowIso,
      processingStatus: "processed",
      coordinates,
      verificationStatus: "verified",
      locationVerified: hasVerifiedCoords,
      locationSource: hasVerifiedCoords
        ? "gazetteer_verified"
        : incident.location
          ? "reported_text"
          : "none",
      verificationReasons: [],
      fieldProvenance: {
        ...incident.fieldProvenance,
        location: incident.location ? "human_confirmed" : "unknown",
        urgency: "human_confirmed",
      },
      operatorNote: payload.operatorNote ?? incident.operatorNote,
      verifiedByOperatorLabel: actorLabel,
      verifiedAt: nowIso,
    };
    return {
      updated,
      auditEvent: {
        id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        incidentId: incident.id,
        actorLabel,
        eventType: "operator_confirmed",
        summary: `Confirmed ${incident.id} (${updated.urgency})${hasVerifiedCoords ? " — verified coordinates plotted on map" : " — confirmed without map coordinates"}.`,
        createdAt: nowIso,
      },
    };
  }

  // Edit + Confirm
  const cleanLocationInput =
    payload.location !== undefined
      ? sanitizeCitizenInput(payload.location ?? "").cleanText || null
      : incident.location;

  const selectedSector = payload.sectorKey
    ? SECTOR_OPTIONS.find((s) => s.canonicalKey === payload.sectorKey)?.sector
    : null;

  const finalLocation = selectedSector || cleanLocationInput;
  const normalizedLocation = normalizeLocationKey(finalLocation);
  const coordinates = resolveGazetteerCoordinates(finalLocation);
  const hasVerifiedCoords = Boolean(finalLocation && coordinates);

  const updated: IncidentRecord = {
    ...incident,
    updatedAt: nowIso,
    processingStatus: "processed",
    failureReason: null,
    location: finalLocation,
    normalizedLocation,
    coordinates,
    locationVerified: hasVerifiedCoords,
    locationSource: selectedSector
      ? "operator_pinned"
      : hasVerifiedCoords
        ? "gazetteer_verified"
        : finalLocation
          ? "reported_text"
          : "none",
    peopleCount:
      payload.peopleCount !== undefined
        ? payload.peopleCount
        : incident.peopleCount,
    injuries: payload.injuries ?? incident.injuries,
    resourcesNeeded: payload.resourcesNeeded ?? incident.resourcesNeeded,
    urgency: payload.urgency ?? incident.urgency,
    fieldProvenance: {
      location: finalLocation ? "human_confirmed" : "unknown",
      peopleCount:
        (payload.peopleCount ?? incident.peopleCount) !== null
          ? "human_confirmed"
          : "unknown",
      injuries:
        (payload.injuries ?? incident.injuries).length > 0
          ? "human_confirmed"
          : "unknown",
      resourcesNeeded:
        (payload.resourcesNeeded ?? incident.resourcesNeeded).length > 0
          ? "human_confirmed"
          : "unknown",
      urgency: "human_confirmed",
    },
    verificationStatus: "verified",
    verificationReasons: [],
    operatorNote: payload.operatorNote ?? incident.operatorNote,
    verifiedByOperatorLabel: actorLabel,
    verifiedAt: nowIso,
  };

  return {
    updated,
    auditEvent: {
      id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      incidentId: incident.id,
      actorLabel,
      eventType: "operator_edited",
      summary: `Edited & confirmed ${incident.id} (Urgency=${updated.urgency}, Location=${updated.location ?? "null"}).`,
      details: {
        previousLocation: incident.location,
        newLocation: updated.location,
        previousUrgency: incident.urgency,
        newUrgency: updated.urgency,
      },
      createdAt: nowIso,
    },
  };
}
