# CrisisSense — AI Emergency Triage Command Center

**Tagline:** Explainable, human-verifiable multilingual emergency triage for disaster control rooms working under pressure.

> **Prototype Disclaimer:** CrisisSense is an experimental **decision-support prototype**, not a live or official emergency service. Every AI output requires human operator verification, and the system **never automatically dispatches** teams or makes emergency calls.

---

## 1. Problem Statement
During floods, cyclones, fires, and earthquakes, emergency control rooms receive overwhelming streams of unstructured citizen messages in **English**, **Hindi (Devanagari & romanized)**, and **Bengali (Bengali script & romanized Bengali)**. Messages arrive with code-mixing, typos, emojis, missing locations, contradictory claims, duplicate reports, pranks, and adversarial prompt-injection text. Sorting these by hand costs critical minutes.

## 2. Proposed Solution
CrisisSense ingests single, voice, bulk, and CSV citizen messages into a **5-stage modular AI & deterministic safety pipeline** (`Extractor → Prioritizer → Deduper → Planner → Auditor`), visually separates **Original Facts**, **AI Extractions + Provenance**, **AI Assessments**, and **Human Confirmations**, gates map plotting strictly behind operator verification, and provides full audit trails.

---

## 3. Key Features
- **Operations Dashboard:** Real-time counts derived strictly from stored records, Recharts priority/status visualizations, service/DB health, and operator audit timeline.
- **Triage Queue:** Filterable, searchable, paginated `Critical / High / Medium / Low` action queue with explicit triage rationale and 4-layer separation of facts vs AI assessments.
- **Message Intake:** React Hook Form + Zod validated intake supporting Single/Voice (`en-IN`, `hi-IN`, `bn-IN`), Bulk line paste with preview, and CSV upload with header validation and partial-failure reporting.
- **Human Verification Center:** Side-by-side review queue for missing-location, contradictory, low-certainty, suspicious, or failed extractions with **Confirm**, **Edit**, **Reject (with reason)**, **Request More Info**, **Retry AI**, and **Duplicate Candidate Review**.
- **Incident Detail & Reversible Deduplication:** Inspect verified source excerpts, missing/contradictory flags, 5-agent execution traces, full AI-vs-human audit history, and reversible **Merge / Unmerge** links.
- **Advisory Resource Planning:** Priority-ordered unit and supply recommendations grounded in reported facts with follow-up clarification questions and zero fabricated stock/ETA claims.
- **Verified Incident Map (Leaflet + OpenStreetMap):** Plots **only** incidents with explicit operator location confirmation and valid coordinates.
- **Trust & Quality Panel:** Computes exact match, per-class Precision/Recall/F1, Macro-F1, unknown-value preservation, and unsupported-claim rates across a 24-case labeled dataset (`crisissense-eval-v2.0`).
- **Simulate Night Replay:** Deterministic 12-wave cyclone night scenario (`cyclone-haldia-night-v2`) with Play/Pause/Step/Reset controls.
- **Multilingual UI (`EN | हिन्दी | বাংলা`) & Accessibility:** High-contrast Mission Control palette (`#0B1020`), keyboard navigation, ARIA labels, and reduced-motion support.

---

## 4. Architecture Diagram

```mermaid
flowchart LR
  IN["Intake\n(Single / Voice / Bulk / CSV)"] --> SEC["Security Gate\nXSS Strip + Nonce Delimiter + PII Mask"]
  SEC --> EXT["1. Extractor (v2.0.0)\nGemini JSON / Demo Rules"]
  EXT -->|On API Failure| FAIL["Honest Failed State\nPreserved for Manual Review"]
  EXT --> PRI["2. Prioritizer (rules@2.0.0)\nDeterministic Safety Floor"]
  PRI --> DED["3. Deduper (v2.0.0)\nConservative Location Gate"]
  DED --> PLN["4. Planner (v2.0.0)\nAdvisory Only (No Dispatch)"]
  PLN --> AUD["5. Auditor (v2.0.0)\nExcerpt & Null Verification"]
  AUD --> DB["Persistence Store\nPostgreSQL (Prisma) or Demo Store"]
  DB --> UI["Operator Console\nConfirm / Edit / Reject / Unmerge"]
  UI -->|Operator Verified + Coords| MAP["Verified Leaflet Map"]
```

---

## 5. Technology Stack
- **Frontend:** React 19, TypeScript (strict), Tailwind CSS v4, Recharts, Leaflet (OpenStreetMap), React Hook Form, Zod, Lucide Icons, Vite 7.
- **Backend:** Node.js 24, Express 5, TypeScript, `@google/genai` (`gemini-3.1-flash-lite` server-only).
- **Database:** PostgreSQL / Supabase via Prisma ORM (`prisma/schema.prisma`) with labeled in-memory `DemoFixtureStore` fallback when `DATABASE_URL` is absent.
- **Testing & Quality:** Vitest, Playwright E2E, ESLint, TypeScript `tsc`.

