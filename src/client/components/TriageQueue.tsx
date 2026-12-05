import { useMemo, useState } from "react";
import type { UiStrings } from "../../shared/i18n.ts";
import type { IncidentRecord, UrgencyLevel, VerificationStatus } from "../../shared/types.ts";
import { IncidentCard } from "./IncidentCard.tsx";
import { TriageFilters } from "./TriageFilters.tsx";

interface TriageQueueProps {
  t: UiStrings;
  incidents: IncidentRecord[];
  onSelectDetail: (incident: IncidentRecord) => void;
  onConfirm: (incident: IncidentRecord) => void;
  onEdit: (incident: IncidentRecord) => void;
  onReject: (incident: IncidentRecord) => void;
  onRequestInfo: (incident: IncidentRecord) => void;
  onRetry: (incident: IncidentRecord) => void;
}

const PAGE_SIZE = 8;

/**
 * Filterable, searchable, paginated priority queue view composed of TriageFilters and IncidentCard.
 * @param props - TriageQueueProps.
 */
export function TriageQueue(props: TriageQueueProps) {
  const { t, incidents } = props;
  const [search, setSearch] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyLevel | "All">("All");
  const [statusFilter, setStatusFilter] = useState<"active" | "All" | VerificationStatus>("active");
  const [languageFilter, setLanguageFilter] = useState("All");
  const [resourceFilter, setResourceFilter] = useState("All");
  const [sortBy, setSortBy] = useState<"priority" | "newest">("priority");
  const [page, setPage] = useState(1);

  const availableLanguages = useMemo(() => Array.from(new Set(incidents.map((i) => i.language))), [incidents]);
  const availableResources = useMemo(
    () => Array.from(new Set(incidents.flatMap((i) => i.resourcesNeeded))),
    [incidents],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = incidents.filter((inc) => {
      if (statusFilter === "active" && inc.verificationStatus === "rejected") return false;
      if (statusFilter !== "active" && statusFilter !== "All" && inc.verificationStatus !== statusFilter) return false;
      if (urgencyFilter !== "All" && inc.urgency !== urgencyFilter) return false;
      if (languageFilter !== "All" && inc.language !== languageFilter) return false;
      if (resourceFilter !== "All" && !inc.resourcesNeeded.includes(resourceFilter)) return false;
      if (q && !`${inc.id} ${inc.maskedMessage} ${inc.location ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return sortBy === "newest" ? [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : list;
  }, [incidents, search, urgencyFilter, statusFilter, languageFilter, resourceFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section aria-label={t.navQueue} className="flex flex-col gap-4">
      <TriageFilters
        title={t.navQueue}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        urgencyFilter={urgencyFilter}
        onUrgencyChange={(val) => {
          setUrgencyFilter(val);
          setPage(1);
        }}
        statusFilter={statusFilter}
        onStatusChange={(val) => {
          setStatusFilter(val);
          setPage(1);
        }}
        languageFilter={languageFilter}
        onLanguageChange={(val) => {
          setLanguageFilter(val);
          setPage(1);
        }}
        resourceFilter={resourceFilter}
        onResourceChange={(val) => {
          setResourceFilter(val);
          setPage(1);
        }}
        sortBy={sortBy}
        onSortChange={setSortBy}
        availableLanguages={availableLanguages}
        availableResources={availableResources}
      />

      {paged.length === 0 && (
        <div className="rounded-xl border border-dashed border-[#2B3950] bg-[#151F33]/60 px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#F4F7FC]">No matching incidents in this view</p>
          <p className="mt-1 text-xs text-[#A7B4C8]">
            Submit citizen reports via Message Intake or run Simulate Night.
          </p>
        </div>
      )}

      {paged.length > 0 && (
        <div aria-live="polite" className="flex flex-col gap-3">
          {paged.map((inc) => (
            <IncidentCard
              key={inc.id}
              t={t}
              incident={inc}
              onSelectDetail={props.onSelectDetail}
              onConfirm={props.onConfirm}
              onEdit={props.onEdit}
              onReject={props.onReject}
              onRequestInfo={props.onRequestInfo}
              onRetry={props.onRetry}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-[#2B3950] bg-[#151F33] px-4 py-2.5 text-xs text-[#A7B4C8]">
          <span className="tabular-nums">
            Page {safePage} of {totalPages} ({filtered.length} incidents)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-[#2B3950] bg-[#0B1020] px-3 py-1 text-[#F4F7FC] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-[#2B3950] bg-[#0B1020] px-3 py-1 text-[#F4F7FC] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
