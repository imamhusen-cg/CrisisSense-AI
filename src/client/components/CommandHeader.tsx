import { Activity, Database, Menu, Radio, WifiOff, X } from "lucide-react";
import type { UiLocale, UiStrings } from "../../shared/i18n.ts";
import type { PipelineMode } from "../../shared/types.ts";

interface CommandHeaderProps {
  t: UiStrings;
  locale: UiLocale;
  onLocaleChange: (locale: UiLocale) => void;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  geminiConfigured: boolean;
  dbMode: "postgres_prisma" | "demo_memory";
  dbConnected: boolean;
  lastMode: PipelineMode;
  simulateApiFailure: boolean;
  onToggleSimulateApiFailure: () => void;
  useDemoRuleEngine: boolean;
  onToggleRuleEngine: () => void;
}

function getModeStyle(simulateApiFailure: boolean, isLive: boolean): string {
  if (simulateApiFailure) return "border-[#F87171]/50 bg-[#1C2940] text-[#F87171]";
  if (isLive) return "border-[#34D399]/40 bg-[#151F33] text-[#34D399]";
  return "border-[#38BDF8]/40 bg-[#151F33] text-[#38BDF8]";
}

/**
 * Top command bar showing live/demo AI status, database mode, API failure toggle, and locale switcher.
 * @param props - CommandHeaderProps.
 */
export function CommandHeader(props: CommandHeaderProps) {
  const { t, locale, onLocaleChange, mobileMenuOpen, onToggleMobileMenu } = props;
  const isLive = props.geminiConfigured && !props.useDemoRuleEngine && props.lastMode === "gemini_live";
  let modeLabel = t.demoModeBadge;
  if (props.simulateApiFailure) modeLabel = t.manualPendingBadge;
  else if (isLive) modeLabel = t.liveGeminiBadge;

  const dbLabel =
    props.dbMode === "postgres_prisma" && props.dbConnected ? "PostgreSQL Connected" : "Demo Store (In-Memory)";

  return (
    <header className="sticky top-0 z-30 border-b border-[#2B3950] bg-[#10182B] px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label="Toggle navigation drawer"
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2B3950] bg-[#151F33] text-[#F4F7FC] lg:hidden"
          >
            {mobileMenuOpen && <X className="h-4 w-4" />}
            {!mobileMenuOpen && <Menu className="h-4 w-4" />}
          </button>

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#151F33] text-[#38BDF8]">
              <Radio className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-[#F4F7FC]">{t.appName}</span>
                <span className="rounded border border-[#2B3950] bg-[#151F33] px-1.5 py-0.5 font-mono text-[10px] text-[#2DD4BF]">
                  PROTOTYPE
                </span>
              </div>
              <p className="hidden text-[11px] text-[#A7B4C8] sm:block">{t.subtitle}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${getModeStyle(props.simulateApiFailure, isLive)}`}
          >
            <Activity className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{modeLabel}</span>
          </span>

          <span className="hidden items-center gap-1.5 rounded-md border border-[#2B3950] bg-[#151F33] px-2.5 py-1 text-xs text-[#A7B4C8] md:inline-flex">
            <Database className="h-3.5 w-3.5 text-[#2DD4BF]" strokeWidth={1.75} aria-hidden="true" />
            <span>{dbLabel}</span>
          </span>

          <button
            type="button"
            onClick={props.onToggleSimulateApiFailure}
            aria-pressed={props.simulateApiFailure}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2B3950] bg-[#151F33] px-2.5 py-1 text-xs font-medium text-[#A7B4C8] hover:text-[#F4F7FC]"
          >
            <WifiOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{props.simulateApiFailure ? "Failure Mode ON" : "Test API Failure"}</span>
          </button>

          {props.geminiConfigured && (
            <button
              type="button"
              onClick={props.onToggleRuleEngine}
              aria-pressed={props.useDemoRuleEngine}
              className="rounded-md border border-[#2B3950] bg-[#151F33] px-2.5 py-1 text-xs text-[#A7B4C8] hover:text-[#F4F7FC]"
            >
              {props.useDemoRuleEngine ? "Use Live Gemini" : "Switch to Demo Rules"}
            </button>
          )}

          <fieldset
            aria-label="Interface language"
            className="m-0 inline-flex rounded-md border border-[#2B3950] bg-[#0B1020] p-0.5"
          >
            {(
              [
                { code: "en", label: "EN" },
                { code: "hi", label: "हिन्दी" },
                { code: "bn", label: "বাংলা" },
              ] as const
            ).map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => onLocaleChange(lang.code)}
                className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                  locale === lang.code ? "bg-[#38BDF8] text-[#0B1020]" : "text-[#A7B4C8] hover:text-[#F4F7FC]"
                }`}
              >
                {lang.label}
              </button>
            ))}
          </fieldset>
        </div>
      </div>
    </header>
  );
}