---

## 6. Repository Structure

```text
├── api/index.ts                       # Vercel serverless Express entrypoint
├── prisma/
│   ├── schema.prisma                  # 13-entity PostgreSQL relational schema
│   ├── migrations/202612050001_init/  # Initial SQL migration
│   └── seed.ts                        # Synthetic non-PII seed script
├── src/
│   ├── shared/
│   │   ├── schemas.ts                 # Zod schemas v2.0.0 & shared contracts
│   │   └── i18n.ts                    # EN / HI / BN UI dictionary
│   ├── server/
│   │   ├── db/store.ts                # Prisma/PostgreSQL + labeled Demo Store
│   │   ├── security/                  # piiMasker.ts, sanitizer.ts
│   │   ├── prompts/                   # Versioned extractor/prioritizer/deduper/planner/auditor
│   │   ├── triage/prioritizerService.ts
│   │   ├── pipeline/                  # orchestrator.ts, gazetteer.ts
│   │   ├── fallback/multilingualEngine.ts
│   │   ├── gemini/client.ts           # Server-only Gemini JSON Schema client
│   │   ├── eval/                      # labelledDataset.ts, evaluate.ts
│   │   ├── routes/triage.ts           # Validated REST API + rate/size/idempotency guards
│   │   └── index.ts                   # Express app + CSP/security headers
│   └── client/                        # Mission Control React components & Leaflet map
└── tests/                             # Vitest unit/service/API tests + Playwright E2E
```

---

## 7. Database Schema Overview (Prisma / PostgreSQL)

```mermaid
erDiagram
  Operator ||--o{ VerificationDecision : records
  Operator ||--o{ AuditEvent : triggers
  ProcessingJob ||--o{ SourceMessage : batches
  SourceMessage ||--o{ IncidentSourceLink : links
  Incident ||--o{ IncidentSourceLink : clusters
  Incident ||--o{ ExtractedField : stores
  Incident ||--o{ DuplicateCandidate : compares
  Incident ||--o{ VerificationDecision : reviewed_by
  Incident ||--o{ ResourceSuggestion : advises
  Incident ||--o{ AuditEvent : logs
```

---

## 8. Gemini Integration & Structured Output
- Invoked strictly server-side in [`src/server/gemini/client.ts`](src/server/gemini/client.ts) using `GEMINI_API_KEY` and `GEMINI_MODEL` (default `gemini-3.1-flash-lite`).
- Uses `responseMimeType: "application/json"` + `responseJsonSchema`, independently validated by Zod (`ExtractorOutputSchema`, `DeduperOutputSchema`, `PlannerOutputSchema`, `AuditorOutputSchema`).
- When Gemini is configured and fails, times out, or returns invalid JSON, CrisisSense **never fabricates a successful extraction**: it preserves the message, marks `processingStatus: "failed"`, logs a sanitized error, and offers **Retry AI** or **Manual Operator Review**.

## 9. Pipeline Stages & Prompt Versioning
Versioned prompts live in [`src/server/prompts/`](src/server/prompts/registry.ts):
1. `extractor@2.0.0` — Extracts schema-validated fields, supporting source excerpts, `missingInformation`, `contradictions`, and qualitative `certaintyBand`.
2. `prioritizer@2.0.0` + `rules@2.0.0` — Enforces deterministic life-safety rules independent of missing locations or low certainty.
3. `deduper@2.0.0` — Conservative duplicate detection (`shouldAutoMerge` vs `candidateMatches`).
4. `planner@2.0.0` — Grounded advisory team/supply suggestions and clarification questions.
5. `auditor@2.0.0` — Strips unverified locations, invented counts, or ungrounded source excerpts; prevents `null` from converting to `0`.

## 10. Safety, Privacy & Human-Verification Policies
- **Prompt Injection Defense:** Wraps untrusted input inside per-request random nonce delimiters (`<CITIZEN_REPORT_DATA nonce="...">`), strips XML boundary spoofing, and constrains priority/location updates deterministically.
- **XSS & Headers:** Strips `<script>`, HTML tags, and event handlers server-side; renders React text nodes without `dangerouslySetInnerHTML`; enforces CSP, `X-Frame-Options: DENY`, and `X-Content-Type-Options: nosniff`.
- **PII Masking:** Redacts Indian phone numbers (`[PHONE_REDACTED]`), 12-digit IDs (`[ID_REDACTED]`), emails (`[EMAIL_REDACTED]`), and self-introduced names (`[NAME_REDACTED]`) while retaining landmarks. Masking is heuristic and not guaranteed perfect; raw original payloads are minimized in logs.
- **Retention:** Demo in-memory records reset on server restart or operator Reset action; PostgreSQL tables preserve auditability and support targeted deletion.

