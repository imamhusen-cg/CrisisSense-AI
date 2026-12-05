import crypto from "node:crypto";
import type { Request, Response } from "express";
import type { IncidentRecord } from "../../shared/types.js";
import { dismissCandidateInRepo, mergeDuplicateIncidentsInRepo } from "../repositories/duplicateRepository.js";
import type { IncidentRepository } from "../repositories/incidentRepository.js";
import { sortIncidentsForQueue } from "../services/prioritizerService.js";
import { runTriagePipeline } from "../services/triagePipelineService.js";
import { applyOperatorAction, unmergeLinkedReport } from "../services/verificationService.js";
import { MergeRequestSchema, OperatorVerifyRequestSchema, UnmergeRequestSchema } from "../utils/validationSchemas.js";

/**
 * Creates HTTP controllers for operator verification, retry, and reversible duplicate merge/unmerge.
 * @param repo - Shared IncidentRepository instance.
 * @returns Controller handler map.
 */
export function createVerificationController(repo: IncidentRepository) {
  return {
    verifyIncident(req: Request, res: Response): void {
      const parsed = OperatorVerifyRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid operator verification payload", details: parsed.error.flatten() });
        return;
      }
      const existing =
        repo.incidents.find((i) => i.id === req.params.id) ?? (parsed.data.incident as IncidentRecord | undefined);
      if (!existing) {
        res.status(404).json({ error: "Incident not found" });
        return;
      }
      const { updated, auditEvent } = applyOperatorAction(existing, parsed.data);
      repo.upsertIncident(updated);
      repo.addAuditEvents([auditEvent]);
      res.json({
        incident: updated,
        incidents: sortIncidentsForQueue(repo.incidents),
        auditEvents: repo.auditEvents.slice(0, 60),
      });
    },

    async retryIncident(req: Request, res: Response): Promise<void> {
      const existing = repo.incidents.find((i) => i.id === req.params.id);
      if (!existing) {
        res.status(404).json({ error: "Incident not found" });
        return;
      }
      const useDemoRuleEngine = req.body?.useDemoRuleEngine !== false;
      const outcome = await runTriagePipeline(existing.maskedMessage, {
        existingIncidents: repo.incidents.filter((i) => i.id !== existing.id),
        useDemoRuleEngine,
        channel: existing.channel,
        isSyntheticDemo: existing.isSyntheticDemo,
      });
      const replaced: IncidentRecord = { ...outcome.incident, id: existing.id, createdAt: existing.createdAt };
      repo.upsertIncident(replaced);
      repo.addAuditEvents([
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
        incidents: sortIncidentsForQueue(repo.incidents),
        auditEvents: repo.auditEvents.slice(0, 60),
      });
    },

    listDuplicates(_req: Request, res: Response): void {
      res.json({ duplicateCandidates: repo.duplicateCandidates });
    },

    mergeDuplicates(req: Request, res: Response): void {
      const parsed = MergeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid merge request" });
        return;
      }
      try {
        const { target, auditEvent } = mergeDuplicateIncidentsInRepo(
          repo,
          parsed.data.sourceIncidentId,
          parsed.data.targetIncidentId,
          parsed.data.operatorLabel,
        );
        res.json({
          incident: target,
          auditEvent,
          incidents: sortIncidentsForQueue(repo.incidents),
          duplicateCandidates: repo.duplicateCandidates,
          auditEvents: repo.auditEvents.slice(0, 60),
        });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : "Merge failed" });
      }
    },

    async unmergeDuplicate(req: Request, res: Response): Promise<void> {
      const parsed = UnmergeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid unmerge request" });
        return;
      }
      try {
        const result = await unmergeLinkedReport(
          repo,
          parsed.data.incidentId,
          parsed.data.linkId,
          parsed.data.operatorLabel,
        );
        res.json({
          ...result,
          incidents: sortIncidentsForQueue(repo.incidents),
          auditEvents: repo.auditEvents.slice(0, 60),
        });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : "Unmerge failed" });
      }
    },

    dismissCandidate(req: Request, res: Response): void {
      const updated = dismissCandidateInRepo(repo, String(req.params.id));
      if (!updated) {
        res.status(404).json({ error: "Duplicate candidate not found" });
        return;
      }
      res.json({
        candidate: updated,
        duplicateCandidates: repo.duplicateCandidates,
        auditEvents: repo.auditEvents.slice(0, 60),
      });
    },
  };
}
