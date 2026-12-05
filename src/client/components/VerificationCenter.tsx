import { useState } from "react";
import {
  Check,
  Edit3,
  GitMerge,
  HelpCircle,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import type { UiStrings } from "../../shared/i18n.ts";
import type {
  DuplicateCandidateRecord,
  IncidentRecord,
} from "../../shared/schemas.ts";

interface VerificationCenterProps {
  t: UiStrings;
  incidents: IncidentRecord[];
  duplicateCandidates: DuplicateCandidateRecord[];
  onConfirm: (inc: IncidentRecord, note?: string) => void;
  onEdit: (inc: IncidentRecord) => void;
  onReject: (inc: IncidentRecord, reason: string) => void;
  onRequestInfo: (inc: IncidentRecord, note: string) => void;
  onRetry: (inc: IncidentRecord) => void;
  onMergeCandidate: (sourceId: string, targetId: string) => void;
  onDismissCandidate: (candidateId: string) => void;
}

export function VerificationCenter({
  t,
  incidents,
  duplicateCandidates,
  onConfirm,
  onEdit,
  onReject,
  onRequestInfo,
  onRetry,
  onMergeCandidate,
  onDismissCandidate,
}: VerificationCenterProps) {
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  const reviewQueue = incidents.filter(
    (inc) =>
      inc.verificationStatus === "needs_human_verification" ||
      inc.verificationStatus === "needs_more_info" ||
      inc.processingStatus === "failed",
  );

  const pendingDuplicates = duplicateCandidates.filter(
    (c) => c.status === "pending_review",
  );

  return (
    <section aria-label={t.navVerification} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <div>
          <h1 className="text-base font-semibold text-[#F4F7FC]">
            Human Verification Center
          </h1>
          <p className="text-xs text-[#A7B4C8]">
            Side-by-side verification for unclear, missing-location, contradictory, suspicious, or failed reports.
          </p>
        </div>
        <span className="rounded-md border border-[#C084FC]/40 bg-[#C084FC]/10 px-2.5 py-1 text-xs font-medium text-[#C084FC]">
          Acting Identity: Demo Operator (Local Control Room)
        </span>
      </div>

      {/* Pending Duplicate Candidate Review */}
      {pendingDuplicates.length > 0 && (
        <div className="rounded-xl border border-[#38BDF8]/40 bg-[#151F33] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F7FC]">
            <GitMerge className="h-4 w-4 text-[#38BDF8]" />
            <span>Potential Duplicate Candidates ({pendingDuplicates.length})</span>
          </div>
          <p className="mt-0.5 text-xs text-[#A7B4C8]">
            Conservative Deduper never auto-merges differing hazard profiles or missing-location reports.
          </p>

          <div className="mt-3 flex flex-col gap-2">
            {pendingDuplicates.map((cand) => (
              <div
                key={cand.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2B3950] bg-[#0B1020] p-3 text-xs"
              >
                <div>
                  <p className="font-mono text-[#F4F7FC]">
                    {cand.sourceIncidentId} ↔ {cand.targetIncidentId}
                  </p>
                  <p className="mt-0.5 text-[#A7B4C8]">{cand.similarityNote}</p>
                  {cand.conflictFlags.length > 0 && (
                    <p className="mt-0.5 text-[#FB923C]">
                      Conflict flags: {cand.conflictFlags.join(", ")}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!cand.locationMatched}
                    onClick={() =>
                      onMergeCandidate(cand.sourceIncidentId, cand.targetIncidentId)
                    }
                    className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 py-1 text-xs font-medium text-[#38BDF8] disabled:opacity-40"
                  >
                    Approve Merge
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissCandidate(cand.id)}
                    className="rounded border border-[#2B3950] bg-[#151F33] px-2.5 py-1 text-xs text-[#A7B4C8]"
                  >
                    Keep Separate
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pending Verification Queue */}
      {reviewQueue.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2B3950] bg-[#151F33]/60 py-12 text-center">
          <p className="text-sm font-medium text-[#F4F7FC]">
            Verification queue is clear
          </p>
          <p className="mt-1 text-xs text-[#A7B4C8]">
            All active reports have been reviewed or none require operator verification.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {reviewQueue.map((inc) => (
            <div
              key={inc.id}
              className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3950] pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#F4F7FC]">
                    {inc.id}
                  </span>
                  <span className="rounded border border-[#C084FC]/50 bg-[#C084FC]/10 px-2 py-0.5 text-xs font-medium text-[#C084FC]">
                    {inc.urgency} · {inc.verificationStatus}
                  </span>
                  {inc.injectionDetected && (
                    <span className="inline-flex items-center gap-1 rounded border border-[#F87171]/50 bg-[#F87171]/10 px-2 py-0.5 text-xs text-[#F87171]">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Prompt Injection
                    </span>
                  )}
                </div>
                <span className="text-xs text-[#A7B4C8]">
                  Flagged: {inc.verificationReasons.join(" · ") || "Manual review"}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Original Message + Evidence */}
                <div className="rounded-lg border border-[#2B3950] bg-[#0B1020] p-3">
                  <p className="text-[11px] font-semibold text-[#A7B4C8]">
                    ORIGINAL MESSAGE (PII MASKED)
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#F4F7FC]">
                    {inc.maskedMessage}
                  </p>
                  {inc.evidence.length > 0 && (
                    <div className="mt-3 border-t border-[#2B3950] pt-2">
                      <p className="text-[11px] font-medium text-[#2DD4BF]">
                        Source Excerpts Verified:
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {inc.evidence.map((ev, idx) => (
                          <span
                            key={idx}
                            className="rounded border border-[#2B3950] bg-[#151F33] px-2 py-0.5 font-mono text-[11px] text-[#F4F7FC]"
                          >
                            {ev.field}: &ldquo;{ev.excerpt}&rdquo;
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Extracted Fields & Operator Decision Controls */}
                <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#2B3950] bg-[#10182B] p-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[#A7B4C8]">Location:</span>{" "}
                      <strong
                        className={
                          inc.location ? "text-[#F4F7FC]" : "text-[#FACC15]"
                        }
                      >
                        {inc.location ?? t.locationUnknown}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#A7B4C8]">People:</span>{" "}
                      <strong className="text-[#F4F7FC]">
                        {inc.peopleCount ?? t.peopleUnknown}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#A7B4C8]">Injuries:</span>{" "}
                      <strong className="text-[#F4F7FC]">
                        {inc.injuries.join(", ") || "None reported"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#A7B4C8]">Missing:</span>{" "}
                      <strong className="text-[#FACC15]">
                        {inc.missingInformation.join(", ") || "None"}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 border-t border-[#2B3950] pt-2.5">
                    <input
                      type="text"
                      aria-label={`Rejection or clarification note for ${inc.id}`}
                      value={rejectReasons[inc.id] ?? ""}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({
                          ...prev,
                          [inc.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional operator reason (required when rejecting)..."
                      className="w-full rounded border border-[#2B3950] bg-[#0B1020] px-2.5 py-1.5 text-xs text-[#F4F7FC]"
                    />

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onConfirm(inc, rejectReasons[inc.id])}
                        className="inline-flex items-center gap-1 rounded border border-[#34D399]/50 bg-[#34D399]/10 px-2.5 py-1.5 text-xs font-medium text-[#34D399]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Confirm
                      </button>

                      <button
                        type="button"
                        onClick={() => onEdit(inc)}
                        className="inline-flex items-center gap-1 rounded border border-[#2B3950] bg-[#1C2940] px-2.5 py-1.5 text-xs font-medium text-[#F4F7FC]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit Fields
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onRequestInfo(
                            inc,
                            rejectReasons[inc.id] ||
                              "Requested caller follow-up for missing location/details",
                          )
                        }
                        className="inline-flex items-center gap-1 rounded border border-[#FACC15]/50 bg-[#FACC15]/10 px-2.5 py-1.5 text-xs font-medium text-[#FACC15]"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                        Request More Info
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onReject(
                            inc,
                            rejectReasons[inc.id]?.trim() ||
                              "Dismissed as unverified prank or non-actionable report",
                          )
                        }
                        className="inline-flex items-center gap-1 rounded border border-[#F87171]/50 bg-[#F87171]/10 px-2.5 py-1.5 text-xs font-medium text-[#F87171]"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>

                      {inc.processingStatus === "failed" && (
                        <button
                          type="button"
                          onClick={() => onRetry(inc)}
                          className="inline-flex items-center gap-1 rounded border border-[#38BDF8] bg-[#38BDF8]/15 px-2.5 py-1.5 text-xs font-medium text-[#38BDF8]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry AI
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
