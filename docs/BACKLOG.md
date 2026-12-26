# Hakimi Universe — Deferred Backlog & v2.0 Architecture Roadmap

> Baseline: **`v1.9.9.1`** (`9864ab9`, 2026-12-27 00:18 · 272/272 automated tests passing, 14/14 visual baselines at distance 0).  
> Scope: Items uncovered during the three-track forensic audit that were intentionally deferred beyond `v1.9.9.1` because they require structural refactoring, multi-process protocol work, or belong to the `v2.0` modular lazy-load architecture.

---

## 1. Architecture-Level Performance Priority (`P1`)

### `PERF-01` (`P1-08`) — Partition Document-Wide `statusObserver` During Heavy Streaming
- **Files**: `src/skin-orbit/orbital-stage.js` (`statusObserver`, `updateStatusBarTelemetry`)
- **Problem**: `statusObserver` watches the entire `document` with `{ subtree: true, childList: true, attributes: true, attributeFilter: [..., 'class'] }`. Every syntax-highlight token or Markdown chunk mutation during streaming invalidates the entire status cache and can trigger repeated full-text reads; it also remains active during standalone standby.
- **Target Fix (`v2.0`)**:
  - Partition observations into scoped roots (conversation viewport, composer container, modal overlay).
  - Track the latest response node directly and invalidate only the corresponding cached fields.
  - Decouple shared Boost conversation signals from skin-only telemetry so standby does zero skin status work.

---

## 2. System & Sidecar Edge Risks (`P1` Architectural)

### `SYS-01` (`RISK-02`) — Crash-Recovery Transaction Journal for Hot-Update Directory Swaps
- **Files**: `daemon/updater.mjs`, `daemon/main.mjs`
- **Problem**: Forward and rollback renames now retry up to 5 times with backoff and never delete an unrestored backup, but a hard power loss or `SIGKILL` occurring between `pluginRoot -> previous` and `next -> pluginRoot` leaves no external transaction journal to auto-reconcile on next boot.
- **Target Fix**: Persist a minimal state journal outside `pluginRoot` (`prepared -> original_moved -> replacement_active -> committed`) and run idempotent reconciliation on daemon startup.

### `SYS-02` (`RISK-05`) — Dynamic Language-Server Port & CSRF Rediscovery
- **Files**: `daemon/telemetry.mjs`, `daemon/main.mjs`
- **Problem**: Language-server address and CSRF token are captured once at daemon startup. If Antigravity restarts its internal language server while the sidecar daemon survives, `/api/archived` and metadata RPC calls continue targeting the stale endpoint until host restart.
- **Target Fix**: Re-resolve language-server credentials on repeated connection-refused/auth failures and invalidate cached model metadata on host generation changes.

### `SYS-03` (`BUG-01` Part 2) — Live Sidecar Daemon Handover After Hot Update
- **Files**: `daemon/main.mjs`, `daemon/updater.mjs`
- **Problem**: Currently `/api/update/apply` honestly reports `runningVersion`, `installedVersion`, and `restartRequired: true` and surfaces the restart notice in Settings UI, because the host manages the sidecar process lifecycle.
- **Target Fix**: Investigate controlled sidecar restart / handover through the host's supported lifecycle without creating split-brain processes.

---

## 3. Deferred `P2` Edge Cases & Engineering Polish

### Daemon & Tooling
- **`BUG-08` — Incremental `transcript.jsonl` interior same-length rewrite** (`daemon/telemetry.mjs`): Head/tail 256-byte sampling assumes append-only growth; add periodic full verification or chunk fingerprints on compaction/rewrite signals.
- **`RISK-06` — Atomic staged directory swap for dev `scripts/build-and-install.mjs`**: Unify dev build installation with staged directory swap and add `finally` cleanup for `atomicWrite()` temp files.
- **`RISK-07` — Include `meta.json` mtime/size in daemon bundle cache key** (`daemon/main.mjs`): Prevent stale metadata if `meta.json` updates independently of CSS/JS timestamps.
- **`RISK-08` — Explicit handshake state for persistent CDP binding watcher** (`daemon/main.mjs`): Verify `Runtime.enable` and `Runtime.addBinding` command acknowledgments and add a `CONNECTING` stall timeout with bounded reconnect backoff.
- **`RISK-09` — Bounded Windows retry on `scripts/uninstall.mjs` removal**: Keep the explicit disabled registration until recursive folder removal succeeds with bounded retries.

