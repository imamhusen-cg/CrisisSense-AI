import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import type {
  AuditEventRecord,
  DuplicateCandidateRecord,
  IncidentRecord,
  TrustEvalSummary,
} from "../../shared/schemas.js";
import { runTriagePipeline, sortIncidentsForQueue } from "../pipeline/orchestrator.js";

export interface SanitizedErrorLog {
  id: string;
  timestamp: string;
  component: string;
  message: string;
}

export interface DbStatus {
  dbMode: "postgres_prisma" | "demo_memory";
  dbConnected: boolean;
  databaseUrlConfigured: boolean;
  note: string;
}

export class CrisisSenseStore {
  private prisma: PrismaClient | null = null;
  private dbConnected = false;
  private dbNote = "DATABASE_URL not configured — running in labeled Demo Fixture Store.";

  public incidents: IncidentRecord[] = [];
  public duplicateCandidates: DuplicateCandidateRecord[] = [];
  public auditEvents: AuditEventRecord[] = [];
  public errorLogs: SanitizedErrorLog[] = [];
  public seenIdempotencyKeys = new Map<string, IncidentRecord>();
  public lastEvaluation: TrustEvalSummary | null = null;
  public lastSimulationStatus: {
    active: boolean;
    currentWave: number;
    totalWaves: number;
  } = { active: false, currentWave: 0, totalWaves: 0 };

  constructor() {
    if (process.env.DATABASE_URL?.trim()) {
      try {
        this.prisma = new PrismaClient();
        this.dbNote = "DATABASE_URL configured — Prisma client ready.";
      } catch {
        this.prisma = null;
        this.recordSanitizedError(
          "database",
          "Failed to initialize Prisma client; operating in demo memory mode.",
        );
      }
    }
  }

