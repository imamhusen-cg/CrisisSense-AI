# Security Manifest — CrisisSense AI Emergency Triage Command Center

## 1. Threat Model
CrisisSense processes hostile, noisy, and untrusted citizen distress texts from SMS, WhatsApp, Helpline, and web channels under disaster conditions. Key threats mitigated by design:
1. **Prompt Injection & Delimiter Spoofing**: Malicious inputs attempting to override urgency tiers, forge locations, bypass human verification, or exfiltrate system instructions.
2. **Stored / Reflected Cross-Site Scripting (XSS)**: `<script>`, `onerror=`, `javascript:`, or HTML attributes injected inside citizen reports rendered in triage cards, tables, or map popups.
3. **PII Exposure**: Citizen mobile numbers (`+91` / 10-digit), Aadhaar IDs, emails, and self-introduced personal names stored or displayed in operator views.
4. **Credential / API Key Leakage**: Gemini API keys (`AIza...`, `AQ....`), Bearer tokens, or PostgreSQL connection URLs entering client bundles or server error logs.
5. **Denial of Service / Burst Flooding**: Rapid abusive submissions overwhelming LLM quotas or in-memory state.
6. **Unauthorized Operator / Database Row Mutation**: Multi-tenant / row-level access across operator audits and verification decisions.

## 2. Implemented Defenses & File References
- **Client & Server Input Sanitization**:
  - `src/client/utils/clientCache.ts` (`sanitizeDisplayText`): Strips all HTML tags and attributes via **DOMPurify** (`{ ALLOWED_TAGS: [], ALLOWED_ATTR: [] }`) before DOM text rendering.
  - `src/server/utils/sanitizer.ts` (`sanitizeCitizenInput`): Strips `<script>`, inline event handlers, control chars, detects prompt-injection directives (`instruction_override`, `priority_tampering`, `system_prompt_exfiltration`), and wraps untrusted text inside per-request cryptographic nonce boundaries (`<CITIZEN_REPORT_DATA nonce="...">`).
- **Automated Secret & PII Redaction**:
  - `src/server/utils/piiMasker.ts`: `maskPii` redacts phone numbers, emails, Aadhaar numbers, and self-introduced names while preserving disaster landmarks; `redactSecretsForLog` strips API keys (`AIza...`, `AQ....`), Bearer tokens, and PostgreSQL credentials from any error logs.
  - `dotenv` loads `GEMINI_API_KEY` and `DATABASE_URL` strictly server-side (`process.env`); `SECRET_SCAN_HITS=0` verified across `src/`, `dist/`, and `dist-server/`.
- **Dual IP Burst + Memory-Bounded Sliding Window Rate Limiter**:
  - `src/server/utils/rateLimiter.ts`: Enforces token-bucket burst throttling (`burstCapacity`, `burstRefillPerSec`) + sliding window limit (`windowMs`, `maxRequests`) with bounded IP map (`maxTrackedIps`), emitting HTTP `429` with `Retry-After` headers.
- **Database Row-Level Security (RLS) & Strict HTTP Security Headers**:
  - `prisma/rls.sql`: Supabase PostgreSQL RLS policies scoping `Operator`, `VerificationDecision`, and `AuditEvent` rows to `auth.uid()` and service-role writes.
  - `src/server/index.ts`: Disables `X-Powered-By`, enforces strict `Content-Security-Policy` (`default-src 'self'; img-src 'self' data: https://server.arcgisonline.com https://*.tile.openstreetmap.fr https://*.tile.openstreetmap.org; object-src 'none'; frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and structured 400 JSON errors without stack traces.
