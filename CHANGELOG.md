# Changelog / 更新日志

All notable changes to **Hakimi Universe** are documented in this file.  
Version format follows [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`
- **PATCH (`1.0.x`)**: User-facing bug fixes, UI alignment/layering hotfixes, compatibility or security patches.
- **MINOR (`1.x.0`)**: New feature modules, new model/element themes, or major UX upgrades.
- **MAJOR (`x.0.0`)**: Breaking config/architecture changes or major Antigravity host generation rewrites.

---

## v1.2.0 — Single-Screen Model Picker, Layering Hardening & 4.2s 5-Act Boot Intro (2026-12-11 20:35)

### Added / 新增功能
- Redesigned Codex Model Picker into a unified 316px single-screen dual-tab interface (Gemini / Other Models GPU tab glider, persistent bottom reasoning effort pill slider, quick Bolt/Reset buttons, WebAudio tactile tick, and inline Orchestrator sub-model pills without search box or usage clutter).
- Upgraded Boot Ignition Intro to a 4.2s 5-act ceremonial GPU sequence (deep-space calibration reticle prelude, CRT beam ignition, gyroscopic orbital unfold, golden-violet lock-in supernova hold with ORBITAL READY status, expanding iris ring dissolve exit, and zero-dependency WebAudio orbital ignition chord).

### Fixed / 问题修复
- Resolved Model Picker black-box coexistence conflict with antigravity-community-kit (removed data-agy-mp-capturing flag, switched model lists to role=radiogroup, added opacity shield) and fixed Orchestrator sub-model capture race on 0ms optimistic open.
- Fixed secondary-page bleed-through by scoping transparent shell styling to div.agy-shell.bg-background so sticky headers and panels stay opaque, excluded Hero ASCII terminal panes from chat pre card styling, and guarded Hero/SettingsView so clicking the bottom-left Account Switcher or native modals floats cleanly above Hakimi Universe without dismissing it.

### Engineering & Tests / 测试加固
- Added Secondary Page Overlap Guard and updated Boot Ignition Intro & Single-Screen Model Picker behavioral tests across all 3 suites (27/27 tests passing).

---

## v1.1.0 — CRT Orbital Boot Intro & Clean Bottom Edge (2026-12-10 23:43)

### Added / 新增功能
- Pure-GPU ~2.1s CRT Orbital Boot Intro (Scheme A) on cold start with 3D perspective starfield grid, counter-rotating gyroscopic telemetry rings, self-drawing purple-gold four-point star emblem, chromatic title micro-glitch, laser sweep, terminal self-check lines, progress rail, instant click/Esc skip, and Settings toggle + Live Preview button.

### Improved / 优化与加固
- Added 350ms cold-start burst polling (15s window) in universe-daemon for up to 7x faster initial injection, paired with a smart workspace-hydration gate (max 3.6s cap) to smoothly mask Antigravity's native startup skeleton.
- Turning off the bottom Status Bar now completely hides the entire bottom strip and removes the redundant bottom-left floating FAB (reclaiming bottom sidebar padding down to 8px), since the left sidebar already provides the dedicated Hakimi Universe entry.

### Engineering & Tests / 测试加固
- Added Boot Ignition Intro mount/preview/zero-residue teardown red-line test in tests/orbital-redlines.test.mjs (26/26 tests passing).

---

## v1.0.3 — Compact Topbar & Brand Card Alignment Hotfix (2026-12-09 22:10)

### Fixed / 问题修复
- Honored measured compact/frameless toolbar heights (>= 32px) in measureTopToolbarBottom() instead of forcing a 74px floor when Antigravity's top menu bar is hidden, eliminating the 34px void above / hakimi.nav.
- Computed --orb-brand-gap dynamically from Brand Card bottom to the New Conversation container top (+10px clearance) so the Brand Card never overlaps + New Conversation in any window mode.

### Engineering & Tests / 测试加固
- Added Compact/Frameless Topbar Guard regression test in tests/orbital-redlines.test.mjs (25/25 tests passing).

---

## v1.0.2 — Scroll & Streaming Performance Hotfix (2026-12-09 22:02)

### Fixed / 问题修复
- Eliminated per-frame forced synchronous reflow storm in shared MutationObserver (cached textContent pre-check in codex-quote, O(1) connected fast-path in stats-bar, guarded CSS variable writes in model-picker, and transient self-mutation filtering in shared.js).

### Improved / 优化与加固
- Promoted #agy-orbital-frame-overlay to an isolated GPU compositor layer (translateZ(0)) and removed duplicate large CRT box-shadow overdraw from scrolling sidebar and main containers.

### Engineering & Tests / 测试加固
- Added Scroll & Streaming Reflow Guard regression test in tests/orbital-redlines.test.mjs (24/24 tests passing).

---

## v1.0.1 — Topbar Layering Hotfix (2026-12-09 21:18)

### Fixed / 问题修复
- **Topbar Dropdown Overlap (`Antigravity` / `工作区` / `视图` / `窗口`)**: Removed the low `z-index: 30` stacking-context trap on `[data-testid="title-menu-bar"]` in `src/skin-orbit/frame.css` (`z-index: auto`), allowing native `z-[8000]` topbar dropdown menus to render cleanly above both the `z-50` navigation toolbar (`← → 🔍`) and the `z-65` `/ hakimi.nav` Orbital frame overlay.

### Engineering & Tests / 测试加固
- Added `Topbar Dropdown Stacking Guard` red-line regression test in `tests/orbital-redlines.test.mjs` (**22/22 tests passing**).
- Established formal patch-note changelog (`CHANGELOG.md`) and SemVer release cadence.

---

## v1.0.0 — Initial Public Release & Audit Hardening (2026-12-09 20:35)

### Added / 新增功能
- **Hakimi Orbit Skin**: Zero-ASAR orbital TUI theme with four elemental palettes (Pyro / Hydro / Electro / Dendro), adaptive hero stage, frame overlays, status bar, and optional CRT FX.
- **Liquid Glass (Beta)**: Opt-in zero-dependency Chromium SVG `feDisplacementMap` refraction and RGB chromatic dispersion across sliders, pills, tabs, switches, and palette transitions (default OFF, zero idle RAF overhead).
- **Hakimi Boost (5 Toggleable Modules)**:
  - Codex Two-Pane Model Picker with per-model effort memory and Orchestrator sub-model routing
  - Inline Multi-Annotation Comments
  - Image Lightbox Layout Avoidance
  - Chat File Local Explorer Context Menu
  - Composer Context & Quota Telemetry Bar

### Improved & Hardened / 加固与优化
- **License & Attribution**: Unified **PolyForm Noncommercial License 1.0.0** across `LICENSE`, `package.json`, `plugin.json`, `README.md`, and root `NOTICE.md`.
- **Automated Quality Gate**: Added 6 Orbital Red-Line tests, steady-state zero-reflow performance baseline, Canary host-anchor probe, `catchCounts` observability checks, and GitHub Actions CI (`.github/workflows/ci.yml`).
- **Security & Portability**: Upgraded local HTTP bridge token verification to `crypto.timingSafeEqual`; sanitized personal paths; added Windows UTF-8 BOM tolerance and fresh `config.json` auto-initialization; untracked ~50 MB master PNGs while keeping lightweight WebP sprites.
