import { Router } from "express";
import { createOpsController } from "../controllers/opsController.js";
import { createVerificationController } from "../controllers/verificationController.js";
import type { IncidentRepository } from "../repositories/incidentRepository.js";

/**
 * Registers simulation replay, conservative duplicate management, and verified map routes.
 * @param repo - Shared IncidentRepository instance.
 * @returns Configured Express Router.
 */
export function createOpsRoutes(repo: IncidentRepository): Router {
  const router = Router();
  const ops = createOpsController(repo);
  const verify = createVerificationController(repo);

  router.get("/simulate-night", ops.getSimulateNight);
  router.get("/map/verified", ops.getVerifiedMap);
  router.get("/duplicates", verify.listDuplicates);
  router.post("/duplicates/merge", verify.mergeDuplicates);
  router.post("/duplicates/unmerge", verify.unmergeDuplicate);
  router.post("/duplicates/:id/dismiss", verify.dismissCandidate);
  return router;
}
