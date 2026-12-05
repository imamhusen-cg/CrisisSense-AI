import { PrismaClient } from "@prisma/client";
import type { IncidentRecord } from "../../shared/types.js";

export interface DbStatus {
  dbMode: "postgres_prisma" | "demo_memory";
  dbConnected: boolean;
  databaseUrlConfigured: boolean;
  note: string;
}

/**
 * Encapsulates PostgreSQL persistence via Prisma ORM with explicit fallback reporting
 * when DATABASE_URL is absent or unreachable.
 */
export class PostgresPersistenceAdapter {
  private prisma: PrismaClient | null = null;
  private connected = false;
  private note = "DATABASE_URL not configured — running in labeled Demo Fixture Store.";

  constructor() {
    if (process.env.DATABASE_URL?.trim()) {
      try {
        this.prisma = new PrismaClient();
        this.note = "DATABASE_URL configured — Prisma client ready.";
      } catch {
        this.prisma = null;
        this.note = "Prisma initialization failed; operating in demo memory mode.";
      }
    }
  }

  /**
   * Probes PostgreSQL connectivity cleanly without exposing credentials.
   * @returns Current database mode and connection status.
   */
  async checkHealth(): Promise<DbStatus> {
    const databaseUrlConfigured = Boolean(process.env.DATABASE_URL?.trim());
    if (!databaseUrlConfigured || !this.prisma) {
      return {
        dbMode: "demo_memory",
        dbConnected: false,
        databaseUrlConfigured,
        note: this.note,
      };
    }

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      this.connected = true;
      this.note = "Connected to PostgreSQL via Prisma.";
      return {
        dbMode: "postgres_prisma",
        dbConnected: true,
        databaseUrlConfigured: true,
        note: this.note,
      };
    } catch {
      this.connected = false;
      this.note = "PostgreSQL unreachable; database writes paused in demo mode.";
      return {
        dbMode: "demo_memory",
        dbConnected: false,
        databaseUrlConfigured: true,
        note: this.note,
      };
    }
  }

  /**
   * Persists an incident record into PostgreSQL if connected.
   * @param record - Incident record to upsert.
   */
  async upsertIncident(record: IncidentRecord): Promise<void> {
    if (!this.prisma || !this.connected) return;
    await this.prisma.incident.upsert({
      where: { displayCode: record.id },
      update: {
        urgency: record.urgency,
        priorityScore: record.priorityScore,
        certaintyBand: record.certaintyBand,
        needsHumanVerification:
          record.verificationStatus === "needs_human_verification" || record.verificationStatus === "needs_more_info",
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
          record.verificationStatus === "needs_human_verification" || record.verificationStatus === "needs_more_info",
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
}
