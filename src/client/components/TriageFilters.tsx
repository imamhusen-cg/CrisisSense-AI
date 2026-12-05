import { Search } from "lucide-react";
import type { UrgencyLevel, VerificationStatus } from "../../shared/types.ts";

interface TriageFiltersProps {
  title: string;
  search: string;
  onSearchChange: (val: string) => void;
  urgencyFilter: UrgencyLevel | "All";
  onUrgencyChange: (val: UrgencyLevel | "All") => void;
  statusFilter: "active" | "All" | VerificationStatus;
  onStatusChange: (val: "active" | "All" | VerificationStatus) => void;
  languageFilter: string;
  onLanguageChange: (val: string) => void;
  resourceFilter: string;
  onResourceChange: (val: string) => void;
  sortBy: "priority" | "newest";
  onSortChange: (val: "priority" | "newest") => void;
  availableLanguages: string[];
  availableResources: string[];
}

/**
 * Filter, search, and sort controls for the Triage Queue view.
 * @param props - TriageFiltersProps.
 */
export function TriageFilters(props: TriageFiltersProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-[#F4F7FC]">{props.title}</h1>
          <p className="text-xs text-[#A7B4C8]">
            Tie-breaker: Urgency tier → calibrated priority score → corroborated count → oldest unresolved first.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#A7B4C8]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={props.search}
            onChange={(e) => props.onSearchChange(e.target.value)}
            placeholder="Search ID, message, or location"
            aria-label="Search incidents by ID, message, or location"
            className="w-full rounded-lg border border-[#2B3950] bg-[#0B1020] py-1.5 pr-3 pl-8 text-xs text-[#F4F7FC] placeholder:text-[#A7B4C8]/60"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["All", "Critical", "High", "Medium", "Low"] as const).map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => props.onUrgencyChange(lvl)}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              props.urgencyFilter === lvl
                ? "border-[#38BDF8] bg-[#1C2940] text-[#F4F7FC]"
                : "border-[#2B3950] bg-[#0B1020] text-[#A7B4C8] hover:text-[#F4F7FC]"
            }`}
          >
            {lvl}
          </button>
        ))}

        <select
          aria-label="Filter by verification status"
          value={props.statusFilter}
          onChange={(e) => props.onStatusChange(e.target.value as "active" | "All" | VerificationStatus)}
          className="rounded-md border border-[#2B3950] bg-[#0B1020] px-2.5 py-1 text-xs text-[#F4F7FC]"
        >
          <option value="active">Active (non-rejected)</option>
          <option value="pending_review">Awaiting operator confirm</option>
          <option value="needs_human_verification">Needs human verification</option>
          <option value="needs_more_info">Needs more info</option>
          <option value="verified">Operator verified</option>
          <option value="rejected">Rejected</option>
          <option value="All">All statuses</option>
        </select>

        <select
          aria-label="Filter by language"
          value={props.languageFilter}
          onChange={(e) => props.onLanguageChange(e.target.value)}
          className="rounded-md border border-[#2B3950] bg-[#0B1020] px-2.5 py-1 text-xs text-[#F4F7FC]"
        >
          <option value="All">All languages</option>
          {props.availableLanguages.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by resource"
          value={props.resourceFilter}
          onChange={(e) => props.onResourceChange(e.target.value)}
          className="rounded-md border border-[#2B3950] bg-[#0B1020] px-2.5 py-1 text-xs text-[#F4F7FC]"
        >
          <option value="All">All resources</option>
          {props.availableResources.map((res) => (
            <option key={res} value={res}>
              {res.replace(/_/g, " ")}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort order"
          value={props.sortBy}
          onChange={(e) => props.onSortChange(e.target.value as "priority" | "newest")}
          className="rounded-md border border-[#2B3950] bg-[#0B1020] px-2.5 py-1 text-xs text-[#F4F7FC]"
        >
          <option value="priority">Sort: Priority + FIFO</option>
          <option value="newest">Sort: Newest first</option>
        </select>
      </div>
    </div>
  );
}
