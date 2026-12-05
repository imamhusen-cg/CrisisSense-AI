import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/server/index.js";

let server: Server;
let baseUrl: string;

describe("CrisisSense API Endpoints, Idempotency & Security", () => {
  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("returns security headers and health/system status without leaking secrets", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'self'");

    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.schemaVersion).toBe("2.0.0");
    expect("GEMINI_API_KEY" in body).toBe(false);

    const statusRes = await fetch(`${baseUrl}/api/system/status`);
    expect(statusRes.status).toBe(200);
    const statusText = await statusRes.text();
    expect(statusText).not.toContain("AIza");
  });

  it("deduplicates repeated submissions using idempotencyKey and handles simulated API failure honestly", async () => {
    const first = await fetch(`${baseUrl}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Sutahata bridge flood water rising 4 people trapped call 9830011223",
        idempotencyKey: "req-unique-001",
        useDemoRuleEngine: true,
      }),
    });
    expect(first.status).toBe(200);
    const d1 = await first.json();

    const duplicate = await fetch(`${baseUrl}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Sutahata bridge flood water rising 4 people trapped call 9830011223",
        idempotencyKey: "req-unique-001",
        useDemoRuleEngine: true,
      }),
    });
    expect(duplicate.status).toBe(200);
    const d2 = await duplicate.json();
    expect(d2.deduplicatedSubmission).toBe(true);
    expect(d2.incident.id).toBe(d1.incident.id);

    const failedSim = await fetch(`${baseUrl}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Emergency at Nandigram",
        simulateApiFailure: true,
      }),
    });
    expect(failedSim.status).toBe(200);
    const failedBody = await failedSim.json();
    expect(failedBody.incident.processingStatus).toBe("failed");
    expect(failedBody.incident.location).toBeNull();
  });

  it("supports CSV import with validation errors and partial failure reporting", async () => {
    const badCsv = await fetch(`${baseUrl}/api/triage/csv`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        csvText: "wrong_col,channel\nhello,SMS",
      }),
    });
    expect(badCsv.status).toBe(400);

    const mixedCsv = await fetch(`${baseUrl}/api/triage/csv`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        csvText: [
          "message,channel",
          '"Durgachak market flooded 3 people trapped",WhatsApp',
          '"",SMS',
        ].join("\n"),
        useDemoRuleEngine: true,
      }),
    });
    expect(mixedCsv.status).toBe(200);
    const csvRes = await mixedCsv.json();
    expect(csvRes.totalCount).toBe(2);
    expect(csvRes.succeededCount).toBe(1);
    expect(csvRes.failedCount).toBe(1);
  });

  it("enforces Verified-Only Map endpoint until operator explicitly confirms", async () => {
    await fetch(`${baseUrl}/api/incidents/reset`, { method: "POST" });

    const triageRes = await fetch(`${baseUrl}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Haldia Hospital Road par 3 log ghayal hain ambulance bhejo",
        useDemoRuleEngine: true,
      }),
    });
    const triageData = await triageRes.json();

    const mapBefore = await (await fetch(`${baseUrl}/api/map/verified`)).json();
    expect(mapBefore.verifiedIncidents).toHaveLength(0);

    await fetch(`${baseUrl}/api/incidents/${triageData.incident.id}/verify`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "confirm" }),
    });

    const mapAfter = await (await fetch(`${baseUrl}/api/map/verified`)).json();
    expect(mapAfter.verifiedIncidents).toHaveLength(1);
  });
});
