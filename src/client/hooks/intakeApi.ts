import type { IncidentRecord } from "../../shared/types.ts";

export async function postSingleTriage(params: {
  message: string;
  channel: string;
  idempotencyKey?: string;
  useDemoRuleEngine: boolean;
  simulateApiFailure: boolean;
  isSyntheticDemo: boolean;
  existingIncidents: IncidentRecord[];
}) {
  const res = await fetch("/api/triage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error("Triage failed");
  return res.json();
}

export async function postBulkTriage(params: {
  messages: string[];
  useDemoRuleEngine: boolean;
  simulateApiFailure: boolean;
  existingIncidents: IncidentRecord[];
}) {
  const res = await fetch("/api/triage/bulk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error("Bulk failed");
  return res.json();
}

export async function postCsvTriage(params: {
  csvText: string;
  useDemoRuleEngine: boolean;
  simulateApiFailure: boolean;
  existingIncidents: IncidentRecord[];
}) {
  const res = await fetch("/api/triage/csv", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "CSV import failed");
  return data;
}
