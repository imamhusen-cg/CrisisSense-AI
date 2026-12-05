import { Router } from "express";
import { createOpsController } from "../controllers/opsController.js";
import type { IncidentRepository } from "../repositories/incidentRepository.js";

/**
 * Registers health, system configuration, prompt registry, audit, and Trust evaluation routes.
 * @param repo - Shared IncidentRepository instance.
 * @returns Configured Express Router.
 */
export function createHealthRoutes(repo: IncidentRepository): Router {
  const router = Router();
  const ctrl = createOpsController(repo);
  router.get("/health", ctrl.health);
  router.get("/system/status", ctrl.systemStatus);
  router.get("/prompts", ctrl.listPrompts);
  router.get("/audit", ctrl.getAudit);
  router.get("/eval", ctrl.runEval);
  return router;
}
