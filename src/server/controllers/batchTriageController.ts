import type { Request, Response } from "express";
import type { IncidentRecord } from "../../shared/types.js";
import type { IncidentRepository } from "../repositories/incidentRepository.js";
import { sortIncidentsForQueue } from "../services/prioritizerService.js";
import { runTriagePipeline } from "../services/triagePipelineService.js";
import { parseCsvRows } from "../utils/csvParser.js";
import { BulkTriageRequestSchema, CsvImportRequestSchema } from "../utils/validationSchemas.js";

/**
 * Handles bulk multi-line triage ingestion requests.
 * @param repo - Shared IncidentRepository instance.
 * @param req - Express request containing `messages`.
 * @param res - Express response returning outcomes and sorted queue.
 */
export async function handleBulkTriageRequest(repo: IncidentRepository, req: Request, res: Response): Promise<void> {
  const parsed = BulkTriageRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid bulk triage payload", details: parsed.error.flatten() });
    return;
  }
  const workingList: IncidentRecord[] = Array.isArray(parsed.data.existingIncidents)
    ? [...(parsed.data.existingIncidents as IncidentRecord[])]
    : [...repo.incidents];
  const outcomes: Array<{ index: number; status: "processed" | "failed"; incidentId: string; error?: string }> = [];
  let mergeCount = 0;
  let failedCount = 0;

  for (let i = 0; i < parsed.data.messages.length; i++) {
    const item = parsed.data.messages[i];
    const msg = typeof item === "string" ? item : item.message;
    const channel = typeof item === "string" ? "bulk" : (item.channel ?? "bulk");
    const out = await runTriagePipeline(msg, {
      existingIncidents: workingList,
      useDemoRuleEngine: parsed.data.useDemoRuleEngine,
      simulateApiFailure: parsed.data.simulateApiFailure,
      channel,
      isSyntheticDemo: parsed.data.isSyntheticDemo,
    });
    if (out.incident.processingStatus === "failed") {
      failedCount += 1;
      repo.recordSanitizedError("bulk_triage", out.apiErrorMessage ?? "Extraction failed");
      outcomes.push({
        index: i,
        status: "failed",
        incidentId: out.incident.id,
        error: out.apiErrorMessage ?? "Failed",
      });
    } else {
      outcomes.push({ index: i, status: "processed", incidentId: out.incident.id });
    }
    if (out.mergedIntoExisting) {
      mergeCount += 1;
      const idx = workingList.findIndex((x) => x.id === out.incident.id);
      if (idx >= 0) workingList[idx] = out.incident;
    } else {
      workingList.push(out.incident);
    }
    repo.upsertIncident(out.incident);
    repo.addDuplicateCandidates(out.newDuplicateCandidates);
    repo.addAuditEvents(out.auditEvents);
  }

  res.json({
    totalCount: parsed.data.messages.length,
    succeededCount: parsed.data.messages.length - failedCount,
    failedCount,
    mergeCount,
    outcomes,
    incidents: sortIncidentsForQueue(workingList),
    duplicateCandidates: repo.duplicateCandidates,
    auditEvents: repo.auditEvents.slice(0, 60),
  });
}

/**
 * Handles structured CSV batch triage ingestion requests.
 * @param repo - Shared IncidentRepository instance.
 * @param req - Express request containing `csvText`.
 * @param res - Express response with per-row results and sorted queue.
 */
export async function handleCsvTriageRequest(repo: IncidentRepository, req: Request, res: Response): Promise<void> {
  const parsed = CsvImportRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid CSV payload" });
    return;
  }
  const { rows, parseErrors } = parseCsvRows(parsed.data.csvText);
  if (rows.length === 0) {
    res.status(400).json({ error: parseErrors[0]?.error ?? "No valid rows found in CSV", parseErrors });
    return;
  }
  const workingList: IncidentRecord[] = Array.isArray(parsed.data.existingIncidents)
    ? [...(parsed.data.existingIncidents as IncidentRecord[])]
    : [...repo.incidents];
  let failedCount = parseErrors.length;
  const rowResults: Array<{ rowNumber: number; status: string; incidentId?: string; error?: string }> = parseErrors.map(
    (e) => ({ rowNumber: e.rowNumber, status: "validation_error", error: e.error }),
  );

  for (const row of rows) {
    const out = await runTriagePipeline(row.message, {
      existingIncidents: workingList,
      useDemoRuleEngine: parsed.data.useDemoRuleEngine,
      simulateApiFailure: parsed.data.simulateApiFailure,
      channel: row.channel,
    });
    if (out.incident.processingStatus === "failed") failedCount += 1;
    rowResults.push({
      rowNumber: row.rowNumber,
      status: out.incident.processingStatus,
      incidentId: out.incident.id,
      error: out.apiErrorMessage ?? undefined,
    });
    if (out.mergedIntoExisting) {
      const idx = workingList.findIndex((x) => x.id === out.incident.id);
      if (idx >= 0) workingList[idx] = out.incident;
    } else {
      workingList.push(out.incident);
    }
    repo.upsertIncident(out.incident);
    repo.addDuplicateCandidates(out.newDuplicateCandidates);
    repo.addAuditEvents(out.auditEvents);
  }

  res.json({
    totalCount: rows.length + parseErrors.length,
    succeededCount: rows.length + parseErrors.length - failedCount,
    failedCount,
    rowResults,
    incidents: sortIncidentsForQueue(repo.incidents),
    duplicateCandidates: repo.duplicateCandidates,
    auditEvents: repo.auditEvents.slice(0, 60),
  });
}
