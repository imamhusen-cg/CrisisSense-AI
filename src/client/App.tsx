import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { UI_STRINGS, type UiLocale } from "../shared/i18n.ts";
import type {
  AuditEventRecord,
  DuplicateCandidateRecord,
  IncidentRecord,
  PipelineMode,
  SimulateNightMessage,
  TrustEvalSummary,
  UrgencyLevel,
} from "../shared/schemas.ts";
import { CommandShell, type NavSection } from "./components/CommandShell.tsx";
import { EditIncidentModal } from "./components/EditIncidentModal.tsx";
import { IncidentDetailPanel } from "./components/IncidentDetailPanel.tsx";
import { MessageIntake } from "./components/MessageIntake.tsx";
import { OperationsDashboard } from "./components/OperationsDashboard.tsx";
import { ResourcePlanningView } from "./components/ResourcePlanningView.tsx";
import {
  SettingsHealthView,
  type SystemStatusSnapshot,
} from "./components/SettingsHealthView.tsx";
import { SimulateNightView } from "./components/SimulateNightView.tsx";
import { TriageQueue } from "./components/TriageQueue.tsx";
import { TrustQualityPanel } from "./components/TrustQualityPanel.tsx";
import { VerifiedMapView } from "./components/VerifiedMapView.tsx";
import { VerificationCenter } from "./components/VerificationCenter.tsx";

