import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import express from "express";
import { createApp } from "../../src/server/index.js";
import { IncidentRepository } from "../../src/server/repositories/incidentRepository.js";
import { createDualRateLimiterMiddleware } from "../../src/server/utils/rateLimiter.js";

async function withServer(appInstance: express.Express, fn: (baseUrl: string) => Promise<void>): Promise<void> {
  let server!: Server;
  const baseUrl = await new Promise<string>((resolve) => {
    server = appInstance.listen(0, "127.0.0.1", () => {
      const addr = server.address() as AddressInfo;
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

test("HTTP contract returns 400 on invalid single triage payload", async () => {
  await withServer(createApp(new IncidentRepository()), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "" }),
    });
    assert.equal(res.status, 400);
  });
});

test("HTTP contract returns 404 when verifying or retrying nonexistent incident", async () => {
  await withServer(createApp(new IncidentRepository()), async (baseUrl) => {
    const verifyRes = await fetch(`${baseUrl}/api/incidents/INC-MISSING/verify`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "confirm" }),
    });
    assert.equal(verifyRes.status, 404);

    const retryRes = await fetch(`${baseUrl}/api/incidents/INC-MISSING/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(retryRes.status, 404);
  });
});

test("HTTP contract handles simulated AI API failure honestly and allows operator recovery retry", async () => {
  await withServer(createApp(new IncidentRepository()), async (baseUrl) => {
    const failed = await fetch(`${baseUrl}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Durgachak water rising 4 trapped", simulateApiFailure: true }),
    });
    assert.equal(failed.status, 200);
    const failedJson = await failed.json();
    assert.equal(failedJson.incident.processingStatus, "failed");
    assert.equal(failedJson.incident.location, null);

    const retried = await fetch(`${baseUrl}/api/incidents/${failedJson.incident.id}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ useDemoRuleEngine: true }),
    });
    assert.equal(retried.status, 200);
    const retriedJson = await retried.json();
    assert.equal(retriedJson.incident.processingStatus, "processed");
    assert.ok(retriedJson.incident.location);
  });
});

test("HTTP contract enforces dual rate limiting (429 + Retry-After) under burst flood", async () => {
  const miniApp = express();
  miniApp.use(
    "/api",
    createDualRateLimiterMiddleware({
      windowMs: 60_000,
      maxRequests: 10,
      burstCapacity: 2,
      burstRefillPerSec: 0.1,
      maxTrackedIps: 10,
    }),
  );
  miniApp.get("/api/ping", (_req, res) => {
    res.json({ ok: true });
  });

  await withServer(miniApp, async (baseUrl) => {
    assert.equal((await fetch(`${baseUrl}/api/ping`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/ping`)).status, 200);
    const blocked = await fetch(`${baseUrl}/api/ping`);
    assert.equal(blocked.status, 429);
    assert.ok(blocked.headers.get("retry-after"));
  });
});

test("HTTP contract runs PATCH operator verification actions + audit trail + verified map + reset", async () => {
  await withServer(createApp(new IncidentRepository()), async (baseUrl) => {
    const created = await (
      await fetch(`${baseUrl}/api/triage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Sutahata bridge 3 injured need boat and doctor", useDemoRuleEngine: true }),
      })
    ).json();

    const id = created.incident.id;
    const staged = await (
      await fetch(`${baseUrl}/api/incidents/${id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "stage_plan" }),
      })
    ).json();
    assert.equal(staged.incident.suggestedPlan.operatorStaged, true);

    const edited = await (
      await fetch(`${baseUrl}/api/incidents/${id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "edit", sectorKey: "haldia-durgachak", peopleCount: 7, urgency: "Critical" }),
      })
    ).json();
    assert.equal(edited.incident.locationVerified, true);
    assert.equal(edited.incident.peopleCount, 7);

    const mapData = await (await fetch(`${baseUrl}/api/map/verified`)).json();
    assert.ok(mapData.verifiedIncidents.some((m: { id: string }) => m.id === id));

    const infoReq = await (
      await fetch(`${baseUrl}/api/incidents/${id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request_info", operatorNote: "Call back landmark" }),
      })
    ).json();
    assert.equal(infoReq.incident.verificationStatus, "needs_more_info");
    assert.equal(infoReq.incident.locationVerified, false);

    const audit = await (await fetch(`${baseUrl}/api/audit`)).json();
    assert.ok(audit.auditEvents.length >= 4);

    const resetRes = await fetch(`${baseUrl}/api/incidents/reset`, { method: "POST" });
    assert.equal(resetRes.status, 200);
    const listAfterReset = await (await fetch(`${baseUrl}/api/incidents`)).json();
    assert.equal(listAfterReset.incidents.length, 0);
  });
});

test("HTTP contract serves simulate-night replay feed and versioned prompts cleanly", async () => {
  await withServer(createApp(new IncidentRepository()), async (baseUrl) => {
    const feedRes = await fetch(`${baseUrl}/api/simulate-night`);
    assert.equal(feedRes.status, 200);
    const feed = await feedRes.json();
    assert.equal(feed.waves.length, 12);

    const promptsRes = await fetch(`${baseUrl}/api/prompts`);
    assert.equal(promptsRes.status, 200);
    const prompts = await promptsRes.json();
    assert.ok(prompts.prompts && prompts.sectors);
  });
});

test("HTTP contract rejects malformed JSON with 400 without exposing stack traces", async () => {
  await withServer(createApp(new IncidentRepository()), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    assert.equal(res.status, 400);
    const text = await res.text();
    assert.ok(!text.includes("SyntaxError"));
    assert.ok(!text.includes("node_modules"));
  });
});
