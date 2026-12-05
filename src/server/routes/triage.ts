import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import {
  UrgencyLevelSchema,
  type IncidentRecord,
} from "../../shared/schemas.js";
import { CrisisSenseStore } from "../db/store.js";
import { runTrustEvaluation } from "../eval/evaluate.js";
import { SIMULATE_NIGHT_FEED } from "../eval/labelledDataset.js";
import { getGeminiModelName, isGeminiConfigured } from "../gemini/client.js";
import { SECTOR_OPTIONS } from "../pipeline/gazetteer.js";
import {
  applyOperatorAction,
  runTriagePipeline,
  sortIncidentsForQueue,
} from "../pipeline/orchestrator.js";
import { PROMPT_REGISTRY } from "../prompts/registry.js";

const SingleTriageRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  channel: z.string().max(40).optional(),
  idempotencyKey: z.string().max(128).optional(),
  useDemoRuleEngine: z.boolean().optional(),
  simulateApiFailure: z.boolean().optional(),
  timestampOverride: z.string().optional(),
  isSyntheticDemo: z.boolean().optional(),
  existingIncidents: z.array(z.any()).optional(),
});

const BulkTriageRequestSchema = z.object({
  messages: z
    .array(
      z.union([
        z.string().min(1).max(2000),
        z.object({
          message: z.string().min(1).max(2000),
          channel: z.string().max(40).optional(),
        }),
      ]),
    )
    .min(1)
    .max(50),
  useDemoRuleEngine: z.boolean().optional(),
  simulateApiFailure: z.boolean().optional(),
  isSyntheticDemo: z.boolean().optional(),
  existingIncidents: z.array(z.any()).optional(),
});

const CsvImportRequestSchema = z.object({
  csvText: z.string().min(1).max(120000),
  useDemoRuleEngine: z.boolean().optional(),
  simulateApiFailure: z.boolean().optional(),
  existingIncidents: z.array(z.any()).optional(),
});

const OperatorVerifyRequestSchema = z.object({
  action: z.enum(["confirm", "edit", "reject", "request_info", "stage_plan"]),
  location: z.string().max(200).nullable().optional(),
  sectorKey: z.string().max(64).nullable().optional(),
  peopleCount: z.number().int().min(0).max(9999).nullable().optional(),
  injuries: z.array(z.string().max(120)).max(15).optional(),
  resourcesNeeded: z.array(z.string().max(80)).max(15).optional(),
  urgency: UrgencyLevelSchema.optional(),
  operatorNote: z.string().max(400).nullable().optional(),
  operatorLabel: z.string().max(100).optional(),
  incident: z.any().optional(),
});

const MergeRequestSchema = z.object({
  sourceIncidentId: z.string().min(1),
  targetIncidentId: z.string().min(1),
  operatorLabel: z.string().max(100).optional(),
});

const UnmergeRequestSchema = z.object({
  incidentId: z.string().min(1),
  linkId: z.string().min(1),
  operatorLabel: z.string().max(100).optional(),
});

function parseCsvRows(csvText: string): {
  rows: Array<{ rowNumber: number; message: string; channel: string }>;
  parseErrors: Array<{ rowNumber: number; error: string }>;
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return {
      rows: [],
      parseErrors: [
        { rowNumber: 1, error: "CSV must contain header row and at least one message row." },
      ],
    };
  }

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes && ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase());
  const msgIdx = headers.indexOf("message");
  const channelIdx = headers.indexOf("channel");

  if (msgIdx < 0) {
    return {
      rows: [],
      parseErrors: [
        {
          rowNumber: 1,
          error: "Unsupported CSV schema: required column 'message' not found in header.",
        },
      ],
    };
  }

  const rows: Array<{ rowNumber: number; message: string; channel: string }> = [];
  const parseErrors: Array<{ rowNumber: number; error: string }> = [];

  for (let i = 1; i < lines.length && i <= 50; i++) {
    const cols = splitLine(lines[i]);
    const msg = cols[msgIdx] ?? "";
    if (!msg || msg.length > 2000) {
      parseErrors.push({
        rowNumber: i + 1,
        error: msg ? "Message exceeds 2000 characters" : "Empty message field",
      });
      continue;
    }
    const ch = channelIdx >= 0 && cols[channelIdx] ? cols[channelIdx] : "csv_import";
    rows.push({ rowNumber: i + 1, message: msg, channel: ch });
  }

  return { rows, parseErrors };
}

