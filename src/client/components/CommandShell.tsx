import { useState } from "react";
import {
  Activity,
  CheckSquare,
  ClipboardList,
  Database,
  FilePlus2,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  Radio,
  Settings,
  ShieldCheck,
  Truck,
  WifiOff,
  X,
} from "lucide-react";
import type { UiLocale, UiStrings } from "../../shared/i18n.ts";
import type { PipelineMode } from "../../shared/schemas.ts";
import { DisclaimerBanner } from "./DisclaimerBanner.tsx";

export type NavSection =
  | "dashboard"
  | "queue"
  | "intake"
  | "verification"
  | "planning"
  | "map"
  | "trust"
  | "simulation"
  | "settings";

interface CommandShellProps {
  t: UiStrings;
  locale: UiLocale;
  onLocaleChange: (locale: UiLocale) => void;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  geminiConfigured: boolean;
  dbMode: "postgres_prisma" | "demo_memory";
  dbConnected: boolean;
  lastMode: PipelineMode;
  simulateApiFailure: boolean;
  onToggleSimulateApiFailure: () => void;
  useDemoRuleEngine: boolean;
  onToggleRuleEngine: () => void;
  counts: {
    active: number;
    needsVerification: number;
    verifiedMap: number;
  };
  children: React.ReactNode;
}

