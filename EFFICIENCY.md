# Efficiency & Performance Manifest — CrisisSense AI Emergency Triage Command Center

## 1. Multi-Tier Caching Architecture (SWR Pattern)
- **Server-Side Bounded LRU + SWR Cache (`src/server/utils/lruCache.ts`)**:
  - `IncidentRepository.queryCache` and `evalCache` retain filtered queue results and evaluation snapshots in bounded LRU maps (`maxEntries`, `staleTtlMs`, `hardTtlMs`) with deterministic eviction and zero unbounded memory growth.
- **Client-Side 0 ms `localStorage` SWR Hydration (`src/client/utils/clientCache.ts`)**:
  - `readCachedIncidents()` hydrates the initial React state in ~0 ms from `crisissense:swr:incidents:v2` on startup, while background `fetch("/api/incidents")` refreshes live server state and persists synced snapshots via `writeCachedIncidents()`.

## 2. Production Bundle Isolation & Code Splitting
Measured via `npm run build` (`vite v7.3.8` + `tsc -p tsconfig.server.json`):
- **Main Entry Chunk (`dist/assets/index-*.js`)**: **30.17 kB raw / 9.51 kB gzip** (well below the `< 25 kB` gzip entry budget).
- **CSS Entry (`dist/assets/index-*.css`)**: `22.10 kB` raw / `5.35 kB` gzip.
- **Vendor Rollup Chunks (`vite.config.ts`)**:
  - `vendor-react`: `222.27 kB` raw / `69.20 kB` gzip (`react`, `react-dom`, `scheduler`)
  - `vendor-security`: `31.67 kB` raw / `12.21 kB` gzip (`dompurify`)
  - `vendor-icons`: `12.50 kB` raw / `4.47 kB` gzip (`lucide-react`)
  - `vendor-forms`: `106.66 kB` raw / `32.72 kB` gzip (`react-hook-form`, `@hookform/resolvers`, `zod`)
  - `vendor-map`: `149.51 kB` raw / `43.30 kB` gzip (`leaflet` + Leaflet CSS loaded lazily inside `VerifiedMapView`)
  - `vendor-charts`: `340.09 kB` raw / `102.11 kB` gzip (`recharts`, loaded lazily inside `OperationsDashboard`)
- **Lazy-Loaded UI Route & Modal Chunks (`src/client/routes/lazyViews.ts`)**:
  - `ResourcePlanningView`: `1.36 kB` gzip | `SimulateNightView`: `1.37 kB` gzip | `SettingsHealthView`: `1.39 kB` gzip
  - `IncidentDetailPanel`: `1.79 kB` gzip | `EditIncidentModal`: `1.82 kB` gzip | `VerifiedMapView`: `2.18 kB` gzip
  - `TrustQualityPanel`: `2.29 kB` gzip | `VerificationCenter`: `2.32 kB` gzip | `OperationsDashboard`: `2.65 kB` gzip
  - `TriageQueue`: `3.63 kB` gzip | `MessageIntake`: `4.28 kB` gzip

## 3. Build & Pipeline Timing
- **Vite Production Client Build (`npm run build:client`)**: **6.60s** (cold build measured in verification run: `4.45s` earlier, `6.60s` final verification pass).
- **Full Client + Server TypeScript Build (`npm run build`)**: **11.96s**.
- **Rule-Engine Evaluation Median Per-Case Latency (`runTrustEvaluation`)**: **1 ms** (`crisissense-eval-v2.0`, 24 multilingual cases).
