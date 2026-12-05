# Testing & Robustness Manifest — CrisisSense AI Emergency Triage Command Center

## 1. Dual Testing Pipelines Summary
CrisisSense runs **116 automated test cases** across three independent test engines with **100% pass rate (0 failed, 0 skipped)**:

| Runner | Scope | Files | Passing Cases | Command |
| :--- | :--- | :---: | :---: | :--- |
| **Vitest (`node` + `jsdom`)** | Security, 5-agent pipeline, HTTP API, 24+12 domain matrix, React/WCAG UI | 6 | **64** | `npm test` |
| **Node Native `node:test`** | Utils, rate limiter, math curves, CSV/PII, agent contracts, HTTP failover/429/400/404 | 3 | **49** | `npm run test:backend` |
| **Playwright Chromium E2E** | End-to-end UI flows: intake, verification gate, verified map, Trust eval, Simulate Night, failure mode | 1 | **3** | `npx playwright test --reporter=list` |
| **Total Verified** | All automated checks | **10** | **116** | All commands exited `0` |

## 2. Failover, Offline & Security Verification Matrix
- **AI API Failure / 503 Outage**: Tested via both mocked `callGeminiStructured` rejection (`tests/pipeline.test.ts`) and live `simulateApiFailure=true` HTTP route (`tests/api.test.ts`, `tests/backend-contract/failover.contract.test.ts`, Playwright Test 3). Verifies raw message is preserved in `manual_review_pending` / `failed` state with zero fabricated extractions (`location: null`, `peopleCount: null`) and recovers cleanly via `POST /api/incidents/:id/retry`.
- **Dual Rate Limiting Under Burst Traffic**: `tests/backend-contract/utils.contract.test.ts` and `failover.contract.test.ts` assert HTTP `429` + `Retry-After` responses on both burst-bucket exhaustion and sliding-window exhaustion.
- **Malformed Input / Missing Entity Handling**: Asserts `400 Bad Request` on invalid payloads and malformed JSON (zero stack trace leakage) and `404 Not Found` on missing incident verification/retry requests.
- **Frontend Offline Cache & XSS Resilience**: `tests/frontend/components.test.tsx` tests corrupt/missing `localStorage` fallback to `[]`, DOMPurify HTML/script stripping, missing Web Speech API graceful fallback notice, keyboard Escape modal dismissal, and all Hindi/Bengali/English UI dictionaries.

## 3. Exact Reproduction Commands
```bash
npm test                                  # Runs 64 Vitest unit, domain-matrix, API & jsdom frontend tests
npm run test:backend                      # Runs 49 Node native node:test backend & failover contract tests
npx playwright test --reporter=list       # Runs 3 live Chromium E2E tests against dist-server production build
npm run typecheck && npm run lint         # Strict TypeScript (client + server) & ESLint verification
npx biome check src tests                 # Biome formatting and static analysis verification
```
