import { Check, Edit3, Eye, HelpCircle, RefreshCw, X } from "lucide-react";
import type { UiStrings } from "../../shared/i18n.ts";
import type { IncidentRecord } from "../../shared/types.ts";

interface IncidentCardActionsProps {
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
 * Operator verification action toolbar for triage cards.
 * @param props - IncidentCardActionsProps.
 */
export function IncidentCardActions(props: IncidentCardActionsProps) {
  const { t, incident: inc } = props;
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2B3950] pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => props.onConfirm(inc)}
          disabled={inc.verificationStatus === "verified"}
          className="inline-flex items-center gap-1 rounded-md border border-[#34D399]/40 bg-[#34D399]/10 px-2.5 py-1.5 text-xs font-medium text-[#34D399] hover:bg-[#34D399]/20 disabled:opacity-40"
        >
          <Check className="h-3.5 w-3.5" /> {t.confirmAction}
        </button>
        <button
          type="button"
          onClick={() => props.onEdit(inc)}
          className="inline-flex items-center gap-1 rounded-md border border-[#2B3950] bg-[#1C2940] px-2.5 py-1.5 text-xs font-medium text-[#F4F7FC] hover:border-[#38BDF8]"
        >
          <Edit3 className="h-3.5 w-3.5" /> {t.editAction}
        </button>
        <button
          type="button"
          onClick={() => props.onRequestInfo(inc)}
          className="inline-flex items-center gap-1 rounded-md border border-[#FACC15]/40 bg-[#FACC15]/10 px-2.5 py-1.5 text-xs font-medium text-[#FACC15] hover:bg-[#FACC15]/20"
        >
          <HelpCircle className="h-3.5 w-3.5" /> {t.requestInfoAction}
        </button>
        <button
          type="button"
          onClick={() => props.onReject(inc)}
          disabled={inc.verificationStatus === "rejected"}
          className="inline-flex items-center gap-1 rounded-md border border-[#F87171]/40 bg-[#F87171]/10 px-2.5 py-1.5 text-xs font-medium text-[#F87171] hover:bg-[#F87171]/20 disabled:opacity-40"
        >
          <X className="h-3.5 w-3.5" /> {t.rejectAction}
        </button>
        {inc.processingStatus === "failed" && (
          <button
            type="button"
            onClick={() => props.onRetry(inc)}
            className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8] bg-[#38BDF8]/15 px-2.5 py-1.5 text-xs font-medium text-[#38BDF8]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry AI
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => props.onSelectDetail(inc)}
        className="inline-flex items-center gap-1 rounded-md border border-[#2B3950] bg-[#0B1020] px-2.5 py-1.5 text-xs font-medium text-[#38BDF8] hover:border-[#38BDF8]"
      >
        <Eye className="h-3.5 w-3.5" /> Inspect Detail & Trace
      </button>
    </div>
  );
}
