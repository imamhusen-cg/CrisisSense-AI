# Problem Statement Alignment & Domain Mathematics — CrisisSense

## 1. 12-Point Problem Statement Traceability Matrix

| # | Requirement | Implemented Module(s) | Verification Proof |
| :-: | :--- | :--- | :--- |
| 1 | Multilingual extraction (English, Hindi, Romanized Hindi, Bengali, Romanized Bengali, mixed + emojis) | `src/server/prompts/extractor.ts`, `src/server/services/rulePatterns.ts`, `src/server/services/ruleDictionaries.ts`, `src/server/services/ruleExtractor.ts` | `tests/domainMatrix.test.ts` (24 eval + 12 wave cases) & `tests/evalSuite.test.ts` (`exactMatch.urgencyPct=100%`, `locationPct=100%`) |
| 2 | Strict schema validation (`language`, nullable `location`, nullable `peopleCount`, `injuries`, `resourcesNeeded`, `urgency`, `certaintyBand`, `reason`) | `src/shared/schemas.ts`, `src/server/services/geminiSchemas.ts`, `src/server/utils/validationSchemas.ts` | `tests/pipeline.test.ts` & `tests/backend-contract/pipeline.contract.test.ts` |
| 3 | Zero hallucination (`unknown` stays `null`, never `0` or invented) | `src/server/services/auditorService.ts`, `src/server/services/pipelineFinalize.ts` | `evalService.ts` (`unknownValuePreservationPct=100%`, `unsupportedClaimRatePct=0%`) |
| 4 | Priority queue (`Critical`/`High`/`Medium`/`Low`) with explicit reason & tie-breakers | `src/server/services/prioritizerService.ts`, `src/server/utils/severityMath.ts`, `src/client/components/TriageQueue.tsx` | `tests/backend-contract/pipeline.contract.test.ts` & `tests/frontend/components.test.tsx` |
| 5 | Flag low-confidence, unclear, or suspicious reports as `needs_human_verification` with Confirm/Edit/Reject/Info | `src/server/services/verificationService.ts`, `src/client/components/IncidentCard.tsx`, `VerificationCenter.tsx`, `EditIncidentModal.tsx` | `verificationFlagging.recallPct=100%`, `verificationService` + HTTP `PATCH` tests |
| 6 | Modular 5-agent pipeline with versioned prompts (`Extractor -> Prioritizer -> Deduper -> Planner -> Auditor`) | `src/server/prompts/*.ts`, `src/server/services/triagePipelineService.ts`, `pipelineStages.ts`, `pipelineFinalize.ts` | `GET /api/prompts`, 5-stage `agentTrace` stored per incident |
| 7 | Conservative duplicate merging (never merges without location evidence or on conflicts; reversible unmerge) | `src/server/services/deduperService.ts`, `src/server/repositories/duplicateRepository.ts`, `src/server/services/unmergeService.ts` | `tests/pipeline.test.ts`, `dedupeNoLocationCompliancePct=100%` |
| 8 | Advisory-only resource & team staging (never auto-dispatches) | `src/server/services/plannerService.ts`, `src/client/components/ResourcePlanningView.tsx` | `domainMatrix.test.ts` & HTTP `stage_plan` test (`operatorStaged=true`, advisory disclaimer) |
| 9 | Honest AI API failure fallback (no silent hallucinated defaults, operator recovery retry) | `src/server/services/failedIncidentBuilder.ts`, `src/server/services/pipelineContracts.ts`, `verify/retry` endpoints | `tests/pipeline.test.ts`, `failover.contract.test.ts`, Playwright Test 3 |
| 10 | Live dashboard, "Simulate Night" replay, labelled Trust panel, Hi/Bn UI, voice dictation | `OperationsDashboard.tsx`, `SimulateNightView.tsx`, `TrustQualityPanel.tsx`, `src/shared/i18n/`, `useVoiceDictation.ts` | Playwright Tests 2 & 3, `components.test.tsx` |
| 11 | Map plotting ONLY operator-verified locations | `src/server/repositories/gazetteerRepository.ts`, `src/client/components/VerifiedMapView.tsx`, `GET /api/map/verified` | `tests/pipeline.test.ts`, `failover.contract.test.ts`, Playwright Test 1 |
| 12 | Security & Non-negotiables (server-only env keys, PII masking, XSS/injection defense, tests, prototype warning) | `src/server/utils/piiMasker.ts`, `sanitizer.ts`, `rateLimiter.ts`, `src/client/components/CommandShell.tsx`, `SECURITY.md` | `SECURITY.md`, `SECRET_SCAN_HITS=0`, 116/116 automated tests passing |

## 2. Calibrated Mathematical Priority Formulation (`src/server/utils/severityMath.ts`)
Rather than brittle static weights, `computeCalibratedPriorityScore()` computes an integer score clamped to `[0, 100]` using bounded nonlinear curves:
- **Tier baseline (`B`)**: `Critical = 86`, `High = 68`, `Medium = 44`, `Low = 16` (`isPrankOnly = 18`).
- **Logarithmic crowd-risk escalation**: `delta_N = 0` for `N = null` or `N <= 0`; otherwise `min(8, round(3.2 * ln(1 + N)))`.
- **Diminishing-returns corroboration scaling**: `delta_C = 0` for `C <= 1`; otherwise `min(6, round(2.5 * ln(C)))`.
- **Trauma & anti-starvation age terms**: `delta_I = injuryCount > 0 ? min(6, 3 + injuryCount) : 0`, `delta_T = min(5, floor(ageMinutes / 15))`.
