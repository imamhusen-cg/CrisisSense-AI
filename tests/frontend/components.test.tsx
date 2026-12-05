// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommandHeader } from "../../src/client/components/CommandHeader.tsx";
import { EditIncidentModal } from "../../src/client/components/EditIncidentModal.tsx";
import { IncidentCard } from "../../src/client/components/IncidentCard.tsx";
import { IncidentStatusSeal } from "../../src/client/components/IncidentStatusSeal.tsx";
import { MessageIntake } from "../../src/client/components/MessageIntake.tsx";
import { SkipToContent } from "../../src/client/components/SkipToContent.tsx";
import { TriageFilters } from "../../src/client/components/TriageFilters.tsx";
import { TrustQualityPanel } from "../../src/client/components/TrustQualityPanel.tsx";
import { readCachedIncidents, sanitizeDisplayText, writeCachedIncidents } from "../../src/client/utils/clientCache.ts";
import { runTrustEvaluation } from "../../src/server/services/evalService.ts";
import { UI_STRINGS } from "../../src/shared/i18n.ts";
import type { IncidentRecord } from "../../src/shared/types.ts";

function buildMockIncident(overrides: Partial<IncidentRecord> = {}): IncidentRecord {
  return {
    id: "INC-TEST-1",
    schemaVersion: "2.0.0",
    createdAt: "2026-12-05T12:00:00.000Z",
    updatedAt: "2026-12-05T12:00:00.000Z",
    channel: "SMS",
    isSyntheticDemo: true,
    rawMessageLength: 42,
    maskedMessage: "Water rising near Durgachak Bazar, 5 trapped",
    piiMaskCount: 0,
    maskedPiiTypes: [],
    injectionDetected: false,
    injectionSignals: [],
    language: "en",
    detectedLanguages: ["en"],
    location: "Durgachak Bazar",
    normalizedLocation: "durgachak bazar",
    coordinates: { lat: 22.071, lng: 88.128 },
    locationVerified: false,
    locationSource: "gazetteer_verified",
    peopleCount: 5,
    injuries: ["hypothermia"],
    resourcesNeeded: ["rescue_boat", "drinking_water"],
    urgency: "Critical",
    priorityScore: 92,
    certaintyBand: "High",
    confidenceLimitationNote: "Single unverified report.",
    reason: "5 people stranded in rising floodwater requiring boat rescue.",
    missingInformation: [],
    contradictions: [],
    suspiciousIndicators: [],
    verificationStatus: "needs_human_verification",
    verificationReasons: ["AI extraction awaiting operator confirmation"],
    processingStatus: "processed",
    pipelineMode: "demo_rule_engine",
    failureReason: null,
    evidence: [{ field: "location", excerpt: "Durgachak Bazar", verifiedInSource: true, provenance: "reported" }],
    fieldProvenance: {
      location: "reported",
      peopleCount: "reported",
      injuries: "reported",
      resourcesNeeded: "reported",
      urgency: "system_derived",
    },
    mergedReports: [
      {
        id: "LNK-1",
        sourceMessageId: "MSG-1",
        maskedMessage: "Water rising near Durgachak Bazar, 5 trapped",
        channel: "SMS",
        timestamp: "2026-12-05T12:00:00.000Z",
        linkType: "primary",
        similarityReason: "Primary report",
        active: true,
      },
    ],
    suggestedPlan: {
      summary: "Advisory boat unit staging.",
      advisoryOnly: true,
      operatorStaged: false,
      items: [
        {
          unitType: "Rescue Boat Unit",
          teamSuggestion: "NDRF Boat Team",
          priorityOrder: 1,
          rationale: "Water extraction",
        },
      ],
    },
    auditorNotes: [],
    verifiedByOperatorLabel: null,
    verifiedAt: null,
    operatorNote: null,
    ...overrides,
  };
}