function upsertSortedClient(
  list: IncidentRecord[],
  updated: IncidentRecord,
): IncidentRecord[] {
  const rank: Record<UrgencyLevel, number> = {
    Critical: 4,
    High: 3,
    Medium: 2,
    Low: 1,
  };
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

export default function App() {
  const [locale, setLocale] = useState<UiLocale>("en");
  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");

  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [duplicateCandidates, setDuplicateCandidates] = useState<
    DuplicateCandidateRecord[]
  >([]);
  const [auditEvents, setAuditEvents] = useState<AuditEventRecord[]>([]);

  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [dbMode, setDbMode] = useState<"postgres_prisma" | "demo_memory">("demo_memory");
  const [dbConnected, setDbConnected] = useState(false);
  const [lastMode, setLastMode] = useState<PipelineMode>("demo_rule_engine");
  const [useDemoRuleEngine, setUseDemoRuleEngine] = useState(false);
  const [simulateApiFailure, setSimulateApiFailure] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [sectors, setSectors] = useState<Array<{ canonicalKey: string; sector: string }>>(
    [],
  );
  const [systemStatus, setSystemStatus] = useState<SystemStatusSnapshot | null>(null);
  const [detailIncident, setDetailIncident] = useState<IncidentRecord | null>(null);
  const [editingIncident, setEditingIncident] = useState<IncidentRecord | null>(null);

  // Simulate Night state
  const [simWaves, setSimWaves] = useState<SimulateNightMessage[]>([]);
  const [simIndex, setSimIndex] = useState(0);
  const [simPlaying, setSimPlaying] = useState(false);
  const [simSpeedMs, setSimSpeedMs] = useState(1600);

  // Trust Eval state (starts null = "Not evaluated" until explicitly evaluated)
  const [evalSummary, setEvalSummary] = useState<TrustEvalSummary | null>(null);
  const [evalRunning, setEvalRunning] = useState(false);

  const incidentsRef = useRef<IncidentRecord[]>(incidents);
  incidentsRef.current = incidents;

  const t = UI_STRINGS[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const refreshSystemStatus = useCallback(async () => {
    const res = await fetch("/api/system/status").catch(() => null);
    if (res?.ok) {
      const s: SystemStatusSnapshot = await res.json();
      setSystemStatus(s);
      setGeminiConfigured(s.geminiConfigured);
      setDbMode(s.dbMode);
      setDbConnected(s.dbConnected);
    }
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const [healthRes, incRes, promptRes, simRes] = await Promise.all([
          fetch("/api/health"),
          fetch("/api/incidents"),
          fetch("/api/prompts"),
          fetch("/api/simulate-night"),
        ]);
        if (healthRes.ok) {
          const h = await healthRes.json();
          setGeminiConfigured(Boolean(h.geminiConfigured));
          setDbMode(h.dbMode ?? "demo_memory");
          setDbConnected(Boolean(h.dbConnected));
          setLastMode(h.geminiConfigured ? "gemini_live" : "demo_rule_engine");
        }
        if (incRes.ok) {
          const data = await incRes.json();
          setIncidents(data.incidents ?? []);
          setDuplicateCandidates(data.duplicateCandidates ?? []);
          setAuditEvents(data.auditEvents ?? []);
        }
        if (promptRes.ok) {
          const p = await promptRes.json();
          setSectors(p.sectors ?? []);
        }
        if (simRes.ok) {
          const s = await simRes.json();
          setSimWaves(s.waves ?? []);
        }
        await refreshSystemStatus();
      } catch {
        setErrorBanner("Unable to reach CrisisSense API server.");
      }
    };
    void bootstrap();
  }, [refreshSystemStatus]);

  useEffect(() => {
    if (activeSection === "settings") {
      void refreshSystemStatus();
    }
  }, [activeSection, refreshSystemStatus]);

  const handleSubmitSingle = useCallback(
    async (
      message: string,
      channel = "web",
      idempotencyKey?: string,
      isSyntheticDemo = false,
    ) => {
      setIsSubmitting(true);
      setErrorBanner(null);
      try {
        const res = await fetch("/api/triage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            channel,
            idempotencyKey,
            useDemoRuleEngine: useDemoRuleEngine || !geminiConfigured,
            simulateApiFailure,
            isSyntheticDemo,
            existingIncidents: incidentsRef.current,
          }),
        });
        if (!res.ok) throw new Error("Triage request failed");
        const data = await res.json();
        setLastMode(data.pipelineMode);
        setIncidents((prev) => upsertSortedClient(prev, data.incident));
        if (data.duplicateCandidates) setDuplicateCandidates(data.duplicateCandidates);
        if (data.auditEvents) setAuditEvents(data.auditEvents);
      } catch {
        setErrorBanner("Error communicating with CrisisSense API.");
      } finally {
        setIsSubmitting(false);
      }
    },
    [useDemoRuleEngine, geminiConfigured, simulateApiFailure],
  );

  const handleSubmitBulk = async (messages: string[]) => {
    setIsSubmitting(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/triage/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages,
          useDemoRuleEngine: useDemoRuleEngine || !geminiConfigured,
          simulateApiFailure,
          existingIncidents: incidentsRef.current,
        }),
      });
      if (!res.ok) throw new Error("Bulk triage request failed");
      const data = await res.json();
      setIncidents(data.incidents ?? []);
      setDuplicateCandidates(data.duplicateCandidates ?? []);
      setAuditEvents(data.auditEvents ?? []);
      if (data.incidents?.[0]) setLastMode(data.incidents[0].pipelineMode);
      return {
        totalCount: data.totalCount,
        succeededCount: data.succeededCount,
        failedCount: data.failedCount,
        mergeCount: data.mergeCount,
      };
    } catch {
      setErrorBanner("Error processing bulk batch.");
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitCsv = async (csvText: string) => {
    setIsSubmitting(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/triage/csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          csvText,
          useDemoRuleEngine: useDemoRuleEngine || !geminiConfigured,
          simulateApiFailure,
          existingIncidents: incidentsRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "CSV import failed");
      setIncidents(data.incidents ?? []);
      setDuplicateCandidates(data.duplicateCandidates ?? []);
      setAuditEvents(data.auditEvents ?? []);
      return {
        totalCount: data.totalCount,
        succeededCount: data.succeededCount,
        failedCount: data.failedCount,
        rowResults: data.rowResults ?? [],
      };
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "CSV import failed.");
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOperatorAction = async (
    incident: IncidentRecord,
    payload: {
      action: "confirm" | "edit" | "reject" | "request_info" | "stage_plan";
      location?: string | null;
      sectorKey?: string | null;
      peopleCount?: number | null;
      injuries?: string[];
      resourcesNeeded?: string[];
      urgency?: UrgencyLevel;
      operatorNote?: string | null;
    },
  ) => {
    try {
      const res = await fetch(
        `/api/incidents/${encodeURIComponent(incident.id)}/verify`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payload,
            operatorLabel: "Demo Operator (Local Control Room)",
            incident,
          }),
        },
      );
      if (!res.ok) throw new Error("Verification failed");
      const data = await res.json();
      setIncidents((prev) => upsertSortedClient(prev, data.incident));
      if (data.auditEvents) setAuditEvents(data.auditEvents);
      if (detailIncident?.id === data.incident.id) {
        setDetailIncident(data.incident);
      }
    } catch {
      setErrorBanner("Failed to save operator decision.");
    }
  };

  const handleRetryIncident = async (incident: IncidentRecord) => {
    try {
      const res = await fetch(
        `/api/incidents/${encodeURIComponent(incident.id)}/retry`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            useDemoRuleEngine: !geminiConfigured || useDemoRuleEngine,
          }),
        },
      );
      if (!res.ok) throw new Error("Retry failed");
      const data = await res.json();
      setIncidents(data.incidents ?? []);
      if (data.auditEvents) setAuditEvents(data.auditEvents);
    } catch {
      setErrorBanner("Retry failed.");
    }
  };

  const handleMergeCandidate = async (sourceId: string, targetId: string) => {
    const res = await fetch("/api/duplicates/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceIncidentId: sourceId,
        targetIncidentId: targetId,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setIncidents(data.incidents ?? []);
      setDuplicateCandidates(data.duplicateCandidates ?? []);
      setAuditEvents(data.auditEvents ?? []);
    }
  };

  const handleDismissCandidate = async (candidateId: string) => {
    const res = await fetch(
      `/api/duplicates/${encodeURIComponent(candidateId)}/dismiss`,
      { method: "POST" },
    );
    if (res.ok) {
      const data = await res.json();
      setDuplicateCandidates(data.duplicateCandidates ?? []);
      setAuditEvents(data.auditEvents ?? []);
    }
  };

  const handleUnmergeLink = async (incidentId: string, linkId: string) => {
    const res = await fetch("/api/duplicates/unmerge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incidentId, linkId }),
    });
    if (res.ok) {
      const data = await res.json();
      setIncidents(data.incidents ?? []);
      setAuditEvents(data.auditEvents ?? []);
      if (detailIncident?.id === incidentId) {
        setDetailIncident(data.updatedParent);
      }
    }
  };

  const stepSimulateNight = useCallback(async () => {
    if (simIndex >= simWaves.length || isSubmitting) {
      setSimPlaying(false);
      return;
    }
    const wave = simWaves[simIndex];
    setSimIndex((idx) => idx + 1);
    await handleSubmitSingle(
      wave.rawMessage,
      wave.channel,
      `sim-${wave.id}-${Date.now()}`,
      true,
    );
  }, [simIndex, simWaves, isSubmitting, handleSubmitSingle]);

  useEffect(() => {
    if (!simPlaying) return;
    if (simIndex >= simWaves.length) {
      setSimPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      void stepSimulateNight();
    }, simSpeedMs);
    return () => clearTimeout(timer);
  }, [simPlaying, simIndex, simWaves.length, simSpeedMs, stepSimulateNight]);

  const handleResetSimulation = async () => {
    setSimPlaying(false);
    setSimIndex(0);
    setDetailIncident(null);
    setIncidents([]);
    setDuplicateCandidates([]);
    setAuditEvents([]);
    await fetch("/api/incidents/reset", { method: "POST" }).catch(() => {});
  };

  const handleRunEval = async (live: boolean) => {
    setEvalRunning(true);
    try {
      const res = await fetch(`/api/eval?live=${live ? "true" : "false"}`);
      if (!res.ok) throw new Error("Eval failed");
      const data: TrustEvalSummary = await res.json();
      setEvalSummary(data);
    } catch {
      setErrorBanner("Evaluation benchmark failed.");
    } finally {
      setEvalRunning(false);
    }
  };

  const counts = useMemo(
    () => ({
      active: incidents.filter((i) => i.verificationStatus !== "rejected").length,
      needsVerification: incidents.filter(
        (i) =>
          i.verificationStatus === "needs_human_verification" ||
          i.verificationStatus === "needs_more_info" ||
          i.processingStatus === "failed",
      ).length,
      verifiedMap: incidents.filter(
        (i) =>
          i.locationVerified === true &&
          i.verificationStatus === "verified" &&
          i.coordinates !== null,
      ).length,
    }),
    [incidents],
  );

  return (
    <CommandShell
      t={t}
      locale={locale}
      onLocaleChange={setLocale}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      geminiConfigured={geminiConfigured}
      dbMode={dbMode}
      dbConnected={dbConnected}
      lastMode={lastMode}
      simulateApiFailure={simulateApiFailure}
      onToggleSimulateApiFailure={() => setSimulateApiFailure((v) => !v)}
      useDemoRuleEngine={useDemoRuleEngine}
      onToggleRuleEngine={() => setUseDemoRuleEngine((v) => !v)}
      counts={counts}
    >
      {errorBanner && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-[#F87171]/50 bg-[#151F33] px-4 py-2.5 text-xs text-[#F87171]"
        >
          {errorBanner}
        </div>
      )}

      {activeSection === "dashboard" && (
        <OperationsDashboard
          t={t}
          incidents={incidents}
          auditEvents={auditEvents}
          geminiConfigured={geminiConfigured}
          dbConnected={dbConnected}
          onNavigate={setActiveSection}
        />
      )}

      {activeSection === "queue" && (
        <TriageQueue
          t={t}
          incidents={incidents}
          onSelectDetail={setDetailIncident}
          onConfirm={(inc) =>
            void handleOperatorAction(inc, { action: "confirm" })
          }
          onEdit={setEditingIncident}
          onReject={(inc) =>
            void handleOperatorAction(inc, {
              action: "reject",
              operatorNote: "Dismissed from Triage Queue",
            })
          }
          onRequestInfo={(inc) =>
            void handleOperatorAction(inc, {
              action: "request_info",
              operatorNote: "Requested location/details follow-up",
            })
          }
          onRetry={(inc) => void handleRetryIncident(inc)}
        />
      )}

      {activeSection === "intake" && (
        <MessageIntake
          isSubmitting={isSubmitting}
          onSubmitSingle={handleSubmitSingle}
          onSubmitBulk={handleSubmitBulk}
          onSubmitCsv={handleSubmitCsv}
        />
      )}

      {activeSection === "verification" && (
        <VerificationCenter
          t={t}
          incidents={incidents}
          duplicateCandidates={duplicateCandidates}
          onConfirm={(inc, note) =>
            void handleOperatorAction(inc, {
              action: "confirm",
              operatorNote: note,
            })
          }
          onEdit={setEditingIncident}
          onReject={(inc, reason) =>
            void handleOperatorAction(inc, {
              action: "reject",
              operatorNote: reason,
            })
          }
          onRequestInfo={(inc, note) =>
            void handleOperatorAction(inc, {
              action: "request_info",
              operatorNote: note,
            })
          }
          onRetry={(inc) => void handleRetryIncident(inc)}
          onMergeCandidate={(s, target) => void handleMergeCandidate(s, target)}
          onDismissCandidate={(id) => void handleDismissCandidate(id)}
        />
      )}

      {activeSection === "planning" && (
        <ResourcePlanningView
          incidents={incidents}
          onStagePlan={(inc) =>
            void handleOperatorAction(inc, { action: "stage_plan" })
          }
        />
      )}

      {activeSection === "map" && (
        <VerifiedMapView
          incidents={incidents}
          onReviewInVerification={() => setActiveSection("verification")}
          onEditIncident={setEditingIncident}
        />
      )}

      {activeSection === "trust" && (
        <TrustQualityPanel
          summary={evalSummary}
          isRunning={evalRunning}
          geminiConfigured={geminiConfigured}
          onRunEval={(live) => void handleRunEval(live)}
        />
      )}

      {activeSection === "simulation" && (
        <SimulateNightView
          waves={simWaves}
          currentIndex={simIndex}
          isPlaying={simPlaying}
          speedMs={simSpeedMs}
          incidents={incidents}
          onPlayPause={() => setSimPlaying((p) => !p)}
          onStepNext={() => void stepSimulateNight()}
          onReset={() => void handleResetSimulation()}
          onToggleSpeed={() =>
            setSimSpeedMs((s) => (s === 1600 ? 650 : 1600))
          }
        />
      )}

      {activeSection === "settings" && (
        <SettingsHealthView status={systemStatus} />
      )}

      <IncidentDetailPanel
        incident={detailIncident}
        auditEvents={auditEvents}
        onClose={() => setDetailIncident(null)}
        onUnmergeLink={(incId, linkId) => void handleUnmergeLink(incId, linkId)}
      />

      <EditIncidentModal
        t={t}
        incident={editingIncident}
        sectors={sectors}
        onClose={() => setEditingIncident(null)}
        onSave={(inc, updates) => {
          void handleOperatorAction(inc, {
            action: "edit",
            ...updates,
          });
          setEditingIncident(null);
        }}
      />
    </CommandShell>
  );
}
