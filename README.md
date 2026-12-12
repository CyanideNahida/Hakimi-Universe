<div align="center">

<img src="assets/logo.svg" width="96" height="96" alt="Hakimi Universe Logo" />

# Hakimi Universe

**哈基米宇宙 — 为 Antigravity Desktop 打造的零侵入星轨终端皮肤与高效交互套件**  
**Zero-ASAR Orbital Terminal Skin (`Hakimi Orbit`) & Interactive Power Suite (`Hakimi Boost`) for Antigravity Desktop**

[![Version](https://img.shields.io/badge/Version-v1.3.1-7c6cff)](CHANGELOG.md)
[![License: PolyForm NC 1.0.0](https://img.shields.io/badge/License-PolyForm%20NC%201.0.0-amber.svg)](LICENSE)
[![Zero ASAR](https://img.shields.io/badge/Architecture-Zero--ASAR%20CDP%20Sidecar-7c6cff)](#architecture--架构与工程原理)
[![Zero Dependencies](https://img.shields.io/badge/Runtime%20Deps-0%20Packages-10b981)](#requirements--运行环境)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D20%20ESM-339933)](#requirements--运行环境)
[![Tests](https://img.shields.io/badge/Automated%20Tests-27%20Passing-22c55e)](#development--开发调试与自检)

[最新更新](#-whats-new--最新更新) · [视觉预览](#-visual-showcase--视觉预览) · [中文产品手册](#-中文产品手册) · [English Product Guide](#-english-product-guide) · [架构原理](#architecture--架构与工程原理) · [快速上手](#quick-start--三步快速上手) · [更新日志](#changelog--更新日志)

</div>

---

## What's New / 最新更新

> **New · v1.3.0 1-Bit 像素墨纸色板、实时交互预览台、全工作区像素天幕与 Argon 归档**  
> 新增 **`[Px] 像素墨纸`** 1-Bit 高对比色板（Bayer 4×4 抖动 + Mac System 7 条纹标题栏 + 阶跃反色悬停 + 严格零杂色纯黑白像素气象）；设置页顶部新增**「实时交互预览台」**与可拖拽 **3D 点阵星体**（无需退出设置即可实时预览色板与气象，支持鼠标扰动雨雪风向、点击天幕发流星/劈闪电 + WebAudio 触感音）；全工作区（实时对话 + 空白首页）上线低开销 **2px/3px 像素星轨天幕** 与 **3D 点阵开机演出**，并同步按官方模型策略将 **`[Ar] 氩光青`** 归档至末尾标注「官方已下架」（保留手动固定），同时彻底修复「界面动效」闪屏、截图误退设置页与流式帧率竞争问题。

> **v1.2.0 单屏双 Tab 模型选择器、二级页面防穿底与 4.2s 五幕星轨开机演出**  
> 模型选择器升级为 `316px` 单屏双 Tab 一体面板（`Gemini` / `其他模型` 滑块 Tab + 底部常驻药丸思考强度滑条 + 闪电/重置快捷按钮 + 零依赖触感滴答音效 + 内联 `Orchestrator` 子模型胶囊，解决多插件共存黑块问题）；全面加固二级页面吸顶面板与账号切换器层级不再穿底或误退；开机点火动画升级为约 **4.2s 五幕纯 GPU 仪式感演出**（点击或按 `Esc` 秒跳）。

> **Beta · Liquid Glass 液态玻璃交互实验（默认关闭，一键体验）**  
> 在左侧 **`Hakimi Universe -> 皮肤 · Hakimi Orbit -> 03 / CRT FX`** 中开启 **`液态玻璃交互实验 (Beta)`**，即可解锁零依赖 Chromium SVG 光学折射滤镜（`feDisplacementMap` + RGB 三通道色散）、拖动速度拉伸的透明宽透镜滑块、指针跟随焦散高光与色板切换扫屏光波；静止 0 RAF 零开销，随时一键开关对比。

---

## Visual Showcase / 视觉预览

### 1-Bit 像素墨纸（`[Px]`）· 实时交互预览台 & 3D 点阵星体
> 无需退出设置即可实时预览五套色板与 2px 像素天幕；支持鼠标扰动气象、点击天幕触发流星/落雷、拖拽右侧 3D 点阵星体旋转；`[Ar]` 按官方策略归档至末尾并保留手动固定。

<p align="center">
  <img src="docs/screenshots/pixel-live-preview.png" alt="1-Bit Pixel Ink & Paper Live Preview Stage" width="92%" />
</p>

### Hero Stage · `ORBITAL / FULL ACCESS` 星轨终端舞台
> 空白新建会话中展示星轨立绘或 FULL ACCESS 动态终端舞台（ASCII Star-Cat + 实时日志滚动），保持首页清爽对称不堆砌。

<p align="center">
  <img src="docs/screenshots/hero-full-access.jpg" alt="Hakimi Orbit Full Access Terminal Stage" width="92%" />
</p>

### Hakimi Orbit — 暗金星轨皮肤中枢 & 元素色板
> 一体化右侧设置页，支持皮肤总开关零损还原、`[Ne]` / `[H]` / `[C]` / `[Px]` / `[Ar]`（归档）五套色板一键切换、CRT 辉光与待机舞台控制。

<p align="center">
  <img src="docs/screenshots/settings-orbit.png" alt="Hakimi Orbit Settings Panel" width="92%" />
</p>

### Hakimi Boost — 五大实用增强模块独立控制
> 五大功能彼此熔断隔离、独立热开关，可在关闭皮肤时单独运行。

<p align="center">
  <img src="docs/screenshots/settings-boost.png" alt="Hakimi Boost Settings Panel" width="92%" />
</p>

### Codex 双面板模型选择器（Reasoning Effort + 分类模型列表）
> 点击输入框模型触发器默认 0ms 秒开推理强度药丸滑条；点击顶部模型名钻入 Gemini / 其他模型分类面板，支持分模型思考强度记忆与 Orchestrator 三级子模型联动。

<table>
  <tr>
    <td align="center" width="46%">
      <b>Pane 1 · 推理强度快捷滑条</b><br />
      <sub>Instant Reasoning Effort Slider (104px locked height)</sub><br /><br />
      <img src="docs/screenshots/model-picker-effort.png" alt="Codex Model Picker Effort Pane" width="290" />
    </td>
    <td align="center" width="54%">
      <b>Pane 2 · 分类模型面板</b><br />
      <sub>Gemini / Orchestrator / Claude Categorized List</sub><br /><br />
      <img src="docs/screenshots/model-picker-models.png" alt="Codex Model Picker Models Pane" width="290" />
    </td>
  </tr>
</table>

### 零闪烁 CRT 输入框 + 上下文遥测统计条与拆解浮层
> 输入框下方实时展示轮次、步数、生成速度（`tok/s`）、总 Token、缓存命中率、上下文占用环与压缩次数；点击弹出完整上下文拆解与首字延迟（TTFT）。

<p align="center">
  <img src="docs/screenshots/composer-stats.png" alt="CRT Composer and Context Telemetry Popover" width="92%" />
</p>

### Liquid Glass (Beta) — 液态玻璃光学实验（可选彩蛋开关）
> 基于零依赖 Chromium SVG 凸透镜法线位移图与 RGB 色散滤镜：拖动模型推理强度时滑块膨胀为透亮宽光学透镜，设置页分页与开关具备液态滑行与拉伸弹性，色板卡片带指针焦散与 3D 微倾。

<table>
  <tr>
    <td align="center" width="38%">
      <b>光学折射宽透镜滑块</b><br />
      <sub>Refractive Wide-Lens Slider (Dragging)</sub><br /><br />
      <img src="docs/screenshots/liquid-glass-lens.png" alt="Liquid Glass Wide-Lens Slider" width="300" />
    </td>
    <td align="center" width="62%">
      <b>液态滑行分页 &amp; Beta 实时对比开关</b><br />
      <sub>Gliding GlassTabs Lens &amp; Opt-In Beta Toggle (03 / CRT FX)</sub><br /><br />
      <img src="docs/screenshots/liquid-glass-beta.png" alt="Liquid Glass Settings Toggle and Gliding Tabs" width="100%" />
    </td>
  </tr>
</table>

### 内置角色表情素材（支持零改代码热替换）
<table>
  <tr>
    <td align="center"><img src="assets/avatars/default.webp" width="64" alt="default" /><br /><sub><code>default</code></sub></td>
    <td align="center"><img src="assets/avatars/happy.webp" width="64" alt="happy" /><br /><sub><code>happy</code></sub></td>
    <td align="center"><img src="assets/avatars/cheerful.webp" width="64" alt="cheerful" /><br /><sub><code>cheerful</code></sub></td>
    <td align="center"><img src="assets/avatars/serious.webp" width="64" alt="serious" /><br /><sub><code>serious</code></sub></td>
    <td align="center"><img src="assets/avatars/confused.webp" width="64" alt="confused" /><br /><sub><code>confused</code></sub></td>
    <td align="center"><img src="assets/avatars/sleepy.webp" width="64" alt="sleepy" /><br /><sub><code>sleepy</code></sub></td>
  </tr>
</table>

---

## Why Hakimi Universe? / 为什么做哈基米宇宙？

| 维度 | 官方原生体验 | 传统 `app.asar` 魔改补丁 | **Hakimi Universe** |
| :--- | :--- | :--- | :--- |
| **客户端升级抗性** | — | 官方每次自动更新直接覆写 `app.asar`，补丁全部消失 | **零修改 `app.asar`**，通过官方 Sidecar + CDP 热注入，升级无损续命 |
| **模型与思考强度切换** | 多层嵌套悬停菜单，切换模型容易丢档位记忆，打开有挂载延迟 | 容易随前端打包哈希变化彻底失效 | **双面板秒开**：分模型独立记忆思考强度（本地 + 磁盘双持久）+ 零闪烁隐身桥接 |
| **会话消耗与缓存可视化** | 缺少直观的实时速度、缓存命中率与上下文占比条 | 需外挂独立窗口或手工看日志 | **输入框下方紧凑统计条** + 一键展开 TTFT / Prompt 组成拆解 |
| **视觉与沉浸感** | 单一常规界面 | 容易破坏层级、导致弹窗透明或正文发糊 | **四元素星轨终端皮肤**：层级隔离、正文严格零模糊、一键无损还原原界面 |
| **依赖与安装复杂度** | — | 常需 Python / Electron 解包重打包 | **0 第三方依赖**，纯 Node.js >= 20 原生 ESM，一条命令构建热注入 |

---

## 中文产品手册

**Hakimi Universe（哈基米宇宙）** 将一套完整的星轨终端皮肤系统（**`Hakimi Orbit`**）与五大高频交互效率模块（**`Hakimi Boost`**）收束进同一个轻量级本地插件，由单一后台守护进程（`universe-daemon`）统一驱动。

### 一、`Hakimi Orbit` — 星轨终端皮肤系统

1. **五套色板（含 1-Bit 像素墨纸与 `[Ar]` 官方下架归档，一键热切换并持久化）**

   | 元素代号 | 主题名称 | 视觉风格与主色调 |
   | :---: | :--- | :--- |
   | **`[Ne]`** | 霓虹紫 | 紫金异瞳 · 深夜紫底配霓虹电紫与暖金高光 |
   | **`[H]`** | 星白冰 | 星白电青 · 高清高亮冰银与电青终端刻度 |
   | **`[C]`** | 暗金星炭 | 熔琥珀金 · 深炭黑底配熔金/绯红 CRT 辉光 |
   | **`[Px]`** | 像素墨纸 | 1-Bit 抖动 · 黑曜墨底配纯白硬边、Bayer 4×4 抖动、System 7 条纹与纯黑白气象 |
   | **`[Ar]`** | 氩光青 `官方已下架` | 蓝紫冰青 · 按官方模型策略归档至末位，保留色板供手动固定 |

2. **克制而锐利的视觉工程**
   - **零闪烁输入框框架**：彻底消除焦点切换时的双层描边与错位重影，语音按钮/发送/停止按钮统一 `26×26` 几何对齐。
   - **CRT 显像管质感（可选）**：支持独立开关「静态扫描线与暗角」与「增强 CRT 辉光」，严格保证聊天正文、代码块与弹窗文字 **0 像素模糊**。
   - **液态玻璃交互实验（Beta，默认关闭）**：基于零依赖 Chromium SVG 光学折射滤镜（`feDisplacementMap` + RGB 三通道色散），为模型滑块、浮层、统计卡片及设置页分页/开关提供透镜折射、速度拉伸、指针跟随焦散与切页光波，静止零开销，可随时在 `03 / CRT FX` 一键开关对比。
   - **Hero Stage 与待机舞台**：空白新对话展示星轨终端舞台与角色立绘；支持可选访客网络（`assets/guests/`）与底部实时状态栏（自动同步当前对话的真实 `TURN` 轮次）。
   - **无损总开关**：在设置页关闭 `启用 Hakimi Orbit 皮肤` 后，页面瞬间还原为官方原生主题，同时侧边栏 `Hakimi Universe` 设置入口与 `Hakimi Boost` 五大功能不受任何影响。

---

### 二、`Hakimi Boost` — 五大实用增强模块

所有功能模块共享统一的事件总线（`src/features/shared.js`）与独立 `try/catch` 熔断器：任意模块可随时单独启停，单个模块异常不会牵连宿主 UI 或其他功能。

#### 1. Codex 分类模型选择器（`featModelPicker`）
- **双面板设计**：默认打开紧凑型 **Reasoning Effort 药丸滑条面板**（锁定 `104px` 高度，支持拖拽、点击刻度、高档光效反馈），一键进入 **分类模型面板**（`Gemini` / `Orchestrator` / `Claude` 分组清晰展示）。
- **分模型思考强度记忆**：切换不同模型时自动记住每个模型上次使用的思考强度（`Low` / `Medium` / `High` / `Extra High`），同时写入 `localStorage` 与 `~/.gemini/antigravity/hakimi-universe/state.json`，重启客户端也不丢失。
- **Orchestrator 三级联动**：自动探测编排器下属子模型及其各自的三级思考强度。
- **Base UI 零闪烁隐身桥接**：针对 Antigravity 2.38+ Base UI 菜单做 0 帧隐身捕获，彻底屏蔽原生菜单闪烁；点击菜单右上角按钮可随时一键临时切回原生菜单。

#### 2. Codex 划词多条批注（`featCodexQuote`）
- 在 AI 回复正文中划选任意片段即可弹出轻量批注浮标，支持为每条引用补充可选评论。
- 多条引用自动收纳为输入框上方的紧凑胶囊与可展开多行卡片，不挤占正文排版；发送后在用户气泡中自动折叠回显，保持对话流清爽。

#### 3. 图片预览关闭按钮避让（`featMediaModalFix`）
- 解决 Windows 桌面端全屏/放大预览图片时，右上角关闭与操作按钮贴近窗口标题栏（最小化/最大化/关闭）极易误触的问题：自动将操作条安全下移并扩大点击热区。

#### 4. 聊天文件右键本地增强（`featFileCtx`）
- 在聊天内容中右键点击本地文件链接（`file:///`）或 Brain Artifact 卡片，弹出本地快捷菜单：
  - **在资源管理器中显示**（`explorer /select` 精准高亮文件）
  - **使用默认程序打开**
  - **选择打开方式**（调用 Windows `OpenAs_RunDLL`）
- 全部通过本地鉴权 HTTP 接口 `127.0.0.1/api/local-open` 安全调度，不暴露任何公网端口。

#### 5. 输入栏上下文统计条（`featStatsBar`）
- 紧贴输入框正下方，单行紧凑展示：
  - **对话轮次 & 工具步数**（与底部 Orbit 状态栏 `TURN` 数据同源）
  - **实时生成速度（`tok/s`）**
  - **累计 Token 用量 & Prompt 缓存命中率（`%`）**
  - **上下文窗口占用进度环**（随占比自动绿 / 琥珀 / 红三段变色）与 **自动压缩次数徽章**
- 点击统计条即可弹出详细拆解卡片：展示模型名称、新输入 / 缓存读取 / 输出拆解、首字延迟（**TTFT**）以及 `System Prompt`、`MCP 工具`、`子智能体`、`技能`、`插件`、`规则` 各分组 Token 占比。

---

## English Product Guide

**Hakimi Universe** unifies a full visual skin (**`Hakimi Orbit`**) and five modular productivity upgrades (**`Hakimi Boost`**) for **Antigravity Desktop** into a single zero-ASAR, zero-dependency Node.js ESM sidecar plugin.

### `Hakimi Orbit` (Visual Skin)
- **5 Palettes (incl. `[Px]` 1-Bit Pixel Ink & Archived `[Ar]`)**: `[Ne]` Neon Purple, `[H]` Hydrogen Ice, `[C]` Carbon Amber-Gold, `[Px]` 1-Bit Pixel Ink & Paper (strict monochrome Bayer dithering + System 7 headers + video-invert hover), and archived `[Ar]` Argon Cyan (`官方已下架`, kept at the end for manual pinning).
- **Live Interactive Preview Stage & Workspace Pixel Sky**: Zero-exit live preview inside Settings with cursor-reactive pixel weather (starfield, rain, snow, clouds, storm, Open-Meteo auto), draggable 3D Dot-Matrix Orbital Planet, low-CPU adaptive timers (auto-pausing workspace sky during AI streaming), and dual Boot Intro styles (`4.2s CRT` / `3D Dot-Matrix`).
- **Zero-Flash Composer & Optional CRT FX**: Crisp composer border geometry (`26×26` uniform action buttons), optional CRT glow & subtle scanlines engineered to keep all text and code strictly blur-free.
- **Liquid Glass Experimental Toggle (Beta, opt-in)**: Zero-dependency Chromium SVG Snell-law optical refraction (`feDisplacementMap` + RGB chromatic dispersion), velocity-stretched effort lens, pointer-tracking specular caustics, gliding tab lens, and palette sweep wave — strictly 0-RAF at rest.
- **Hero Stage, Standby Mode & Status Bar**: Displays character stage art on empty sessions, optional guest network cards, and a live bottom telemetry status bar synchronized with conversation turns.
- **Non-Destructive Master Toggle**: Turn off the skin anytime to restore native Antigravity styling while keeping all `Hakimi Boost` utilities running.

### `Hakimi Boost` (5 Isolated Feature Modules)
Each module runs behind an isolated error circuit-breaker and can be toggled individually from **Settings -> Hakimi Boost**:

| Module | Setting Key | Summary |
| :--- | :--- | :--- |
| **Codex Two-Pane Model Picker** | `featModelPicker` | Instant Reasoning Effort pill slider + categorized Gemini / Orchestrator / Claude model switcher with dual-layer (localStorage + disk) per-model effort memory and zero-flash Base UI bridging. |
| **Codex Multi-Annotation Quote** | `featCodexQuote` | Highlight text in replies to attach multi-item quote pills & review cards above the composer, with collapsible rendering in sent message bubbles. |
| **Media Modal Avoidance** | `featMediaModalFix` | Shifts image preview top-right action controls clear of the Windows window titlebar and enlarges hit targets. |
| **Local File Context Menu** | `featFileCtx` | Right-click chat file links or Brain Artifact cards to Reveal in Explorer, Open with Default App, or invoke Windows "Open With". |
| **Input Context Telemetry Bar** | `featStatsBar` | Live turns, steps, generation speed (`tok/s`), cumulative tokens, cache hit %, color-coded context ring, compaction counter, TTFT, and prompt-group breakdown popover. |

---

## Architecture / 架构与工程原理

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                        Antigravity Desktop Window                        │
│  ┌────────────────────────────────┐  ┌────────────────────────────────┐  │
│  │  Hakimi Orbit (CSS + Stage JS) │  │  Hakimi Boost (5 Isolated Mods)│  │
│  │  • 5 Palettes, Pixel Sky & CRT │  │  • Shared Bus + Circuit Breaker│  │
│  │  • Hero Stage / Status Bar     │  │  • Model Picker / Quote / Stats│  │
│  └───────────────┬────────────────┘  └───────────────┬────────────────┘  │
└──────────────────┼───────────────────────────────────┼───────────────────┘
                   │  CDP WebSocket + Runtime.addBinding (idempotent)
                   │  127.0.0.1 HTTP Microservice (token-gated)
┌──────────────────▼───────────────────────────────────▼───────────────────┐
│              Unified Sidecar Daemon (daemon/main.mjs)                    │
│  • Auto-discovers DevToolsActivePort & hot-injects bundles (Zero-ASAR)   │
│  • Persists settings & effort memory -> ~/.gemini/antigravity/.../state  │
│  • Parses transcript.jsonl + LS RPC  -> /stats telemetry                 │
│  • Dispatches safe local OS actions  -> /api/local-open                  │
└──────────────────────────────────────────────────────────────────────────┘
```

### Repository Layout / 仓库目录说明

```text
Hakimi-Universe/
├── plugin.json                         # Antigravity 插件清单
├── package.json                        # npm 脚本（0 外部运行时依赖）
├── daemon/
│   ├── main.mjs                        # 统一 CDP 热注入器 + Runtime.addBinding 持久化 + 本地 HTTP 微服务
│   ├── telemetry.mjs                   # transcript.jsonl 与 Language Server RPC 遥测采集器
│   ├── local-open.mjs                  # 本地文件路径 / Brain Artifact 解析与 Windows 外壳动作
│   └── sidecar.json                    # Sidecar 描述符（安装时自动写入当前机器 Node 路径）
├── src/
│   ├── skin-orbit/                     # Hakimi Orbit 皮肤源码（tokens, frame, crt, stage, standalone, copy, runtime）
│   └── features/                       # Hakimi Boost 总线（shared, bootstrap）、五大功能模块与 liquid-glass.js 光学实验引擎
├── LICENSE                             # PolyForm Noncommercial License 1.0.0
├── NOTICE.md                           # 上游衍生与第三方美术署名声明
├── .github/workflows/ci.yml            # GitHub Actions 自动化测试流水线
├── assets/
│   ├── logo.svg                        # 插件图标
│   ├── sprites/                        # 6 套轻量 WebP 情绪立绘（母版 PNG 仅留本地）
│   ├── avatars/                        # 6 套特写头像（WebP）
│   └── guests/                         # 可选串门访客配置示例
├── docs/screenshots/                   # 产品预览截图
├── scripts/
│   ├── build-and-install.mjs           # 打包资源、生成 CSS/JS Bundle、安装并注册到插件目录
│   ├── pack-assets.mjs                 # 静态图像打包器
│   ├── locator.mjs                     # Antigravity 路径与 DevToolsActivePort 定位器
│   └── verify-live.mjs                 # 实机 CDP 挂载健康检查
└── tests/
    ├── regression.test.mjs             # 构建、配置 BOM 容错、状态迁移、HTTP 桥接与遥测回归测试
    ├── model-picker-behavior.test.mjs  # 模型选择器双面板与 Base UI 异步行为集成测试（Node vm + 模拟 DOM）
    └── orbital-redlines.test.mjs       # 6 条核心红线守卫（含 BUG-001 挖洞）、零重排性能基线、Canary 哨兵与许可/版本自检
```

---

## Requirements / 运行环境

- **OS**：Windows 10 / 11（主力适配平台；文件右键 `explorer.exe` / 打开方式与图片预览标题栏避让为 Windows 专属）
- **Node.js**：`>= 20`（原生 ESM、内置 `fetch` / `WebSocket` / `node:test`，**无需执行 `npm install`**）
- **Host**：Antigravity Desktop（自动读取 `DevToolsActivePort`）

---

## Quick Start / 三步快速上手

```powershell
# 1. 克隆仓库 / Clone repository
git clone https://github.com/CyanideNahida/Hakimi-Universe.git
cd Hakimi-Universe

# 2. 构建并安装到 ~/.gemini/config/plugins/hakimi-universe
#    自动打包资源、写入当前机器 Node 路径，并在 ~/.gemini/config/config.json 中启用插件
npm run build

# 3. 立即热注入到正在运行的 Antigravity 窗口（无需重启客户端）
node "$env:USERPROFILE\.gemini\config\plugins\hakimi-universe\sidecars\universe-daemon\main.mjs" --once
```

安装完成后，你会在 Antigravity 左侧边栏看到 **`Hakimi Universe`** 专属设置入口；点击即可在 **`皮肤 Hakimi Orbit`** 与 **`功能 Hakimi Boost`** 两个分页中自由调节全部外观与功能。

---

## Development / 开发调试与自检

```powershell
# 运行全部自动化测试（回归单测 + 模型选择器行为集成测试 + 红线/性能/哨兵/发版规则测试，共 26 项）
npm test

# 修改源码或素材后重新打包并同步到本机插件目录
npm run build

# 通过 CDP 实时巡检当前 Antigravity 窗口的注入状态与健康度
npm run verify

# 自动评估当前改动是否需要跳版本号（none / patch / minor / major，详见 AGENTS.md）
npm run release:suggest

# 预览并一键同步更新版本号、CHANGELOG.md 与 README.md（加 --apply 正式落盘）
npm run release -- --bump patch --title "Hotfix Title" --fixed "Fix details" --apply
```

### 自定义立绘、头像与访客 / Hot-Swapping Visual Assets
1. 将你自己的 `.webp` 或 `.png` 图像放入 `assets/sprites/` 或 `assets/avatars/`（按 `default` / `happy` / `cheerful` / `serious` / `confused` / `sleepy` 命名，详见 [assets/sprites/README.md](assets/sprites/README.md)），或参照 [assets/guests/guests.example.json](assets/guests/guests.example.json) 配置访客角色。
2. 重新执行 `npm run build` 并执行一次 `--once` 热注入（或重启 Antigravity）即可生效，全程无需修改任何业务代码。

### 内置诊断浮层 / Built-in Diagnostics
- 在 Antigravity 窗口内按 **`F8`** 可呼出轻量诊断浮层，实时查看当前插件版本、各模块异常分类计数、DOM 哨兵锚点与性能指标。

---

## FAQ / 常见问题与回滚

- **Q：Antigravity 客户端自动更新后插件会失效吗？**  
  不会。Hakimi Universe 从不修改 `resources/app.asar`，Sidecar 会在客户端启动后自动通过 CDP 幂等注入。
- **Q：我只想用五大实用功能（模型选择器、统计条等），不想要皮肤怎么办？**  
  打开左侧 **`Hakimi Universe`** 设置页，在「皮肤 · Hakimi Orbit」分页关闭总开关即可无损恢复官方原界面，`Hakimi Boost` 的 5 个功能会继续独立工作。
- **Q：如何查看或备份持久化配置？**  
  所有设置与分模型思考强度记忆均保存在 `~/.gemini/antigravity/hakimi-universe/state.json`。
- **Q：之后如果用 nvm 切换了 Node 版本或挪动了 Node 安装路径，守护进程启动失败怎么办？**  
  `npm run build` 在本机安装时会将当前 `node.exe` 路径写入已安装的 `sidecar.json`；若后续更换了 Node 路径，重新执行一次 `npm run build` 即可自动刷新。
- **Q：如何彻底关闭或卸载？**  
  1. 在 `~/.gemini/config/config.json` 中将 `"hakimi-universe": { "enabled": false }`（或直接删除插件目录 `~/.gemini/config/plugins/hakimi-universe`）；
  2. 重启 Antigravity 即可恢复完全干净的原始状态，零残留文件改动。

---

## Changelog / 更新日志

完整历史补丁记录请见 **[CHANGELOG.md](CHANGELOG.md)**。

- **v1.3.1 — 划词批注防穿透与错位修复、512K/1M 刻度切换及 2.37+ 外壳预适配 / Quote Hardening, 512K/1M Context Toggle & 2.37+ Inset Shell (2026-12-12 12:57)**
  - **修复**：修复底层对话残留文本选区在设置页松开鼠标时将「引用 | 侧边对话」浮条叠在设置页顶层的问题（入口逻辑拦截 + 打开设置清场 + CSS :has() 三道防穿透锁）。
  - **修复**：修复多段划词批注在 Lexical 光标不在末尾时插入错位，以及引文包含双引号或多行时解析截断的问题（粘贴前强制折叠光标至末尾并等待 Lexical 同步，重写编号锚点解析器）。
  - **优化**：输入栏上下文统计条新增「512K 自动压缩线 ↔ 1M 物理上限」一键切换（默认 512K 更贴合实际自动压缩线，进度环旁刻度芯片与详情浮层均可原地切换并持久化）。
  - **优化**：提前绑定 Antigravity 2.37+ 自绘外壳（.agy-inset-shell / .agy-sheet[data-sheet-inset]）画框令牌与顶部 1px 主题微光发丝线。
  - **测试与工程**：补齐 2.37+ 外壳令牌、Lexical 末尾折叠与 512K 刻度红线断言（全量 28 / 28 项测试通过）。
- **v1.3.0 — 1-Bit 像素墨纸色板、实时交互预览台、全工作区像素天幕与 Argon 归档 / 1-Bit Pixel Suite, Live Preview Stage & Argon Archival (2026-12-12 12:18)**
  - **新增**：新增 [Px] 像素墨纸色板：1-Bit 黑白高对比、4x4 Bayer 抖动、Mac System 7 条纹标题栏、阶跃反色悬停与零杂色纯黑白像素气象；在 [Ne]/[H]/[C]/[Ar] 色板下自动切换复古彩色像素气象。
  - **新增**：新增设置页「实时交互预览台」与 3D 点阵星体：无需退出设置即可实时切换色板与天幕，支持鼠标扰动雨雪风向/点亮星芒、点击天幕触发流星或闪电并附带 WebAudio 触感音、拖拽 3D 星体旋转并实时跳动经纬度坐标。
  - **新增**：新增全工作区 2px/3px Bayer 抖动像素天幕（覆盖实时对话与空白首页，底部状态栏一键切气象）与「3D 点阵星体」开机演出双风格选项。
  - **修复**：修复切换「界面动效」开关时设置页重播进场动画导致的整页闪屏，以及全页通配符停动效造成的样式重算卡顿。
  - **修复**：修复在设置页停留或使用外部截图工具时，侧边栏相对时间跳变与焦点回弹残留 Escape 误触发退出设置页的问题。
  - **优化**：按官方模型策略将 [Ar] 氩光青归档至色板末尾并标注「官方已下架」徽标（保留手动固定能力与旧配置兼容，模型选择器排序同步沉底）；移除首页悬浮 NOW 看板保持空白舞台清爽，并将天幕与开机风格精简合并进单行控制。
  - **优化**：像素引擎由 60Hz rAF 改为按需自适应低频定时器，工作区天幕采用 3px 栅格 + 独立 GPU 合成层并在 AI 流式输出期间自动暂停，3D 星体在 pixelated 画布下采用 dpr=1 降低 75% 光栅化开销。
  - **测试与工程**：新增 1-Bit 像素墨纸、实时预览台、Argon 末位归档、动效防闪屏与零泄漏红线测试（全量 28 / 28 项测试通过）。
- **v1.2.0 — 单屏双 Tab 模型选择器、二级页面防穿底与 4.2s 五幕星轨开机演出 (2026-12-11 20:35)**
  - **新增**：重构 **Codex 分类模型选择器** 为 `316px` 单屏双 Tab 一体化界面（`Gemini` / `其他模型` GPU 滑块 Tab + 底部常驻药丸思考强度滑条 + 闪电降档/重置快捷按钮 + 零依赖 WebAudio 触感滴答音效 + 内联 `Orchestrator` 子模型胶囊，移除多余搜索框与用量按钮）。
  - **新增**：升级 **开机星轨点火动画** 至约 **4.2s 五幕纯 GPU 仪式感演出**（深空准星校准序幕 → CRT 激光通电与双层逆向陀螺星轨展开 → 三行逐级终端自检与能量条蓄满 → 紫金超新星脉冲与 `ORBITAL READY` 锁死定格 → 扩环溶场退场，附带零依赖 WebAudio 轨道合成和弦，点击或按 `Esc` 秒跳）。
  - **修复**：彻底解决模型选择器与 `antigravity-community-kit` 共存时的“大黑块”样式冲突（停止写入 `data-agy-mp-capturing` 标记、列表改用 `role="radiogroup"` 并添加不透明护盾），并修复 0ms 秒开场景下 `Orchestrator` 子模型探测竞态卡住的问题。
  - **修复**：收紧透明壳层样式至 `div.agy-shell.bg-background`，保证插件/设置等二级页面的吸顶标题栏与堆叠面板维持实底不穿底；将 Hero ASCII 终端窗格排除出聊天 `<pre>` 卡片样式；加固 `Hakimi Universe` 设置页交互，点击左下角账号切换器或原生弹窗时稳稳悬浮在顶层而不再误退回主界面。
  - **测试与工程**：新增 `Secondary Page Overlap Guard` 红线护栏并同步更新单屏模型选择器与五幕开机动画测试（全套共 27 项测试全部通过）。

---

## License & Notice

- Code License: [PolyForm Noncommercial License 1.0.0](LICENSE)（非商业使用、修改与分发）
- Third-Party Attribution & Asset Credits: [NOTICE.md](NOTICE.md)
