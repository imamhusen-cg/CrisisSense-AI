import type { Request, Response } from "express";
import { PROMPT_REGISTRY } from "../prompts/registry.js";
import { SIMULATE_NIGHT_FEED } from "../repositories/evalDatasetRepository.js";
import { SECTOR_OPTIONS } from "../repositories/gazetteerRepository.js";
import { getGeminiModelName, isGeminiConfigured } from "../repositories/geminiRepository.js";
import type { IncidentRepository } from "../repositories/incidentRepository.js";
import { runTrustEvaluation } from "../services/evalService.js";

/**
 * Creates HTTP controllers for system health, prompts, simulation feed, verified map, audit logs, and Trust evals.
 * @param repo - Shared IncidentRepository instance.
 * @returns Controller handler map.
 */
export function createOpsController(repo: IncidentRepository) {
  return {
    async health(_req: Request, res: Response): Promise<void> {
      const dbStatus = await repo.checkDbHealth();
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
    },

    async systemStatus(_req: Request, res: Response): Promise<void> {
      const dbStatus = await repo.checkDbHealth();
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
          rateLimitWindowMs: Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? "60000", 10),
          rateLimitMaxRequests: Number.parseInt(process.env.RATE_LIMIT_MAX_REQUESTS ?? "120", 10),
        },
        errorLogs: repo.errorLogs,
      });
    },

    listPrompts(_req: Request, res: Response): void {
      res.json({ prompts: PROMPT_REGISTRY, sectors: SECTOR_OPTIONS });
    },

    getSimulateNight(_req: Request, res: Response): void {
      res.json({
        scenarioId: "cyclone-haldia-night-v2",
        isSynthetic: true,
        waves: SIMULATE_NIGHT_FEED,
        total: SIMULATE_NIGHT_FEED.length,
        sessionStatus: repo.lastSimulationStatus,
      });
    },

    getVerifiedMap(_req: Request, res: Response): void {
      const verifiedIncidents = repo.incidents.filter(
        (inc) => inc.locationVerified && inc.verificationStatus === "verified" && inc.coordinates !== null,
      );
      res.json({ verifiedIncidents, excludedCount: repo.incidents.length - verifiedIncidents.length });
    },

    getAudit(_req: Request, res: Response): void {
      res.json({ auditEvents: repo.auditEvents, errorLogs: repo.errorLogs });
    },

    async runEval(req: Request, res: Response): Promise<void> {
      if (req.query.cachedOnly === "true") {
        res.json({ evaluated: Boolean(repo.lastEvaluation), summary: repo.lastEvaluation });
        return;
      }
      const useLive = req.query.live === "true" && isGeminiConfigured();
      const cacheKey = useLive ? "eval:live" : "eval:demo";
      const cached = repo.evalCache.get(cacheKey);
      if (cached.hit && !cached.stale && cached.value && req.query.refresh !== "true") {
        res.json(cached.value);
        return;
      }
      const summary = await runTrustEvaluation({ useDemoRuleEngine: !useLive });
      repo.lastEvaluation = summary;
      repo.evalCache.set(cacheKey, summary);
      res.json(summary);
    },
  };
}