export function CommandShell({
  t,
  locale,
  onLocaleChange,
  activeSection,
  onSelectSection,
  geminiConfigured,
  dbMode,
  dbConnected,
  lastMode,
  simulateApiFailure,
  onToggleSimulateApiFailure,
  useDemoRuleEngine,
  onToggleRuleEngine,
  counts,
  children,
}: CommandShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: "dashboard", label: t.navDashboard, icon: LayoutDashboard },
    { id: "queue", label: t.navQueue, icon: ClipboardList, badge: counts.active },
    { id: "intake", label: t.navIntake, icon: FilePlus2 },
    {
      id: "verification",
      label: t.navVerification,
      icon: CheckSquare,
      badge: counts.needsVerification,
    },
    { id: "planning", label: t.navPlanning, icon: Truck },
    { id: "map", label: t.navMap, icon: MapPin, badge: counts.verifiedMap },
    { id: "trust", label: t.navTrust, icon: ShieldCheck },
    { id: "simulation", label: t.navSimulation, icon: Moon },
    { id: "settings", label: t.navSettings, icon: Settings },
  ];

  const modeLabel = simulateApiFailure
    ? t.manualPendingBadge
    : geminiConfigured && !useDemoRuleEngine && lastMode === "gemini_live"
      ? t.liveGeminiBadge
      : t.demoModeBadge;

  const renderNav = (closeOnSelect: boolean) => (
    <nav aria-label="Primary command navigation" className="flex flex-col gap-1 p-3">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectSection(item.id);
              if (closeOnSelect) setMobileMenuOpen(false);
            }}
            aria-current={active ? "page" : undefined}
            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
              active
                ? "border-[#38BDF8]/50 bg-[#1C2940] text-[#F4F7FC]"
                : "border-transparent text-[#A7B4C8] hover:bg-[#151F33] hover:text-[#F4F7FC]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-[#38BDF8]" : "text-[#A7B4C8]"
                }`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </span>
            {typeof item.badge === "number" && (
              <span className="tabular-nums rounded bg-[#0B1020] px-1.5 py-0.5 font-mono text-[11px] text-[#A7B4C8]">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#0B1020] text-[#F4F7FC]">
      <DisclaimerBanner text={t.disclaimerBanner} />

      {/* Top Command Bar */}
      <header className="sticky top-0 z-30 border-b border-[#2B3950] bg-[#10182B] px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation drawer"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2B3950] bg-[#151F33] text-[#F4F7FC] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#151F33] text-[#38BDF8]">
                <Radio className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tracking-tight text-[#F4F7FC]">
                    {t.appName}
                  </span>
                  <span className="rounded border border-[#2B3950] bg-[#151F33] px-1.5 py-0.5 font-mono text-[10px] text-[#2DD4BF]">
                    PROTOTYPE
                  </span>
                </div>
                <p className="hidden text-[11px] text-[#A7B4C8] sm:block">
                  {t.subtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* AI Mode Badge */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
                simulateApiFailure
                  ? "border-[#F87171]/50 bg-[#1C2940] text-[#F87171]"
                  : geminiConfigured && !useDemoRuleEngine
                    ? "border-[#34D399]/40 bg-[#151F33] text-[#34D399]"
                    : "border-[#38BDF8]/40 bg-[#151F33] text-[#38BDF8]"
              }`}
            >
              <Activity className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{modeLabel}</span>
            </span>

            {/* Database Status Badge */}
            <span className="hidden items-center gap-1.5 rounded-md border border-[#2B3950] bg-[#151F33] px-2.5 py-1 text-xs text-[#A7B4C8] md:inline-flex">
              <Database className="h-3.5 w-3.5 text-[#2DD4BF]" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {dbMode === "postgres_prisma" && dbConnected
                  ? "PostgreSQL Connected"
                  : "Demo Store (In-Memory)"}
              </span>
            </span>

            {/* Simulate API Failure Toggle */}
            <button
              type="button"
              onClick={onToggleSimulateApiFailure}
              aria-pressed={simulateApiFailure}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                simulateApiFailure
                  ? "border-[#F87171] bg-[#1C2940] text-[#F87171]"
                  : "border-[#2B3950] bg-[#151F33] text-[#A7B4C8] hover:text-[#F4F7FC]"
              }`}
            >
              <WifiOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{simulateApiFailure ? "Failure Mode ON" : "Test API Failure"}</span>
            </button>

            {geminiConfigured && (
              <button
                type="button"
                onClick={onToggleRuleEngine}
                aria-pressed={useDemoRuleEngine}
                className="rounded-md border border-[#2B3950] bg-[#151F33] px-2.5 py-1 text-xs text-[#A7B4C8] hover:text-[#F4F7FC]"
              >
                {useDemoRuleEngine ? "Use Live Gemini" : "Switch to Demo Rules"}
              </button>
            )}

            {/* Locale Switcher */}
            <div
              role="group"
              aria-label="Interface language"
              className="inline-flex rounded-md border border-[#2B3950] bg-[#0B1020] p-0.5"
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
                    locale === lang.code
                      ? "bg-[#38BDF8] text-[#0B1020]"
                      : "text-[#A7B4C8] hover:text-[#F4F7FC]"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop Persistent Sidebar */}
        <aside className="hidden w-60 shrink-0 border-r border-[#2B3950] bg-[#10182B] lg:block">
          {renderNav(false)}
          <div className="mx-3 mt-4 rounded-lg border border-[#2B3950] bg-[#151F33] p-3 text-[11px] text-[#A7B4C8]">
            <p className="font-semibold text-[#F4F7FC]">Demo Operator Identity</p>
            <p className="mt-0.5">Control Room Operator (Demo)</p>
            <p className="mt-1 font-mono text-[10px] text-[#2DD4BF]">
              Schema v2.0.0 · No auto-dispatch
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="w-64 border-r border-[#2B3950] bg-[#10182B] pt-4">
              {renderNav(true)}
            </div>
            <button
              type="button"
              aria-label="Close navigation drawer"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 bg-black/60"
            />
          </div>
        )}

        {/* Main Content Canvas */}
        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-[1380px]">{children}</div>
        </main>
      </div>

      <footer className="border-t border-[#2B3950] bg-[#10182B] px-4 py-3 text-xs text-[#A7B4C8]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>{t.disclaimerFooter}</span>
          <span className="font-mono text-[11px]">
            CrisisSense · Extractor → Prioritizer → Deduper → Planner → Auditor
          </span>
        </div>
      </footer>
    </div>
  );
}