## 11. Duplicate-Detection Rules
- **Never** merges when `location` is missing (`null`) on either report.
- **Never** merges solely due to similar wording.
- **Never** merges across material contradictions or conflicting trauma/routine severity profiles (held as `DuplicateCandidate` for human review).
- Preserves primary/merged source links with **reversible Unmerge** controls.

## 12. API Reference

| Method & Path | Purpose | Validation / Controls |
|---|---|---|
| `GET /api/health` | Service, AI & DB status | No secrets returned |
| `GET /api/system/status` | Config, prompt versions, limits, sanitized error log | Redacts credential tokens |
| `POST /api/triage` | Single message intake | Zod schema + `idempotencyKey` |
| `POST /api/triage/bulk` | Batch up to 50 messages | Per-message outcome summary |
| `POST /api/triage/csv` | CSV import (`message` column required) | Header + row validation + partial failure report |
| `GET /api/incidents` | Paginated, filtered queue | `page`, `limit`, `urgency`, `status`, `language`, `resource`, `search` |
| `GET /api/incidents/:id` | Detail + audit history | 404 if missing |
| `PATCH /api/incidents/:id/verify` | Confirm / Edit / Reject / Request Info / Stage Plan | Updates provenance & audit log |
| `POST /api/incidents/:id/retry` | Retry failed extraction | Restores processing safely |
| `POST /api/duplicates/merge` & `/unmerge` | Reversible duplicate merge/unmerge | Enforces location-evidence invariant |
| `GET /api/map/verified` | Operator-verified mapped incidents | Strictly `locationVerified === true` |
| `GET /api/eval` | Run 24-case Trust benchmark | Exact match, Precision/Recall/F1, hallucination rate |

---

## 13. Environment Variables (`.env.example`)
- **Mandatory for Live Gemini Mode:** `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.1-flash-lite`
- **Mandatory for PostgreSQL Persistence:** `DATABASE_URL`, `DIRECT_URL` (optional in Demo Mode — falls back transparently to labeled in-memory store)
- **Optional Server Tuning:** `PORT=8787`, `RATE_LIMIT_WINDOW_MS=60000`, `RATE_LIMIT_MAX_REQUESTS=120`, `FORCE_FALLBACK_MODE=false`

## 14. Local Setup, Database Migration & Verification
```bash
npm install
cp .env.example .env            # Add GEMINI_API_KEY / DATABASE_URL if running connected mode
npm run db:generate             # Generate Prisma Client
# When DATABASE_URL points to PostgreSQL / Supabase:
npm run db:migrate              # Apply initial migration
npm run db:seed                 # Seed demo operator & prompt config versions

npm run dev                     # Start API (:8787) + Vite UI (:5173)
npm run typecheck               # Strict TypeScript check (client + server)
npm run lint                    # ESLint check
npm test                        # Vitest unit, security, API, and 24-case eval tests
npm run build                   # Production client + server build
```

## 15. Deployment Checklist
- **Vercel / Render:** Included [`vercel.json`](vercel.json) + [`api/index.ts`](api/index.ts) and [`render.yaml`](render.yaml).
- Set `GEMINI_API_KEY`, `GEMINI_MODEL`, `DATABASE_URL`, and `DIRECT_URL` in platform environment settings.
- Run `npx prisma migrate deploy` against Supabase PostgreSQL before serving traffic, then verify `/api/health` returns `ok: true` and `dbConnected: true`.

## 16. Judge Demo Walkthrough (Reproducible Sequence)
1. Open **Operations Dashboard** (`/`), inspect live counts and Demonstration Mode banner.
2. Open **Message Intake**, submit a single message or bulk mixed-language batch (or CSV with invalid/valid rows).
3. Inspect **Triage Queue**: verify the 4 separated layers (Original Facts, AI Extractions + Provenance, AI Assessments, Human Verification).
4. Inspect a Critical report with missing location to confirm urgency is preserved while location remains `Unknown (not stated)`.
5. Open **Verification Center** / **Incident Detail** as `Demo Operator`, **Confirm** or **Edit** location, and verify the **Audit Timeline** updates.
6. Check **Verified Incident Map** (Leaflet): confirm only operator-verified coordinates plot.
7. Open **Trust & Quality**, click **Run Evaluation**, and inspect Precision/Recall/F1, Unknown Preservation, and Unsupported-Claim metrics.
8. Open **Simulate Night** to step through or play the 12-wave deterministic cyclone replay.
9. Toggle **Test API Failure** in the top bar and submit a message to verify CrisisSense marks `processingStatus: "failed"` cleanly without fabricating AI fields.

## 17. Known Limitations & Future Improvements
- **Limitations:** PII masking uses regex heuristics and does not catch every informal name pattern; sector gazetteer coordinates cover the Haldia / Purba Medinipur coastal demonstration region rather than nationwide geocoding; browser voice input relies on Web Speech API support.
- **Future Improvements:** Supabase Auth with role-based operator accounts, real-time WebSocket queue sync across multi-operator desks, external certified geocoder with confidence bounding boxes, and clinician-reviewed triage rules.