export function createTriageRouter(sharedStore?: CrisisSenseStore): Router {
  const router = Router();
  const store = sharedStore ?? new CrisisSenseStore();

  router.get("/health", async (_req, res) => {
    const dbStatus = await store.checkDbHealth();
    res.json({
      ok: true,
      service: "CrisisSense Triage Command Center API",
      schemaVersion: "2.0.0",
      geminiConfigured: isGeminiConfigured(),
      geminiModel: getGeminiModelName(),
      dbMode: dbStatus.dbMode,
      dbConnected: dbStatus.dbConnected,
      dbNote: dbStatus.note,
      timestamp: new Date().toISOString(),
    });
  });

  router.get("/system/status", async (_req, res) => {
    const dbStatus = await store.checkDbHealth();
    res.json({
      geminiConfigured: isGeminiConfigured(),
      geminiModel: getGeminiModelName(),
      dbMode: dbStatus.dbMode,
      dbConnected: dbStatus.dbConnected,
      databaseUrlConfigured: dbStatus.databaseUrlConfigured,
      dbNote: dbStatus.note,
      prompts: PROMPT_REGISTRY,
      sectors: SECTOR_OPTIONS,
      limits: {
        maxBodySize: "256kb",
        maxBatchRows: 50,
        rateLimitWindowMs: Number.parseInt(
          process.env.RATE_LIMIT_WINDOW_MS ?? "60000",
          10,
        ),
        rateLimitMaxRequests: Number.parseInt(
          process.env.RATE_LIMIT_MAX_REQUESTS ?? "120",
          10,
        ),
      },
      errorLogs: store.errorLogs,
    });
  });

  router.get("/prompts", (_req, res) => {
    res.json({
      prompts: PROMPT_REGISTRY,
      sectors: SECTOR_OPTIONS,
    });
  });

  router.get("/simulate-night", (_req, res) => {
    res.json({
      scenarioId: "cyclone-haldia-night-v2",
      isSynthetic: true,
      waves: SIMULATE_NIGHT_FEED,
      total: SIMULATE_NIGHT_FEED.length,
      sessionStatus: store.lastSimulationStatus,
    });
  });

  router.get("/incidents", (req, res) => {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(String(req.query.limit ?? "50"), 10) || 50),
    );
    const urgency = typeof req.query.urgency === "string" ? req.query.urgency : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const language = typeof req.query.language === "string" ? req.query.language : "";
    const resource = typeof req.query.resource === "string" ? req.query.resource : "";
    const search =
      typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    let items = sortIncidentsForQueue(store.incidents);

    if (urgency && urgency !== "All") {
      items = items.filter((i) => i.urgency === urgency);
    }
    if (status && status !== "All") {
      if (status === "active") {
        items = items.filter((i) => i.verificationStatus !== "rejected");
      } else {
        items = items.filter((i) => i.verificationStatus === status);
      }
    }
    if (language && language !== "All") {
      items = items.filter(
        (i) => i.language === language || i.detectedLanguages.includes(language),
      );
    }
    if (resource && resource !== "All") {
      items = items.filter((i) => i.resourcesNeeded.includes(resource));
    }
    if (search) {
      items = items.filter(
        (i) =>
          i.id.toLowerCase().includes(search) ||
          i.maskedMessage.toLowerCase().includes(search) ||
          (i.location ?? "").toLowerCase().includes(search),
      );
    }

    const total = items.length;
    const paged = items.slice((page - 1) * limit, page * limit);

    res.json({
      incidents: paged,
      total,
      page,
      limit,
      duplicateCandidates: store.duplicateCandidates,
      auditEvents: store.auditEvents.slice(0, 60),
      geminiConfigured: isGeminiConfigured(),
    });
  });

  router.get("/incidents/:id", (req, res) => {
    const incident = store.incidents.find((i) => i.id === req.params.id);
    if (!incident) {
      res.status(404).json({ error: "Incident not found" });
      return;
    }
    const history = store.auditEvents.filter((a) => a.incidentId === incident.id);
    const candidates = store.duplicateCandidates.filter(
      (c) => c.sourceIncidentId === incident.id || c.targetIncidentId === incident.id,
    );
    res.json({ incident, auditHistory: history, duplicateCandidates: candidates });
  });

  router.post("/incidents/reset", (_req, res) => {
    store.resetAll();
    res.json({ ok: true, incidents: [] });
  });

  router.post("/triage", async (req, res) => {
    const parsed = SingleTriageRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid triage request payload",
        details: parsed.error.flatten(),
      });
      return;
    }

    const idempKey =
      parsed.data.idempotencyKey ||
      (typeof req.headers["x-idempotency-key"] === "string"
        ? req.headers["x-idempotency-key"]
        : null);

    if (idempKey && store.seenIdempotencyKeys.has(idempKey)) {
      const cached = store.seenIdempotencyKeys.get(idempKey)!;
      res.json({
        incident: cached,
        deduplicatedSubmission: true,
        mergedIntoExisting: false,
        pipelineMode: cached.pipelineMode,
        incidents: sortIncidentsForQueue(store.incidents),
        duplicateCandidates: store.duplicateCandidates,
        auditEvents: store.auditEvents.slice(0, 60),
      });
      return;
    }

    const activeContext: IncidentRecord[] = Array.isArray(
      parsed.data.existingIncidents,
    )
      ? (parsed.data.existingIncidents as IncidentRecord[])
      : store.incidents;

    const outcome = await runTriagePipeline(parsed.data.message, {
      existingIncidents: activeContext,
      useDemoRuleEngine: parsed.data.useDemoRuleEngine,
      simulateApiFailure: parsed.data.simulateApiFailure,
      channel: parsed.data.channel,
      idempotencyKey: idempKey,
      timestampOverride: parsed.data.timestampOverride,
      isSyntheticDemo: parsed.data.isSyntheticDemo,
    });

    if (outcome.apiErrorMessage) {
      store.recordSanitizedError("gemini_pipeline", outcome.apiErrorMessage);
    }

    store.upsertIncident(outcome.incident);
    store.addDuplicateCandidates(outcome.newDuplicateCandidates);
    store.addAuditEvents(outcome.auditEvents);

    if (idempKey) {
      store.seenIdempotencyKeys.set(idempKey, outcome.incident);
    }

    res.json({
      incident: outcome.incident,
      mergedIntoExisting: outcome.mergedIntoExisting,
      duplicateCandidates: store.duplicateCandidates,
      pipelineMode: outcome.pipelineMode,
      incidents: sortIncidentsForQueue(store.incidents),
      auditEvents: store.auditEvents.slice(0, 60),
    });
  });

  router.post("/triage/bulk", async (req, res) => {
    const parsed = BulkTriageRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid bulk triage payload",
        details: parsed.error.flatten(),
      });
      return;
    }

    const workingList: IncidentRecord[] = Array.isArray(
      parsed.data.existingIncidents,
    )
      ? [...(parsed.data.existingIncidents as IncidentRecord[])]
      : [...store.incidents];

    const outcomes: Array<{
      index: number;
      status: "processed" | "failed";
      incidentId: string;
      error?: string;
    }> = [];
    let mergeCount = 0;
    let failedCount = 0;

    for (let i = 0; i < parsed.data.messages.length; i++) {
      const item = parsed.data.messages[i];
      const msg = typeof item === "string" ? item : item.message;
      const channel = typeof item === "string" ? "bulk" : item.channel ?? "bulk";

      const outcome = await runTriagePipeline(msg, {
        existingIncidents: workingList,
        useDemoRuleEngine: parsed.data.useDemoRuleEngine,
        simulateApiFailure: parsed.data.simulateApiFailure,
        channel,
        isSyntheticDemo: parsed.data.isSyntheticDemo,
      });

      if (outcome.incident.processingStatus === "failed") {
        failedCount += 1;
        store.recordSanitizedError(
          "bulk_triage",
          outcome.apiErrorMessage ?? "Extraction failed",
        );
        outcomes.push({
          index: i,
          status: "failed",
          incidentId: outcome.incident.id,
          error: outcome.apiErrorMessage ?? "Processing failed",
        });
      } else {
        outcomes.push({
          index: i,
          status: "processed",
          incidentId: outcome.incident.id,
        });
      }

      if (outcome.mergedIntoExisting) {
        mergeCount += 1;
        const idx = workingList.findIndex((x) => x.id === outcome.incident.id);
        if (idx >= 0) workingList[idx] = outcome.incident;
      } else {
        workingList.push(outcome.incident);
      }

      store.upsertIncident(outcome.incident);
      store.addDuplicateCandidates(outcome.newDuplicateCandidates);
      store.addAuditEvents(outcome.auditEvents);
    }

    const sortedWorking = sortIncidentsForQueue(workingList);
    res.json({
      totalCount: parsed.data.messages.length,
      succeededCount: parsed.data.messages.length - failedCount,
      failedCount,
      mergeCount,
      outcomes,
      incidents: sortedWorking,
      duplicateCandidates: store.duplicateCandidates,
      auditEvents: store.auditEvents.slice(0, 60),
    });
  });

  router.post("/triage/csv", async (req, res) => {
    const parsed = CsvImportRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid CSV payload" });
      return;
    }

    const { rows, parseErrors } = parseCsvRows(parsed.data.csvText);
    if (rows.length === 0) {
      res.status(400).json({
        error: parseErrors[0]?.error ?? "No valid rows found in CSV",
        parseErrors,
      });
      return;
    }

    const workingList: IncidentRecord[] = Array.isArray(
      parsed.data.existingIncidents,
    )
      ? [...(parsed.data.existingIncidents as IncidentRecord[])]
      : [...store.incidents];

    let failedCount = parseErrors.length;
    const rowResults: Array<{ rowNumber: number; status: string; incidentId?: string; error?: string }> =
      parseErrors.map((e) => ({
        rowNumber: e.rowNumber,
        status: "validation_error",
        error: e.error,
      }));

    for (const row of rows) {
      const outcome = await runTriagePipeline(row.message, {
        existingIncidents: workingList,
        useDemoRuleEngine: parsed.data.useDemoRuleEngine,
        simulateApiFailure: parsed.data.simulateApiFailure,
        channel: row.channel,
      });
      if (outcome.incident.processingStatus === "failed") failedCount += 1;
      rowResults.push({
        rowNumber: row.rowNumber,
        status: outcome.incident.processingStatus,
        incidentId: outcome.incident.id,
        error: outcome.apiErrorMessage ?? undefined,
      });
      if (outcome.mergedIntoExisting) {
        const idx = workingList.findIndex((x) => x.id === outcome.incident.id);
        if (idx >= 0) workingList[idx] = outcome.incident;
      } else {
        workingList.push(outcome.incident);
      }
      store.upsertIncident(outcome.incident);
      store.addDuplicateCandidates(outcome.newDuplicateCandidates);
      store.addAuditEvents(outcome.auditEvents);
    }

    res.json({
      totalCount: rows.length + parseErrors.length,
      succeededCount: rows.length + parseErrors.length - failedCount,
      failedCount,
      rowResults,
      incidents: sortIncidentsForQueue(store.incidents),
      duplicateCandidates: store.duplicateCandidates,
      auditEvents: store.auditEvents.slice(0, 60),
    });
  });

  router.post("/incidents/:id/retry", async (req, res) => {
    const existing = store.incidents.find((i) => i.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Incident not found" });
      return;
    }
    const useDemoRuleEngine = req.body?.useDemoRuleEngine !== false;
    const outcome = await runTriagePipeline(existing.maskedMessage, {
      existingIncidents: store.incidents.filter((i) => i.id !== existing.id),
      useDemoRuleEngine,
      channel: existing.channel,
      isSyntheticDemo: existing.isSyntheticDemo,
    });
    const replaced: IncidentRecord = {
      ...outcome.incident,
      id: existing.id,
      createdAt: existing.createdAt,
    };
    store.upsertIncident(replaced);
    store.addAuditEvents([
      {
        id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        incidentId: existing.id,
        actorLabel: "Demo Operator (Local Control Room)",
        eventType: "processing_retried",
        summary: `Retried processing for ${existing.id} (${replaced.processingStatus}).`,
        createdAt: new Date().toISOString(),
      },
    ]);
    res.json({
      incident: replaced,
      incidents: sortIncidentsForQueue(store.incidents),
      auditEvents: store.auditEvents.slice(0, 60),
    });
  });

  router.patch("/incidents/:id/verify", (req, res) => {
    const parsed = OperatorVerifyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid operator verification payload",
        details: parsed.error.flatten(),
      });
      return;
    }

    const existing =
      store.incidents.find((i) => i.id === req.params.id) ??
      (parsed.data.incident as IncidentRecord | undefined);

    if (!existing) {
      res.status(404).json({ error: "Incident not found" });
      return;
    }

    const { updated, auditEvent } = applyOperatorAction(existing, parsed.data);
    store.upsertIncident(updated);
    store.addAuditEvents([auditEvent]);

    res.json({
      incident: updated,
      incidents: sortIncidentsForQueue(store.incidents),
      auditEvents: store.auditEvents.slice(0, 60),
    });
  });

  router.get("/duplicates", (_req, res) => {
    res.json({ duplicateCandidates: store.duplicateCandidates });
  });

  router.post("/duplicates/merge", (req, res) => {
    const parsed = MergeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid merge request" });
      return;
    }
    try {
      const { target, auditEvent } = store.mergeDuplicateIncidents(
        parsed.data.sourceIncidentId,
        parsed.data.targetIncidentId,
        parsed.data.operatorLabel,
      );
      res.json({
        incident: target,
        auditEvent,
        incidents: sortIncidentsForQueue(store.incidents),
        duplicateCandidates: store.duplicateCandidates,
        auditEvents: store.auditEvents.slice(0, 60),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Merge failed",
      });
    }
  });

  router.post("/duplicates/unmerge", async (req, res) => {
    const parsed = UnmergeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid unmerge request" });
      return;
    }
    try {
      const result = await store.unmergeReport(
        parsed.data.incidentId,
        parsed.data.linkId,
        parsed.data.operatorLabel,
      );
      res.json({
        ...result,
        incidents: sortIncidentsForQueue(store.incidents),
        auditEvents: store.auditEvents.slice(0, 60),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Unmerge failed",
      });
    }
  });

  router.post("/duplicates/:id/dismiss", (req, res) => {
    const updated = store.dismissDuplicateCandidate(req.params.id);
    if (!updated) {
      res.status(404).json({ error: "Duplicate candidate not found" });
      return;
    }
    res.json({
      candidate: updated,
      duplicateCandidates: store.duplicateCandidates,
      auditEvents: store.auditEvents.slice(0, 60),
    });
  });

  router.get("/map/verified", (_req, res) => {
    const verifiedIncidents = store.incidents.filter(
      (inc) =>
        inc.locationVerified &&
        inc.verificationStatus === "verified" &&
        inc.coordinates !== null,
    );
    res.json({
      verifiedIncidents,
      excludedCount: store.incidents.length - verifiedIncidents.length,
    });
  });

  router.get("/audit", (_req, res) => {
    res.json({
      auditEvents: store.auditEvents,
      errorLogs: store.errorLogs,
    });
  });

  router.get("/eval", async (req, res) => {
    if (req.query.cachedOnly === "true") {
      res.json({
        evaluated: Boolean(store.lastEvaluation),
        summary: store.lastEvaluation,
      });
      return;
    }
    const useLive = req.query.live === "true" && isGeminiConfigured();
    const summary = await runTrustEvaluation({ useDemoRuleEngine: !useLive });
    store.lastEvaluation = summary;
    res.json(summary);
  });

  return router;
}
