import { Check, HelpCircle, X } from "lucide-react";
import type { UiStrings } from "../../shared/i18n.ts";
import type { IncidentRecord } from "../../shared/types.ts";

/**
 * Semantic verification badge with accessible icon and label (never color alone).
 */
export function IncidentStatusSeal({ inc, t }: { inc: IncidentRecord; t: UiStrings }) {
  if (inc.verificationStatus === "pending_review") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 text-xs font-medium text-[#38BDF8]">
        Awaiting Operator Confirm
      </span>
    );
  }
  if (inc.verificationStatus === "needs_human_verification") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#C084FC]/50 bg-[#C084FC]/10 px-2 py-0.5 text-xs font-medium text-[#C084FC]">
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.needsVerificationBadge}</span>
      </span>
    );
  }
  if (inc.verificationStatus === "needs_more_info") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#FACC15]/50 bg-[#FACC15]/10 px-2 py-0.5 text-xs font-medium text-[#FACC15]">
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.needsMoreInfoBadge}</span>
      </span>
    );
  }
  if (inc.verificationStatus === "verified") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#34D399]/40 bg-[#34D399]/10 px-2 py-0.5 text-xs font-medium text-[#34D399]">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.verifiedBadge}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-[#2B3950] bg-[#0B1020] px-2 py-0.5 text-xs text-[#A7B4C8]">
      <X className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{t.rejectedBadge}</span>
    </span>
  );
}
