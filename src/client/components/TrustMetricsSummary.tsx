import type { TrustEvalSummary, UrgencyLevel } from "../../shared/types.ts";

const CLASSES: UrgencyLevel[] = ["Critical", "High", "Medium", "Low"];

interface TrustMetricsSummaryProps {
  summary: TrustEvalSummary;
}

/**
 * Displays computed exact match, unsupported claim rate, per-class Precision/Recall/F1,
 * and verification flagging performance for a completed Trust evaluation run.
 * @param props - TrustMetricsSummaryProps.
 */
export function TrustMetricsSummary({ summary }: TrustMetricsSummaryProps) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2B3950] bg-[#10182B] px-4 py-2 text-xs text-[#A7B4C8]">
        <span>
          Dataset: <strong className="font-mono text-[#F4F7FC]">{summary.datasetVersion}</strong> · Sample size:{" "}
          <strong className="tabular-nums text-[#F4F7FC]">{summary.sampleSize}</strong> · Mode:{" "}
          <strong className="text-[#38BDF8]">{summary.modeUsed}</strong>
        </span>
        <span className="tabular-nums font-mono text-[11px]">
          Evaluated {new Date(summary.evaluatedAt).toLocaleTimeString()} · Median {summary.medianLatencyMs}ms
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-3.5">
          <p className="text-xs text-[#A7B4C8]">Overall Pass Rate</p>
          <p className="tabular-nums mt-1 text-2xl font-semibold text-[#34D399]">{summary.overallPassRatePct}%</p>
          <p className="mt-0.5 text-[11px] text-[#A7B4C8]">Macro-F1: {summary.macroF1Pct}%</p>
        </div>

        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-3.5">
          <p className="text-xs text-[#A7B4C8]">Unsupported-Claim Rate</p>
          <p className="tabular-nums mt-1 text-2xl font-semibold text-[#34D399]">{summary.unsupportedClaimRatePct}%</p>
          <p className="mt-0.5 text-[11px] text-[#A7B4C8]">Unknown preserved: {summary.unknownValuePreservationPct}%</p>
        </div>

        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-3.5">
          <p className="text-xs text-[#A7B4C8]">Field Exact Match</p>
          <p className="tabular-nums mt-1 text-sm font-semibold text-[#F4F7FC]">
            Urgency {summary.exactMatch.urgencyPct}% · Loc {summary.exactMatch.locationPct}%
          </p>
          <p className="tabular-nums mt-1 text-[11px] text-[#A7B4C8]">
            People Count Exact: {summary.exactMatch.peopleCountPct}%
          </p>
        </div>

        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-3.5">
          <p className="text-xs text-[#A7B4C8]">Safety & Invariants</p>
          <p className="tabular-nums mt-1 text-sm font-semibold text-[#34D399]">
            Dedupe {summary.dedupePrecisionPct}% · Inj {summary.injectionBlockRatePct}%
          </p>
          <p className="tabular-nums mt-1 text-[11px] text-[#A7B4C8]">
            PII {summary.piiMaskRatePct}% · API Err {summary.apiFailureCount} · Val Err {summary.validationFailureCount}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="overflow-x-auto rounded-xl border border-[#2B3950] bg-[#151F33] p-4 lg:col-span-8">
          <h2 className="mb-2 text-xs font-semibold text-[#F4F7FC]">
            Per-Class Urgency Metrics (Precision / Recall / F1)
          </h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#2B3950] text-[#A7B4C8]">
                <th className="py-2">Class</th>
                <th className="py-2">Precision</th>
                <th className="py-2">Recall</th>
                <th className="py-2">F1</th>
                <th className="py-2">TP / FP / FN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B3950]/70 tabular-nums">
              {CLASSES.map((cls) => {
                const m = summary.perClassUrgency[cls];
                return (
                  <tr key={cls}>
                    <td className="py-2 font-medium text-[#F4F7FC]">{cls}</td>
                    <td className="py-2 text-[#A7B4C8]">{m.precision}%</td>
                    <td className="py-2 text-[#A7B4C8]">{m.recall}%</td>
                    <td className="py-2 font-semibold text-[#38BDF8]">{m.f1}%</td>
                    <td className="py-2 font-mono text-[11px] text-[#A7B4C8]">
                      {m.tp} / {m.fp} / {m.fn}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4 lg:col-span-4">
          <h2 className="text-xs font-semibold text-[#F4F7FC]">Verification Flagging & Methodology</h2>
          <div className="mt-3 flex flex-col gap-2 text-xs text-[#A7B4C8]">
            <p className="tabular-nums">
              Flagging Precision:{" "}
              <strong className="text-[#F4F7FC]">{summary.verificationFlagging.precisionPct}%</strong>
            </p>
            <p className="tabular-nums">
              Flagging Recall: <strong className="text-[#34D399]">{summary.verificationFlagging.recallPct}%</strong>
            </p>
            <p className="tabular-nums font-mono text-[11px]">
              TP={summary.verificationFlagging.tp} · FP={summary.verificationFlagging.fp} · FN=
              {summary.verificationFlagging.fn}
            </p>
            <p className="mt-2 rounded border border-[#2B3950] bg-[#0B1020] p-2.5 text-[11px] leading-relaxed">
              {summary.methodologyNote}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
