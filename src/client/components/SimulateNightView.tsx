import { FastForward, Moon, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import type { IncidentRecord, SimulateNightMessage } from "../../shared/schemas.ts";

interface SimulateNightViewProps {
  waves: SimulateNightMessage[];
  currentIndex: number;
  isPlaying: boolean;
  speedMs: number;
  incidents: IncidentRecord[];
  onPlayPause: () => void;
  onStepNext: () => void;
  onReset: () => void;
  onToggleSpeed: () => void;
}

export function SimulateNightView({
  waves,
  currentIndex,
  isPlaying,
  speedMs,
  incidents,
  onPlayPause,
  onStepNext,
  onReset,
  onToggleSpeed,
}: SimulateNightViewProps) {
  const total = waves.length;
  const pct = total > 0 ? Math.round((currentIndex / total) * 100) : 0;

  return (
    <section aria-label="Simulate Night Replay" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <div>
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-[#2DD4BF]" />
            <h1 className="text-base font-semibold text-[#F4F7FC]">
              Simulate Night — Reproducible Synthetic Replay
            </h1>
          </div>
          <p className="mt-0.5 text-xs text-[#A7B4C8]">
            Fixed deterministic scenario (cyclone-haldia-night-v2). Synthetic messages only — no external alerts or dispatches occur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPlayPause}
            disabled={currentIndex >= total}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3.5 py-2 text-xs font-semibold text-[#0B1020] disabled:opacity-40"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? "Pause Replay" : "Play Replay"}
          </button>

          <button
            type="button"
            onClick={onStepNext}
            disabled={currentIndex >= total}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2B3950] bg-[#1C2940] px-3 py-2 text-xs text-[#F4F7FC] disabled:opacity-40"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Next Wave
          </button>

          <button
            type="button"
            onClick={onToggleSpeed}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2B3950] bg-[#0B1020] px-2.5 py-2 text-xs text-[#A7B4C8]"
          >
            <FastForward className="h-3.5 w-3.5" />
            {speedMs === 1600 ? "1x" : "2.5x"}
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2B3950] bg-[#0B1020] px-2.5 py-2 text-xs text-[#A7B4C8]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Progress & Queue Snapshot */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-3.5">
          <p className="text-xs text-[#A7B4C8]">Waves Replayed</p>
          <p className="tabular-nums mt-1 text-xl font-semibold text-[#38BDF8]">
            {currentIndex} / {total} ({pct}%)
          </p>
        </div>
        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-3.5">
          <p className="text-xs text-[#A7B4C8]">Queue Clusters</p>
          <p className="tabular-nums mt-1 text-xl font-semibold text-[#F4F7FC]">
            {incidents.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-3.5">
          <p className="text-xs text-[#A7B4C8]">Critical / High</p>
          <p className="tabular-nums mt-1 text-xl font-semibold text-[#F87171]">
            {
              incidents.filter(
                (i) => i.urgency === "Critical" || i.urgency === "High",
              ).length
            }
          </p>
        </div>
        <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-3.5">
          <p className="text-xs text-[#A7B4C8]">Flagged for Verification</p>
          <p className="tabular-nums mt-1 text-xl font-semibold text-[#C084FC]">
            {
              incidents.filter(
                (i) => i.verificationStatus === "needs_human_verification",
              ).length
            }
          </p>
        </div>
      </div>

      {/* Wave Timeline */}
      <div className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <h2 className="mb-3 text-sm font-semibold text-[#F4F7FC]">
          Synthetic Disaster Night Timeline
        </h2>
        <ol className="flex flex-col gap-2">
          {waves.map((wave, idx) => {
            const done = idx < currentIndex;
            const active = idx === currentIndex;
            return (
              <li
                key={wave.id}
                className={`rounded-lg border p-3 text-xs ${
                  active
                    ? "border-[#38BDF8] bg-[#1C2940]"
                    : done
                      ? "border-[#34D399]/30 bg-[#0B1020]/90"
                      : "border-[#2B3950] bg-[#0B1020]/50 opacity-75"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#F4F7FC]">
                    {wave.waveTime} · {wave.channel} · {wave.scenarioTag}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      done
                        ? "bg-[#34D399]/15 text-[#34D399]"
                        : active
                          ? "bg-[#38BDF8]/15 text-[#38BDF8]"
                          : "bg-[#151F33] text-[#A7B4C8]"
                    }`}
                  >
                    {done ? "Processed" : active ? "Next" : "Queued"}
                  </span>
                </div>
                <p className="mt-1 text-[#A7B4C8]">{wave.rawMessage}</p>
                {wave.expectedActionHint && (
                  <p className="mt-1 text-[11px] text-[#2DD4BF]">
                    Demo focus: {wave.expectedActionHint}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
