import { Router } from "express";
import { createTriageController } from "../controllers/triageController.js";
import { createVerificationController } from "../controllers/verificationController.js";
import type { IncidentRepository } from "../repositories/incidentRepository.js";

/**
 * Registers core triage intake, queue listing, retry, and operator verification routes.
 * @param repo - Shared IncidentRepository instance.
 * @returns Configured Express Router.
 */
export function createTriageRoutes(repo: IncidentRepository): Router {
  const router = Router();
  const triage = createTriageController(repo);
  const verify = createVerificationController(repo);

  router.get("/incidents", triage.listIncidents);
  router.post("/incidents/reset", triage.resetIncidents);
  router.get("/incidents/:id", triage.getIncidentDetail);
  router.post("/triage", triage.triageSingle);
  router.post("/triage/bulk", triage.triageBulk);
  router.post("/triage/csv", triage.triageCsv);
  router.post("/incidents/:id/retry", verify.retryIncident);
  router.patch("/incidents/:id/verify", verify.verifyIncident);
  return router;
}