  async checkDbHealth(): Promise<DbStatus> {
    const databaseUrlConfigured = Boolean(process.env.DATABASE_URL?.trim());
    if (!databaseUrlConfigured || !this.prisma) {
      return {
        dbMode: "demo_memory",
        dbConnected: false,
        databaseUrlConfigured,
        note: this.dbNote,
      };
    }

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      this.dbConnected = true;
      this.dbNote = "Connected to PostgreSQL via Prisma.";
      return {
        dbMode: "postgres_prisma",
        dbConnected: true,
        databaseUrlConfigured: true,
        note: this.dbNote,
      };
    } catch {
      this.dbConnected = false;
      this.dbNote =
        "PostgreSQL unreachable; database writes cannot succeed until connection is restored.";
      this.recordSanitizedError(
        "database",
        "PostgreSQL health probe failed (connection refused or invalid credentials).",
      );
      return {
        dbMode: "demo_memory",
        dbConnected: false,
        databaseUrlConfigured: true,
        note: this.dbNote,
      };
    }
  }

  recordSanitizedError(component: string, message: string): void {
    // Strip potential secrets/tokens from log strings before storing
    const safeMsg = message
      .replace(/(?:AIza|sk-|postgres(?:ql)?:\/\/)[^\s]+/gi, "[REDACTED_CREDENTIAL]")
      .slice(0, 220);

    this.errorLogs.unshift({
      id: `ERR-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      timestamp: new Date().toISOString(),
      component,
      message: safeMsg,
    });
    if (this.errorLogs.length > 50) {
      this.errorLogs.length = 50;
    }
  }

  addAuditEvents(events: AuditEventRecord[]): void {
    for (const ev of events) {
      this.auditEvents.unshift(ev);
    }
    if (this.auditEvents.length > 250) {
      this.auditEvents.length = 250;
    }
  }

  upsertIncident(record: IncidentRecord): void {
    const idx = this.incidents.findIndex((i) => i.id === record.id);
    if (idx >= 0) {
      this.incidents[idx] = record;
    } else {
      this.incidents.push(record);
    }
    this.incidents = sortIncidentsForQueue(this.incidents);

    // Best-effort PostgreSQL persistence when connected
    if (this.prisma && this.dbConnected) {
      void this.persistIncidentToPostgres(record).catch(() => {
        this.recordSanitizedError(
          "database",
          `Failed to persist incident ${record.id} to PostgreSQL.`,
        );
      });
    }
  }

  private async persistIncidentToPostgres(record: IncidentRecord): Promise<void> {
    if (!this.prisma) return;
    await this.prisma.incident.upsert({
      where: { displayCode: record.id },
      update: {
        urgency: record.urgency,
        priorityScore: record.priorityScore,
        certaintyBand: record.certaintyBand,
        needsHumanVerification:
          record.verificationStatus === "needs_human_verification" ||
          record.verificationStatus === "needs_more_info",
        verificationStatus: record.verificationStatus,
        verificationReasons: record.verificationReasons,
        locationText: record.location,
        normalizedLocation: record.normalizedLocation,
        locationVerified: record.locationVerified,
        latitude: record.coordinates?.lat ?? null,
        longitude: record.coordinates?.lng ?? null,
        locationSource: record.locationSource,
        peopleCount: record.peopleCount,
        injuries: record.injuries,
        resourcesNeeded: record.resourcesNeeded,
        missingInformation: record.missingInformation,
        contradictions: record.contradictions,
        suspiciousIndicators: record.suspiciousIndicators,
        reason: record.reason,
        modelReason: record.modelReason,
      },
      create: {
        displayCode: record.id,
        processingStatus: record.processingStatus,
        urgency: record.urgency,
        modelProposedUrgency: record.modelProposedUrgency,
        priorityScore: record.priorityScore,
        certaintyBand: record.certaintyBand,
        needsHumanVerification:
          record.verificationStatus === "needs_human_verification" ||
          record.verificationStatus === "needs_more_info",
        verificationStatus: record.verificationStatus,
        verificationReasons: record.verificationReasons,
        locationText: record.location,
        normalizedLocation: record.normalizedLocation,
        locationVerified: record.locationVerified,
        latitude: record.coordinates?.lat ?? null,
        longitude: record.coordinates?.lng ?? null,
        locationSource: record.locationSource,
        peopleCount: record.peopleCount,
        injuries: record.injuries,
        resourcesNeeded: record.resourcesNeeded,
        missingInformation: record.missingInformation,
        contradictions: record.contradictions,
        suspiciousIndicators: record.suspiciousIndicators,
        reason: record.reason,
        modelReason: record.modelReason,
        aiSchemaVersion: record.schemaVersion,
        promptVersionsJson: record.promptVersions,
      },
    });
  }

  addDuplicateCandidates(candidates: DuplicateCandidateRecord[]): void {
    for (const c of candidates) {
      const exists = this.duplicateCandidates.some(
        (existing) =>
          existing.sourceIncidentId === c.sourceIncidentId &&
          existing.targetIncidentId === c.targetIncidentId,
      );
      if (!exists) {
        this.duplicateCandidates.unshift(c);
      }
    }
  }

  mergeDuplicateIncidents(
    sourceId: string,
    targetId: string,
    operatorLabel = "Demo Operator (Local Control Room)",
  ): { target: IncidentRecord; auditEvent: AuditEventRecord } {
    const source = this.incidents.find((i) => i.id === sourceId);
    const target = this.incidents.find((i) => i.id === targetId);
    if (!source || !target) {
      throw new Error("Source or target incident not found");
    }
    if (source.id === target.id) {
      throw new Error("Cannot merge an incident with itself");
    }
    if (!source.location || !target.location) {
      throw new Error("Conservative merge invariant: cannot merge without location evidence on both incidents");
    }

    const nowIso = new Date().toISOString();
    const transferredLinks = source.mergedReports.map((r) => ({
      ...r,
      linkType: "merged_duplicate" as const,
      active: true,
    }));

    const updatedTarget: IncidentRecord = {
      ...target,
      updatedAt: nowIso,
      injuries: Array.from(new Set([...target.injuries, ...source.injuries])),
      resourcesNeeded: Array.from(
        new Set([...target.resourcesNeeded, ...source.resourcesNeeded]),
      ),
      mergedReports: [...target.mergedReports, ...transferredLinks],
      reason: `${target.reason} Operator merged duplicate ${source.id}.`,
    };

    // Remove source from active standalone queue after merge, keeping link lineage in target
    this.incidents = this.incidents.filter((i) => i.id !== source.id);
    this.upsertIncident(updatedTarget);

    this.duplicateCandidates = this.duplicateCandidates.map((cand) =>
      (cand.sourceIncidentId === sourceId && cand.targetIncidentId === targetId) ||
      (cand.sourceIncidentId === targetId && cand.targetIncidentId === sourceId)
        ? { ...cand, status: "merged", resolvedAt: nowIso }
        : cand,
    );

    const auditEvent: AuditEventRecord = {
      id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      incidentId: updatedTarget.id,
      actorLabel: operatorLabel,
      eventType: "operator_merged_duplicate",
      summary: `Merged ${source.id} into ${target.id} (reversible source link preserved).`,
      createdAt: nowIso,
    };
    this.addAuditEvents([auditEvent]);

    return { target: updatedTarget, auditEvent };
  }

  async unmergeReport(
    incidentId: string,
    linkId: string,
    operatorLabel = "Demo Operator (Local Control Room)",
  ): Promise<{
    updatedParent: IncidentRecord;
    restoredIncident: IncidentRecord;
    auditEvent: AuditEventRecord;
  }> {
    const parent = this.incidents.find((i) => i.id === incidentId);
    if (!parent) throw new Error("Incident not found");

    const link = parent.mergedReports.find((l) => l.id === linkId && l.active);
    if (!link) throw new Error("Active merged report link not found");
    if (link.linkType === "primary") {
      throw new Error("Cannot unmerge primary report from its own incident");
    }

    const nowIso = new Date().toISOString();
    const updatedParent: IncidentRecord = {
      ...parent,
      updatedAt: nowIso,
      mergedReports: parent.mergedReports.map((l) =>
        l.id === linkId ? { ...l, active: false } : l,
      ),
    };
    this.upsertIncident(updatedParent);

    const outcome = await runTriagePipeline(link.maskedMessage, {
      useDemoRuleEngine: true,
      existingIncidents: [],
      channel: link.channel,
      timestampOverride: link.timestamp,
      isSyntheticDemo: parent.isSyntheticDemo,
    });
    const restoredIncident: IncidentRecord = {
      ...outcome.incident,
      verificationStatus: "needs_human_verification",
      verificationReasons: Array.from(
        new Set([
          ...outcome.incident.verificationReasons,
          `Unmerged from ${parent.id} by operator`,
        ]),
      ),
    };
    this.upsertIncident(restoredIncident);

    const auditEvent: AuditEventRecord = {
      id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      incidentId: parent.id,
      actorLabel: operatorLabel,
      eventType: "operator_unmerged_report",
      summary: `Unmerged report ${link.sourceMessageId} from ${parent.id} into standalone ${restoredIncident.id}.`,
      createdAt: nowIso,
    };
    this.addAuditEvents([auditEvent]);

    return { updatedParent, restoredIncident, auditEvent };
  }

  dismissDuplicateCandidate(
    candidateId: string,
    operatorLabel = "Demo Operator (Local Control Room)",
  ): DuplicateCandidateRecord | null {
    const idx = this.duplicateCandidates.findIndex((c) => c.id === candidateId);
    if (idx < 0) return null;
    const nowIso = new Date().toISOString();
    const updated: DuplicateCandidateRecord = {
      ...this.duplicateCandidates[idx],
      status: "dismissed",
      resolvedAt: nowIso,
    };
    this.duplicateCandidates[idx] = updated;
    this.addAuditEvents([
      {
        id: `AUD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        incidentId: updated.sourceIncidentId,
        actorLabel: operatorLabel,
        eventType: "duplicate_dismissed",
        summary: `Dismissed duplicate suggestion between ${updated.sourceIncidentId} and ${updated.targetIncidentId}.`,
        createdAt: nowIso,
      },
    ]);
    return updated;
  }

  resetAll(): void {
    this.incidents = [];
    this.duplicateCandidates = [];
    this.auditEvents = [];
    this.seenIdempotencyKeys.clear();
    this.lastSimulationStatus = { active: false, currentWave: 0, totalWaves: 0 };
  }
}
