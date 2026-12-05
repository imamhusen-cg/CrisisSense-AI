# Judge-Ready UI Blueprint

Design for **clarity in 5 seconds** and **zero AI-slop aesthetics**.

---

## 1. Layout Skeleton

```text
+-----------------------------------------------------------------------+
| [Logo/App Name]   [Domain Tagline]        [Mode: Live | Demo] [Trace] |
+-----------------------------------------------------------------------+
|  1-Click Judge Scenarios:                                             |
|  [ Scenario 1: Happy Path ] [ Scenario 2: Complex ] [ Scenario 3: Edge ]
+-----------------------------------------------------------------------+
|  INPUT / CONSTRAINTS (35%)     |  PRIMARY ACTIONABLE OUTPUT (65%)     |
|  - Structured fields + prompt  |  - Domain-native visualization/cards |
|  - Clear constraint chips      |  - Constraint pass/fail badges       |
|  - Primary CTA button          |  - Export / Apply / Compare actions  |
+-----------------------------------------------------------------------+
|  Collapsible Drawer: AI Pipeline Trace (Stage, Mode, Latency, Checks) |
+-----------------------------------------------------------------------+
```

---

## 2. Anti-Slop Quality Bar
- **Color:** Pick 1 intentional domain palette (e.g., warm slate + deep teal/amber for travel/operations; crisp off-white + ink + forest green for civic/health). Avoid purple/indigo glow gradients and dark-neon filler.
- **Typography:** Clear hierarchy (page title, section headers, readable 14–16px body, tabular numbers for costs/latencies/scores).
- **Honesty in UI:**
  - Never display static hardcoded numbers as "Live Metrics".
  - Clearly label whether a run used `Live AI` or `Cached Demo Mode`.
- **Feedback States:** Show deterministic progress steps (`1. Extracting constraints -> 2. Generating plan -> 3. Verifying rules`) during execution so judges see real engineering instead of an indefinite spinner.
