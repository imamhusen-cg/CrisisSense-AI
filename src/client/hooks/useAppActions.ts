import type { IncidentRecord, TrustEvalSummary } from "../../shared/types.ts";
import type { useCrisisSenseState } from "./useCrisisSenseState.ts";

/**
 * Secondary API command handlers (retry, merge, dismiss, unmerge, eval, simulation reset).
 * Keeps root App component lightweight and under the 200-line ceiling.
 */
export function useAppActions(
  state: ReturnType<typeof useCrisisSenseState>,
  detailIncident: IncidentRecord | null,
  setDetailIncident: (inc: IncidentRecord | null) => void,
) {
  const verifyAndUpdate = async (inc: IncidentRecord, payload: Record<string, unknown>) => {
    const updated = await state.handleOperatorAction(inc, payload);
    if (updated && detailIncident?.id === updated.id) setDetailIncident(updated);
  };

  const handleRetry = async (inc: IncidentRecord) => {
    const res = await fetch(`/api/incidents/${encodeURIComponent(inc.id)}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ useDemoRuleEngine: !state.geminiConfigured || state.useDemoRuleEngine }),
    }).catch(() => null);
    if (!res?.ok) {
      state.setErrorBanner("Retry failed.");
      return;
    }
    const data = await res.json();
    state.setIncidents(data.incidents ?? []);
    if (data.auditEvents) state.setAuditEvents(data.auditEvents);
  };

  const handleMerge = async (sourceId: string, targetId: string) => {
    const res = await fetch("/api/duplicates/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourceIncidentId: sourceId, targetIncidentId: targetId }),
    });
    if (res.ok) {
      const d = await res.json();
      state.setIncidents(d.incidents ?? []);
      state.setDuplicateCandidates(d.duplicateCandidates ?? []);
      state.setAuditEvents(d.auditEvents ?? []);
    }
  };

  const handleDismiss = async (id: string) => {
    const res = await fetch(`/api/duplicates/${encodeURIComponent(id)}/dismiss`, { method: "POST" });
    if (res.ok) {
      const d = await res.json();
      state.setDuplicateCandidates(d.duplicateCandidates ?? []);
      state.setAuditEvents(d.auditEvents ?? []);
    }
  };

  const handleUnmerge = async (incidentId: string, linkId: string) => {
    const res = await fetch("/api/duplicates/unmerge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incidentId, linkId }),
    });
    if (res.ok) {
      const d = await res.json();
      state.setIncidents(d.incidents ?? []);
      state.setAuditEvents(d.auditEvents ?? []);
      if (detailIncident?.id === incidentId) setDetailIncident(d.updatedParent);
    }
  };

  const handleRunEval = async (live: boolean) => {
    state.setEvalRunning(true);
    try {
      const res = await fetch(`/api/eval?live=${live ? "true" : "false"}`);
      if (!res.ok) throw new Error("Eval failed");
      state.setEvalSummary((await res.json()) as TrustEvalSummary);
    } catch {
      state.setErrorBanner("Evaluation benchmark failed.");
    } finally {
      state.setEvalRunning(false);
    }
  };

  const handleResetSim = async () => {
    state.setSimPlaying(false);
    state.setSimIndex(0);
    setDetailIncident(null);
    state.setIncidents([]);
    state.setDuplicateCandidates([]);
    state.setAuditEvents([]);
    await fetch("/api/incidents/reset", { method: "POST" }).catch(() => {});
  };

  return { verifyAndUpdate, handleRetry, handleMerge, handleDismiss, handleUnmerge, handleRunEval, handleResetSim };
}
