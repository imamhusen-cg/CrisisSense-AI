import { Play, ShieldCheck } from "lucide-react";
import type { TrustEvalSummary } from "../../shared/types.ts";
import { TrustMetricsSummary } from "./TrustMetricsSummary.tsx";

interface TrustQualityPanelProps {
  summary: TrustEvalSummary | null;
  isRunning: boolean;
  geminiConfigured: boolean;
  onRunEval: (live: boolean) => void;
}

/**
 * Trust and Quality evaluation panel displaying "Not evaluated" prior to running
 * the documented 24-case multilingual benchmark.
 * @param props - TrustQualityPanelProps.
 */
export function TrustQualityPanel({ summary, isRunning, geminiConfigured, onRunEval }: TrustQualityPanelProps) {
  const runLabel = isRunning ? "Evaluating 24 Cases..." : "Run Evaluation (Demo Rule Engine)";

  return (
    <section aria-label="Trust and Quality Panel" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#34D399]" />
            <h1 className="text-base font-semibold text-[#F4F7FC]">Trust & Quality Benchmark</h1>
          </div>
          <p className="mt-0.5 text-xs text-[#A7B4C8]">
            Measured strictly against the documented 24-case multilingual synthetic ground-truth dataset
            (crisissense-eval-v2.0). Never displays fabricated percentages.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isRunning}
            onClick={() => onRunEval(false)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3.5 py-2 text-xs font-semibold text-[#0B1020] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{runLabel}</span>
          </button>

          {geminiConfigured && (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onRunEval(true)}
              className="rounded-lg border border-[#34D399]/40 bg-[#1C2940] px-3.5 py-2 text-xs font-medium text-[#34D399] disabled:opacity-50"
            >
              Run with Live Gemini
            </button>
          )}
        </div>
      </div>

      {!summary && (
        <div className="rounded-xl border border-dashed border-[#2B3950] bg-[#151F33]/60 px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#F4F7FC]">Not evaluated</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#A7B4C8]">
            Click &ldquo;Run Evaluation&rdquo; above to compute real field accuracy, Precision/Recall/F1, unknown-value
            preservation, and unsupported-claim rates on the labeled test set.
          </p>
        </div>
      )}

      {summary && (
        <>
          <TrustMetricsSummary summary={summary} />
          <div className="overflow-x-auto rounded-xl border border-[#2B3950] bg-[#151F33]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#2B3950] bg-[#10182B] text-[#A7B4C8]">
                  <th className="px-3 py-2.5">Case</th>
                  <th className="px-3 py-2.5">Synthetic Scenario</th>
                  <th className="px-3 py-2.5">Urgency</th>
                  <th className="px-3 py-2.5">Location</th>
                  <th className="px-3 py-2.5">Unknown Preserved</th>
                  <th className="px-3 py-2.5">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B3950]/70">
                {summary.cases.map((c) => {
                  const statusClass = c.passed ? "bg-[#34D399]/15 text-[#34D399]" : "bg-[#F87171]/15 text-[#F87171]";
                  const statusLabel = c.passed ? "PASS" : "FAIL";
                  const locText = c.predictedLocation ?? "null";
                  const expLocText = c.expectedLocation ?? "null";
                  return (
                    <tr key={c.id} className="hover:bg-[#1C2940]/40">
                      <td className="tabular-nums px-3 py-2 font-mono text-[#F4F7FC]">{c.id}</td>
                      <td className="px-3 py-2 text-[#A7B4C8]">{c.description}</td>
                      <td className="px-3 py-2 text-[#F4F7FC]">
                        {c.expectedUrgency} → {c.predictedUrgency}
                      </td>
                      <td className="px-3 py-2 text-[#A7B4C8]">
                        {expLocText} → <strong className="text-[#F4F7FC]">{locText}</strong>
                      </td>
                      <td className="px-3 py-2">
                        {c.unknownPreserved && <span className="text-[#34D399]">Yes</span>}
                        {!c.unknownPreserved && <span className="text-[#F87171]">Violation</span>}
                      </td>
                      <td className="px-3 py-2">
                        <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
