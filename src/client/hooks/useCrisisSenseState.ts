import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AuditEventRecord,
  DuplicateCandidateRecord,
  IncidentRecord,
  PipelineMode,
  SimulateNightMessage,
  TrustEvalSummary,
} from "../../shared/types.ts";
import type { SystemStatusSnapshot } from "../components/SettingsHealthView.tsx";
import { readCachedIncidents, writeCachedIncidents } from "../utils/clientCache.ts";
import { buildSubmissionHandlers } from "./useIncidentSubmission.ts";

/**
 * Custom state & API hook for CrisisSense with 0ms localStorage SWR hydration and server sync.
 */
export function useCrisisSenseState() {
  const [incidents, setIncidents] = useState<IncidentRecord[]>(() => readCachedIncidents());
  const [duplicateCandidates, setDuplicateCandidates] = useState<DuplicateCandidateRecord[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEventRecord[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [dbMode, setDbMode] = useState<"postgres_prisma" | "demo_memory">("demo_memory");
  const [dbConnected, setDbConnected] = useState(false);
  const [lastMode, setLastMode] = useState<PipelineMode>("demo_rule_engine");
  const [useDemoRuleEngine, setUseDemoRuleEngine] = useState(false);
  const [simulateApiFailure, setSimulateApiFailure] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [sectors, setSectors] = useState<Array<{ canonicalKey: string; sector: string }>>([]);
  const [systemStatus, setSystemStatus] = useState<SystemStatusSnapshot | null>(null);
  const [simWaves, setSimWaves] = useState<SimulateNightMessage[]>([]);
  const [simIndex, setSimIndex] = useState(0);
  const [simPlaying, setSimPlaying] = useState(false);
  const [simSpeedMs, setSimSpeedMs] = useState(1600);
  const [evalSummary, setEvalSummary] = useState<TrustEvalSummary | null>(null);
  const [evalRunning, setEvalRunning] = useState(false);

  const incidentsRef = useRef<IncidentRecord[]>(incidents);
  incidentsRef.current = incidents;

  useEffect(() => {
    writeCachedIncidents(incidents);
  }, [incidents]);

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
    const load = async () => {
      try {
        const [hRes, iRes, pRes, sRes] = await Promise.all([
          fetch("/api/health"),
          fetch("/api/incidents"),
          fetch("/api/prompts"),
          fetch("/api/simulate-night"),
        ]);
        if (hRes.ok) {
          const h = await hRes.json();
          setGeminiConfigured(Boolean(h.geminiConfigured));
          setDbMode(h.dbMode ?? "demo_memory");
          setDbConnected(Boolean(h.dbConnected));
          setLastMode(h.geminiConfigured ? "gemini_live" : "demo_rule_engine");
        }
        if (iRes.ok) {
          const d = await iRes.json();
          if (Array.isArray(d.incidents) && d.incidents.length > 0) setIncidents(d.incidents);
          setDuplicateCandidates(d.duplicateCandidates ?? []);
          setAuditEvents(d.auditEvents ?? []);
        }
        if (pRes.ok) setSectors((await pRes.json()).sectors ?? []);
        if (sRes.ok) setSimWaves((await sRes.json()).waves ?? []);
        await refreshSystemStatus();
      } catch {
        setErrorBanner("Unable to reach CrisisSense API server.");
      }
    };
    void load();
  }, [refreshSystemStatus]);

  const handlers = useMemo(
    () =>
      buildSubmissionHandlers({
        incidentsRef,
        useDemoRuleEngine,
        geminiConfigured,
        simulateApiFailure,
        setIsSubmitting,
        setErrorBanner,
        setLastMode,
        setIncidents,
        setDuplicateCandidates,
        setAuditEvents,
      }),
    [useDemoRuleEngine, geminiConfigured, simulateApiFailure],
  );

  const handleSubmitSingle = handlers.single;

  const stepSimulateNight = useCallback(async () => {
    if (simIndex >= simWaves.length || isSubmitting) {
      setSimPlaying(false);
      return;
    }
    const wave = simWaves[simIndex];
    setSimIndex((idx) => idx + 1);
    await handleSubmitSingle(wave.rawMessage, wave.channel, `sim-${wave.id}-${Date.now()}`, true);
  }, [simIndex, simWaves, isSubmitting, handleSubmitSingle]);

  useEffect(() => {
    if (!simPlaying || simIndex >= simWaves.length) {
      if (simPlaying && simIndex >= simWaves.length) setSimPlaying(false);
      return;
    }
    const timer = setTimeout(() => void stepSimulateNight(), simSpeedMs);
    return () => clearTimeout(timer);
  }, [simPlaying, simIndex, simWaves.length, simSpeedMs, stepSimulateNight]);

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
        (i) => i.locationVerified && i.verificationStatus === "verified" && i.coordinates !== null,
      ).length,
    }),
    [incidents],
  );

  return {
    incidents,
    setIncidents,
    duplicateCandidates,
    setDuplicateCandidates,
    auditEvents,
    setAuditEvents,
    geminiConfigured,
    dbMode,
    dbConnected,
    lastMode,
    useDemoRuleEngine,
    setUseDemoRuleEngine,
    simulateApiFailure,
    setSimulateApiFailure,
    isSubmitting,
    errorBanner,
    setErrorBanner,
    sectors,
    systemStatus,
    refreshSystemStatus,
    simWaves,
    simIndex,
    setSimIndex,
    simPlaying,
    setSimPlaying,
    simSpeedMs,
    setSimSpeedMs,
    evalSummary,
    setEvalSummary,
    evalRunning,
    setEvalRunning,
    counts,
    handleSubmitSingle,
    handleSubmitBulk: handlers.bulk,
    handleSubmitCsv: handlers.csv,
    handleOperatorAction: handlers.operatorAction,
    stepSimulateNight,
  };
}
