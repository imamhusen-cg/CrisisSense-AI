import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { IncidentRecord, UrgencyLevel } from "../../shared/types.ts";

const URGENCY_COLORS: Record<UrgencyLevel, string> = {
  Critical: "#F87171",
  High: "#FB923C",
  Medium: "#FACC15",
  Low: "#34D399",
};

interface DashboardChartsProps {
  incidents: IncidentRecord[];
}

/**
 * Renders Recharts priority distribution and verification status charts derived strictly from actual incidents.
 * @param props - Incident array prop.
 */
export function DashboardCharts({ incidents }: DashboardChartsProps) {
  const priorityDist: Array<{ name: UrgencyLevel; count: number }> = (
    ["Critical", "High", "Medium", "Low"] as const
  ).map((lvl) => ({
    name: lvl,
    count: incidents.filter((i) => i.verificationStatus !== "rejected" && i.urgency === lvl).length,
  }));

  const statusBreakdown = [
    {
      name: "Needs Review",
      count: incidents.filter(
        (i) =>
          i.verificationStatus === "needs_human_verification" ||
          i.verificationStatus === "needs_more_info" ||
          i.verificationStatus === "pending_review",
      ).length,
    },
    { name: "Verified", count: incidents.filter((i) => i.verificationStatus === "verified").length },
    { name: "Rejected", count: incidents.filter((i) => i.verificationStatus === "rejected").length },
    { name: "Failed API", count: incidents.filter((i) => i.processingStatus === "failed").length },
  ];

  const renderEmpty = (text: string) => (
    <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[#2B3950] bg-[#0B1020]/50 text-xs text-[#A7B4C8]">
      {text}
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4 lg:col-span-6">
        <h2 className="text-sm font-semibold text-[#F4F7FC]">Active Priority Distribution</h2>
        <p className="text-xs text-[#A7B4C8]">Breakdown of non-rejected incidents by deterministic urgency tier</p>
        <div className="mt-3 h-56 w-full">
          {incidents.length === 0 && renderEmpty("No incidents processed yet. Use Intake or Simulate Night.")}
          {incidents.length > 0 && (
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
        <h2 className="text-sm font-semibold text-[#F4F7FC]">Verification & Processing Status</h2>
        <p className="text-xs text-[#A7B4C8]">Human review backlog, verified records, and processing health</p>
        <div className="mt-3 h-56 w-full">
          {incidents.length === 0 && renderEmpty("No verification activity recorded yet.")}
          {incidents.length > 0 && (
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
  );
}
