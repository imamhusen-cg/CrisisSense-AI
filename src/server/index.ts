import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import { IncidentRepository } from "./repositories/incidentRepository.js";
import { createHealthRoutes } from "./routes/healthRoutes.js";
import { createOpsRoutes } from "./routes/opsRoutes.js";
import { createTriageRoutes } from "./routes/triageRoutes.js";
import { createDualRateLimiterMiddleware } from "./utils/rateLimiter.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Builds the configured CrisisSense Express application with security headers,
 * dual rate-limiting, layered API routers, and static production client serving.
 * @param repository - Optional shared IncidentRepository instance for testing.
 * @returns Configured Express application instance.
 */
export function createApp(repository?: IncidentRepository) {
  const app = express();
  const repo = repository ?? new IncidentRepository();

  app.disable("x-powered-by");

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://server.arcgisonline.com https://*.tile.openstreetmap.fr https://*.tile.openstreetmap.org; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    );
    next();
  });

  app.use(express.json({ limit: "256kb" }));

  const windowMs = Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? "60000", 10);
  const maxRequests = Number.parseInt(process.env.RATE_LIMIT_MAX_REQUESTS ?? "120", 10);
  app.use(
    "/api",
    createDualRateLimiterMiddleware({
      windowMs,
      maxRequests,
      burstCapacity: Math.max(25, Math.min(60, maxRequests)),
      burstRefillPerSec: 8,
    }),
  );

  app.use("/api", createHealthRoutes(repo));
  app.use("/api", createTriageRoutes(repo));
  app.use("/api", createOpsRoutes(repo));

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const candidateStatus =
      typeof (err as { status?: number })?.status === "number" ? (err as { status: number }).status : 500;
    const status = candidateStatus >= 400 && candidateStatus < 500 ? candidateStatus : 500;
    const message =
      status === 400
        ? "Malformed JSON or invalid request body."
        : "An unexpected server error occurred. Details were logged safely.";
    res.status(status).json({ error: message });
  });

  const distPath = path.resolve(__dirname, "../../dist");
  app.use(express.static(distPath));
  app.get(/^\/(?!api\/).*/, (_req, res, next) => {
    res.sendFile(path.join(distPath, "index.html"), (err) => {
      if (err) next();
    });
  });

  return app;
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const port = Number.parseInt(process.env.PORT ?? "8787", 10);
  const app = createApp();
  app.listen(port, () => {
    console.log(`[CrisisSense API] listening on http://localhost:${port}`);
  });
}
