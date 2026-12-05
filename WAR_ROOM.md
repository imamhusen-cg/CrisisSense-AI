# PromptWars x VoyageHack 4 Haldia — Winning War Room

> **Goal:** Turn a 96.x runner-up finish (VayuCare AI) into an undisputed **#1 win**.
> **Kickoff:** Tomorrow, 8:00 AM (Problem Statement Release).

---

## 1. Local Toolchain (Verified Ready)
- **Git:** `2.55.0`
- **Node / npm / npx:** `v24.19.0` / `11.17.0`
- **Python / pip:** `3.14.7` / `26.2.1`
- **Editor:** VS Code `1.148.0`

---

## 2. The "96 to 100" Gap-Closer Checklist
Strong hackathon teams rarely lose on the core idea—they lose 3–4 points on execution polish, reliability, and judging clarity. Every feature we build tomorrow must pass these 6 gates:

1. **Zero Blank-Screen Friction ("5-Second Aha!")**
   - Never force a judge to type a prompt from scratch on an empty page.
   - Ship **3 curated one-click Judge Scenarios** right on the landing view (Normal case, Complex/Multi-constraint case, Edge/Failure-recovery case).
2. **Bulletproof Demo Resilience (Live + Cached Fallback)**
   - Every AI/API call must go through a wrapper with a timeout, schema validation, and an explicit **Demo Mode / Fallback** toggle (`Live AI` vs `Offline Cached Demo` badge clearly shown). Never crash or hang on stage.
3. **Prompt Engineering Rigor (Crucial for PromptWars)**
   - Judges look past "one big prompt." Use a **multi-step pipeline** (e.g., *Extract/Parse -> Plan/Validate -> Generate -> Self-Check/Critique*) with **strict JSON schemas**.
   - Include an inspectable **"AI Pipeline & Prompt Trace"** drawer/tab showing step latency, token/validation status, and grounded reasoning.
4. **Domain Depth & Hard Constraints**
   - Solve real constraints (budget, routing, latency, safety, accessibility, compliance, concurrency—whatever tomorrow's statement asks). Add deterministic validation in code *around* the LLM rather than trusting raw LLM text.
5. **Intentional UI Craft (Zero "AI Slop")**
   - Clean, domain-authentic palette and typography. No generic neon-purple gradients, fake floating metrics, or bloated cards. Clear visual hierarchy: **Input/Scenario -> Live Execution -> Actionable Output -> Verification/Trace**.
6. **Submission & Pitch Package**
   - High-impact `README.md` with Mermaid architecture diagram, problem-to-feature matrix, and local run steps.
   - Rehearsed 3-minute live demo flow + recorded backup video/screenshots in case venue Wi-Fi drops.

---

## 3. Fast Stack Selection Matrix (Pick at 8:10 AM)

| If the Problem Statement Emphasizes... | Recommended Stack | Why |
|---|---|---|
| **Rapid AI Web Prototype / Interactive UX / PromptWars** | **Vite + React + TypeScript + Tailwind** (or Next.js) + `@google/genai` (via lightweight Express/FastAPI proxy so API keys stay server-side) | Fastest HMR, clean UI control, easy deploy to Vercel/Render |
| **Heavy Data, Optimization, RAG, Agents, or Scraping** | **FastAPI (Python 3.14) + React/Vite frontend** | Best Python ecosystem (`pydantic`, `google-genai`, `networkx`, `pandas`) + clean REST/SSE streaming UI |
| **Pure Google AI Studio / Prompt Engineering Track** | **Structured Prompt Suite + Eval Harness + Thin Interactive Web App** | Directly showcases prompt versioning, structured outputs, and automated eval scores |

---

## 4. Timeboxed Execution Schedule (Adapt to Exact Deadline)

- **T+00:00 – T+00:25 (8:00–8:25 AM): Intake & Lock**
  - Paste exact problem statement, rules, and judging criteria into `NOTES.md`.
  - Identify the **1 killer differentiator** most teams will miss.
  - Lock stack, schema, and 3 core user flows (cut everything else).
- **T+00:25 – T+01:15: Core Pipeline & Data Model**
  - Scaffold backend/frontend, wire Gemini structured JSON client (`kits/ai-core/`) + deterministic fallback dataset.
  - Verify end-to-end API call + schema validation early.
- **T+01:15 – T+03:30: Core Product & UI Polish**
  - Build main workspace UI, 3 one-click judge scenarios, interactive visualizations/outputs, and the Pipeline Trace inspector.
- **T+03:30 – T+04:30: Edge Cases, Evals & Resilience**
  - Test failure paths, empty states, malformed inputs, offline/rate-limit fallback.
  - Run prompt eval script (`kits/ai-core/eval_harness.py`) and record real accuracy/latency numbers for the pitch.
- **T+04:30 – Submission: Pitch, README & Rehearsal**
  - Capture architecture diagram, clean `README.md`, 3-minute demo script, and backup screen recording.
