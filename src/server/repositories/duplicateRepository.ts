import crypto from "node:crypto";
import type { AuditEventRecord, DuplicateCandidateRecord, IncidentRecord } from "../../shared/types.js";
import type { IncidentRepository } from "./incidentRepository.js";

/**
 * Merges two located incidents into a single target cluster while preserving reversible
 * source report links and rejecting self-merges or missing-location merges.
 * @param repo - Active incident repository.
 * @param sourceId - Source incident ID to fold into target.
 * @param targetId - Target parent incident ID.
 * @param operatorLabel - Human operator identifier.
 * @returns Updated target incident and audit event.
 * @throws {Error} When IDs are missing, identical, or either lacks location evidence.
 */
export function mergeDuplicateIncidentsInRepo(
  repo: IncidentRepository,
  sourceId: string,
  targetId: string,
  operatorLabel = "Demo Operator (Local Control Room)",
): { target: IncidentRecord; auditEvent: AuditEventRecord } {
  const source = repo.incidents.find((i) => i.id === sourceId);
  const target = repo.incidents.find((i) => i.id === targetId);
  if (!source || !target) {
    throw new Error("Source or target incident not found");
  }
  if (source.id === target.id) {
    throw new Error("Cannot merge an incident with itself");
  }
  if (!source.location || !target.location) {
    throw new Error("Conservative merge invariant: cannot merge without location evidence on both incidents");
  }

  const nowIso = new Date().toISOString();
  const transferred = source.mergedReports.map((r) => ({
    ...r,
    linkType: "merged_duplicate" as const,
    active: true,
  }));

  const updatedTarget: IncidentRecord = {
    ...target,
    updatedAt: nowIso,
    injuries: Array.from(new Set([...target.injuries, ...source.injuries])),
    resourcesNeeded: Array.from(new Set([...target.resourcesNeeded, ...source.resourcesNeeded])),
    mergedReports: [...target.mergedReports, ...transferred],
    reason: `${target.reason} Operator merged duplicate ${source.id}.`,
  };

  repo.incidents = repo.incidents.filter((i) => i.id !== source.id);
  repo.upsertIncident(updatedTarget);

  repo.duplicateCandidates = repo.duplicateCandidates.map((cand) =>
    (cand.sourceIncidentId === sourceId && cand.targetIncidentId === targetId) ||
    (cand.sourceIncidentId === targetId && cand.targetIncidentId === sourceId)
      ? { ...cand, status: "merged", resolvedAt: nowIso }
      : cand,
  );

  const auditEvent: AuditEventRecord = {
    id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
    incidentId: updatedTarget.id,
    actorLabel: operatorLabel,
    eventType: "operator_merged_duplicate",
    summary: `Merged ${source.id} into ${target.id} (reversible source link preserved).`,
    createdAt: nowIso,
  };
  repo.addAuditEvents([auditEvent]);

  return { target: updatedTarget, auditEvent };
}

/**
 * Marks a duplicate candidate pair as dismissed so both remain independent.
 * @param repo - Active incident repository.
 * @param candidateId - Duplicate candidate identifier.
 * @param operatorLabel - Human operator identifier.
 * @returns Updated candidate record or null if missing.
 */
export function dismissCandidateInRepo(
  repo: IncidentRepository,
  candidateId: string,
  operatorLabel = "Demo Operator (Local Control Room)",
): DuplicateCandidateRecord | null {
  const idx = repo.duplicateCandidates.findIndex((c) => c.id === candidateId);
  if (idx < 0) return null;

  const nowIso = new Date().toISOString();
  const updated: DuplicateCandidateRecord = {
    ...repo.duplicateCandidates[idx],
    status: "dismissed",
    resolvedAt: nowIso,
  };
  repo.duplicateCandidates[idx] = updated;
  repo.addAuditEvents([
    {
      id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      incidentId: updated.sourceIncidentId,
      actorLabel: operatorLabel,
      eventType: "duplicate_dismissed",
      summary: `Dismissed duplicate suggestion between ${updated.sourceIncidentId} and ${updated.targetIncidentId}.`,
      createdAt: nowIso,
    },
  ]);
  return updated;
}
