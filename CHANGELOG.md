# Changelog / 更新日志

All notable changes to **Hakimi Universe** are documented in this file.  
Version format follows [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`
- **PATCH (`1.0.x`)**: User-facing bug fixes, UI alignment/layering hotfixes, compatibility or security patches.
- **MINOR (`1.x.0`)**: New feature modules, new model/element themes, or major UX upgrades.
- **MAJOR (`x.0.0`)**: Breaking config/architecture changes or major Antigravity host generation rewrites.

---

## v1.2.0 — 单屏双 Tab 模型选择器、二级页面防穿底与 4.2s 五幕星轨开机演出 / Single-Screen Model Picker, Layering Hardening & 4.2s 5-Act Boot Intro (2026-12-11 20:35)

### Added / 新增功能
- **单屏双 Tab 模型选择器**：重构 Codex 分类模型选择器为 `316px` 单屏双 Tab 一体化面板（`Gemini` / `其他模型` GPU 滑块 Tab + 底部常驻药丸思考强度滑条 + 闪电降档 / 重置快捷按钮 + 零依赖 WebAudio 触感滴答音效 + 内联 `Orchestrator` 子模型胶囊，移除冗余搜索框与用量按钮）。
- **4.2s 五幕星轨开机点火演出**：在保留原版锐利 CRT 激光与双层陀螺星轨骨架的基础上，升级为约 4.2s 五幕仪式感演出（深空准星校准序幕 → CRT 激光通电与陀螺展开 → 错峰自检与能量条蓄满 → 紫金超新星脉冲与 `ORBITAL READY` 锁死定格 → 扩环消散退场），附带零依赖 WebAudio 轨道合成器配乐，点击或按 `Esc` 立即平滑静音秒跳。

### Fixed / 问题修复
- **多插件共存黑块与子模型探测修复**：移除 `data-agy-mp-capturing` 标记、将模型列表角色改为 `role="radiogroup"` 并添加不透明护盾，彻底解决与 `antigravity-community-kit` 共存时的弹窗黑块冲突；同时修复 0ms 乐观秒开下 `Orchestrator` 子模型停留在同步中的竞态问题。
- **二级页面穿底与账号切换器误退修复**：将透明背景样式精确收敛至 `div.agy-shell.bg-background`，确保插件/设置等二级页面的吸顶栏（`sticky top-0`）与堆叠面板保持实底不穿底；将 Hero ASCII 终端窗格排除出聊天 `<pre>` 卡片样式；收紧 `Hakimi Universe` 设置页关闭条件，点击左下角账号切换器、设置弹窗或顶栏菜单时直接悬浮在顶层而不再退出当前设置页。

### Engineering & Tests / 测试加固
- 新增 `Secondary Page Overlap Guard` 红线护栏测试，并同步更新单屏模型选择器与五幕开机点火动画行为测试（全量 27 / 27 项测试通过）。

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
