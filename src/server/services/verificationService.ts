import crypto from "node:crypto";
import type { AuditEventRecord, IncidentRecord, UrgencyLevel } from "../../shared/types.js";
import {
  normalizeLocationKey,
  resolveGazetteerCoordinates,
  SECTOR_OPTIONS,
} from "../repositories/gazetteerRepository.js";
import { sanitizeCitizenInput } from "../utils/sanitizer.js";

export { unmergeLinkedReport } from "./unmergeService.js";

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

/**
 * Applies a human operator decision (confirm, edit, reject, request_info, or stage_plan)
 * and records an immutable audit event with actor identity and timestamp.
 * @param incident - Target incident record before operator action.
 * @param payload - Verified operator action and optional field overrides.
 * @returns Updated incident record and accompanying audit event.
 */
export function applyOperatorAction(
  incident: IncidentRecord,
  payload: OperatorVerificationPayload,
): { updated: IncidentRecord; auditEvent: AuditEventRecord } {
  const nowIso = new Date().toISOString();
  const actorLabel = payload.operatorLabel || "Demo Operator (Local Control Room)";
  const mkAudit = (eventType: string, summary: string, details?: Record<string, unknown>): AuditEventRecord => ({
    id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
    incidentId: incident.id,
    actorLabel,
    eventType,
    summary,
    details,
    createdAt: nowIso,
  });

  if (payload.action === "stage_plan") {
    const updated: IncidentRecord = {
      ...incident,
      updatedAt: nowIso,
      suggestedPlan: { ...incident.suggestedPlan, operatorStaged: true },
    };
    return {
      updated,
      auditEvent: mkAudit("plan_staged", `Operator staged advisory plan for ${incident.id} (no auto-dispatch).`),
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
    return { updated, auditEvent: mkAudit("operator_rejected", `Rejected ${incident.id}: ${updated.operatorNote}`) };
  }

  if (payload.action === "request_info") {
    const updated: IncidentRecord = {
      ...incident,
      updatedAt: nowIso,
      verificationStatus: "needs_more_info",
      locationVerified: false,
      operatorNote: payload.operatorNote ?? "Requested follow-up location/casualty clarification",
      verifiedByOperatorLabel: actorLabel,
      verifiedAt: nowIso,
    };
    return {
      updated,
      auditEvent: mkAudit("more_info_requested", `Requested more info for ${incident.id}: ${updated.operatorNote}`),
    };
  }

  if (payload.action === "confirm") {
    const coords = incident.coordinates ?? resolveGazetteerCoordinates(incident.location);
    const hasCoords = Boolean(incident.location && coords);
    const updated: IncidentRecord = {
      ...incident,
      updatedAt: nowIso,
      processingStatus: "processed",
      coordinates: coords,
      verificationStatus: "verified",
      locationVerified: hasCoords,
      locationSource: hasCoords ? "gazetteer_verified" : incident.location ? "reported_text" : "none",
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
      auditEvent: mkAudit(
        "operator_confirmed",
        `Confirmed ${incident.id} (${updated.urgency})${hasCoords ? " — plotted on verified map" : ""}.`,
      ),
    };
  }

  const cleanLoc =
    payload.location !== undefined ? sanitizeCitizenInput(payload.location ?? "").cleanText || null : incident.location;
  const sector = payload.sectorKey ? SECTOR_OPTIONS.find((s) => s.canonicalKey === payload.sectorKey)?.sector : null;
  const finalLoc = sector || cleanLoc;
  const coords = resolveGazetteerCoordinates(finalLoc);
  const hasCoords = Boolean(finalLoc && coords);

  const updated: IncidentRecord = {
    ...incident,
    updatedAt: nowIso,
    processingStatus: "processed",
    failureReason: null,
    location: finalLoc,
    normalizedLocation: normalizeLocationKey(finalLoc),
    coordinates: coords,
    locationVerified: hasCoords,
    locationSource: sector ? "operator_pinned" : hasCoords ? "gazetteer_verified" : finalLoc ? "reported_text" : "none",
    peopleCount: payload.peopleCount !== undefined ? payload.peopleCount : incident.peopleCount,
    injuries: payload.injuries ?? incident.injuries,
    resourcesNeeded: payload.resourcesNeeded ?? incident.resourcesNeeded,
    urgency: payload.urgency ?? incident.urgency,
    fieldProvenance: {
      location: finalLoc ? "human_confirmed" : "unknown",
      peopleCount: (payload.peopleCount ?? incident.peopleCount) !== null ? "human_confirmed" : "unknown",
      injuries: (payload.injuries ?? incident.injuries).length > 0 ? "human_confirmed" : "unknown",
      resourcesNeeded: (payload.resourcesNeeded ?? incident.resourcesNeeded).length > 0 ? "human_confirmed" : "unknown",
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
    auditEvent: mkAudit(
      "operator_edited",
      `Edited & confirmed ${incident.id} (Urgency=${updated.urgency}, Location=${updated.location ?? "null"}).`,
      { previousLocation: incident.location, newLocation: updated.location },
    ),
  };
}
