/**
 * Resilient AI pipeline runner with step tracing and deterministic fallback.
 *
 * Zero external dependencies so it drops cleanly into Vite, Next.js, or Express.
 */

export type ExecutionMode = "live" | "cached_fallback";
export type StepStatus = "ok" | "repaired" | "fallback" | "failed";

export interface PipelineStepTrace {
  stage: string;
  status: StepStatus;
  latencyMs: number;
  mode: ExecutionMode;
  note: string;
}

export interface PipelineResult<T> {
  data: T;
  mode: ExecutionMode;
  totalLatencyMs: number;
  traces: PipelineStepTrace[];
  warnings: string[];
}

export interface RunWithFallbackOptions<T> {
  stage: string;
  liveFn: () => Promise<T>;
  fallbackFn: () => T | Promise<T>;
  validator?: (data: T) => string[];
  retries?: number;
  timeoutMs?: number;
  forceDemo?: boolean;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Stage timed out after ${timeoutMs}ms`)),
      timeoutMs,
    );
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export async function runWithFallback<T>(
  options: RunWithFallbackOptions<T>,
): Promise<{ data: T; trace: PipelineStepTrace; warnings: string[] }> {
  const {
    stage,
    liveFn,
    fallbackFn,
    validator,
    retries = 1,
    timeoutMs = 15000,
    forceDemo = false,
  } = options;

  const start = performance.now();

  if (forceDemo) {
    const data = await fallbackFn();
    return {
      data,
      trace: {
        stage,
        status: "fallback",
        latencyMs: Math.round((performance.now() - start) * 100) / 100,
        mode: "cached_fallback",
        note: "Demo mode enabled; served deterministic cached response.",
      },
      warnings: ["Running in cached Demo Mode (not a live API call)."],
    };
  }

  let lastError: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const data = await withTimeout(liveFn(), timeoutMs);
      const warnings = validator ? validator(data) : [];
      return {
        data,
        trace: {
          stage,
          status: warnings.length === 0 ? "ok" : "repaired",
          latencyMs: Math.round((performance.now() - start) * 100) / 100,
          mode: "live",
          note:
            warnings.length === 0
              ? `Completed on attempt ${attempt + 1}`
              : `Completed with ${warnings.length} validation warning(s)`,
        },
        warnings,
      };
    } catch (err) {
      lastError = err;
    }
  }

  const data = await fallbackFn();
  const reason =
    lastError instanceof Error ? lastError.message : String(lastError);
  return {
    data,
    trace: {
      stage,
      status: "fallback",
      latencyMs: Math.round((performance.now() - start) * 100) / 100,
      mode: "cached_fallback",
      note: `Live call failed (${reason}); served fallback.`,
    },
    warnings: [`Live API fallback triggered at stage '${stage}': ${reason}`],
  };
}
