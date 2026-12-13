<div align="center">

<img src="assets/logo.svg" width="96" height="96" alt="Hakimi Universe Logo" />

# Hakimi Universe

**哈基米宇宙 — 为 Antigravity Desktop 打造的零侵入星轨终端皮肤与高效交互套件**  
**Zero-ASAR Orbital Terminal Skin (`Hakimi Orbit`) & Interactive Power Suite (`Hakimi Boost`) for Antigravity Desktop**

[![Version](https://img.shields.io/badge/Version-v1.5.0-7c6cff)](CHANGELOG.md)
[![License: PolyForm NC 1.0.0](https://img.shields.io/badge/License-PolyForm%20NC%201.0.0-amber.svg)](LICENSE)
[![Zero ASAR](https://img.shields.io/badge/Architecture-Zero--ASAR%20CDP%20Sidecar-7c6cff)](#architecture--架构与工程原理)
[![Zero Dependencies](https://img.shields.io/badge/Runtime%20Deps-0%20Packages-10b981)](#requirements--运行环境)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D22.4%20ESM-339933)](#requirements--运行环境)
[![Tests](https://img.shields.io/badge/Automated%20Tests-84%20Passing-22c55e)](#development--开发调试与自检)

[最新更新](#-whats-new--最新更新) · [视觉预览](#-visual-showcase--视觉预览) · [中文产品手册](#-中文产品手册) · [English Product Guide](#-english-product-guide) · [架构原理](#architecture--架构与工程原理) · [快速上手](#quick-start--三步快速上手) · [更新日志](#changelog--更新日志)

</div>

---

## What's New / 最新更新

> **New · v1.5.0 2.0 全新真 RGBA 立绘与三组访客串门、20 套全场景联动头像与 7 幕异瞳星轨终端**  
> 首页立绘全面升级为 **20 张真 `RGBA` 无毛边 16:9 场景图**（哈基米日常 8 张 + **DeepSeek / GPT / Claude** 三组跨轨访客各 4 幕，按「单人 → 来访 → 打闹 → 余韵」独立循环演进），配齐 **27 条润色中文标语** 与相邻同图防连播重排；同步新增 **20 张 `256×256` RGBA 侧栏特写头像**，空白首页轮播时左上角品牌头像实时 **1:1 跟随当前画面同步切换**；`ORBITAL / FULL ACCESS` 终端升级为 **5 层着色 7 幕异瞳星轨 ASCII 演出**（含注意力星图 `[you]`、星轨记忆检索、解码分支树、每会话随机顺序、6 行动态日志与 21 条陪伴台词），并新增设置页实时预览自动演示与事件脉冲。

> **v1.4.x 宇宙航行日志、1M 物理上限记忆与内核零闪屏深度减负**  
> `Hakimi Boost` 新增第 6 模块 **宇宙航行日志（`featChronicle`）**，只读扫描本机首次启航日期与本月真实活跃天数，提供航行月报、6 枚静默成就徽章与纯前端纪念卡导出；上下文统计条新增 `1M / 512K` 刻度持久化记忆；全面消除 240ms 高频全表扫描、热路径 DOM 采集耗时降幅达 67%–69%、划词引用按会话隔离加固，并根除 253 KB 样式表重复搬运引发的偶发闪屏与冷启动空辅助栏残留问题。

> **v1.3.0 1-Bit 像素墨纸色板、实时交互预览台、全工作区像素天幕与 Argon 归档**  
> 新增 **`[Px] 像素墨纸`** 1-Bit 高对比色板（Bayer 4×4 抖动 + Mac System 7 条纹标题栏 + 阶跃反色悬停 + 严格零杂色纯黑白像素气象）；设置页顶部新增**「实时交互预览台」**与可拖拽 **3D 点阵星体**；全工作区上线低开销 **2px/3px 像素星轨天幕** 与 **3D 点阵开机演出**，并按官方模型策略将 **`[Ar] 氩光青`** 归档至末尾标注「官方已下架」（保留手动固定）。

> **Beta · Liquid Glass 液态玻璃交互实验（默认关闭，一键体验）**  
> 在左侧 **`Hakimi Universe -> 皮肤 · Hakimi Orbit -> 03 / CRT FX`** 中开启 **`液态玻璃交互实验 (Beta)`**，即可解锁零依赖 Chromium SVG 光学折射滤镜（`feDisplacementMap` + RGB 三通道色散）、拖动速度拉伸的透明宽透镜滑块、指针跟随焦散高光与色板切换扫屏光波；静止 0 RAF 零开销，随时一键开关对比。

---

## Visual Showcase / 视觉预览

### v1.5.0 · 2.0 全新真 RGBA 星轨立绘 & 三组跨轨访客（DeepSeek / GPT / Claude）
> 哈基米日常 8 套全场景 16:9 立绘 + DeepSeek / GPT / Claude 三组各 4 幕独立串门剧情（单人 → 来访 → 打闹 → 余韵），全量保留真 `RGBA` 透明通道并做深底边缘去溢色，自然融入 CRT 暗金星轨视口；同图自动打散不连播。

<p align="center">
  <img src="docs/screenshots/hero-v150-showcase.png" alt="Hakimi Universe v1.5.0 2.0 RGBA Hero Sprites and Guest Network Showcase" width="96%" />
</p>

### 全场景 1:1 联动特写头像矩阵（20 套真 RGBA 头像，支持零改代码热替换）
> 空白首页每切换到一张哈基米或访客立绘，左侧栏顶部品牌头像实时同步切换到对应的 1:1 特写头像；进入正常对话后自动回退至聊天情绪联动。

<p align="center">
  <img src="docs/screenshots/avatars-v150-grid.png" alt="Hakimi Universe v1.5.0 20 Scene-Following RGBA Avatars" width="96%" />
</p>

### Hero Stage · `ORBITAL / FULL ACCESS` 5 层着色 7 幕异瞳星轨终端
> 完全权限模式下展示 5 层语义着色（霓虹紫 / 暖琥珀金 / 绯红主笔 / 暗调底噪 / 高光轨迹）的 7 幕异瞳星轨 ASCII 演出（含注意力星图 `[you]`、星轨记忆检索、解码分支树、每会话随机顺序、6 行动态日志与 21 条陪伴台词）。

<p align="center">
  <img src="docs/screenshots/hero-full-access-v150.png" alt="Hakimi Orbit v1.5.0 Full Access 7-Scene Twin-Eye ASCII Terminal" width="96%" />
</p>

### 1-Bit 像素墨纸（`[Px]`）· 实时交互预览台 & 3D 点阵星体
> 无需退出设置即可实时预览五套色板与 2px 像素天幕；支持鼠标扰动气象、点击天幕触发流星/落雷、拖拽右侧 3D 点阵星体旋转；v1.5.0 新增预览台自动巡演演示。

<p align="center">
  <img src="docs/screenshots/pixel-live-preview.png" alt="1-Bit Pixel Ink & Paper Live Preview Stage" width="92%" />
</p>

### Hakimi Orbit — 暗金星轨皮肤中枢 & 元素色板
> 一体化右侧设置页，支持皮肤总开关零损还原、`[Ne]` / `[H]` / `[C]` / `[Px]` / `[Ar]`（归档）五套色板一键切换、CRT 辉光与待机舞台控制。

<p align="center">
  <img src="docs/screenshots/settings-orbit.png" alt="Hakimi Orbit Settings Panel" width="92%" />
</p>

### Hakimi Boost — 六大实用增强模块独立控制
> 六大功能彼此熔断隔离、独立热开关，可在关闭皮肤时单独运行。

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

---

## Why Hakimi Universe? / 为什么做哈基米宇宙？

| 维度 | 官方原生体验 | 传统 `app.asar` 魔改补丁 | **Hakimi Universe** |
| :--- | :--- | :--- | :--- |
| **客户端升级抗性** | — | 官方每次自动更新直接覆写 `app.asar`，补丁全部消失 | **零修改 `app.asar`**，通过官方 Sidecar + CDP 热注入，升级无损续命 |
| **模型与思考强度切换** | 多层嵌套悬停菜单，切换模型容易丢档位记忆，打开有挂载延迟 | 容易随前端打包哈希变化彻底失效 | **双面板秒开**：分模型独立记忆思考强度（本地 + 磁盘双持久）+ 零闪烁隐身桥接 |
| **会话消耗与缓存可视化** | 缺少直观的实时速度、缓存命中率与上下文占比条 | 需外挂独立窗口或手工看日志 | **输入框下方紧凑统计条** + 一键展开 TTFT / Prompt 组成拆解 |
| **视觉与沉浸感** | 单一常规界面 | 容易破坏层级、导致弹窗透明或正文发糊 | **四元素星轨终端皮肤**：层级隔离、正文严格零模糊、一键无损还原原界面 |
| **依赖与安装复杂度** | — | 常需 Python / Electron 解包重打包 | **0 第三方依赖**，纯 Node.js >= 22.4 原生 ESM，一条命令构建热注入 |

---

## 中文产品手册

**Hakimi Universe（哈基米宇宙）** 将一套完整的星轨终端皮肤系统（**`Hakimi Orbit`**）与六大高频交互效率模块（**`Hakimi Boost`**）收束进同一个轻量级本地插件，由单一后台守护进程（`universe-daemon`）统一驱动。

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
   - **Hero Stage 与待机舞台**：空白新对话展示 20 张 2.0 真 `RGBA` 立绘与三组 4 幕访客网络（`DeepSeek` / `GPT` / `Claude`），左上角品牌头像实时 1:1 跟随当前场景切换；完全权限模式下切换为 5 层着色 7 幕异瞳星轨 ASCII 终端演出。
   - **无损总开关**：在设置页关闭 `启用 Hakimi Orbit 皮肤` 后，页面瞬间还原为官方原生主题，同时侧边栏 `Hakimi Universe` 设置入口与 `Hakimi Boost` 六大功能不受任何影响。

---

### 二、`Hakimi Boost` — 六大实用增强模块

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
- 点击统计条即可弹出详细拆解卡片：展示模型名称、新输入 / 缓存读取 / 输出拆解、首字延迟（**TTFT**）以及 `System Prompt`、`MCP 工具`、`子智能体`、`技能`、`插件`、`规则` 各分组 Token 占比，并支持记忆 `1M / 512K` 上下文刻度上限。

#### 6. 宇宙航行日志（`featChronicle`）
- **零隐私采集、纯本地只读元数据**：仅统计本机首次点亮 Antigravity 的启航日期、本月真实活跃天数与常用工作区星球，不读取任何聊天正文内容。
- **航行月报、6 枚静默成就徽章与纪念卡导出**：在左侧栏随时打开航行日志查看相伴天数、切换暂停/清空记录，并一键预览和导出本地航行纪念卡。

---

## English Product Guide

**Hakimi Universe** unifies a full visual skin (**`Hakimi Orbit`**) and six modular productivity upgrades (**`Hakimi Boost`**) for **Antigravity Desktop** into a single zero-ASAR, zero-dependency Node.js ESM sidecar plugin.

### `Hakimi Orbit` (Visual Skin)
- **5 Palettes (incl. `[Px]` 1-Bit Pixel Ink & Archived `[Ar]`)**: `[Ne]` Neon Purple, `[H]` Hydrogen Ice, `[C]` Carbon Amber-Gold, `[Px]` 1-Bit Pixel Ink & Paper (strict monochrome Bayer dithering + System 7 headers + video-invert hover), and archived `[Ar]` Argon Cyan (`官方已下架`, kept at the end for manual pinning).
- **Live Interactive Preview Stage & Workspace Pixel Sky**: Zero-exit live preview inside Settings with cursor-reactive pixel weather (starfield, rain, snow, clouds, storm, Open-Meteo auto), draggable 3D Dot-Matrix Orbital Planet, low-CPU adaptive timers (auto-pausing workspace sky during AI streaming), and dual Boot Intro styles (`4.2s CRT` / `3D Dot-Matrix`).
- **Zero-Flash Composer & Optional CRT FX**: Crisp composer border geometry (`26×26` uniform action buttons), optional CRT glow & subtle scanlines engineered to keep all text and code strictly blur-free.
- **Liquid Glass Experimental Toggle (Beta, opt-in)**: Zero-dependency Chromium SVG Snell-law optical refraction (`feDisplacementMap` + RGB chromatic dispersion), velocity-stretched effort lens, pointer-tracking specular caustics, gliding tab lens, and palette sweep wave — strictly 0-RAF at rest.
- **Hero Stage, 2.0 RGBA Guest Network & 7-Scene FULL ACCESS Terminal**: Displays 8 Hakimi daily scenes + 12 guest acts (`DeepSeek` / `GPT` / `Claude`, 4 sequential acts each) in true RGBA WebP with 1:1 scene-following sidebar avatars, switching to a 5-layer colored 7-scene Twin-Eye ASCII terminal under Full Access.
- **Non-Destructive Master Toggle**: Turn off the skin anytime to restore native Antigravity styling while keeping all `Hakimi Boost` utilities running.

### `Hakimi Boost` (6 Isolated Feature Modules)
Each module runs behind an isolated error circuit-breaker and can be toggled individually from **Settings -> Hakimi Boost**:

| Module | Setting Key | Summary |
| :--- | :--- | :--- |
| **Codex Two-Pane Model Picker** | `featModelPicker` | Instant Reasoning Effort pill slider + categorized Gemini / Orchestrator / Claude model switcher with dual-layer (localStorage + disk) per-model effort memory and zero-flash Base UI bridging. |
| **Codex Multi-Annotation Quote** | `featCodexQuote` | Highlight text in replies to attach multi-item quote pills & review cards above the composer, with per-conversation isolation and collapsible rendering in sent bubbles. |
| **Media Modal Avoidance** | `featMediaModalFix` | Shifts image preview top-right action controls clear of the Windows window titlebar and enlarges hit targets. |
| **Local File Context Menu** | `featFileCtx` | Right-click chat file links or Brain Artifact cards to Reveal in Explorer, Open with Default App, or invoke Windows "Open With". |
| **Input Context Telemetry Bar** | `featStatsBar` | Live turns, steps, generation speed (`tok/s`), cumulative tokens, cache hit %, persistent `1M / 512K` cap ring, compaction counter, TTFT, and prompt-group breakdown popover. |
| **Orbital Chronicle** | `featChronicle` | Local-only voyage log using read-only filesystem metadata to track first-run departure date, monthly active days, 6 silent achievement badges, and exportable voyage cards. |

---

## Architecture / 架构与工程原理

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                        Antigravity Desktop Window                        │
│  ┌────────────────────────────────┐  ┌────────────────────────────────┐  │
│  │  Hakimi Orbit (CSS + Stage JS) │  │  Hakimi Boost (6 Isolated Mods)│  │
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
│   ├── skin-orbit/                     # Hakimi Orbit 皮肤源码（tokens, frame, crt, stage, orbital-art, orbital-scenes, copy, runtime）
│   └── features/                       # Hakimi Boost 总线（shared, bootstrap）、六大功能模块（含 chronicle.js）与 liquid-glass.js 光学实验引擎
├── LICENSE                             # PolyForm Noncommercial License 1.0.0
├── NOTICE.md                           # 上游衍生与第三方美术署名声明
├── .github/workflows/ci.yml            # GitHub Actions 自动化测试流水线
├── assets/
│   ├── logo.svg                        # 插件图标
│   ├── sprites/                        # 8 套 2.0 真 RGBA WebP 哈基米立绘（含 patrol / companion）
│   ├── guests/                         # 12 张三组访客串门图（DeepSeek / GPT / Claude 各 4 幕）与配置示例
│   ├── avatars/                        # 20 套 1:1 场景联动特写头像（RGBA WebP）
│   └── archive/                        # v1.4 旧版立绘与头像轻量归档（不参与打包）
├── docs/screenshots/                   # 产品预览截图与 v1.5.0 视觉展示图
├── scripts/
│   ├── build-and-install.mjs           # 打包资源、生成 CSS/JS Bundle、安装并注册到插件目录
│   ├── pack-assets.mjs                 # 静态图像打包器（原生支持 guest-deepseek / guest-gpt / guest-claude 分组）
│   ├── locator.mjs                     # Antigravity 路径与 DevToolsActivePort 定位器
│   ├── release.mjs                     # SemVer 评估、84 项门禁校验与原子发版脚本
│   └── verify-live.mjs                 # 实机 CDP 挂载健康检查
└── tests/                              # 7 个测试套件 · 84 项自动化测试（regression, model-picker, redlines, reliability, chronicle, quote, orbital-art）
```

---

## Requirements / 运行环境

- **OS**：Windows 10 / 11（主力适配平台；文件右键 `explorer.exe` / 打开方式与图片预览标题栏避让为 Windows 专属）
- **Node.js**：`>= 22.4.0`（原生 ESM、稳定内置 `WebSocket` / `fetch` / `node:test`，**无需执行 `npm install`**）
- **Host**：Antigravity Desktop（自动读取 `DevToolsActivePort`）

---

## Quick Start / 三步快速上手

```powershell
# 1. 克隆仓库 / Clone repository（早期提交含美术原图历史，建议浅克隆加速下载）
git clone --depth 1 https://github.com/CyanideNahida/Hakimi-Universe.git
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
# 运行全部自动化测试（回归单测 + 模型选择器行为集成测试 + 红线/性能/哨兵/发版门禁测试）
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
1. 将你自己的 `.webp` 或 `.png` 图像放入 `assets/sprites/`（`default` / `happy` / `cheerful` / `serious` / `confused` / `patrol` / `sleepy` / `companion`）、`assets/guests/`（`guest-deepseek*` / `guest-gpt*` / `guest-claude*`）或同名对应的 `assets/avatars/`（1:1 跟随立绘切换，详见 [assets/sprites/README.md](assets/sprites/README.md) 与 [assets/guests/README.md](assets/guests/README.md)）。
2. 重新执行 `npm run build` 并执行一次 `--once` 热注入（或重启 Antigravity）即可生效，全程无需修改任何业务代码。

### 内置诊断浮层 / Built-in Diagnostics
- 在 Antigravity 窗口内按 **`F8`** 可呼出轻量诊断浮层，实时查看当前插件版本、各模块异常分类计数、DOM 哨兵锚点与性能指标。

---

## FAQ / 常见问题与回滚

- **Q：Antigravity 客户端自动更新后插件会失效吗？**  
  不会。Hakimi Universe 从不修改 `resources/app.asar`，Sidecar 会在客户端启动后自动通过 CDP 幂等注入。
- **Q：我只想用六大实用功能（模型选择器、统计条、航行日志等），不想要皮肤怎么办？**  
  打开左侧 **`Hakimi Universe`** 设置页，在「皮肤 · Hakimi Orbit」分页关闭总开关即可无损恢复官方原界面，`Hakimi Boost` 的 6 个功能会继续独立工作。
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

- **v1.5.0 — 2.0全新立绘与三组访客轮播、全场景联动头像与7幕异瞳星轨终端 (2026-12-13 17:46)**
  - **新增**：全新 20 张真 RGBA 无毛边 16:9 首页立绘与访客串门图（哈基米日常 8 张 + DeepSeek / GPT / Claude 三组各 4 幕），配合 27 条润色中文标语与相邻同图防连播机制
  - **新增**：全套 20 张 256x256 RGBA 侧栏特写头像，空白首页轮播时左上角品牌头像实时 1:1 跟随当前哈基米或访客画面同步切换（旧版立绘与头像已隔离归档至 assets/archive/）
  - **新增**：FULL ACCESS 终端升级为 5 层着色 7 幕异瞳星轨 ASCII 演出（含注意力星图 [you]、星轨记忆检索、解码分支树、每会话随机顺序、6 行动态日志与 21 条陪伴台词），并新增设置页实时预览自动演示与事件脉冲
  - **修复**：修复访客进度达到第 4 幕后被 Math.min 锁死在第一幕无法循环演进的问题，并为 DeepSeek 补齐独立 4 幕进度轨道；移除旧半身立绘 1.1x 强制缩放偏移使 16:9 全场景图无裁切展示
  - **优化**：新增跨窗口剧情进度前向合并与独立重置代次保护，pack-assets.mjs 原生兼容 guest-deepseek* / guest-gpt* / guest-claude* 访客分组
  - **测试与工程**：新增 tests/orbital-art.test.mjs 与 tests/orbital-dom.mjs（覆盖 7 幕 ASCII 渲染、RGBA 通道校验、20 头像与 3x4 访客打包门禁及跨窗口进度合并），全量自动化测试增至 84/84 全通过
- **v1.4.5 — 根除253KB样式表重复搬运引发的偶发闪屏 (2026-12-13 13:46)**
  - **修复**：修复 orbital-runtime.js 中 head 监听器与 daemon/main.mjs 轮询探活在宿主或其它插件动态插入 style/script 时反复对 253KB #agy-orbital-css 执行 appendChild 拆装搬运导致的偶发全屏闪屏：竞品皮肤改为原地 disabled 禁用，守护进程仅在哈希变化或节点缺失时同步样式
  - **测试与工程**：tests/orbital-redlines.test.mjs 新增 Head Observer 零闪屏回归测试覆盖良性 head 写入与竞品皮肤原地禁用，自动化测试增至 65/65 全通过
- **v1.4.4 — 冷启动空白右侧辅助栏自动收起守卫 (2026-12-13 12:17)**
  - **修复**：新增冷启动空白右侧辅助栏自动收起守卫：仅当重启后右侧辅助栏展开且处于无标签空白启动页（data-active-tab-id=newTab__empty 且无真实面板/iframe/终端内容）时单次自动收起，并同步兼容启动自动恢复会话，绝不误关真实标签或用户手动打开的侧栏
  - **测试与工程**：tests/orbital-redlines.test.mjs 新增 3 路径回归测试覆盖冷启动自动收起、活跃面板防误关与手动点击立即取消守卫，同步对齐 README Node.js >= 22.4 口径，自动化测试增至 64/64 全通过

---

## License & Notice

- Code License: [PolyForm Noncommercial License 1.0.0](LICENSE)（非商业使用、修改与分发）
- Third-Party Attribution & Asset Credits: [NOTICE.md](NOTICE.md)
