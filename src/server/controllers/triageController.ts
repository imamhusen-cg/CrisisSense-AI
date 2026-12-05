import type { Request, Response } from "express";
import type { IncidentRecord } from "../../shared/types.js";
import type { IncidentRepository } from "../repositories/incidentRepository.js";
import { sortIncidentsForQueue } from "../services/prioritizerService.js";
import { runTriagePipeline } from "../services/triagePipelineService.js";
import { SingleTriageRequestSchema } from "../utils/validationSchemas.js";
import { handleBulkTriageRequest, handleCsvTriageRequest } from "./batchTriageController.js";

/**
 * Creates HTTP controllers for listing, triaging single/bulk/CSV messages, and resetting queue.
 * @param repo - Shared IncidentRepository instance.
 * @returns Controller handler map.
 */
export function createTriageController(repo: IncidentRepository) {
  return {
    listIncidents(req: Request, res: Response): void {
      const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? "50"), 10) || 50));
      const urgency = typeof req.query.urgency === "string" ? req.query.urgency : "";
      const status = typeof req.query.status === "string" ? req.query.status : "";
      const language = typeof req.query.language === "string" ? req.query.language : "";
      const resource = typeof req.query.resource === "string" ? req.query.resource : "";
      const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
      const cacheKey = `${page}:${limit}:${urgency}:${status}:${language}:${resource}:${search}`;

      const cached = repo.queryCache.get(cacheKey);
      let items = cached.hit && !cached.stale && cached.value ? cached.value : sortIncidentsForQueue(repo.incidents);
      if (!cached.hit || cached.stale) repo.queryCache.set(cacheKey, items);

      if (urgency && urgency !== "All") items = items.filter((i) => i.urgency === urgency);
      if (status && status !== "All") {
        items =
          status === "active"
            ? items.filter((i) => i.verificationStatus !== "rejected")
            : items.filter((i) => i.verificationStatus === status);
      }
      if (language && language !== "All")
        items = items.filter((i) => i.language === language || i.detectedLanguages.includes(language));
      if (resource && resource !== "All") items = items.filter((i) => i.resourcesNeeded.includes(resource));
      if (search)
        items = items.filter((i) => `${i.id} ${i.maskedMessage} ${i.location ?? ""}`.toLowerCase().includes(search));

      res.json({
        incidents: items.slice((page - 1) * limit, page * limit),
        total: items.length,
        page,
        limit,
        duplicateCandidates: repo.duplicateCandidates,
        auditEvents: repo.auditEvents.slice(0, 60),
      });
    },

    getIncidentDetail(req: Request, res: Response): void {
      const incident = repo.incidents.find((i) => i.id === req.params.id);
      if (!incident) {
        res.status(404).json({ error: "Incident not found" });
        return;
      }
      res.json({
        incident,
        auditHistory: repo.auditEvents.filter((a) => a.incidentId === incident.id),
        duplicateCandidates: repo.duplicateCandidates.filter(
          (c) => c.sourceIncidentId === incident.id || c.targetIncidentId === incident.id,
        ),
      });
    },

    resetIncidents(_req: Request, res: Response): void {
      repo.resetAll();
      res.json({ ok: true, incidents: [] });
    },

    async triageSingle(req: Request, res: Response): Promise<void> {
      const parsed = SingleTriageRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid triage request payload", details: parsed.error.flatten() });
        return;
      }
      const idempKey =
        parsed.data.idempotencyKey ||
        (typeof req.headers["x-idempotency-key"] === "string" ? req.headers["x-idempotency-key"] : null);
      const cached = idempKey ? repo.seenIdempotencyKeys.get(idempKey) : undefined;
      if (cached) {
        res.json({
          incident: cached,
          deduplicatedSubmission: true,
          mergedIntoExisting: false,
          pipelineMode: cached.pipelineMode,
          incidents: sortIncidentsForQueue(repo.incidents),
          duplicateCandidates: repo.duplicateCandidates,
          auditEvents: repo.auditEvents.slice(0, 60),
        });
        return;
      }

      const context = Array.isArray(parsed.data.existingIncidents)
        ? (parsed.data.existingIncidents as IncidentRecord[])
        : repo.incidents;
      const outcome = await runTriagePipeline(parsed.data.message, {
        existingIncidents: context,
        useDemoRuleEngine: parsed.data.useDemoRuleEngine,
        simulateApiFailure: parsed.data.simulateApiFailure,
        channel: parsed.data.channel,
        idempotencyKey: idempKey,
        timestampOverride: parsed.data.timestampOverride,
        isSyntheticDemo: parsed.data.isSyntheticDemo,
      });

      if (outcome.apiErrorMessage) repo.recordSanitizedError("gemini_pipeline", outcome.apiErrorMessage);
      repo.upsertIncident(outcome.incident);
      repo.addDuplicateCandidates(outcome.newDuplicateCandidates);
      repo.addAuditEvents(outcome.auditEvents);
      if (idempKey) repo.seenIdempotencyKeys.set(idempKey, outcome.incident);

      res.json({
        incident: outcome.incident,
        mergedIntoExisting: outcome.mergedIntoExisting,
        duplicateCandidates: repo.duplicateCandidates,
        pipelineMode: outcome.pipelineMode,
        incidents: sortIncidentsForQueue(repo.incidents),
        auditEvents: repo.auditEvents.slice(0, 60),
      });
    },

    triageBulk: (req: Request, res: Response) => handleBulkTriageRequest(repo, req, res),
    triageCsv: (req: Request, res: Response) => handleCsvTriageRequest(repo, req, res),
  };
}
