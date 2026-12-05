import type {
  AuditEventRecord,
  DuplicateCandidateRecord,
  IncidentRecord,
  PipelineMode,
  UrgencyLevel,
} from "../../shared/types.ts";
import { postBulkTriage, postCsvTriage, postSingleTriage } from "./intakeApi.ts";

export function upsertSortedClient(list: IncidentRecord[], updated: IncidentRecord): IncidentRecord[] {
  const rank: Record<UrgencyLevel, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };
  const next = list.some((i) => i.id === updated.id)
    ? list.map((i) => (i.id === updated.id ? updated : i))
    : [...list, updated];
  return next.sort((a, b) => {
    const aRej = a.verificationStatus === "rejected" ? 1 : 0;
    const bRej = b.verificationStatus === "rejected" ? 1 : 0;
    if (aRej !== bRej) return aRej - bRej;
    const uDiff = rank[b.urgency] - rank[a.urgency];
    if (uDiff !== 0) return uDiff;
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export interface SubmissionContext {
  incidentsRef: React.MutableRefObject<IncidentRecord[]>;
  useDemoRuleEngine: boolean;
  geminiConfigured: boolean;
  simulateApiFailure: boolean;
  setIsSubmitting: (val: boolean) => void;
  setErrorBanner: (msg: string | null) => void;
  setLastMode: (mode: PipelineMode) => void;
  setIncidents: React.Dispatch<React.SetStateAction<IncidentRecord[]>>;
  setDuplicateCandidates: React.Dispatch<React.SetStateAction<DuplicateCandidateRecord[]>>;
  setAuditEvents: React.Dispatch<React.SetStateAction<AuditEventRecord[]>>;
}

/**
 * Builds single, bulk, CSV, and operator action handlers cleanly separated from hook state setup.
 * @param ctx - SubmissionContext refs and state setters.
 */
export function buildSubmissionHandlers(ctx: SubmissionContext) {
  const single = async (message: string, channel = "web", idempotencyKey?: string, isSyntheticDemo = false) => {
    ctx.setIsSubmitting(true);
    ctx.setErrorBanner(null);
    try {
      const data = await postSingleTriage({
        message,
        channel,
        idempotencyKey,
        useDemoRuleEngine: ctx.useDemoRuleEngine || !ctx.geminiConfigured,
        simulateApiFailure: ctx.simulateApiFailure,
        isSyntheticDemo,
        existingIncidents: ctx.incidentsRef.current,
      });
      ctx.setLastMode(data.pipelineMode);
      ctx.setIncidents((prev) => upsertSortedClient(prev, data.incident));
      if (data.duplicateCandidates) ctx.setDuplicateCandidates(data.duplicateCandidates);
      if (data.auditEvents) ctx.setAuditEvents(data.auditEvents);
    } catch {
      ctx.setErrorBanner("Error communicating with CrisisSense API.");
    } finally {
      ctx.setIsSubmitting(false);
    }
  };

  const bulk = async (messages: string[]) => {
    ctx.setIsSubmitting(true);
    ctx.setErrorBanner(null);
    try {
      const data = await postBulkTriage({
        messages,
        useDemoRuleEngine: ctx.useDemoRuleEngine || !ctx.geminiConfigured,
        simulateApiFailure: ctx.simulateApiFailure,
        existingIncidents: ctx.incidentsRef.current,
      });
      ctx.setIncidents(data.incidents ?? []);
      ctx.setDuplicateCandidates(data.duplicateCandidates ?? []);
      ctx.setAuditEvents(data.auditEvents ?? []);
      return {
        totalCount: data.totalCount,
        succeededCount: data.succeededCount,
        failedCount: data.failedCount,
        mergeCount: data.mergeCount,
      };
    } catch {
      ctx.setErrorBanner("Error processing bulk batch.");
      return null;
    } finally {
      ctx.setIsSubmitting(false);
    }
  };

  const csv = async (csvText: string) => {
    ctx.setIsSubmitting(true);
    ctx.setErrorBanner(null);
    try {
      const data = await postCsvTriage({
        csvText,
        useDemoRuleEngine: ctx.useDemoRuleEngine || !ctx.geminiConfigured,
        simulateApiFailure: ctx.simulateApiFailure,
        existingIncidents: ctx.incidentsRef.current,
      });
      ctx.setIncidents(data.incidents ?? []);
      ctx.setDuplicateCandidates(data.duplicateCandidates ?? []);
      ctx.setAuditEvents(data.auditEvents ?? []);
      return {
        totalCount: data.totalCount,
        succeededCount: data.succeededCount,
        failedCount: data.failedCount,
        rowResults: data.rowResults ?? [],
      };
    } catch (err) {
      ctx.setErrorBanner(err instanceof Error ? err.message : "CSV import failed.");
      return null;
    } finally {
      ctx.setIsSubmitting(false);
    }
  };

  const operatorAction = async (incident: IncidentRecord, payload: Record<string, unknown>) => {
    const res = await fetch(`/api/incidents/${encodeURIComponent(incident.id)}/verify`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, operatorLabel: "Demo Operator (Local Control Room)", incident }),
    }).catch(() => null);
    if (!res?.ok) {
      ctx.setErrorBanner("Failed to save operator decision.");
      return null;
    }
    const data = await res.json();
    ctx.setIncidents((prev) => upsertSortedClient(prev, data.incident));
    if (data.auditEvents) ctx.setAuditEvents(data.auditEvents);
    return data.incident as IncidentRecord;
  };

  return { single, bulk, csv, operatorAction };
}
