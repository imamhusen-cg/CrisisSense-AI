"""Lightweight prompt evaluation harness for PromptWars submissions.

Run this against real test cases once the pipeline is built so your pitch and
README report verified accuracy, schema validity, and latency numbers.
"""

from __future__ import annotations

from dataclasses import dataclass
import statistics
import time
from typing import Any, Callable


@dataclass
class EvalCase:
    """Single prompt/pipeline evaluation test case."""

    name: str
    payload: dict[str, Any]
    check: Callable[[Any], tuple[bool, str]]


def run_eval_suite(
    cases: list[EvalCase],
    pipeline_fn: Callable[[dict[str, Any]], Any],
) -> dict[str, Any]:
    """Execute all evaluation cases and return a summary report."""
    passed = 0
    latencies_ms: list[float] = []
    details: list[dict[str, Any]] = []

    for case in cases:
        t0 = time.perf_counter()
        try:
            output = pipeline_fn(case.payload)
            ok, reason = case.check(output)
        except Exception as exc:  # noqa: BLE001
            ok = False
            reason = f"Exception: {exc}"
        elapsed_ms = (time.perf_counter() - t0) * 1000
        latencies_ms.append(elapsed_ms)
        if ok:
            passed += 1
        details.append(
            {
                "case": case.name,
                "passed": ok,
                "latency_ms": round(elapsed_ms, 2),
                "note": reason,
            }
        )

    total = len(cases)
    return {
        "total": total,
        "passed": passed,
        "pass_rate_pct": round((passed / total) * 100, 1) if total else 0.0,
        "median_latency_ms": round(statistics.median(latencies_ms), 2) if latencies_ms else 0.0,
        "details": details,
    }


if __name__ == "__main__":
    # Smoke-check the harness itself using a sample case.
    sample_cases = [
        EvalCase(
            name="smoke_valid_structure",
            payload={"query": "sample"},
            check=lambda out: (isinstance(out, dict) and "ok" in out, "Expected 'ok' key"),
        )
    ]
    report = run_eval_suite(sample_cases, lambda p: {"ok": True, "echo": p["query"]})
    print(report)
