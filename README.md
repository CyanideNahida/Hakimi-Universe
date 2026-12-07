# Hakimi Universe

> **Single Source of Truth**: This repository is the canonical source repository for both the **Hakimi Orbit** visual skin and all five **Hakimi Boost** interactive feature modules.

## Architecture

Zero-ASAR, zero-external-dependency Node ESM plugin installed to `~/.gemini/config/plugins/hakimi-universe/`.

- **`daemon/`** — Single unified sidecar (`node main.mjs`):
  - CDP idempotent injector + `Runtime.addBinding` state persistence (`~/.gemini/antigravity/hakimi-universe/state.json`)
  - Local HTTP microservice (`/health`, `/settings`, `/stats`, `/api/local-open`)
- **`src/skin-orbit/`** — Full **Hakimi Orbit** skin (4 element palettes, CRT FX, Hero Stage, Standby mode, 0ms-flash composer borders)
- **`src/features/`** — 5 isolated, independently toggleable **Hakimi Boost** feature modules with circuit-breaker guards:
  1. `model-picker.js` — Codex categorized model picker + pill effort slider + 3-level Orchestrator
  2. `codex-quote.js` — Codex multi-annotation quotes + floating cards + sent-bubble collapse
  3. `media-modal-fix.js` — Image preview close/action bar Windows titlebar avoidance
  4. `file-ctx.js` — Right-click local file & brain artifact Explorer / Open-With menu
  5. `stats-bar.js` — Compact conversation context telemetry bar below the input box

## Commands

```powershell
# Build bundles and install/sync to ~/.gemini/config/plugins/hakimi-universe
node scripts/build-and-install.mjs

# Run automated regression tests
node --test tests/regression.test.mjs

# Inspect live mounted state in running Antigravity window over CDP
node scripts/verify-live.mjs
```
