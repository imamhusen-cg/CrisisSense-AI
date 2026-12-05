import { Check, Edit3, HelpCircle, RefreshCw, ShieldAlert, X } from "lucide-react";
import type { UiStrings } from "../../shared/i18n.ts";
import type { IncidentRecord } from "../../shared/types.ts";
import { sanitizeDisplayText } from "../utils/clientCache.ts";

interface VerificationCardProps {
  t: UiStrings;
  incident: IncidentRecord;
  noteValue: string;
  onNoteChange: (val: string) => void;
  onConfirm: (inc: IncidentRecord, note?: string) => void;
  onEdit: (inc: IncidentRecord) => void;
  onReject: (inc: IncidentRecord, reason: string) => void;
  onRequestInfo: (inc: IncidentRecord, note: string) => void;
  onRetry: (inc: IncidentRecord) => void;
}

/**
 * Side-by-side verification card comparing original citizen text and verified evidence
 * against AI-extracted fields with explicit operator review actions.
 * @param props - VerificationCardProps.
 */
export function VerificationCard(props: VerificationCardProps) {
  const { t, incident: inc, noteValue } = props;
  const locClass = inc.location ? "text-[#F4F7FC]" : "text-[#FACC15]";
  const locText = inc.location ?? t.locationUnknown;
  const pplText = inc.peopleCount !== null ? String(inc.peopleCount) : t.peopleUnknown;
  const injText = inc.injuries.join(", ") || "None reported";
  const missText = inc.missingInformation.join(", ") || "None";

  return (
    <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3950] pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[#F4F7FC]">{inc.id}</span>
          <span className="rounded border border-[#C084FC]/50 bg-[#C084FC]/10 px-2 py-0.5 text-xs font-medium text-[#C084FC]">
            {inc.urgency} · {inc.verificationStatus}
          </span>
          {inc.injectionDetected && (
            <span className="inline-flex items-center gap-1 rounded border border-[#F87171]/50 bg-[#F87171]/10 px-2 py-0.5 text-xs text-[#F87171]">
              <ShieldAlert className="h-3.5 w-3.5" /> Prompt Injection
            </span>
          )}
        </div>
        <span className="text-xs text-[#A7B4C8]">
          Flagged: {inc.verificationReasons.join(" · ") || "Manual review"}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-[#2B3950] bg-[#0B1020] p-3">
          <p className="text-[11px] font-semibold text-[#A7B4C8]">ORIGINAL MESSAGE (PII MASKED)</p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#F4F7FC]">{sanitizeDisplayText(inc.maskedMessage)}</p>
          {inc.evidence.length > 0 && (
            <div className="mt-3 border-t border-[#2B3950] pt-2">
              <p className="text-[11px] font-medium text-[#2DD4BF]">Source Excerpts Verified:</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {inc.evidence.map((ev) => (
                  <span
                    key={`${ev.field}-${ev.excerpt}`}
                    className="rounded border border-[#2B3950] bg-[#151F33] px-2 py-0.5 font-mono text-[11px] text-[#F4F7FC]"
                  >
                    {ev.field}: &ldquo;{ev.excerpt}&rdquo;
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#2B3950] bg-[#10182B] p-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[#A7B4C8]">Location:</span> <strong className={locClass}>{locText}</strong>
            </div>
            <div>
              <span className="text-[#A7B4C8]">People:</span> <strong className="text-[#F4F7FC]">{pplText}</strong>
            </div>
            <div>
              <span className="text-[#A7B4C8]">Injuries:</span> <strong className="text-[#F4F7FC]">{injText}</strong>
            </div>
            <div>
              <span className="text-[#A7B4C8]">Missing:</span> <strong className="text-[#FACC15]">{missText}</strong>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-[#2B3950] pt-2.5">
            <input
              type="text"
              aria-label={`Rejection or clarification note for ${inc.id}`}
              value={noteValue}
              onChange={(e) => props.onNoteChange(e.target.value)}
              placeholder="Optional operator reason (required when rejecting)..."
              className="w-full rounded border border-[#2B3950] bg-[#0B1020] px-2.5 py-1.5 text-xs text-[#F4F7FC]"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => props.onConfirm(inc, noteValue)}
                className="inline-flex items-center gap-1 rounded border border-[#34D399]/50 bg-[#34D399]/10 px-2.5 py-1.5 text-xs font-medium text-[#34D399]"
              >
                <Check className="h-3.5 w-3.5" /> Confirm
              </button>
              <button
                type="button"
                onClick={() => props.onEdit(inc)}
                className="inline-flex items-center gap-1 rounded border border-[#2B3950] bg-[#1C2940] px-2.5 py-1.5 text-xs font-medium text-[#F4F7FC]"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit Fields
              </button>
              <button
                type="button"
                onClick={() => props.onRequestInfo(inc, noteValue || "Requested location/details follow-up")}
                className="inline-flex items-center gap-1 rounded border border-[#FACC15]/50 bg-[#FACC15]/10 px-2.5 py-1.5 text-xs font-medium text-[#FACC15]"
              >
                <HelpCircle className="h-3.5 w-3.5" /> Request More Info
              </button>
              <button
                type="button"
                onClick={() =>
                  props.onReject(inc, noteValue.trim() || "Dismissed as unverified prank or non-actionable report")
                }
                className="inline-flex items-center gap-1 rounded border border-[#F87171]/50 bg-[#F87171]/10 px-2.5 py-1.5 text-xs font-medium text-[#F87171]"
              >
                <X className="h-3.5 w-3.5" /> Reject
              </button>
              {inc.processingStatus === "failed" && (
                <button
                  type="button"
                  onClick={() => props.onRetry(inc)}
                  className="inline-flex items-center gap-1 rounded border border-[#38BDF8] bg-[#38BDF8]/15 px-2.5 py-1.5 text-xs font-medium text-[#38BDF8]"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Retry AI
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
