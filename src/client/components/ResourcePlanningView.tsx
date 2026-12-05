import { CheckCircle2, HelpCircle, ShieldAlert, Truck } from "lucide-react";
import type { IncidentRecord } from "../../shared/schemas.ts";

interface ResourcePlanningViewProps {
  incidents: IncidentRecord[];
  onStagePlan: (incident: IncidentRecord) => void;
}

export function ResourcePlanningView({
  incidents,
  onStagePlan,
}: ResourcePlanningViewProps) {
  const activeIncidents = incidents.filter(
    (inc) => inc.verificationStatus !== "rejected",
  );

  return (
    <section aria-label="Resource Planning" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <div>
          <h1 className="text-base font-semibold text-[#F4F7FC]">
            Advisory Resource Planning
          </h1>
          <p className="text-xs text-[#A7B4C8]">
            Suggested teams, supplies, and clarification questions derived from reported evidence. Does not invent stock, distances, or travel times.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#FB923C]/50 bg-[#1C2940] px-3 py-1.5 text-xs font-medium text-[#FB923C]">
          <ShieldAlert className="h-4 w-4" />
          Suggestion only — no dispatch initiated
        </span>
      </div>

      {activeIncidents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2B3950] bg-[#151F33]/60 py-12 text-center text-xs text-[#A7B4C8]">
          No active incidents to plan resources for yet.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {activeIncidents.map((inc) => (
            <div
              key={inc.id}
              className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B3950] pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Truck className="h-4 w-4 text-[#38BDF8]" />
                  <span className="font-mono text-xs font-semibold text-[#F4F7FC]">
                    {inc.id}
                  </span>
                  <span className="text-xs text-[#A7B4C8]">
                    {inc.urgency} · {inc.location ?? "Location unknown"}
                  </span>
                </div>

                {inc.suggestedPlan.operatorStaged ? (
                  <span className="inline-flex items-center gap-1 rounded border border-[#34D399]/50 bg-[#34D399]/10 px-2.5 py-1 text-xs font-medium text-[#34D399]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Staged by Demo Operator (Still No Auto-Dispatch)
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStagePlan(inc)}
                    className="rounded-md border border-[#38BDF8]/50 bg-[#1C2940] px-3 py-1 text-xs font-medium text-[#38BDF8] hover:bg-[#38BDF8]/15"
                  >
                    Mark Suggestion Reviewed / Staged
                  </button>
                )}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {inc.suggestedPlan.suggestions.map((item) => (
                  <div
                    key={`${inc.id}-res-${item.rank}`}
                    className="rounded-lg border border-[#2B3950] bg-[#0B1020] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F4F7FC]">
                        #{item.rank} {item.unitType} (x{item.quantity})
                      </span>
                      <span className="rounded bg-[#151F33] px-2 py-0.5 text-[11px] text-[#2DD4BF]">
                        Review: {item.priorityOfReview}
                      </span>
                    </div>
                    <p className="mt-1 text-[#A7B4C8]">
                      <strong className="text-[#F4F7FC]">Category:</strong>{" "}
                      {item.category} — {item.rationale}
                    </p>
                    <p className="mt-1 text-[11px] text-[#A7B4C8]">
                      <strong className="text-[#F4F7FC]">Supporting facts:</strong>{" "}
                      {item.supportingFacts.join("; ") || "See original text"}
                    </p>
                    {item.missingInfoImpact && (
                      <p className="mt-1 text-[11px] text-[#FACC15]">
                        Missing-info impact: {item.missingInfoImpact}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {inc.suggestedPlan.followUpQuestions.length > 0 && (
                <div className="mt-3 rounded-lg border border-[#2B3950] bg-[#10182B] p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-medium text-[#FACC15]">
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>Recommended Operator Follow-Up Questions</span>
                  </div>
                  <ul className="mt-1.5 list-disc pl-5 text-[#A7B4C8]">
                    {inc.suggestedPlan.followUpQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
