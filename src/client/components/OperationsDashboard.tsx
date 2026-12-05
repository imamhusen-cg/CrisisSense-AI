import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Database,
  GitMerge,
  Moon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { UiStrings } from "../../shared/i18n.ts";
import type {
  AuditEventRecord,
  IncidentRecord,
  UrgencyLevel,
} from "../../shared/schemas.ts";
import type { NavSection } from "./CommandShell.tsx";

interface OperationsDashboardProps {
  t: UiStrings;
  incidents: IncidentRecord[];
  auditEvents: AuditEventRecord[];
  geminiConfigured: boolean;
  dbConnected: boolean;
  onNavigate: (section: NavSection) => void;
}

const URGENCY_COLORS: Record<UrgencyLevel, string> = {
  Critical: "#F87171",
  High: "#FB923C",
  Medium: "#FACC15",
  Low: "#34D399",
};

export function OperationsDashboard({
  t,
  incidents,
  auditEvents,
  geminiConfigured,
  dbConnected,
  onNavigate,
}: OperationsDashboardProps) {
  const totalIncomingReports = incidents.reduce(
    (sum, inc) => sum + inc.mergedReports.filter((r) => r.active).length,
    0,
  );
  const criticalAndHigh = incidents.filter(
    (i) =>
      i.verificationStatus !== "rejected" &&
      (i.urgency === "Critical" || i.urgency === "High"),
  ).length;
  const awaitingVerification = incidents.filter(
    (i) =>
      i.verificationStatus === "needs_human_verification" ||
      i.verificationStatus === "needs_more_info",
  ).length;
  const verifiedIncidents = incidents.filter(
    (i) => i.verificationStatus === "verified",
  ).length;
  const duplicatesMerged = incidents.reduce(
    (sum, inc) =>
      sum +
      inc.mergedReports.filter(
        (r) => r.active && r.linkType === "merged_duplicate",
      ).length,
    0,
  );

  const priorityDist: Array<{ name: UrgencyLevel; count: number }> = (
    ["Critical", "High", "Medium", "Low"] as const
  ).map((lvl) => ({
    name: lvl,
    count: incidents.filter(
      (i) => i.verificationStatus !== "rejected" && i.urgency === lvl,
    ).length,
  }));

  const statusBreakdown = [
    {
      name: "Needs Review",
      count: awaitingVerification,
    },
    {
      name: "Verified",
      count: verifiedIncidents,
    },
    {
      name: "Rejected",
      count: incidents.filter((i) => i.verificationStatus === "rejected").length,
    },
    {
      name: "Failed API",
      count: incidents.filter((i) => i.processingStatus === "failed").length,
    },
  ];

  const kpis = [
    {
      label: "Total Incoming Reports",
      value: totalIncomingReports,
      sub: `${incidents.length} queue cluster(s)`,
      color: "#F4F7FC",
    },
    {
      label: "Critical & High Incidents",
      value: criticalAndHigh,
      sub: "Active priority tiers",
      color: "#F87171",
    },
    {
      label: "Awaiting Verification",
      value: awaitingVerification,
      sub: "Flagged for operator review",
      color: "#C084FC",
    },
    {
      label: "Verified Incidents",
      value: verifiedIncidents,
      sub: "Operator confirmed",
      color: "#34D399",
    },
    {
      label: "Duplicates Merged",
      value: duplicatesMerged,
      sub: "Location-verified links",
      color: "#38BDF8",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Prominent CTA + Demo Indicator */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#2B3950] bg-[#151F33] p-5 md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold text-[#F4F7FC]">
              {t.navDashboard}
            </h1>
            {!geminiConfigured && (
              <span className="rounded border border-[#38BDF8]/40 bg-[#1C2940] px-2 py-0.5 text-xs font-medium text-[#38BDF8]">
                Demonstration Mode · Synthetic / Local Records
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#A7B4C8]">
            All counts and charts are computed strictly from actual stored/loaded queue records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate("intake")}
            className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B1020] transition-colors hover:bg-[#7DD3FC]"
          >
            <span>{t.processIncomingCta}</span>
            <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate("simulation")}
            className="inline-flex items-center gap-2 rounded-lg border border-[#2B3950] bg-[#1C2940] px-3.5 py-2 text-xs font-medium text-[#F4F7FC] transition-colors hover:border-[#38BDF8]/50"
          >
            <Moon className="h-3.5 w-3.5 text-[#2DD4BF]" strokeWidth={1.75} aria-hidden="true" />
            <span>{t.navSimulation}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4"
          >
            <p className="text-xs text-[#A7B4C8]">{kpi.label}</p>
            <p
              className="tabular-nums mt-1.5 text-2xl font-semibold"
              style={{ color: kpi.color }}
            >
              {kpi.value}
            </p>
            <p className="mt-1 text-[11px] text-[#A7B4C8]/80">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Service Health + Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4 lg:col-span-6">
          <h2 className="text-sm font-semibold text-[#F4F7FC]">
            Active Priority Distribution
          </h2>
          <p className="text-xs text-[#A7B4C8]">
            Breakdown of non-rejected incidents by deterministic urgency tier
          </p>
          <div className="mt-3 h-56 w-full">
            {incidents.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[#2B3950] bg-[#0B1020]/50 text-xs text-[#A7B4C8]">
                No incidents processed yet. Use Intake or Simulate Night to populate charts.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityDist}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2B3950" />
                  <XAxis dataKey="name" stroke="#A7B4C8" fontSize={12} />
                  <YAxis stroke="#A7B4C8" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#10182B",
                      border: "1px solid #2B3950",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {priorityDist.map((entry) => (
                      <Cell key={entry.name} fill={URGENCY_COLORS[entry.name]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4 lg:col-span-6">
          <h2 className="text-sm font-semibold text-[#F4F7FC]">
            Verification & Processing Status
          </h2>
          <p className="text-xs text-[#A7B4C8]">
            Human review backlog, verified records, and processing health
          </p>
          <div className="mt-3 h-56 w-full">
            {incidents.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[#2B3950] bg-[#0B1020]/50 text-xs text-[#A7B4C8]">
                No verification activity recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2B3950" />
                  <XAxis dataKey="name" stroke="#A7B4C8" fontSize={12} />
                  <YAxis stroke="#A7B4C8" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#10182B",
                      border: "1px solid #2B3950",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Service Status & Recent Audit Feed */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4 lg:col-span-5">
          <h2 className="text-sm font-semibold text-[#F4F7FC]">
            System Service Status
          </h2>
          <ul className="mt-3 flex flex-col gap-2 text-xs">
            <li className="flex items-center justify-between rounded-lg border border-[#2B3950] bg-[#0B1020]/60 px-3 py-2.5">
              <span className="flex items-center gap-2 text-[#A7B4C8]">
                <ClipboardList className="h-4 w-4 text-[#38BDF8]" strokeWidth={1.75} />
                AI Extraction Provider
              </span>
              <span
                className={`font-medium ${
                  geminiConfigured ? "text-[#34D399]" : "text-[#38BDF8]"
                }`}
              >
                {geminiConfigured ? "Gemini API Ready" : "Demo Rule Engine"}
              </span>
            </li>
            <li className="flex items-center justify-between rounded-lg border border-[#2B3950] bg-[#0B1020]/60 px-3 py-2.5">
              <span className="flex items-center gap-2 text-[#A7B4C8]">
                <Database className="h-4 w-4 text-[#2DD4BF]" strokeWidth={1.75} />
                Persistence Layer
              </span>
              <span
                className={`font-medium ${
                  dbConnected ? "text-[#34D399]" : "text-[#FACC15]"
                }`}
              >
                {dbConnected ? "PostgreSQL (Prisma)" : "In-Memory Demo Store"}
              </span>
            </li>
            <li className="flex items-center justify-between rounded-lg border border-[#2B3950] bg-[#0B1020]/60 px-3 py-2.5">
              <span className="flex items-center gap-2 text-[#A7B4C8]">
                <GitMerge className="h-4 w-4 text-[#C084FC]" strokeWidth={1.75} />
                Auto-Dispatch Policy
              </span>
              <span className="font-medium text-[#34D399]">
                Disabled (Human Review Required)
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F4F7FC]">
              Recent Operator & Pipeline Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("queue")}
              className="text-xs font-medium text-[#38BDF8] hover:underline"
            >
              Open Triage Queue
            </button>
          </div>
          {auditEvents.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-[#2B3950] bg-[#0B1020]/50 py-8 text-center text-xs text-[#A7B4C8]">
              No triage or verification events recorded yet.
            </p>
          ) : (
            <ul className="mt-3 flex max-h-56 flex-col gap-2 overflow-y-auto pr-1">
              {auditEvents.slice(0, 10).map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[#2B3950] bg-[#0B1020]/60 px-3 py-2 text-xs"
                >
                  <div className="flex items-start gap-2">
                    {ev.eventType.includes("failed") ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F87171]" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2DD4BF]" />
                    )}
                    <div>
                      <p className="text-[#F4F7FC]">{ev.summary}</p>
                      <p className="text-[11px] text-[#A7B4C8]">
                        Actor: {ev.actorLabel}
                      </p>
                    </div>
                  </div>
                  <span className="tabular-nums shrink-0 font-mono text-[10px] text-[#A7B4C8]">
                    {new Date(ev.createdAt).toLocaleTimeString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
