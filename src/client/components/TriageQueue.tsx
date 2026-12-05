import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Edit3,
  Eye,
  GitMerge,
  HelpCircle,
  Lock,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import type { UiStrings } from "../../shared/i18n.ts";
import type {
  IncidentRecord,
  UrgencyLevel,
  VerificationStatus,
} from "../../shared/schemas.ts";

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

const URGENCY_BADGE: Record<UrgencyLevel, string> = {
  Critical: "border-[#F87171]/50 bg-[#F87171]/10 text-[#F87171]",
  High: "border-[#FB923C]/50 bg-[#FB923C]/10 text-[#FB923C]",
  Medium: "border-[#FACC15]/50 bg-[#FACC15]/10 text-[#FACC15]",
  Low: "border-[#34D399]/50 bg-[#34D399]/10 text-[#34D399]",
};

const PAGE_SIZE = 8;

export function TriageQueue({
  t,
  incidents,
  onSelectDetail,
  onConfirm,
  onEdit,
  onReject,
  onRequestInfo,
  onRetry,
}: TriageQueueProps) {
  const [search, setSearch] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyLevel | "All">("All");
  const [statusFilter, setStatusFilter] = useState<
    "active" | "All" | VerificationStatus
  >("active");
  const [languageFilter, setLanguageFilter] = useState("All");
  const [resourceFilter, setResourceFilter] = useState("All");
  const [sortBy, setSortBy] = useState<"priority" | "newest">("priority");
  const [page, setPage] = useState(1);

  const availableLanguages = useMemo(
    () => Array.from(new Set(incidents.map((i) => i.language))),
    [incidents],
  );
  const availableResources = useMemo(
    () => Array.from(new Set(incidents.flatMap((i) => i.resourcesNeeded))),
    [incidents],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = incidents.filter((inc) => {
      if (statusFilter === "active" && inc.verificationStatus === "rejected") {
        return false;
      }
      if (
        statusFilter !== "active" &&
        statusFilter !== "All" &&
        inc.verificationStatus !== statusFilter
      ) {
        return false;
      }
      if (urgencyFilter !== "All" && inc.urgency !== urgencyFilter) {
        return false;
      }
      if (languageFilter !== "All" && inc.language !== languageFilter) {
        return false;
      }
      if (
        resourceFilter !== "All" &&
        !inc.resourcesNeeded.includes(resourceFilter)
      ) {
        return false;
      }
      if (q) {
        const hay = `${inc.id} ${inc.maskedMessage} ${inc.location ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "newest") {
      list = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return list;
  }, [
    incidents,
    search,
    urgencyFilter,
    statusFilter,
    languageFilter,
    resourceFilter,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section aria-label={t.navQueue} className="flex flex-col gap-4">
      {/* Filters & Search Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold text-[#F4F7FC]">{t.navQueue}</h1>
            <p className="text-xs text-[#A7B4C8]">
              Tie-breaker: Urgency tier → priority score → corroborated count → oldest unresolved first.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#A7B4C8]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, message, or location"
              aria-label="Search incidents by ID, message, or location"
              className="w-full rounded-lg border border-[#2B3950] bg-[#0B1020] py-1.5 pr-3 pl-8 text-xs text-[#F4F7FC] placeholder:text-[#A7B4C8]/60"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Urgency chips */}
          {(["All", "Critical", "High", "Medium", "Low"] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setUrgencyFilter(lvl);
                setPage(1);
              }}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                urgencyFilter === lvl
                  ? "border-[#38BDF8] bg-[#1C2940] text-[#F4F7FC]"
                  : "border-[#2B3950] bg-[#0B1020] text-[#A7B4C8] hover:text-[#F4F7FC]"
              }`}
            >
              {lvl}
            </button>
          ))}

          <select
            aria-label="Filter by verification status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(
                e.target.value as "active" | "All" | VerificationStatus,
              );
              setPage(1);
            }}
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
            value={languageFilter}
            onChange={(e) => {
              setLanguageFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-[#2B3950] bg-[#0B1020] px-2.5 py-1 text-xs text-[#F4F7FC]"
          >
            <option value="All">All languages</option>
            {availableLanguages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by resource"
            value={resourceFilter}
            onChange={(e) => {
              setResourceFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-[#2B3950] bg-[#0B1020] px-2.5 py-1 text-xs text-[#F4F7FC]"
          >
            <option value="All">All resources</option>
            {availableResources.map((res) => (
              <option key={res} value={res}>
                {res.replace(/_/g, " ")}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort order"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "priority" | "newest")}
            className="rounded-md border border-[#2B3950] bg-[#0B1020] px-2.5 py-1 text-xs text-[#F4F7FC]"
          >
            <option value="priority">Sort: Priority + FIFO</option>
            <option value="newest">Sort: Newest first</option>
          </select>
        </div>
      </div>

      {/* Incident Cards */}
      {paged.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2B3950] bg-[#151F33]/60 px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#F4F7FC]">
            No matching incidents in this view
          </p>
          <p className="mt-1 text-xs text-[#A7B4C8]">
            Submit citizen reports via Message Intake or run Simulate Night.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {paged.map((inc) => {
            const activeLinksCount = inc.mergedReports.filter((r) => r.active).length;

            return (
              <article
                key={inc.id}
                className="rounded-xl border border-[#2B3950] bg-[#151F33] p-4"
              >
                {/* Header Row: Priority + Verification Seal + Metadata */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${URGENCY_BADGE[inc.urgency]}`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>{inc.urgency}</span>
                    </span>

                    {inc.verificationStatus === "pending_review" && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 text-xs font-medium text-[#38BDF8]">
                        <span>Awaiting Operator Confirm</span>
                      </span>
                    )}

                    {inc.verificationStatus === "needs_human_verification" && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#C084FC]/50 bg-[#C084FC]/10 px-2 py-0.5 text-xs font-medium text-[#C084FC]">
                        <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{t.needsVerificationBadge}</span>
                      </span>
                    )}

                    {inc.verificationStatus === "needs_more_info" && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#FACC15]/50 bg-[#FACC15]/10 px-2 py-0.5 text-xs font-medium text-[#FACC15]">
                        <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{t.needsMoreInfoBadge}</span>
                      </span>
                    )}

                    {inc.verificationStatus === "verified" && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#34D399]/40 bg-[#34D399]/10 px-2 py-0.5 text-xs font-medium text-[#34D399]">
                        <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{t.verifiedBadge}</span>
                      </span>
                    )}

                    {inc.verificationStatus === "rejected" && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#2B3950] bg-[#0B1020] px-2 py-0.5 text-xs text-[#A7B4C8]">
                        <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{t.rejectedBadge}</span>
                      </span>
                    )}

                    {inc.processingStatus === "failed" && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#F87171]/60 bg-[#F87171]/15 px-2 py-0.5 text-xs font-medium text-[#F87171]">
                        AI Extraction Failed — Manual Review
                      </span>
                    )}

                    {activeLinksCount > 1 && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 text-xs text-[#38BDF8]">
                        <GitMerge className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span className="tabular-nums">{activeLinksCount} linked reports</span>
                      </span>
                    )}
                  </div>

                  <div className="tabular-nums flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#A7B4C8]">
                    <span className="text-[#F4F7FC]">{inc.id}</span>
                    <span>·</span>
                    <span>{new Date(inc.createdAt).toLocaleTimeString()}</span>
                    <span>·</span>
                    <span>lang:{inc.language}</span>
                    <span>·</span>
                    <span>certainty:{inc.certaintyBand}</span>
                  </div>
                </div>

                {/* LAYER 1: Original Reported Facts */}
                <div className="mt-3 rounded-lg border border-[#2B3950] bg-[#0B1020] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A7B4C8]">
                    <span className="font-semibold text-[#F4F7FC]">
                      1. Original Reported Message ({inc.channel})
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {inc.piiMaskCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#34D399]">
                          <Lock className="h-3 w-3" />
                          {inc.piiMaskCount} PII masked
                        </span>
                      )}
                      {inc.injectionDetected && (
                        <span className="inline-flex items-center gap-1 text-[#F87171]">
                          <ShieldAlert className="h-3 w-3" />
                          Prompt injection neutralized
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#F4F7FC]">
                    {inc.maskedMessage}
                  </p>
                </div>

                {/* LAYER 2: AI-Extracted Structured Facts & Missing Info */}
                <div className="mt-2.5 rounded-lg border border-[#2B3950] bg-[#10182B] p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#38BDF8]">
                      2. AI-Extracted Fields & Provenance
                    </span>
                    {inc.missingInformation.length > 0 && (
                      <span className="text-[#FACC15]">
                        Missing: {inc.missingInformation.join(", ")}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded border border-[#2B3950] bg-[#0B1020]/60 px-2.5 py-2">
                      <div className="flex items-center justify-between text-[11px] text-[#A7B4C8]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> Location
                        </span>
                        <span className="font-mono text-[10px] text-[#2DD4BF]">
                          {inc.fieldProvenance.location}
                        </span>
                      </div>
                      <p
                        className={`mt-0.5 text-xs font-medium ${
                          inc.location ? "text-[#F4F7FC]" : "text-[#FACC15]"
                        }`}
                      >
                        {inc.location ?? t.locationUnknown}
                      </p>
                    </div>

                    <div className="rounded border border-[#2B3950] bg-[#0B1020]/60 px-2.5 py-2">
                      <div className="flex items-center justify-between text-[11px] text-[#A7B4C8]">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3" /> People Count
                        </span>
                        <span className="font-mono text-[10px] text-[#2DD4BF]">
                          {inc.fieldProvenance.peopleCount}
                        </span>
                      </div>
                      <p className="tabular-nums mt-0.5 text-xs font-medium text-[#F4F7FC]">
                        {inc.peopleCount !== null ? inc.peopleCount : t.peopleUnknown}
                      </p>
                    </div>

                    <div className="rounded border border-[#2B3950] bg-[#0B1020]/60 px-2.5 py-2">
                      <div className="flex items-center justify-between text-[11px] text-[#A7B4C8]">
                        <span>Injuries</span>
                        <span className="font-mono text-[10px] text-[#2DD4BF]">
                          {inc.fieldProvenance.injuries}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[#F4F7FC]">
                        {inc.injuries.length ? inc.injuries.join(", ") : "None reported"}
                      </p>
                    </div>

                    <div className="rounded border border-[#2B3950] bg-[#0B1020]/60 px-2.5 py-2">
                      <div className="flex items-center justify-between text-[11px] text-[#A7B4C8]">
                        <span>Resources Needed</span>
                        <span className="font-mono text-[10px] text-[#2DD4BF]">
                          {inc.fieldProvenance.resourcesNeeded}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[#F4F7FC]">
                        {inc.resourcesNeeded.length
                          ? inc.resourcesNeeded.map((r) => r.replace(/_/g, " ")).join(", ")
                          : "—"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* LAYER 3: AI Assessments & Advisory Suggestions */}
                <div className="mt-2.5 rounded-lg border border-[#2B3950] bg-[#1C2940]/60 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#2DD4BF]">
                      3. System Priority Assessment & Advisory Suggestions
                    </span>
                    <span className="text-[11px] text-[#A7B4C8]">
                      {t.neverAutoDispatchNote}
                    </span>
                  </div>
                  <p className="mt-1 text-[#F4F7FC]">
                    <strong className="text-[#A7B4C8]">Priority reason:</strong> {inc.reason}
                  </p>
                  {inc.verificationReasons.length > 0 && (
                    <p className="mt-1 text-[#C084FC]">
                      Flagged: {inc.verificationReasons.join(" · ")}
                    </p>
                  )}
                </div>

                {/* LAYER 4: Human Operator Actions */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2B3950] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onConfirm(inc)}
                      disabled={inc.verificationStatus === "verified"}
                      className="inline-flex items-center gap-1 rounded-md border border-[#34D399]/40 bg-[#34D399]/10 px-2.5 py-1.5 text-xs font-medium text-[#34D399] hover:bg-[#34D399]/20 disabled:opacity-40"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t.confirmAction}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit(inc)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#2B3950] bg-[#1C2940] px-2.5 py-1.5 text-xs font-medium text-[#F4F7FC] hover:border-[#38BDF8]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {t.editAction}
                    </button>

                    <button
                      type="button"
                      onClick={() => onRequestInfo(inc)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#FACC15]/40 bg-[#FACC15]/10 px-2.5 py-1.5 text-xs font-medium text-[#FACC15] hover:bg-[#FACC15]/20"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      {t.requestInfoAction}
                    </button>

                    <button
                      type="button"
                      onClick={() => onReject(inc)}
                      disabled={inc.verificationStatus === "rejected"}
                      className="inline-flex items-center gap-1 rounded-md border border-[#F87171]/40 bg-[#F87171]/10 px-2.5 py-1.5 text-xs font-medium text-[#F87171] hover:bg-[#F87171]/20 disabled:opacity-40"
                    >
                      <X className="h-3.5 w-3.5" />
                      {t.rejectAction}
                    </button>

                    {inc.processingStatus === "failed" && (
                      <button
                        type="button"
                        onClick={() => onRetry(inc)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8] bg-[#38BDF8]/15 px-2.5 py-1.5 text-xs font-medium text-[#38BDF8]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Retry AI
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectDetail(inc)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#2B3950] bg-[#0B1020] px-2.5 py-1.5 text-xs font-medium text-[#38BDF8] hover:border-[#38BDF8]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect Detail & Trace
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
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