describe("CrisisSense Frontend Accessibility, Rendering & Security", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders SkipToContent landmark pointing to #main-content", () => {
    render(<SkipToContent />);
    const link = screen.getByRole("link", { name: /Skip to main content/i });
    expect(link).toHaveAttribute("href", "#main-content");
  });

  it("renders CommandHeader with aria-live mode indicator, aria-expanded mobile menu, and locale switchers", () => {
    const onLocaleChange = vi.fn();
    const onToggleMenu = vi.fn();
    const onToggleFail = vi.fn();
    render(
      <CommandHeader
        t={UI_STRINGS.en}
        locale="en"
        onLocaleChange={onLocaleChange}
        mobileMenuOpen={false}
        onToggleMobileMenu={onToggleMenu}
        geminiConfigured={false}
        dbMode="demo_memory"
        dbConnected={false}
        lastMode="demo_rule_engine"
        simulateApiFailure={false}
        onToggleSimulateApiFailure={onToggleFail}
        useDemoRuleEngine={true}
        onToggleRuleEngine={vi.fn()}
      />,
    );

    expect(screen.getByText("CrisisSense")).toBeInTheDocument();
    expect(screen.getByText("Demo Store (In-Memory)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Toggle navigation drawer/i })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: /Toggle navigation drawer/i }));
    expect(onToggleMenu).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "हिन्दी" }));
    expect(onLocaleChange).toHaveBeenCalledWith("hi");

    fireEvent.click(screen.getByRole("button", { name: "বাংলা" }));
    expect(onLocaleChange).toHaveBeenCalledWith("bn");

    fireEvent.click(screen.getByRole("button", { name: /Test API Failure/i }));
    expect(onToggleFail).toHaveBeenCalledTimes(1);
  });

  it("displays Failure Mode state and Live Gemini badge accurately in CommandHeader", () => {
    const { rerender } = render(
      <CommandHeader
        t={UI_STRINGS.en}
        locale="en"
        onLocaleChange={vi.fn()}
        mobileMenuOpen={true}
        onToggleMobileMenu={vi.fn()}
        geminiConfigured={true}
        dbMode="postgres_prisma"
        dbConnected={true}
        lastMode="gemini_live"
        simulateApiFailure={false}
        onToggleSimulateApiFailure={vi.fn()}
        useDemoRuleEngine={false}
        onToggleRuleEngine={vi.fn()}
      />,
    );
    expect(screen.getByText("PostgreSQL Connected")).toBeInTheDocument();
    expect(screen.getByText(UI_STRINGS.en.liveGeminiBadge)).toBeInTheDocument();

    rerender(
      <CommandHeader
        t={UI_STRINGS.hi}
        locale="hi"
        onLocaleChange={vi.fn()}
        mobileMenuOpen={true}
        onToggleMobileMenu={vi.fn()}
        geminiConfigured={true}
        dbMode="demo_memory"
        dbConnected={false}
        lastMode="manual_review_pending"
        simulateApiFailure={true}
        onToggleSimulateApiFailure={vi.fn()}
        useDemoRuleEngine={false}
        onToggleRuleEngine={vi.fn()}
      />,
    );
    expect(screen.getByText("Failure Mode ON")).toBeInTheDocument();
    expect(screen.getByText(UI_STRINGS.hi.manualPendingBadge)).toBeInTheDocument();
  });

  it("supports English, Hindi, and Bengali UI dictionaries without empty strings", () => {
    for (const loc of ["en", "hi", "bn"] as const) {
      expect(UI_STRINGS[loc].disclaimerBanner.length).toBeGreaterThan(20);
      expect(UI_STRINGS[loc].locationUnknown.length).toBeGreaterThan(2);
      expect(UI_STRINGS[loc].confirmAction.length).toBeGreaterThan(1);
      expect(UI_STRINGS[loc].neverAutoDispatchNote.length).toBeGreaterThan(5);
    }
  });

  it("renders IncidentStatusSeal distinctly for verified, rejected, needs_more_info, and needs_human_verification", () => {
    const { rerender } = render(
      <IncidentStatusSeal
        inc={buildMockIncident({ verificationStatus: "needs_human_verification" })}
        t={UI_STRINGS.en}
      />,
    );
    expect(screen.getByText(UI_STRINGS.en.needsVerificationBadge)).toBeInTheDocument();

    rerender(
      <IncidentStatusSeal
        inc={buildMockIncident({ verificationStatus: "verified", locationVerified: true })}
        t={UI_STRINGS.en}
      />,
    );
    expect(screen.getByText(UI_STRINGS.en.verifiedBadge)).toBeInTheDocument();

    rerender(
      <IncidentStatusSeal inc={buildMockIncident({ verificationStatus: "needs_more_info" })} t={UI_STRINGS.en} />,
    );
    expect(screen.getByText(UI_STRINGS.en.needsMoreInfoBadge)).toBeInTheDocument();

    rerender(<IncidentStatusSeal inc={buildMockIncident({ verificationStatus: "rejected" })} t={UI_STRINGS.en} />);
    expect(screen.getByText(UI_STRINGS.en.rejectedBadge)).toBeInTheDocument();
  });

  it("renders IncidentCard with 4-layer separation, sanitized text, and Confirm/Edit/Reject/Info actions", () => {
    const inc = buildMockIncident({
      location: null,
      peopleCount: null,
      injuries: [],
      resourcesNeeded: [],
      maskedMessage: "Help near river <script>alert(1)</script> [PHONE_REDACTED]",
      piiMaskCount: 1,
      injectionDetected: true,
    });
    const onConfirm = vi.fn();
    const onEdit = vi.fn();
    const onReject = vi.fn();
    const onRequestInfo = vi.fn();
    const onSelectDetail = vi.fn();

    render(
      <IncidentCard
        t={UI_STRINGS.en}
        incident={inc}
        onSelectDetail={onSelectDetail}
        onConfirm={onConfirm}
        onEdit={onEdit}
        onReject={onReject}
        onRequestInfo={onRequestInfo}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByText("INC-TEST-1")).toBeInTheDocument();
    expect(screen.getByText(UI_STRINGS.en.locationUnknown)).toBeInTheDocument();
    expect(screen.getByText(UI_STRINGS.en.peopleUnknown)).toBeInTheDocument();
    expect(screen.getByText(/1 PII masked/i)).toBeInTheDocument();
    expect(screen.getByText(/Prompt injection neutralized/i)).toBeInTheDocument();
    expect(screen.queryByText(/<script>/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: UI_STRINGS.en.confirmAction }));
    expect(onConfirm).toHaveBeenCalledWith(inc);
    fireEvent.click(screen.getByRole("button", { name: UI_STRINGS.en.editAction }));
    expect(onEdit).toHaveBeenCalledWith(inc);
    fireEvent.click(screen.getByRole("button", { name: UI_STRINGS.en.rejectAction }));
    expect(onReject).toHaveBeenCalledWith(inc);
    fireEvent.click(screen.getByRole("button", { name: UI_STRINGS.en.requestInfoAction }));
    expect(onRequestInfo).toHaveBeenCalledWith(inc);
    fireEvent.click(screen.getByRole("button", { name: /Inspect Detail & Trace/i }));
    expect(onSelectDetail).toHaveBeenCalledWith(inc);
  });

  it("shows Retry AI button only when processingStatus is failed", () => {
    const onRetry = vi.fn();
    const failedInc = buildMockIncident({ processingStatus: "failed", failureReason: "Upstream timeout" });
    render(
      <IncidentCard
        t={UI_STRINGS.en}
        incident={failedInc}
        onSelectDetail={vi.fn()}
        onConfirm={vi.fn()}
        onEdit={vi.fn()}
        onReject={vi.fn()}
        onRequestInfo={vi.fn()}
        onRetry={onRetry}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Retry AI/i }));
    expect(onRetry).toHaveBeenCalledWith(failedInc);
  });

  it("filters and sorts TriageFilters controls cleanly", () => {
    const onSearch = vi.fn();
    const onUrgency = vi.fn();
    const onStatus = vi.fn();
    const onLang = vi.fn();
    const onResource = vi.fn();
    const onSort = vi.fn();

    render(
      <TriageFilters
        title="Priority Queue"
        search=""
        onSearchChange={onSearch}
        urgencyFilter="All"
        onUrgencyChange={onUrgency}
        statusFilter="active"
        onStatusChange={onStatus}
        languageFilter="All"
        onLanguageChange={onLang}
        resourceFilter="All"
        onResourceChange={onResource}
        sortBy="priority"
        onSortChange={onSort}
        availableLanguages={["en", "hi", "bn-roman"]}
        availableResources={["rescue_boat", "drinking_water"]}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Search incidents/i), { target: { value: "Haldia" } });
    expect(onSearch).toHaveBeenCalledWith("Haldia");
    fireEvent.click(screen.getByRole("button", { name: "Critical" }));
    expect(onUrgency).toHaveBeenCalledWith("Critical");
    fireEvent.change(screen.getByLabelText(/Filter by verification status/i), { target: { value: "verified" } });
    expect(onStatus).toHaveBeenCalledWith("verified");
    fireEvent.change(screen.getByLabelText(/Filter by language/i), { target: { value: "bn-roman" } });
    expect(onLang).toHaveBeenCalledWith("bn-roman");
    fireEvent.change(screen.getByLabelText(/Filter by resource/i), { target: { value: "rescue_boat" } });
    expect(onResource).toHaveBeenCalledWith("rescue_boat");
    fireEvent.change(screen.getByLabelText(/Sort order/i), { target: { value: "newest" } });
    expect(onSort).toHaveBeenCalledWith("newest");
  });

  it("renders TrustQualityPanel as Not evaluated before run and renders benchmark table after run", async () => {
    const onRunEval = vi.fn();
    const { rerender } = render(
      <TrustQualityPanel summary={null} isRunning={false} geminiConfigured={true} onRunEval={onRunEval} />,
    );
    expect(screen.getByText("Not evaluated")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Run Evaluation \(Demo Rule Engine\)/i }));
    expect(onRunEval).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole("button", { name: /Run with Live Gemini/i }));
    expect(onRunEval).toHaveBeenCalledWith(true);

    const realSummary = await runTrustEvaluation({ useDemoRuleEngine: true });
    rerender(
      <TrustQualityPanel summary={realSummary} isRunning={false} geminiConfigured={false} onRunEval={onRunEval} />,
    );
    expect(screen.queryByText("Not evaluated")).not.toBeInTheDocument();
    expect(screen.getByText("EVAL-01")).toBeInTheDocument();
    expect(screen.getAllByText("PASS").length).toBeGreaterThan(0);
  });

  it("opens EditIncidentModal, supports Escape key dismissal and sector coordinate pinning", () => {
    const inc = buildMockIncident({ location: null, peopleCount: 2 });
    const onClose = vi.fn();
    const onSave = vi.fn();
    render(
      <EditIncidentModal
        t={UI_STRINGS.en}
        incident={inc}
        sectors={[{ canonicalKey: "haldia-durgachak", sector: "Durgachak, Haldia" }]}
        onClose={onClose}
        onSave={onSave}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Reported \/ Verified Location/i), { target: { value: "Haldia Dock" } });
    fireEvent.change(screen.getByLabelText(/Verify & Pin Known Sector/i), { target: { value: "haldia-durgachak" } });
    fireEvent.change(screen.getByLabelText(/People Count/i), { target: { value: "9" } });
    fireEvent.change(screen.getByLabelText(/Injuries/i), { target: { value: "fracture, hypothermia" } });
    fireEvent.change(screen.getByLabelText(/Operator Urgency/i), { target: { value: "Critical" } });
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`Save & ${UI_STRINGS.en.confirmAction}`, "i") }));

    expect(onSave).toHaveBeenCalledWith(
      inc,
      expect.objectContaining({
        location: "Haldia Dock",
        sectorKey: "haldia-durgachak",
        peopleCount: 9,
        injuries: ["fracture", "hypothermia"],
        urgency: "Critical",
      }),
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("switches intake tabs, renders Web Speech unavailable notice gracefully, and submits valid form", async () => {
    const onSubmitSingle = vi.fn(async () => {});
    const onSubmitBulk = vi.fn(async () => ({ totalCount: 1, succeededCount: 1, failedCount: 0, mergeCount: 0 }));
    const onSubmitCsv = vi.fn(async () => ({ totalCount: 1, succeededCount: 1, failedCount: 0, rowResults: [] }));

    render(
      <MessageIntake
        isSubmitting={false}
        onSubmitSingle={onSubmitSingle}
        onSubmitBulk={onSubmitBulk}
        onSubmitCsv={onSubmitCsv}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Voice Input/i }));
    expect(screen.getByText(/Web Speech API is unavailable here/i)).toBeInTheDocument();

    const textarea = screen.getByLabelText(/Citizen Distress Message/i);
    fireEvent.change(textarea, { target: { value: "Durgachak water rising fast 4 trapped" } });
    fireEvent.click(screen.getByRole("button", { name: /Analyze & Queue/i }));

    await waitFor(() => {
      expect(onSubmitSingle).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole("button", { name: /Bulk Lines/i }));
    expect(screen.getByRole("button", { name: /Load Synthetic Crisis Batch/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /CSV Upload/i }));
    expect(screen.getByRole("button", { name: /Load Sample CSV/i })).toBeInTheDocument();
  });

  it("hydrates and writes SWR localStorage cache safely and sanitizes XSS via DOMPurify", () => {
    const sample = buildMockIncident();
    writeCachedIncidents([sample]);
    const restored = readCachedIncidents();
    expect(restored).toHaveLength(1);
    expect(restored[0].id).toBe(sample.id);

    window.localStorage.setItem("crisissense:swr:incidents:v2", "{bad-json");
    expect(readCachedIncidents()).toEqual([]);

    const cleaned = sanitizeDisplayText("Help <img src=x onerror=alert(1)> near <script>evil()</script>Bridge");
    expect(cleaned).not.toContain("<script>");
    expect(cleaned).not.toContain("<img");
    expect(cleaned).toContain("Bridge");
  });
});
