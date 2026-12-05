import { GitMerge } from "lucide-react";
import { useState } from "react";
import type { UiStrings } from "../../shared/i18n.ts";
import type { DuplicateCandidateRecord, IncidentRecord } from "../../shared/types.ts";
import { VerificationCard } from "./VerificationCard.tsx";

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

/**
 * Dedicated Human Verification Center for unclear, missing-location, contradictory,
 * suspicious, duplicate, and failed-extraction reports.
 * @param props - VerificationCenterProps.
 */
export function VerificationCenter(props: VerificationCenterProps) {
  const { t, incidents, duplicateCandidates } = props;
  const [notes, setNotes] = useState<Record<string, string>>({});

  const reviewQueue = incidents.filter(
    (inc) =>
      inc.verificationStatus === "needs_human_verification" ||
      inc.verificationStatus === "needs_more_info" ||
      inc.processingStatus === "failed",
  );
  const pendingDuplicates = duplicateCandidates.filter((c) => c.status === "pending_review");

  return (
    <section aria-label={t.navVerification} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <div>
          <h1 className="text-base font-semibold text-[#F4F7FC]">Human Verification Center</h1>
          <p className="text-xs text-[#A7B4C8]">
            Side-by-side verification for unclear, missing-location, contradictory, suspicious, or failed reports.
          </p>
        </div>
        <span className="rounded-md border border-[#C084FC]/40 bg-[#C084FC]/10 px-2.5 py-1 text-xs font-medium text-[#C084FC]">
          Acting Identity: Demo Operator (Local Control Room)
        </span>
      </div>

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
                    <p className="mt-0.5 text-[#FB923C]">Conflict flags: {cand.conflictFlags.join(", ")}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!cand.locationMatched}
                    onClick={() => props.onMergeCandidate(cand.sourceIncidentId, cand.targetIncidentId)}
                    className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 py-1 text-xs font-medium text-[#38BDF8] disabled:opacity-40"
                  >
                    Approve Merge
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onDismissCandidate(cand.id)}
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

      {reviewQueue.length === 0 && (
        <div className="rounded-xl border border-dashed border-[#2B3950] bg-[#151F33]/60 py-12 text-center">
          <p className="text-sm font-medium text-[#F4F7FC]">Verification queue is clear</p>
          <p className="mt-1 text-xs text-[#A7B4C8]">
            All active reports have been reviewed or none require operator verification.
          </p>
        </div>
      )}

      {reviewQueue.length > 0 && (
        <div aria-live="polite" className="flex flex-col gap-4">
          {reviewQueue.map((inc) => (
            <VerificationCard
              key={inc.id}
              t={t}
              incident={inc}
              noteValue={notes[inc.id] ?? ""}
              onNoteChange={(val) => setNotes((prev) => ({ ...prev, [inc.id]: val }))}
              onConfirm={props.onConfirm}
              onEdit={props.onEdit}
              onReject={props.onReject}
              onRequestInfo={props.onRequestInfo}
              onRetry={props.onRetry}
            />
          ))}
        </div>
      )}
    </section>
  );
}
