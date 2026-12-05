import { useEffect } from "react";
import { ArrowRight, GitMerge, History, RotateCcw, X } from "lucide-react";
import type {
  AuditEventRecord,
  IncidentRecord,
} from "../../shared/schemas.ts";

interface IncidentDetailPanelProps {
  incident: IncidentRecord | null;
  auditEvents: AuditEventRecord[];
  onClose: () => void;
  onUnmergeLink: (incidentId: string, linkId: string) => void;
}

export function IncidentDetailPanel({
  incident,
  auditEvents,
  onClose,
  onUnmergeLink,
}: IncidentDetailPanelProps) {
  useEffect(() => {
    if (!incident) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [incident, onClose]);

  if (!incident) return null;

  const relatedAudit = auditEvents.filter((a) => a.incidentId === incident.id);
  const activeReports = incident.mergedReports.filter((r) => r.active);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="incident-detail-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/70"
    >
      <div className="flex h-full w-full max-w-3xl flex-col overflow-y-auto border-l border-[#2B3950] bg-[#0B1020] p-5">
        <div className="flex items-center justify-between border-b border-[#2B3950] pb-3">
          <div>
            <h2
              id="incident-detail-title"
              className="text-base font-semibold text-[#F4F7FC]"
            >
              Incident Detail ·{" "}
              <span className="font-mono text-[#38BDF8]">{incident.id}</span>
            </h2>
            <p className="text-xs text-[#A7B4C8]">
              Schema {incident.schemaVersion} · Mode: {incident.pipelineMode} · Urgency:{" "}
              {incident.urgency} (Model proposed: {incident.modelProposedUrgency})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close incident detail"
            className="rounded-md border border-[#2B3950] bg-[#151F33] p-1.5 text-[#A7B4C8] hover:text-[#F4F7FC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-4 text-xs">
          {/* Original Message */}
          <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
            <h3 className="font-semibold text-[#F4F7FC]">Original Citizen Message</h3>
            <p className="mt-2 rounded border border-[#2B3950] bg-[#0B1020] p-3 text-sm text-[#F4F7FC]">
              {incident.maskedMessage}
            </p>
            <p className="mt-2 text-[#A7B4C8]">
              {incident.confidenceLimitationNote}
            </p>
          </div>

          {/* Evidence Excerpts & Missing/Contradictions */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
              <h3 className="font-semibold text-[#2DD4BF]">
                Verified Source Evidence Excerpts
              </h3>
              {incident.evidence.length === 0 ? (
                <p className="mt-2 text-[#A7B4C8]">No direct excerpts extracted.</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {incident.evidence.map((ev, i) => (
                    <li
                      key={i}
                      className="rounded border border-[#2B3950] bg-[#0B1020] px-2.5 py-1.5"
                    >
                      <span className="font-mono text-[#38BDF8]">{ev.field}</span> (
                      {ev.provenance}): &ldquo;{ev.excerpt}&rdquo;
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
              <h3 className="font-semibold text-[#FACC15]">
                Uncertainty, Missing & Conflict Flags
              </h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-[#A7B4C8]">
                <li>
                  <strong className="text-[#F4F7FC]">Missing info:</strong>{" "}
                  {incident.missingInformation.join(", ") || "None"}
                </li>
                <li>
                  <strong className="text-[#F4F7FC]">Contradictions:</strong>{" "}
                  {incident.contradictions.join("; ") || "None"}
                </li>
                <li>
                  <strong className="text-[#F4F7FC]">Suspicious signals:</strong>{" "}
                  {incident.suspiciousIndicators.join("; ") || "None"}
                </li>
              </ul>
            </div>
          </div>

          {/* Reversible Duplicate Lineage */}
          <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
            <div className="flex items-center gap-2 font-semibold text-[#F4F7FC]">
              <GitMerge className="h-4 w-4 text-[#38BDF8]" />
              <span>Linked Source Reports ({activeReports.length} active)</span>
            </div>
            <ul className="mt-2 flex flex-col gap-2">
              {activeReports.map((rep) => (
                <li
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#2B3950] bg-[#0B1020] p-2.5"
                >
                  <div>
                    <span className="font-mono text-[11px] text-[#38BDF8]">
                      {rep.sourceMessageId} ({rep.linkType})
                    </span>
                    <p className="mt-0.5 text-[#F4F7FC]">{rep.maskedMessage}</p>
                  </div>
                  {rep.linkType === "merged_duplicate" && (
                    <button
                      type="button"
                      onClick={() => onUnmergeLink(incident.id, rep.id)}
                      className="inline-flex items-center gap-1 rounded border border-[#FB923C]/50 bg-[#FB923C]/10 px-2.5 py-1 text-xs font-medium text-[#FB923C]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Unmerge
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* 5-Agent Pipeline Trace */}
          <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
            <h3 className="font-semibold text-[#F4F7FC]">
              5-Agent Pipeline Trace
            </h3>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {incident.agentTrace.map((st, idx) => (
                <div key={st.agentName} className="flex items-center gap-1.5">
                  <span className="rounded border border-[#2B3950] bg-[#0B1020] px-2 py-1 font-mono text-[11px]">
                    {st.agentName} ({st.promptVersion}) · {st.latencyMs}ms
                  </span>
                  {idx < incident.agentTrace.length - 1 && (
                    <ArrowRight className="h-3 w-3 text-[#A7B4C8]" />
                  )}
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {incident.agentTrace.map((st) => (
                <div
                  key={st.agentName}
                  className="rounded border border-[#2B3950] bg-[#0B1020] p-2.5"
                >
                  <div className="flex justify-between font-semibold text-[#F4F7FC]">
                    <span>{st.agentName}</span>
                    <span className="font-mono text-[11px] text-[#2DD4BF]">
                      {st.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[#A7B4C8]">{st.summary}</p>
                </div>
              ))}
            </div>
          </div>

          {/* AI vs Human Audit Timeline */}
          <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
            <div className="flex items-center gap-2 font-semibold text-[#F4F7FC]">
              <History className="h-4 w-4 text-[#2DD4BF]" />
              <span>AI vs Human Audit History</span>
            </div>
            {relatedAudit.length === 0 ? (
              <p className="mt-2 text-[#A7B4C8]">No audit entries recorded yet.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {relatedAudit.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex justify-between gap-2 rounded border border-[#2B3950] bg-[#0B1020] px-3 py-2"
                  >
                    <div>
                      <span className="font-medium text-[#F4F7FC]">
                        {ev.actorLabel}
                      </span>{" "}
                      — <span className="text-[#A7B4C8]">{ev.summary}</span>
                    </div>
                    <span className="tabular-nums font-mono text-[10px] text-[#A7B4C8]">
                      {new Date(ev.createdAt).toLocaleTimeString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
