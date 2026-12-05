import { CheckCircle2, FileSpreadsheet, FileText, Layers } from "lucide-react";
import { useState } from "react";
import { IntakeBulkForm } from "./IntakeBulkCsv.tsx";
import { IntakeCsvForm } from "./IntakeCsvForm.tsx";
import { IntakeSingleForm } from "./IntakeSingleForm.tsx";

interface MessageIntakeProps {
  isSubmitting: boolean;
  onSubmitSingle: (message: string, channel: string, idempotencyKey: string) => Promise<void>;
  onSubmitBulk: (
    messages: string[],
  ) => Promise<{ totalCount: number; succeededCount: number; failedCount: number; mergeCount: number } | null>;
  onSubmitCsv: (csvText: string) => Promise<{
    totalCount: number;
    succeededCount: number;
    failedCount: number;
    rowResults: Array<{ rowNumber: number; status: string; incidentId?: string; error?: string }>;
  } | null>;
}

/**
 * Multi-mode Message Intake hub combining Single/Voice, Bulk line paste, and CSV upload.
 * @param props - MessageIntakeProps.
 */
export function MessageIntake(props: MessageIntakeProps) {
  const [tab, setTab] = useState<"single" | "bulk" | "csv">("single");
  const [outcomeBanner, setOutcomeBanner] = useState<string | null>(null);

  return (
    <section aria-label="Message Intake" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <div>
          <h1 className="text-base font-semibold text-[#F4F7FC]">Message Intake</h1>
          <p className="text-xs text-[#A7B4C8]">
            Intake raw English, Hindi, Devanagari, Bengali, or Romanized Bengali reports with preview and idempotency
            protection.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#2B3950] bg-[#0B1020] p-1">
          {(
            [
              { id: "single", label: "Single / Voice", icon: FileText },
              { id: "bulk", label: "Bulk Lines", icon: Layers },
              { id: "csv", label: "CSV Upload", icon: FileSpreadsheet },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setOutcomeBanner(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === item.id ? "bg-[#38BDF8] text-[#0B1020]" : "text-[#A7B4C8] hover:text-[#F4F7FC]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {outcomeBanner && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-lg border border-[#34D399]/40 bg-[#151F33] px-4 py-2.5 text-xs text-[#34D399]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{outcomeBanner}</span>
        </div>
      )}

      {tab === "single" && (
        <IntakeSingleForm
          isSubmitting={props.isSubmitting}
          onSubmitSingle={props.onSubmitSingle}
          onCompleteNotice={setOutcomeBanner}
        />
      )}
      {tab === "bulk" && (
        <IntakeBulkForm
          isSubmitting={props.isSubmitting}
          onSubmitBulk={props.onSubmitBulk}
          onCompleteNotice={setOutcomeBanner}
        />
      )}
      {tab === "csv" && (
        <IntakeCsvForm
          isSubmitting={props.isSubmitting}
          onSubmitCsv={props.onSubmitCsv}
          onCompleteNotice={setOutcomeBanner}
        />
      )}
    </section>
  );
}
