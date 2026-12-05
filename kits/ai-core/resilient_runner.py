"""Resilient AI pipeline runner with step tracing and deterministic fallback.

Zero external dependencies (Python 3.14 stdlib only) so it can be copied into
any FastAPI, Flask, or CLI hackathon backend immediately at kickoff.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
import time
from typing import Any, Callable, Generic, Literal, TypeVar

T = TypeVar("T")
ExecutionMode = Literal["live", "cached_fallback"]


@dataclass
class PipelineStepTrace:
    """Telemetry record for a single stage in the AI pipeline."""

    stage: str
    status: Literal["ok", "repaired", "fallback", "failed"]
    latency_ms: float
    mode: ExecutionMode
    note: str = ""


@dataclass
class PipelineResult(Generic[T]):
    """Uniform response envelope returned to the UI and judge trace drawer."""

    data: T
    mode: ExecutionMode
    total_latency_ms: float
    traces: list[PipelineStepTrace] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        """Serialize result and step traces for JSON API responses."""
        return {
            "data": self.data,
            "mode": self.mode,
            "total_latency_ms": round(self.total_latency_ms, 2),
            "traces": [asdict(t) for t in self.traces],
            "warnings": self.warnings,
        }


def run_with_fallback(
    stage: str,
    live_fn: Callable[[], T],
    fallback_fn: Callable[[], T],
    *,
    validator: Callable[[T], list[str]] | None = None,
    retries: int = 1,
    force_demo: bool = False,
) -> tuple[T, PipelineStepTrace, list[str]]:
    """Execute a live AI stage with retry, validation, and cached fallback.

    Args:
        stage: Human-readable stage name shown in the UI trace drawer.
        live_fn: Callable executing the live model/API call.
        fallback_fn: Callable returning a deterministic demo payload on failure.
        validator: Optional function returning a list of constraint violations.
        retries: Extra attempts on live_fn before switching to fallback.
        force_demo: If True, skips live_fn and uses fallback_fn immediately.

    Returns:
        Tuple of (output_data, step_trace, validation_warnings).
    """
    start = time.perf_counter()

    if force_demo:
        data = fallback_fn()
        elapsed = (time.perf_counter() - start) * 1000
        trace = PipelineStepTrace(
            stage=stage,
            status="fallback",
            latency_ms=round(elapsed, 2),
            mode="cached_fallback",
            note="Demo mode enabled; served deterministic cached response.",
        )
        return data, trace, ["Running in cached Demo Mode (not a live API call)."]

    last_error: Exception | None = None
    for attempt in range(retries + 1):
        try:
            data = live_fn()
            warnings = validator(data) if validator else []
            elapsed = (time.perf_counter() - start) * 1000
            trace = PipelineStepTrace(
                stage=stage,
                status="ok" if not warnings else "repaired",
                latency_ms=round(elapsed, 2),
                mode="live",
                note=(
                    f"Completed on attempt {attempt + 1}"
                    if not warnings
                    else f"Completed with {len(warnings)} validation warning(s)"
                ),
            )
            return data, trace, warnings
        except Exception as exc:  # noqa: BLE001 - intentional resilience boundary
            last_error = exc

    data = fallback_fn()
    elapsed = (time.perf_counter() - start) * 1000
    trace = PipelineStepTrace(
        stage=stage,
        status="fallback",
        latency_ms=round(elapsed, 2),
        mode="cached_fallback",
        note=f"Live call failed ({type(last_error).__name__}); served fallback.",
    )
    return data, trace, [f"Live API fallback triggered at stage '{stage}': {last_error}"]
