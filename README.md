<div align="center">

<img src="assets/logo.svg" width="88" height="88" alt="Hakimi Universe Logo" />

# Hakimi Universe

**哈基米宇宙 — Antigravity 一站式零侵入星轨皮肤与实用增强插件**  
**All-in-One Zero-ASAR Orbital Skin (`Hakimi Orbit`) & Interactive Utility Suite (`Hakimi Boost`) for Antigravity Desktop**

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)
[![Zero ASAR](https://img.shields.io/badge/Zero--ASAR-CDP%20Sidecar-7c6cff)](#architecture--架构原理)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0%20Runtime-10b981)](#requirements--环境要求)
[![Tests](https://img.shields.io/badge/Tests-11%20Passing-22c55e)](#development--开发与调试)

[中文说明](#中文说明) · [English Overview](#english-overview) · [Architecture](#architecture--架构原理) · [Quick Start](#quick-start--快速开始)

</div>

---

## 中文说明

**Hakimi Universe（哈基米宇宙）** 是一个专为 **Antigravity Desktop（Windows 优先）** 打造的统一本地插件，采用 **零改 `app.asar`、零第三方运行依赖** 的 Node ESM Sidecar + CDP 热注入架构。即使官方客户端更新覆盖 `app.asar`，插件也能无损持续生效。

它将两大核心系统整合在同一个设置中枢与单一后台守护进程内：

### 1. 皮肤系统 — `Hakimi Orbit`（星轨终端视觉）
- **四套元素色板**：
  - `[Ne]` 霓虹紫（紫金异瞳）
  - `[Ar]` 氩光青（蓝紫冰青）
  - `[H]` 星白冰（星白电青）
  - `[C]` 暗金星炭（熔琥珀金）
- **零闪烁输入框与 CRT 视觉**：极简低饱和星轨边框、增强 CRT 辉光与可选静态扫描线/暗角（严格保证正文零模糊）。
- **Hero Stage 与待机舞台**：支持角色立绘、特写头像与串门访客卡片，内置独立总开关——关闭皮肤可无损还原官方原界面，同时保留 `Hakimi Boost` 功能继续运行。
- **底部星轨状态栏**：实时联动对话轮次（`TURN`）、模式标识与时钟。
- **零改代码热替换素材**：将自定义 WebP/PNG 放入 `assets/sprites/`、`assets/avatars/` 或 `assets/guests/` 后重新构建即可生效。

### 2. 功能增强 — `Hakimi Boost`（五大独立可开关模块）
所有模块通过共享事件总线挂载，具备独立开关与熔断隔离（单个模块异常不会影响宿主或其它模块）：

| 模块 | 设置键 | 核心能力 |
| :--- | :--- | :--- |
| **Codex 分类模型选择器** | `featModelPicker` | Gemini / 其他模型双栏分类、分模型思考强度记忆（本地 + 磁盘双持久化）、药丸思考强度滑条、Orchestrator 三级子模型联动、Base UI 零闪烁隐身捕获与异常自动回退原生菜单 |
| **Codex 划词多条批注** | `featCodexQuote` | 正文划词快速添加可选评论，自动收纳为输入框上方胶囊与悬浮多行批注卡片，发送后支持折叠回显 |
| **图片预览避让修正** | `featMediaModalFix` | 自动下移图片预览右上角操作条并扩大热区，避免被 Windows 标题栏遮挡误触 |
| **聊天文件右键本地增强** | `featFileCtx` | 右键聊天中的交付文件链接或 Brain Artifact 卡片，直达资源管理器定位 / 默认程序打开 / 选择打开方式 |
| **输入栏上下文统计条** | `featStatsBar` | 在输入框下方紧凑展示轮次、步数、生成速度（`tok/s`）、总 Token、缓存命中率、上下文占用环与压缩次数；点击弹出详细拆解（含 TTFT 与分项统计） |

---

## English Overview

**Hakimi Universe** is an all-in-one, **zero-ASAR, zero-dependency** enhancement plugin for **Antigravity Desktop** (Node ESM + Chrome DevTools Protocol sidecar). Because it never patches `resources/app.asar`, it survives official client updates cleanly and can be toggled or hot-reloaded on the fly.

### Key Highlights
- **`Hakimi Orbit` (Visual Skin)**:
  - 4 curated orbital element palettes (`Neon`, `Argon`, `Hydrogen`, `Carbon`).
  - Crisp composer framing, optional CRT glow / scanlines (zero text blur), Hero Stage, Standby mode, and bottom status bar synchronized with conversation turn telemetry.
  - Instant master toggle: disabling the skin cleanly restores the native Antigravity UI while keeping all `Hakimi Boost` utilities active.
  - Asset hot-swapping via `assets/sprites/`, `assets/avatars/`, and `assets/guests/`.
- **`Hakimi Boost` (5 Isolated Feature Modules)**:
  1. **Categorized Model Picker (`model-picker.js`)** — Gemini / Other Models split view, persistent per-model effort memory, pill effort slider, 3-level Orchestrator control, and zero-flash Base UI stealth bridging.
  2. **Multi-Annotation Text Quotes (`codex-quote.js`)** — Select text to attach multi-item quote pills & floating review cards above the composer, with collapsible sent-bubble rendering.
  3. **Media Modal Avoidance (`media-modal-fix.js`)** — Repositions image lightbox close/action controls clear of the Windows titlebar with larger hit targets.
  4. **Local File Context Menu (`file-ctx.js`)** — Right-click file links or artifact cards in chat to reveal in Explorer, open with the default app, or invoke Windows "Open With".
  5. **Context Telemetry Stats Bar (`stats-bar.js`)** — Live turns/steps, generation speed (`tok/s`), token breakdown, cache hit rate, context usage ring, compaction counter, and TTFT popover powered by local transcript & language-server telemetry.

---

## Architecture / 架构原理

```text
Hakimi-Universe/
├── plugin.json                   # Antigravity plugin manifest
├── daemon/
│   ├── main.mjs                  # Unified CDP injector + Runtime.addBinding persistence + HTTP bridge
│   ├── telemetry.mjs             # transcript.jsonl & Language Server RPC telemetry collector
│   ├── local-open.mjs            # Safe local path / artifact resolver & Windows shell actions
│   └── sidecar.json              # Sidecar descriptor (install script stamps local node path)
├── src/
│   ├── skin-orbit/               # Hakimi Orbit skin (tokens, frame, crt, stage, standalone, copy, runtime)
│   └── features/                 # Hakimi Boost bus (shared, bootstrap) + 5 isolated feature modules
├── assets/
│   ├── logo.svg                  # Plugin icon
│   ├── sprites/                  # Character sprites (WebP/PNG)
│   ├── avatars/                  # Close-up avatars (WebP)
│   └── guests/                   # Optional guest character configs
├── scripts/
│   ├── build-and-install.mjs     # Packs assets, builds CSS/JS bundles, installs to ~/.gemini/config/plugins/
│   ├── pack-assets.mjs           # Asset bundler
│   ├── locator.mjs               # Antigravity DevToolsActivePort & config locator
│   └── verify-live.mjs           # Live CDP mount & health verification
└── tests/
    ├── regression.test.mjs       # Build, manifest, state migration, HTTP bridge & telemetry tests
    └── model-picker-behavior.test.mjs  # End-to-end JSDOM/Base-UI behavior tests for model picker
```

### How Injection & State Persistence Work / 注入与状态机制
1. **Single Unified Daemon (`daemon/main.mjs`)**: Discovers Antigravity's `DevToolsActivePort`, attaches via CDP WebSocket, and idempotently injects compiled CSS/JS bundles into eligible Hub windows.
2. **Dual-Channel Persistence**:
   - Browser-side changes call a `Runtime.addBinding` bridge to atomically persist settings and per-model effort memory to `~/.gemini/antigravity/hakimi-universe/state.json`.
   - Local HTTP microservice exposes auth-gated `/health`, `/settings`, `/stats`, and `/api/local-open` endpoints exclusively on `127.0.0.1`.
3. **Diagnostic Overlay / 诊断浮层**: Press `F8` inside Antigravity to inspect active version, error counts per scope, sentinel anchors, and performance counters.

---

## Requirements / 环境要求

- **OS**: Windows 10/11 (primary target; Explorer / Open-With & titlebar avoidance are Windows-specific)
- **Runtime**: Node.js `>= 20` (ESM, built-in `fetch`, `WebSocket`, and `node:test`; **0 npm packages required**)
- **Host**: Antigravity Desktop with remote debugging port enabled (`DevToolsActivePort`)

---

## Quick Start / 快速开始

```powershell
# 1. Clone the repository / 克隆仓库
git clone https://github.com/CyanideNahida/Hakimi-Universe.git
cd Hakimi-Universe

# 2. Build bundles & install into ~/.gemini/config/plugins/hakimi-universe
#    构建并安装到本地插件目录（自动注册配置并写入当前机器的 Node 路径）
npm run build

# 3. Hot-inject immediately into a running Antigravity window (optional, no restart needed)
#    无需重启客户端，立即热注入到正在运行的 Antigravity 窗口
node "$env:USERPROFILE\.gemini\config\plugins\hakimi-universe\sidecars\universe-daemon\main.mjs" --once
```

---

## Development / 开发与调试

```powershell
# Run full automated test suite (regression + model picker E2E behavior)
npm test

# Rebuild & sync installed plugin files
npm run build

# Verify live mounted state in running Antigravity window over CDP
npm run verify
```

### Customizing Visual Assets / 自定义立绘与头像
1. Drop your `.webp` or `.png` files into `assets/sprites/` or `assets/avatars/` (matching the emotion filenames in `assets/sprites/README.md`), or configure optional guest entries in `assets/guests/` (see `assets/guests/guests.example.json`).
2. Run `npm run build` and re-inject with `--once` (or restart Antigravity).

### Runtime Files / 运行时本地文件
- **Installed Plugin**: `~/.gemini/config/plugins/hakimi-universe/`
- **Persisted User State**: `~/.gemini/antigravity/hakimi-universe/state.json`

---

## License

[MIT](LICENSE)
