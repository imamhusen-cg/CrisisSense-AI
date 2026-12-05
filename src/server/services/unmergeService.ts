import crypto from "node:crypto";
import type { AuditEventRecord, IncidentRecord } from "../../shared/types.js";
import type { IncidentRepository } from "../repositories/incidentRepository.js";
import { runTriagePipeline } from "./triagePipelineService.js";

/**
 * Reverses a previous duplicate merge by deactivating the link and restoring a standalone incident.
 * @param repo - Active IncidentRepository.
 * @param incidentId - Parent incident ID.
 * @param linkId - Active merged_duplicate link ID to detach.
 * @param operatorLabel - Human operator identifier.
 * @returns Updated parent incident, restored standalone incident, and audit event.
 * @throws {Error} When parent, active link, or non-primary link constraint fails.
 */
export async function unmergeLinkedReport(
  repo: IncidentRepository,
  incidentId: string,
  linkId: string,
  operatorLabel = "Demo Operator (Local Control Room)",
): Promise<{ updatedParent: IncidentRecord; restoredIncident: IncidentRecord; auditEvent: AuditEventRecord }> {
  const parent = repo.incidents.find((i) => i.id === incidentId);
  if (!parent) throw new Error("Incident not found");
  const link = parent.mergedReports.find((l) => l.id === linkId && l.active);
  if (!link) throw new Error("Active merged report link not found");
  if (link.linkType === "primary") throw new Error("Cannot unmerge primary report from its own incident");

  const nowIso = new Date().toISOString();
  const updatedParent: IncidentRecord = {
    ...parent,
    updatedAt: nowIso,
    mergedReports: parent.mergedReports.map((l) => (l.id === linkId ? { ...l, active: false } : l)),
  };
  repo.upsertIncident(updatedParent);

  const outcome = await runTriagePipeline(link.maskedMessage, {
    useDemoRuleEngine: true,
    existingIncidents: [],
    channel: link.channel,
    timestampOverride: link.timestamp,
    isSyntheticDemo: parent.isSyntheticDemo,
  });
  const restoredIncident: IncidentRecord = {
    ...outcome.incident,
    verificationStatus: "needs_human_verification",
    verificationReasons: Array.from(
      new Set([...outcome.incident.verificationReasons, `Unmerged from ${parent.id} by operator`]),
    ),
  };
  repo.upsertIncident(restoredIncident);

  const auditEvent: AuditEventRecord = {
    id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
    incidentId: parent.id,
    actorLabel: operatorLabel,
    eventType: "operator_unmerged_report",
    summary: `Unmerged report ${link.sourceMessageId} from ${parent.id} into standalone ${restoredIncident.id}.`,
    createdAt: nowIso,
  };
  repo.addAuditEvents([auditEvent]);

  return { updatedParent, restoredIncident, auditEvent };
}
