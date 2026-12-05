import type { NextFunction, Request, Response } from "express";

interface WindowState {
  windowCount: number;
  windowResetAt: number;
  burstTokens: number;
  lastRefillAt: number;
}

export interface DualRateLimiterConfig {
  windowMs: number;
  maxRequests: number;
  burstCapacity: number;
  burstRefillPerSec: number;
  maxTrackedIps?: number;
}

/**
 * Evaluates dual rate-limiting (token-bucket burst + bounded sliding window) for an IP.
 * @param state - Existing IP state or undefined for first request.
 * @param now - Current epoch timestamp in milliseconds.
 * @param cfg - Limiter configuration.
 * @returns Decision flag and updated state.
 */
export function evaluateDualRateLimit(
  state: WindowState | undefined,
  now: number,
  cfg: DualRateLimiterConfig,
): { allowed: boolean; nextState: WindowState; reason?: string } {
  const current: WindowState = state
    ? { ...state }
    : {
        windowCount: 0,
        windowResetAt: now + cfg.windowMs,
        burstTokens: cfg.burstCapacity,
        lastRefillAt: now,
      };

  // Refill burst bucket
  const elapsedSec = Math.max(0, (now - current.lastRefillAt) / 1000);
  current.burstTokens = Math.min(cfg.burstCapacity, current.burstTokens + elapsedSec * cfg.burstRefillPerSec);
  current.lastRefillAt = now;

  // Reset sliding window if expired
  if (now > current.windowResetAt) {
    current.windowCount = 0;
    current.windowResetAt = now + cfg.windowMs;
  }

  if (current.burstTokens < 1) {
    return {
      allowed: false,
      nextState: current,
      reason: "Burst rate limit exceeded. Slow down rapid submissions.",
    };
  }

  current.burstTokens -= 1;
  current.windowCount += 1;

  if (current.windowCount > cfg.maxRequests) {
    return {
      allowed: false,
      nextState: current,
      reason: "Window rate limit exceeded. Please wait before submitting more requests.",
    };
  }

  return { allowed: true, nextState: current };
}

/**
 * Builds an Express middleware enforcing dual IP burst + bounded sliding-window limits.
 * @param cfg - Rate limiter configuration.
 * @returns Express middleware function.
 */
export function createDualRateLimiterMiddleware(cfg: DualRateLimiterConfig) {
  const maxTracked = cfg.maxTrackedIps ?? 2000;
  const ipStates = new Map<string, WindowState>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || "local";
    if (!ipStates.has(ip) && ipStates.size >= maxTracked) {
      const oldest = ipStates.keys().next().value;
      if (oldest !== undefined) ipStates.delete(oldest);
    }

    const result = evaluateDualRateLimit(ipStates.get(ip), Date.now(), cfg);
    ipStates.set(ip, result.nextState);

    if (!result.allowed) {
      res.setHeader("Retry-After", "1");
      res.status(429).json({ error: result.reason });
      return;
    }
    next();
  };
}
