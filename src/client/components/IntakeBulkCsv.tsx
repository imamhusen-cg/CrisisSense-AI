import { useState } from "react";
import { SAMPLE_PRESETS } from "./IntakeSingleForm.tsx";

interface IntakeBulkProps {
  isSubmitting: boolean;
  onSubmitBulk: (
    messages: string[],
  ) => Promise<{ totalCount: number; succeededCount: number; failedCount: number; mergeCount: number } | null>;
  onCompleteNotice: (msg: string) => void;
}

/**
 * Multi-line batch paste form with pre-processing preview.
 * @param props - IntakeBulkProps.
 */
export function IntakeBulkForm({ isSubmitting, onSubmitBulk, onCompleteNotice }: IntakeBulkProps) {
  const [bulkText, setBulkText] = useState("");
  const [previewVisible, setPreviewVisible] = useState(false);

  const lines = bulkText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const submitLabel = isSubmitting ? "Processing Batch..." : `Process ${lines.length} Messages`;

  const handleRun = async () => {
    if (lines.length === 0) return;
    const res = await onSubmitBulk(lines.slice(0, 50));
    if (res) {
      onCompleteNotice(
        `Batch complete: ${res.succeededCount}/${res.totalCount} processed, ${res.failedCount} failed, ${res.mergeCount} corroborated merge(s).`,
      );
      setBulkText("");
      setPreviewVisible(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-[#2B3950] bg-[#151F33] p-5">
      <label htmlFor="intake-bulk-text" className="text-xs font-medium text-[#A7B4C8]">
        Paste multiple citizen messages (one per line, max 50)
      </label>
      <textarea
        id="intake-bulk-text"
        rows={6}
        value={bulkText}
        onChange={(e) => setBulkText(e.target.value)}
        placeholder="Line 1: Haldia Hospital Road par ped gir gaya...&#10;Line 2: Durgachak market er kache..."
        className="w-full rounded-lg border border-[#2B3950] bg-[#0B1020] p-3 text-xs leading-relaxed text-[#F4F7FC]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setBulkText(SAMPLE_PRESETS.map((p) => p.text).join("\n"));
              setPreviewVisible(true);
            }}
            className="rounded-md border border-[#2B3950] bg-[#1C2940] px-3 py-1.5 text-xs text-[#F4F7FC]"
          >
            Load Synthetic Crisis Batch
          </button>
          <button
            type="button"
            disabled={lines.length === 0}
            onClick={() => setPreviewVisible((v) => !v)}
            className="rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-1.5 text-xs text-[#A7B4C8] disabled:opacity-40"
          >
            Preview ({lines.length} lines)
          </button>
        </div>

        <button
          type="button"
          disabled={lines.length === 0 || isSubmitting}
          onClick={() => void handleRun()}
          className="rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B1020] disabled:opacity-50"
        >
          {submitLabel}
        </button>
      </div>

      {previewVisible && lines.length > 0 && (
        <div className="rounded-lg border border-[#2B3950] bg-[#0B1020] p-3">
          <p className="mb-2 text-xs font-semibold text-[#F4F7FC]">
            Pre-Processing Preview ({Math.min(50, lines.length)} queued)
          </p>
          <ol className="flex max-h-40 flex-col gap-1 overflow-y-auto text-xs text-[#A7B4C8]">
            {Array.from(lines.slice(0, 50), (line, pos) => ({ key: `bulk-${pos + 1}`, num: pos + 1, line })).map(
              (entry) => (
                <li key={entry.key} className="truncate">
                  <span className="tabular-nums mr-2 font-mono text-[#38BDF8]">#{entry.num}</span>
                  {entry.line}
                </li>
              ),
            )}
          </ol>
        </div>
      )}
    </div>
  );
}