### Hakimi Orbit Skin & Performance
- **`P2-07` — Node-reference identity checks for standby observers** (`src/skin-orbit/orbital-stage.js`): Compare actual DOM node references rather than boolean presence bits when React swaps `<main>` or sidebar with same-shape elements.
- **`P2-08` — Eager Settings & preview engine construction** (`src/skin-orbit/orbital-stage.js`): Defer Settings DOM, archive controls, and 3D preview globe until first open (see Section 4).
- **`P2-09` — Skip ASCII frame rasterization & cache in Canvas terminal mode** (`src/skin-orbit/orbital-stage.js`, `src/skin-orbit/orbital-art.mjs`): Decouple scene timeline scheduling from ASCII glyph rasterization to avoid retaining up to ~1.16 MB of unused ASCII snapshots.
- **`P2-10` — Avoid full `innerHTML` rebuilds in `F8` diagnostics panel** (`src/skin-orbit/orbital-stage.js`): Update value cells in place while the diagnostics overlay is open.
- **`P2-11` — Virtualized history guard on cold session resume** (`src/skin-orbit/orbital-stage.js`): Avoid clearing saved `lastSession` solely because the target row is outside the currently rendered virtualized window.
- **Layout Read/Write Separation** (`src/skin-orbit/orbital-stage.js:5026-6283`): Separate host DOM measurements (READ phase) from overlay style/rect writes (WRITE phase) inside a dedicated `layout/` subsystem.

### Hakimi Boost Modules
- **`T3-10` — Command Deck canceled-paste confirmation** (`src/features/command-deck.js`): Distinguish rich editors that accept canceled `paste` events from editors that reject paste without modifying content.
- **`T3-11` — Command Deck concurrent multi-window snippet serialization** (`src/features/command-deck.js`): Guard simultaneous read-modify-write snippet updates with Web Locks where available and refresh open palettes on `storage` events.
- **`T3-14` — Chronicle `409` conflict event-journal replay** (`src/features/chronicle.js`): Replay unsaved local activity events over the latest server revision instead of dropping them on concurrent save conflict.
- **`T3-18` — Hidden-window MutationObserver catch-up flush** (`src/features/shared.js`): Record a pending dirty flag when mutations arrive while `document.hidden === true` and flush once on `visibilitychange`.

---

## 4. `v2.0` Modular Split & Lazy-Load Blueprint

Target: Break monolithic `src/skin-orbit/orbital-stage.js` (`~442 KB`) into focused subsystems (`lifecycle/`, `host/`, `layout/`, `hero/`, `terminal/`, `telemetry/`, `lazy/`) and serve non-critical chunks on demand through the authenticated local sidecar without adding runtime dependencies or modifying `app.asar`.

| Lazy Chunk | Deferred JS | Deferred / Deduplicated CSS | Projected Initial Payload Saved |
| :--- | :---: | :---: | :---: |
| 1. Settings UI + Archive Controls + 3D Globe | `~77.9 KB` | `~39.1 KB` (incl. duplicated standby CSS literal & glass) | **`~117.0 KB`** |
| 2. `F8` Diagnostics View (keeping snapshot API sync) | `~3.7 KB` | `~2.1 KB` | **`~5.7 KB`** |
| 3. One-Shot Cold Boot Intro (unload CSS after 4.2s) | `~20.0 KB` | `~21.4 KB` | **`~41.5 KB`** |
| **Total Projected Initial Savings** | **`~101.6 KB`** | **`~62.6 KB`** | **`~164.2 KB`** |

> **Pre-Split Guardrails**:
> - Keep automatic update scheduling decoupled from lazy Settings DOM so background update checks still run before Settings is opened.
> - Migrate shared `.orb-sv-btn-sm` out of `boot-intro.css` into Settings CSS before making boot CSS unloadable.
> - Keep Hero error-jitter and Safe Mode rules out of lazy `diagnostics.css`.
