import { AlertCircle, Upload } from "lucide-react";
import { useRef, useState } from "react";

const SAMPLE_CSV = [
  "message,channel",
  '"Haldia Hospital Road par ped gir gaya hai, 3 log ghayal hain turant ambulance bhejo",WhatsApp',
  '"Durgachak market er kache 6 jon chhad er opor atke achi jol barche pls nouka pathan",SMS',
  '"Help Durgachak Bazar flooded fast, 6 people trapped on terrace need rescue boat immediately",Social',
  '"Chhad er opor 4 jon atke achi, jol barche nouka bhejo pls",WhatsApp',
  '"lol haha Haldia Township me biryani aur pizza bhejo jk prank",Social',
].join("\n");

interface IntakeCsvProps {
  isSubmitting: boolean;
  onSubmitCsv: (csvText: string) => Promise<{ totalCount: number; succeededCount: number; failedCount: number } | null>;
  onCompleteNotice: (msg: string) => void;
}

/**
 * Documented CSV intake form validating required `message` header and previewing rows before import.
 * @param props - IntakeCsvProps.
 */
export function IntakeCsvForm({ isSubmitting, onSubmitCsv, onCompleteNotice }: IntakeCsvProps) {
  const [csvText, setCsvText] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setValidationError("Unsupported file extension: upload a .csv file.");
      return;
    }
    const content = await file.text();
    const firstLine = content.split(/\r?\n/)[0]?.toLowerCase() ?? "";
    if (!firstLine.includes("message")) {
      setValidationError("CSV validation failed: header row must include required column 'message'.");
      return;
    }
    setValidationError(null);
    setCsvText(content);
  };

  const previewRows = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(1, 11);
  const submitLabel = isSubmitting ? "Importing CSV..." : "Import & Triage CSV";

  const handleRun = async () => {
    if (!csvText.trim()) return;
    setValidationError(null);
    const res = await onSubmitCsv(csvText);
    if (res) {
      onCompleteNotice(
        `CSV import complete: ${res.succeededCount}/${res.totalCount} succeeded, ${res.failedCount} failed or invalid.`,
      );
      setCsvText("");
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-[#2B3950] bg-[#151F33] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2B3950] bg-[#0B1020] p-3 text-xs">
        <div>
          <p className="font-semibold text-[#F4F7FC]">Documented CSV Schema</p>
          <p className="mt-0.5 text-[#A7B4C8]">
            Required column: <code className="font-mono text-[#2DD4BF]">message</code>. Optional:{" "}
            <code className="font-mono text-[#2DD4BF]">channel</code> (max 50 rows).
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setCsvText(SAMPLE_CSV);
              setValidationError(null);
            }}
            className="rounded-md border border-[#2B3950] bg-[#1C2940] px-3 py-1.5 text-xs text-[#F4F7FC]"
          >
            Load Sample CSV
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/40 bg-[#1C2940] px-3 py-1.5 text-xs font-medium text-[#38BDF8]"
          >
            <Upload className="h-3.5 w-3.5" /> Select .CSV File
          </button>
          <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} className="hidden" />
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-[#F87171]/50 bg-[#F87171]/10 px-3 py-2 text-xs text-[#F87171]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      <textarea
        aria-label="CSV raw content preview"
        rows={5}
        value={csvText}
        onChange={(e) => setCsvText(e.target.value)}
        placeholder={'message,channel\n"Durgachak market flooded...",WhatsApp'}
        className="w-full rounded-lg border border-[#2B3950] bg-[#0B1020] p-3 font-mono text-xs text-[#F4F7FC]"
      />

      {previewRows.length > 0 && (
        <div className="rounded-lg border border-[#2B3950] bg-[#0B1020] p-3 text-xs">
          <p className="mb-1.5 font-semibold text-[#F4F7FC]">Preview ({previewRows.length} data row(s) detected)</p>
          <ul className="flex flex-col gap-1 text-[#A7B4C8]">
            {Array.from(previewRows, (row, pos) => ({ key: `csv-${pos + 1}`, row })).map((entry) => (
              <li key={entry.key} className="truncate font-mono text-[11px]">
                {entry.row}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!csvText.trim() || isSubmitting}
          onClick={() => void handleRun()}
          className="rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B1020] disabled:opacity-50"
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}
