import { AlertTriangle, GitMerge, Lock, MapPin, ShieldAlert, Users } from "lucide-react";
import type { UiStrings } from "../../shared/i18n.ts";
import type { IncidentRecord, UrgencyLevel } from "../../shared/types.ts";
import { sanitizeDisplayText } from "../utils/clientCache.ts";
import { IncidentCardActions } from "./IncidentCardActions.tsx";
import { IncidentStatusSeal } from "./IncidentStatusSeal.tsx";

const URGENCY_BADGE: Record<UrgencyLevel, string> = {
  Critical: "border-[#F87171]/50 bg-[#F87171]/10 text-[#F87171]",
  High: "border-[#FB923C]/50 bg-[#FB923C]/10 text-[#FB923C]",
  Medium: "border-[#FACC15]/50 bg-[#FACC15]/10 text-[#FACC15]",
  Low: "border-[#34D399]/50 bg-[#34D399]/10 text-[#34D399]",
};

interface IncidentCardProps {
  t: UiStrings;
  incident: IncidentRecord;
  onSelectDetail: (inc: IncidentRecord) => void;
  onConfirm: (inc: IncidentRecord) => void;
  onEdit: (inc: IncidentRecord) => void;
  onReject: (inc: IncidentRecord) => void;
  onRequestInfo: (inc: IncidentRecord) => void;
  onRetry: (inc: IncidentRecord) => void;
}

/**
 * Renders a single 4-layer triage card separating original facts, AI extractions,
 * system priority assessments, and human verification controls. Zero ternaries in JSX.
 * @param props - IncidentCardProps.
 */
export function IncidentCard(props: IncidentCardProps) {
  const { t, incident: inc } = props;
  const activeLinksCount = inc.mergedReports.filter((r) => r.active).length;
  const safeMessage = sanitizeDisplayText(inc.maskedMessage);
  const locationDisplay = inc.location ?? t.locationUnknown;
  const locationClass = inc.location ? "text-[#F4F7FC]" : "text-[#FACC15]";
  const peopleDisplay = inc.peopleCount !== null ? String(inc.peopleCount) : t.peopleUnknown;
  const injuriesDisplay = inc.injuries.length ? inc.injuries.join(", ") : "None reported";
  const resourcesDisplay = inc.resourcesNeeded.length
    ? inc.resourcesNeeded.map((r) => r.replace(/_/g, " ")).join(", ")
    : "—";

  return (
    <article className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${URGENCY_BADGE[inc.urgency]}`}
          >
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{inc.urgency}</span>
          </span>
          <IncidentStatusSeal inc={inc} t={t} />
          {inc.processingStatus === "failed" && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#F87171]/60 bg-[#F87171]/15 px-2 py-0.5 text-xs font-medium text-[#F87171]">
              AI Extraction Failed — Manual Review
            </span>
          )}
          {activeLinksCount > 1 && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 text-xs text-[#38BDF8]">
              <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">{activeLinksCount} linked reports</span>
            </span>
          )}
        </div>

        <div className="tabular-nums flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#A7B4C8]">
          <span className="text-[#F4F7FC]">{inc.id}</span>
          <span>·</span>
          <span>{new Date(inc.createdAt).toLocaleTimeString()}</span>
          <span>·</span>
          <span>lang:{inc.language}</span>
          <span>·</span>
          <span>certainty:{inc.certaintyBand}</span>
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-[#2B3950] bg-[#0B1020] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A7B4C8]">
          <span className="font-semibold text-[#F4F7FC]">1. Original Reported Message ({inc.channel})</span>
          <div className="flex flex-wrap items-center gap-2">
            {inc.piiMaskCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[#34D399]">
                <Lock className="h-3 w-3" /> {inc.piiMaskCount} PII masked
              </span>
            )}
            {inc.injectionDetected && (
              <span className="inline-flex items-center gap-1 text-[#F87171]">
                <ShieldAlert className="h-3 w-3" /> Prompt injection neutralized
              </span>
            )}
          </div>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-[#F4F7FC]">{safeMessage}</p>
      </div>

      <div className="mt-2.5 rounded-lg border border-[#2B3950] bg-[#10182B] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[#38BDF8]">2. AI-Extracted Fields & Provenance</span>
          {inc.missingInformation.length > 0 && (
            <span className="text-[#FACC15]">Missing: {inc.missingInformation.join(", ")}</span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded border border-[#2B3950] bg-[#0B1020]/60 px-2.5 py-2">
            <div className="flex items-center justify-between text-[11px] text-[#A7B4C8]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" /> Location
              </span>
              <span className="font-mono text-[10px] text-[#2DD4BF]">{inc.fieldProvenance.location}</span>
            </div>
            <p className={`mt-0.5 text-xs font-medium ${locationClass}`}>{locationDisplay}</p>
          </div>
          <div className="rounded border border-[#2B3950] bg-[#0B1020]/60 px-2.5 py-2">
            <div className="flex items-center justify-between text-[11px] text-[#A7B4C8]">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" /> People Count
              </span>
              <span className="font-mono text-[10px] text-[#2DD4BF]">{inc.fieldProvenance.peopleCount}</span>
            </div>
            <p className="tabular-nums mt-0.5 text-xs font-medium text-[#F4F7FC]">{peopleDisplay}</p>
          </div>
          <div className="rounded border border-[#2B3950] bg-[#0B1020]/60 px-2.5 py-2">
            <div className="flex items-center justify-between text-[11px] text-[#A7B4C8]">
              <span>Injuries</span>
              <span className="font-mono text-[10px] text-[#2DD4BF]">{inc.fieldProvenance.injuries}</span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#F4F7FC]">{injuriesDisplay}</p>
          </div>
          <div className="rounded border border-[#2B3950] bg-[#0B1020]/60 px-2.5 py-2">
            <div className="flex items-center justify-between text-[11px] text-[#A7B4C8]">
              <span>Resources Needed</span>
              <span className="font-mono text-[10px] text-[#2DD4BF]">{inc.fieldProvenance.resourcesNeeded}</span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#F4F7FC]">{resourcesDisplay}</p>
          </div>
        </div>
      </div>

      <div className="mt-2.5 rounded-lg border border-[#2B3950] bg-[#1C2940]/60 p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#2DD4BF]">
            3. System Priority Assessment & Advisory Suggestions
          </span>
          <span className="text-[11px] text-[#A7B4C8]">{t.neverAutoDispatchNote}</span>
        </div>
        <p className="mt-1 text-[#F4F7FC]">
          <strong className="text-[#A7B4C8]">Priority reason:</strong> {inc.reason}
        </p>
        {inc.verificationReasons.length > 0 && (
          <p className="mt-1 text-[#C084FC]">Flagged: {inc.verificationReasons.join(" · ")}</p>
        )}
      </div>

      <IncidentCardActions
        t={t}
        incident={inc}
        onSelectDetail={props.onSelectDetail}
        onConfirm={props.onConfirm}
        onEdit={props.onEdit}
        onReject={props.onReject}
        onRequestInfo={props.onRequestInfo}
        onRetry={props.onRetry}
      />
    </article>
  );
}
