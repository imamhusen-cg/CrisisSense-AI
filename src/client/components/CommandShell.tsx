import {
  CheckSquare,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  MapPin,
  Moon,
  Settings,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useState } from "react";
import type { UiLocale, UiStrings } from "../../shared/i18n.ts";
import type { PipelineMode } from "../../shared/types.ts";
import { CommandHeader } from "./CommandHeader.tsx";
import { DisclaimerBanner } from "./DisclaimerBanner.tsx";
import { SkipToContent } from "./SkipToContent.tsx";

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
  counts: { active: number; needsVerification: number; verifiedMap: number };
  children: React.ReactNode;
}

/**
 * Primary desktop sidebar + mobile drawer command shell wrapping all application routes.
 * @param props - CommandShellProps.
 */
export function CommandShell(props: CommandShellProps) {
  const { t, activeSection, onSelectSection, counts, children } = props;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: "dashboard", label: t.navDashboard, icon: LayoutDashboard },
    { id: "queue", label: t.navQueue, icon: ClipboardList, badge: counts.active },
    { id: "intake", label: t.navIntake, icon: FilePlus2 },
    { id: "verification", label: t.navVerification, icon: CheckSquare, badge: counts.needsVerification },
    { id: "planning", label: t.navPlanning, icon: Truck },
    { id: "map", label: t.navMap, icon: MapPin, badge: counts.verifiedMap },
    { id: "trust", label: t.navTrust, icon: ShieldCheck },
    { id: "simulation", label: t.navSimulation, icon: Moon },
    { id: "settings", label: t.navSettings, icon: Settings },
  ];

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
                className={`h-4 w-4 shrink-0 ${active ? "text-[#38BDF8]" : "text-[#A7B4C8]"}`}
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
      <SkipToContent />
      <DisclaimerBanner text={t.disclaimerBanner} />
      <CommandHeader
        t={t}
        locale={props.locale}
        onLocaleChange={props.onLocaleChange}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        geminiConfigured={props.geminiConfigured}
        dbMode={props.dbMode}
        dbConnected={props.dbConnected}
        lastMode={props.lastMode}
        simulateApiFailure={props.simulateApiFailure}
        onToggleSimulateApiFailure={props.onToggleSimulateApiFailure}
        useDemoRuleEngine={props.useDemoRuleEngine}
        onToggleRuleEngine={props.onToggleRuleEngine}
      />

      <div className="flex flex-1">
        <aside className="hidden w-60 shrink-0 border-r border-[#2B3950] bg-[#10182B] lg:block">
          {renderNav(false)}
          <div className="mx-3 mt-4 rounded-lg border border-[#2B3950] bg-[#151F33] p-3 text-[11px] text-[#A7B4C8]">
            <p className="font-semibold text-[#F4F7FC]">Demo Operator Identity</p>
            <p className="mt-0.5">Control Room Operator (Demo)</p>
            <p className="mt-1 font-mono text-[10px] text-[#2DD4BF]">Schema v2.0.0 · No auto-dispatch</p>
          </div>
        </aside>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="w-64 border-r border-[#2B3950] bg-[#10182B] pt-4">{renderNav(true)}</div>
            <button
              type="button"
              aria-label="Close navigation drawer"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 bg-black/60"
            />
          </div>
        )}

        <main id="main-content" className="min-w-0 flex-1 p-4 sm:p-6">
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
