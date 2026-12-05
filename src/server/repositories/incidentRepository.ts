import crypto from "node:crypto";
import type {
  AuditEventRecord,
  DuplicateCandidateRecord,
  IncidentRecord,
  TrustEvalSummary,
} from "../../shared/types.js";
import { sortIncidentsForQueue } from "../services/prioritizerService.js";
import { BoundedLruCache } from "../utils/lruCache.js";
import { redactSecretsForLog } from "../utils/piiMasker.js";
import { type DbStatus, PostgresPersistenceAdapter } from "./postgresPersistence.js";

export interface SanitizedErrorLog {
  id: string;
  timestamp: string;
  component: string;
  message: string;
}

/**
 * Primary incident, audit, idempotency, and SWR-cached store supporting
 * PostgreSQL via Prisma alongside an explicitly labeled Demo Fixture Store.
 */
export class IncidentRepository {
  private readonly postgres = new PostgresPersistenceAdapter();
  public readonly queryCache = new BoundedLruCache<IncidentRecord[]>(64, 3000, 30000);
  public readonly evalCache = new BoundedLruCache<TrustEvalSummary>(4, 15000, 120000);

  public incidents: IncidentRecord[] = [];
  public duplicateCandidates: DuplicateCandidateRecord[] = [];
  public auditEvents: AuditEventRecord[] = [];
  public errorLogs: SanitizedErrorLog[] = [];
  public seenIdempotencyKeys = new Map<string, IncidentRecord>();
  public lastEvaluation: TrustEvalSummary | null = null;
  public lastSimulationStatus = { active: false, currentWave: 0, totalWaves: 0 };

  /**
   * Checks underlying PostgreSQL health cleanly.
   * @returns Database mode and connection descriptor.
   */
  async checkDbHealth(): Promise<DbStatus> {
    const status = await this.postgres.checkHealth();
    if (status.databaseUrlConfigured && !status.dbConnected) {
      this.recordSanitizedError("database", status.note);
    }
    return status;
  }

  /**
   * Records an error log entry after stripping any API keys or credentials.
   * @param component - Subsystem identifier.
   * @param message - Raw error text.
   */
  recordSanitizedError(component: string, message: string): void {
    this.errorLogs.unshift({
      id: `ERR-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      timestamp: new Date().toISOString(),
      component,
      message: redactSecretsForLog(message),
    });
    if (this.errorLogs.length > 50) {
      this.errorLogs.length = 50;
    }
  }

  /**
   * Appends audit log entries while capping in-memory retention.
   * @param events - Audit records to prepend.
   */
  addAuditEvents(events: AuditEventRecord[]): void {
    for (const ev of events) {
      this.auditEvents.unshift(ev);
    }
    if (this.auditEvents.length > 250) {
      this.auditEvents.length = 250;
    }
  }

  /**
   * Upserts an incident record, invalidates query SWR cache, and persists to Postgres if connected.
   * @param record - Incident record to insert or update.
   */
  upsertIncident(record: IncidentRecord): void {
    const idx = this.incidents.findIndex((i) => i.id === record.id);
    if (idx >= 0) {
      this.incidents[idx] = record;
    } else {
      this.incidents.push(record);
    }
    this.incidents = sortIncidentsForQueue(this.incidents);
    this.queryCache.clear();

    void this.postgres.upsertIncident(record).catch(() => {
      this.recordSanitizedError("database", `Failed persisting incident ${record.id}`);
    });
  }

  /**
   * Records conservative duplicate candidates for human review.
   * @param candidates - Candidate pairs to store if unseen.
   */
  addDuplicateCandidates(candidates: DuplicateCandidateRecord[]): void {
    for (const c of candidates) {
      const exists = this.duplicateCandidates.some(
        (ex) => ex.sourceIncidentId === c.sourceIncidentId && ex.targetIncidentId === c.targetIncidentId,
      );
      if (!exists) this.duplicateCandidates.unshift(c);
    }
  }

  /** Resets all in-memory demonstration records and caches. */
  resetAll(): void {
    this.incidents = [];
    this.duplicateCandidates = [];
    this.auditEvents = [];
    this.seenIdempotencyKeys.clear();
    this.queryCache.clear();
    this.lastSimulationStatus = { active: false, currentWave: 0, totalWaves: 0 };
  }
}
