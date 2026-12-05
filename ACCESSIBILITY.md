# Accessibility & UX Manifest — CrisisSense AI Emergency Triage Command Center

## 1. Structural Semantics & Keyboard Navigation
- **Skip Navigation Landmark (`src/client/components/SkipToContent.tsx`)**: Renders `<a href="#main-content" className="sr-only focus:not-sr-only ...">Skip to main content</a>` targeting `#main-content` inside `CommandShell.tsx`.
- **Semantic Landmarks**: Uses semantic `<header>`, `<nav aria-label="Primary command navigation">`, `<aside>`, `<main id="main-content">`, `<footer>`, `<article>`, and `<fieldset aria-label="Interface language">`.
- **Keyboard Operability**:
  - Verified in `tests/frontend/components.test.tsx`: modal `EditIncidentModal` listens for `Escape` key dismissal (`role="dialog" aria-modal="true" aria-labelledby="edit-incident-title"`).
  - Visible focus outlines (`:focus-visible`) and reduced-motion media rules (`@media (prefers-reduced-motion: reduce)`) defined in `src/client/index.css`.

## 2. Screen Reader & Live Region Readiness
- **Dynamic Status Announcements (`aria-live="polite"`)**:
  - AI mode status badge in `CommandHeader.tsx` uses `aria-live="polite"`.
  - Operational disclaimer banner (`role="status"`) and intake submission outcome notices (`role="status" aria-live="polite"`) announce updates non-intrusively.
- **Toggle & Drawer State**:
  - Mobile drawer button exposes `aria-expanded={mobileMenuOpen}` and `aria-label="Toggle navigation drawer"`.
  - API Failure simulation button, Demo Rule toggle button, and Web Speech voice dictation button expose `aria-pressed`.
- **Accessible Form & Control Labels**: Every search input, status/language/resource/sort `<select>`, textarea, and edit modal input is explicitly paired via `aria-label` or `<label htmlFor="...">` and verified via React Testing Library (`getByLabelText`, `getByRole`) in `tests/frontend/components.test.tsx`.

## 3. Color Contrast & Multilingual Support (WCAG 2.1 AA Targets)
- **Dark Command Surface Palette (`#0B1020` canvas / `#151F33` card)**:
  - Primary body text `#F4F7FC` on `#151F33` (`~14.2:1` luminance contrast, exceeding 4.5:1 AA and 7:1 AAA).
  - Secondary metadata text `#A7B4C8` on `#151F33` (`~7.1:1` contrast, exceeding 4.5:1 AA).
  - High-contrast action buttons (`#0B1020` text on `#38BDF8` sky primary button `~9.1:1`; `#0B1020` text on `#34D399` emerald confirm button `~9.6:1`).
- **Multilingual UI (`src/shared/i18n/`)**: Full localization across English (`en`), Hindi (`hi`), and Bengali (`bn`) dictionaries, synchronizing `document.documentElement.lang = locale`.
