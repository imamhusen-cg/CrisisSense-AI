# PromptWars AI Architecture & Prompt Engineering Playbook

Use this blueprint at 8:00 AM to avoid building a "single-prompt wrapper" and instead deliver a verifiable, multi-stage AI system.

---

## 1. Multi-Stage Prompt Pipeline Pattern

Instead of one giant prompt, split intelligence into **3 small, verifiable stages**:

1. **Stage 1 — Structured Extractor (Low temperature `0.0–0.2`)**
   - Input: Messy user query / scenario payload.
   - Output: Strict JSON capturing entities, hard constraints, preferences, and missing/ambiguous fields.
   - Why judges love it: Deterministic validation can run *before* generation.

2. **Stage 2 — Domain Planner / Synthesizer (Medium temperature `0.3–0.6`)**
   - Input: Validated JSON from Stage 1 + domain rules/retrieved context.
   - Output: Structured candidate solution(s) with explicit rationale per item and trade-offs.

3. **Stage 3 — Critic & Constraint Verifier (Low temperature `0.0–0.1` + Code Checks)**
   - Deterministic Python/TS checks first (budget math, date/time bounds, required fields, safety rules).
   - Optional LLM critic pass to catch semantic contradictions and repair output before returning to the user.

---

## 2. Standard System Prompt Template

```text
ROLE:
You are a specialized <DOMAIN> engine designed for <TARGET_USER>.

OBJECTIVE:
Given validated user constraints, produce a <OUTPUT_ARTIFACT> that strictly satisfies every hard constraint.

HARD RULES:
1. Never invent facts, prices, schedules, or metrics not present in the input or provided context; if unknown, mark as "unverified" or return an explicit uncertainty note.
2. Respect all numeric limits (budget, time, capacity).
3. Return ONLY valid JSON matching the exact schema below—no markdown fences or commentary outside JSON.

OUTPUT SCHEMA:
{
  "summary": "string",
  "items": [...],
  "constraints_checked": [{"rule": "string", "passed": true, "note": "string"}],
  "confidence": 0.0,
  "warnings": ["string"]
}
```

---

## 3. Prompt Evaluation Table (Show This in Your Pitch!)
Before submission, run `kits/ai-core/eval_harness.py` on **5–10 test cases** (normal, constrained, adversarial/edge) and report real measured results in `README.md`:
- Schema validity rate (%)
- Hard-constraint pass rate (%)
- Median & p95 latency (ms)
- Fallback trigger rate (%)
