import { Suspense, useEffect, useState } from "react";
import { UI_STRINGS, type UiLocale } from "../shared/i18n.ts";
import type { IncidentRecord } from "../shared/types.ts";
import { CommandShell, type NavSection } from "./components/CommandShell.tsx";
import { useAppActions } from "./hooks/useAppActions.ts";
import { useCrisisSenseState } from "./hooks/useCrisisSenseState.ts";
import {
  EditIncidentModal,
  IncidentDetailPanel,
  MessageIntake,
  OperationsDashboard,
  ResourcePlanningView,
  SettingsHealthView,
  SimulateNightView,
  TriageQueue,
  TrustQualityPanel,
  VerificationCenter,
  VerifiedMapView,
} from "./routes/lazyViews.ts";

function LoadingPanel() {
  return (
    <div role="status" className="rounded-xl border border-[#2B3950] bg-[#151F33] p-6 text-xs text-[#A7B4C8]">
      Loading command module...
    </div>
  );
}

/**
 * Root CrisisSense command-center shell using code-split lazy route views for <25kB entry bundle.
 */
export default function App() {
  const [locale, setLocale] = useState<UiLocale>("en");
  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [detailIncident, setDetailIncident] = useState<IncidentRecord | null>(null);
  const [editingIncident, setEditingIncident] = useState<IncidentRecord | null>(null);
  const state = useCrisisSenseState();
  const actions = useAppActions(state, detailIncident, setDetailIncident);
  const t = UI_STRINGS[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (activeSection === "settings") void state.refreshSystemStatus();
  }, [activeSection, state.refreshSystemStatus]);

  return (
    <CommandShell
      t={t}
      locale={locale}
      onLocaleChange={setLocale}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      geminiConfigured={state.geminiConfigured}
      dbMode={state.dbMode}
      dbConnected={state.dbConnected}
      lastMode={state.lastMode}
      simulateApiFailure={state.simulateApiFailure}
      onToggleSimulateApiFailure={() => state.setSimulateApiFailure((v) => !v)}
      useDemoRuleEngine={state.useDemoRuleEngine}
      onToggleRuleEngine={() => state.setUseDemoRuleEngine((v) => !v)}
      counts={state.counts}
    >
      {state.errorBanner && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-[#F87171]/50 bg-[#151F33] px-4 py-2.5 text-xs text-[#F87171]"
        >
          {state.errorBanner}
        </div>
      )}

      <Suspense fallback={<LoadingPanel />}>
        {activeSection === "dashboard" && (
          <OperationsDashboard
            t={t}
            incidents={state.incidents}
            auditEvents={state.auditEvents}
            geminiConfigured={state.geminiConfigured}
            dbConnected={state.dbConnected}
            onNavigate={setActiveSection}
          />
        )}
        {activeSection === "queue" && (
          <TriageQueue
            t={t}
            incidents={state.incidents}
            onSelectDetail={setDetailIncident}
            onConfirm={(inc) => void actions.verifyAndUpdate(inc, { action: "confirm" })}
            onEdit={setEditingIncident}
            onReject={(inc) =>
              void actions.verifyAndUpdate(inc, { action: "reject", operatorNote: "Dismissed from Triage Queue" })
            }
            onRequestInfo={(inc) =>
              void actions.verifyAndUpdate(inc, {
                action: "request_info",
                operatorNote: "Requested location/details follow-up",
              })
            }
            onRetry={(inc) => void actions.handleRetry(inc)}
          />
        )}
        {activeSection === "intake" && (
          <MessageIntake
            isSubmitting={state.isSubmitting}
            onSubmitSingle={state.handleSubmitSingle}
            onSubmitBulk={state.handleSubmitBulk}
            onSubmitCsv={state.handleSubmitCsv}
          />
        )}
        {activeSection === "verification" && (
          <VerificationCenter
            t={t}
            incidents={state.incidents}
            duplicateCandidates={state.duplicateCandidates}
            onConfirm={(inc, note) => void actions.verifyAndUpdate(inc, { action: "confirm", operatorNote: note })}
            onEdit={setEditingIncident}
            onReject={(inc, reason) => void actions.verifyAndUpdate(inc, { action: "reject", operatorNote: reason })}
            onRequestInfo={(inc, note) =>
              void actions.verifyAndUpdate(inc, { action: "request_info", operatorNote: note })
            }
            onRetry={(inc) => void actions.handleRetry(inc)}
            onMergeCandidate={(s, target) => void actions.handleMerge(s, target)}
            onDismissCandidate={(id) => void actions.handleDismiss(id)}
          />
        )}
        {activeSection === "planning" && (
          <ResourcePlanningView
            incidents={state.incidents}
            onStagePlan={(inc) => void actions.verifyAndUpdate(inc, { action: "stage_plan" })}
          />
        )}
        {activeSection === "map" && (
          <VerifiedMapView
            incidents={state.incidents}
            onReviewInVerification={() => setActiveSection("verification")}
            onEditIncident={setEditingIncident}
          />
        )}
        {activeSection === "trust" && (
          <TrustQualityPanel
            summary={state.evalSummary}
            isRunning={state.evalRunning}
            geminiConfigured={state.geminiConfigured}
            onRunEval={(live) => void actions.handleRunEval(live)}
          />
        )}
        {activeSection === "simulation" && (
          <SimulateNightView
            waves={state.simWaves}
            currentIndex={state.simIndex}
            isPlaying={state.simPlaying}
            speedMs={state.simSpeedMs}
            incidents={state.incidents}
            onPlayPause={() => state.setSimPlaying((p) => !p)}
            onStepNext={() => void state.stepSimulateNight()}
            onReset={() => void actions.handleResetSim()}
            onToggleSpeed={() => state.setSimSpeedMs((s) => (s === 1600 ? 650 : 1600))}
          />
        )}
        {activeSection === "settings" && <SettingsHealthView status={state.systemStatus} />}
        {detailIncident && (
          <IncidentDetailPanel
            incident={detailIncident}
            auditEvents={state.auditEvents}
            onClose={() => setDetailIncident(null)}
            onUnmergeLink={(incId, linkId) => void actions.handleUnmerge(incId, linkId)}
          />
        )}
        {editingIncident && (
          <EditIncidentModal
            t={t}
            incident={editingIncident}
            sectors={state.sectors}
            onClose={() => setEditingIncident(null)}
            onSave={(inc, updates) => {
              void actions.verifyAndUpdate(inc, { action: "edit", ...updates });
              setEditingIncident(null);
            }}
          />
        )}
      </Suspense>
    </CommandShell>
  );
}
