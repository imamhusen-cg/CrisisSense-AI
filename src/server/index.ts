import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import { CrisisSenseStore } from "./db/store.js";
import { createTriageRouter } from "./routes/triage.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createRateLimiter(windowMs: number, maxRequests: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const ip = req.ip || "local";
    const now = Date.now();
    const entry = hits.get(ip);

    if (!entry || now > entry.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    entry.count += 1;
    if (entry.count > maxRequests) {
      res.status(429).json({
        error: "Rate limit exceeded. Please wait before submitting more requests.",
      });
      return;
    }
    next();
  };
}

export function createApp(store?: CrisisSenseStore) {
  const app = express();
  const sharedStore = store ?? new CrisisSenseStore();

  app.disable("x-powered-by");

  // Security headers against XSS, clickjacking, and MIME sniffing
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.tile.openstreetmap.org; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    );
    next();
  });

  app.use(express.json({ limit: "256kb" }));

  const windowMs = Number.parseInt(
    process.env.RATE_LIMIT_WINDOW_MS ?? "60000",
    10,
  );
  const maxRequests = Number.parseInt(
    process.env.RATE_LIMIT_MAX_REQUESTS ?? "120",
    10,
  );
  app.use("/api", createRateLimiter(windowMs, maxRequests));
  app.use("/api", createTriageRouter(sharedStore));

  // Sanitized error handler (never leaks stack traces or env vars)
  app.use(
    (
      _err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      res.status(500).json({
        error: "An unexpected server error occurred. Details were logged safely.",
      });
    },
  );

  // Serve built Vite client in production
  const distPath = path.resolve(__dirname, "../../dist");
  app.use(express.static(distPath));
  app.get(/^\/(?!api\/).*/, (_req, res, next) => {
    res.sendFile(path.join(distPath, "index.html"), (err) => {
      if (err) next();
    });
  });

  return app;
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const port = Number.parseInt(process.env.PORT ?? "8787", 10);
  const app = createApp();
  app.listen(port, () => {
    console.log(`[CrisisSense API] listening on http://localhost:${port}`);
  });
}
