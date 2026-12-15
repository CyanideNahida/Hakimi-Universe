<div align="center">

<img src="assets/logo.svg" width="96" height="96" alt="Hakimi Universe Logo" />

# Hakimi Universe

**哈基米宇宙 — 为 Antigravity Desktop 打造的零侵入星轨终端皮肤与高效交互套件**  
**Zero-ASAR Orbital Terminal Skin (`Hakimi Orbit`) & Interactive Power Suite (`Hakimi Boost`) for Antigravity Desktop**

[![Version](https://img.shields.io/badge/Version-v1.8.0-7c6cff)](CHANGELOG.md)
[![License: PolyForm NC 1.0.0](https://img.shields.io/badge/License-PolyForm%20NC%201.0.0-amber.svg)](LICENSE)
[![Zero ASAR](https://img.shields.io/badge/Architecture-Zero--ASAR%20CDP%20Sidecar-7c6cff)](#architecture--架构安全与工程原理)
[![Zero Dependencies](https://img.shields.io/badge/Runtime%20Deps-0%20Packages-10b981)](#requirements--运行环境)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D22.4%20ESM-339933)](#requirements--运行环境)
[![Tests](https://img.shields.io/badge/Automated%20Tests-140%20Passing-22c55e)](#development--开发调试与自检)

[最新亮点](#whats-new--最新亮点) · [视觉预览](#visual-showcase--视觉预览) · [中文产品手册](#中文产品手册) · [English Product Guide](#english-product-guide) · [架构与安全](#architecture--架构安全与工程原理) · [快速上手](#quick-start--三步快速上手) · [更新日志](#changelog--更新日志)

</div>

---

## What's New / 最新亮点

> **v1.8.0 · 星轨双层点阵终端影院（含 64 帧「星轨奔月」图集）、全皮肤浅色宿主免疫护盾与私货台词扩编**
> - **双分辨率异瞳点阵 Canvas 终端（可一键切回经典 5 层 ASCII）**：底层粗颗粒 4×4 Bayer 磷光点阵 + `0.01ms` 超轻量磷光余晖 + `1px` 物理晶格缝，顶层原生高 DPI 锐利标注；涵盖 **4 幕哈基米电影级演出**（64 帧全宽精烘「星轨奔月」猫猫星光桥狂奔、眨眼 Wink 异瞳特写、4 肉垫猫爪引力捕星、3D 超光速猫耳座舱跃迁）+ **3 幕高密度星舰雷达算力图**，全 6 套元素色板异瞳双磷光实时联动。
> - **全皮肤「浅色宿主免疫护盾」**：单点接管 Antigravity 浅色模式下 `<html style>` 全部行内浅色变量、`color-scheme`、用户消息气泡 `.agy-user-bubble`、`.theme-light .token` 代码语法高亮与浅色浮窗；浅色宿主用户开启任意皮肤零白底白字、零漏色，关闭总开关后无损还原宿主原生浅色。
> - **`[Px] 像素制版` 双版面切换与 21 套真 RGBA 首页舞台**：支持「黑曜墨纸 / 氰版蓝图」双制版切换与 2px Bayer 棋盘硬投影；10 张哈基米日常立绘扩编至 3 套随机变体，终端 7 幕台词增至 28 句 + 极客彩蛋滚动日志。
> - **零依赖自动化工程门禁**：全量自动化测试增至 **140 / 140 全绿**（涵盖双层点阵渲染、浅色宿主护盾契约、WCAG 六色板对比度矩阵、硬编码色值审计、PNG dHash 视觉回归与 `build --check` CI 门禁），`orbit-skin.css` 严控在 **`260.2 KB`**。

---

## Visual Showcase / 视觉预览

### 1. 21 套真 RGBA 星轨立绘（8 哈基米日常 + 3×4 跨轨访客 + 十人「Family 全家福」彩蛋）
> 哈基米日常 8 套全场景 16:9 透明底立绘 + DeepSeek / ChatGPT / Claude 三组各 4 幕串门剧情（单人 → 来访 → 打闹 → 余韵）+ 极低权重自然偶遇的十人「Family 全家福」教室合影彩蛋；全量保留 `RGBA` 透明通道并做深底边缘反污染净化，自然融入任意暗色星轨画布。

<p align="center">
  <img src="docs/screenshots/hero-v150-showcase.png" alt="Hakimi Universe 21 Curated RGBA Hero Portraits and Family Easter Egg Showcase" width="96%" />
</p>

### 2. 21 套全场景 1:1 联动特写头像矩阵（256×256 Retina RGBA）
> 空白首页每切换到一张哈基米、访客或全家福立绘，左侧栏顶部品牌头像实时 1:1 同步切换到对应的特写头像；支持零改代码放入 `assets/avatars/` 热替换。

<p align="center">
  <img src="docs/screenshots/avatars-v150-grid.png" alt="Hakimi Universe 21 Scene-Following RGBA Avatars" width="96%" />
</p>

### 3. 首页「双生舞台」· 立绘首屏与四边完整 `TURBO` 边界警戒
> 彻底解耦「权限模式」与「首页舞台」：无论标准还是 Turbo，新开空白页默认首屏亮出按「星轨导演权重」编排的真 RGBA 立绘与双套轮换台词（5 套 CRT 光学转场无重复轮演）；左上角常驻 `>_ 终端` 340ms 电子束翻面，右上角对称停靠 `✦ 航行日志`，右侧边框与输入框以冷绯红四边完整警戒提示 `TURBO` 状态。

<p align="center">
  <img src="docs/screenshots/hero-twin-stage.png" alt="Hakimi Orbit Twin Stage Portrait and Turbo Border Alert" width="96%" />
</p>

### 4. 首页「双生舞台」· 星轨双层点阵 Canvas 终端（支持热切经典 5 层 ASCII）
> 点击左上角翻面（或双生巡航模式下空白页空闲 45 秒自动切入）即可进入双分辨率异瞳点阵终端（4 幕哈基米电影级演出含 64 帧「星轨奔月」全宽图集 + 3 幕高密度星舰雷达算力图，6 色板双磷光联动与像素对齐切幕）；设置页可随时切回经典 58×15 5 层语义着色 ASCII 终端，配齐 28 句陪伴台词与极客滚动日志。

<p align="center">
  <img src="docs/screenshots/hero-full-access-v150.png" alt="Hakimi Orbit Twin-Eye 7-Scene ASCII Terminal" width="96%" />
</p>

### 5. 宇宙航行日志 · 4 行趣味月报与 6 枚随色板联动隐藏成就
> 经显式隐私知情同意后启用，仅只读本机时间戳即可呈现「本月活跃与连续打卡」「本月与累计对话」「自动拟合 4 小时黄金常驻时段与深夜出没」「哈基米手记」，配齐 6 枚暖金隐藏成就（解锁后展示解锁条件、随色板变色）、PNG 纪念卡导出与随时一键撤回清空。

<p align="center">
  <img src="docs/screenshots/chronicle-showcase.png" alt="Orbital Chronicle Monthly Report and 6 Hidden Achievements" width="96%" />
</p>

### 6. `Hakimi Orbit` — 元素周期表五色板、实时交互预览台与像素星轨天幕
> 一体化右侧设置中枢：支持总开关零损还原、顶部实时交互预览台（鼠标扰动气象、点击触发流星/落雷、可拖拽 3D 点阵星体）、五套独立空间底色化学元素色卡一键热切、纯本地 5 象随机动态天幕与隐私授权本地天气、双生舞台与 Turbo 警示风格配置。

<p align="center">
  <img src="docs/screenshots/settings-orbit.png" alt="Hakimi Orbit Settings Panel and Chemistry Palettes" width="92%" />
</p>

### 7. `[Px] 像素制版` 双版面（黑曜墨纸 / 氰版蓝图）· 实时交互预览台 & 3D 点阵星体
> 支持在设置页一键切换「黑曜墨纸」纯 1-Bit 黑白抖动与「氰版蓝图」普鲁士蓝工程晒图双制版；配齐 `2px` Bayer 棋盘投影、Mac System 7 条纹标题栏、16px/64px 制图网格与同步配色 3D 点阵星体。

<p align="center">
  <img src="docs/screenshots/pixel-live-preview.png" alt="1-Bit Pixel Ink and Paper Live Preview Stage" width="92%" />
</p>

### 8. `Hakimi Boost` — 六大熔断隔离实用增强模块（`6 / 6 ACTIVE`）
> 六大效率功能彼此独立 `try/catch` 熔断隔离、随时单独热开关，即使关闭皮肤总开关也可持续独立运行。

<p align="center">
  <img src="docs/screenshots/settings-boost.png" alt="Hakimi Boost 6 Isolated Modules Settings Panel" width="92%" />
</p>

### 9. Codex 单屏双 Tab 模型选择器（`Gemini` / `其他模型` + 144Hz 药丸滑条）
> 告别多层嵌套悬停菜单：`316px` 单屏集成双分类 Tab、底部常驻 144Hz Reasoning Effort 药丸滑条、闪电快切/一键重置均衡档、Orchestrator 原地内联子模型胶囊与分模型跨重启双层持久化记忆。

<p align="center">
  <img src="docs/screenshots/model-picker-showcase.png" alt="Codex Single-Screen Dual-Tab Model Picker" width="84%" />
</p>

### 10. 对称聚焦呼吸光晕输入框 + 上下文遥测统计条与拆解浮层
> 输入框下方单行居中展示轮次、步数、生成速度（`tok/s`）、总 Token、缓存命中率、上下文占用环（支持 `512K / 1M` 刻度切换与跨重启持久化记忆）与压缩次数；点击展开模型名、新输入/缓存/输出拆解、首字延迟（TTFT）与各模块上下文占比。

<p align="center">
  <img src="docs/screenshots/composer-stats.png" alt="CRT Composer and Context Telemetry Popover" width="84%" />
</p>

### 11. `Liquid Glass (Beta)` — 零依赖 Chromium SVG 光学折射实验
> 默认关闭、一键尝鲜：基于原生 SVG `feDisplacementMap` 与 RGB 色散滤镜，为设置页分页提供液态滑行透镜、开关拉伸弹性、色板卡片指针跟随焦散与切页扫屏光波；静止 0 RAF 零开销。

<p align="center">
  <img src="docs/screenshots/liquid-glass-beta.png" alt="Liquid Glass Experimental Toggle in Settings" width="92%" />
</p>

---

## Why Hakimi Universe? / 为什么做哈基米宇宙？

| 维度 | 官方原生体验 | 传统 `app.asar` 魔改补丁 | **Hakimi Universe** |
| :--- | :--- | :--- | :--- |
| **客户端升级抗性** | — | 官方每次自动更新直接覆写 `app.asar`，补丁全部消失 | **零修改 `app.asar`**，官方 Sidecar + CDP 幂等热注入，升级无损续命 |
| **模型与思考强度切换** | 多层嵌套悬停菜单，切换易丢档位记忆、打开有挂载延迟 | 容易随前端打包哈希变化彻底失效 | **单屏双 Tab 一体面板**：`316px` 零跳转切换 + 144Hz 药丸滑条 + 分模型双层记忆 |
| **会话消耗与航行统计** | 缺少实时速度、缓存命中率、上下文拆解与月度回顾 | 需外挂独立窗口或手动翻日志 | **输入框实时遥测条**（含 `1M / 512K` 记忆）+ **纯本地隐私授权航行日志** |
| **视觉定制与隐私安全** | 单一常规界面 | 容易破坏层级、弹窗发糊或裸开本地接口 | **元素周期表五色板 + 双生舞台**、正文零模糊、全端点鉴权零通配 CORS |
| **依赖与安装复杂度** | — | 常需 Python / Electron 解包重打包 | **0 第三方依赖**，纯 Node.js >= 22.4 原生 ESM，一条命令构建即用 |

---

## 中文产品手册

**Hakimi Universe（哈基米宇宙）** 将一套完整的星轨终端皮肤系统（**`Hakimi Orbit`**）与六大高频交互效率模块（**`Hakimi Boost`**）收束进同一个零依赖本地插件，由单一后台守护进程（`universe-daemon`）统一驱动。

### 一、`Hakimi Orbit` — 星轨终端皮肤系统

#### 1. 五套元素周期表独立空间色板（一键热切、持久化记忆、WCAG `>= 5.5:1` 对比度）

| 元素代号 | 主题名称 | 化学意象与独立空间配色 |
| :---: | :--- | :--- |
| **`[Ne]`** | 10 · 氖霓虹 | 辉光放电 · 紫金（深空紫晶底 `#090816` 配霓虹电紫与暖金高光） |
| **`[H]`** | 1 · 氢星白 | 巴尔末系 · 冰白（星白钛灰冷银底 `#0B1016` 配氢白与冰青刻度） |
| **`[C]`** | 6 · 碳金晶 | 石墨晶格 · 熔金（纯暖炭黑曜石底 `#110F0B` 配琥珀香槟金高光） |
| **`[Px]`** | 像素墨纸 | 黑白栅格 · 抖动（黑曜墨底配纯白硬边、Bayer 抖动、System 7 标题栏与纯黑白气象） |
| **`[Ar]`** | 18 · 氩弧蓝 `官方已下架` | 深蓝电弧（深钴蓝放电空间 `#080C24` 配电钴蓝与弧光青，归档末位供手动固定） |

#### 2. 首页「双生舞台」与 21 套真 RGBA 演出管线
- **三档舞台策略（`heroStageMode`）**：提供 **`双生巡航（默认）`** / **`仅立绘`** / **`仅终端`**。双生巡航下无论标准还是 Turbo，新开空白页默认先亮立绘，空闲 45 秒自动巡航切入 ASCII 终端（敲字零吞键无缝唤醒），左上角随时支持 **340ms 纯 GPU CRT 电子束调谐** 手动翻面；选择单舞台模式时自动隐藏翻面按钮严格锁定。
- **21 套真 `RGBA` 立绘与 1:1 联动头像**：内置 8 套哈基米日常立绘 + **DeepSeek / ChatGPT / Claude** 三组各 4 幕独立循环串门剧情 + **十人「Family 全家福」透明底彩蛋**（不做隐藏，以极低权重自然偶遇，配 3 套专属台词），全 21 套均带 256×256 Retina 联动特写头像；全部卡片配备多套无连号轮换台词。
- **星轨导演权重 + 5/9 双炫技转场**：首页轮播融合本机时段共鸣、主客 7:3 配比、近期防撞脸与情绪亲和连戏，相邻严格零同图；立绘切图在 **5 套 CRT / 光学转场**（`scan` / `shutter` / `wipe` / `iris` / `prism`）洗牌轮换，7 幕 5 层着色终端在 **9 套纯数学字符转场**（`starRelay` / `vortex` / `matrixRain` / `orbitalReveal` / `irisShutter` / `horizonSplit` / `scan` / `shift` / `decode`）间均匀轮演。

#### 3. 2px 像素星轨天幕、实时交互预览台与双风格开机演出
- **实时交互预览台**：在设置页顶部无需退出即可实时试玩五套色板、2px 像素气象（鼠标扰动、点击触发流星/落雷）与可拖拽 **3D 点阵星体**。
- **有机「随机」与隐私授权「本地天气」**：新增零网络、免授权的「随机」天幕（5 象无重复袋装抽签 + 动态微气候 + 2–4 分钟自然流转）；「本地天气」严格前置隐私知情同意协议，未同意零外网请求，已同意随时可一键撤回并清空缓存。
- **开机星轨点火动画**：支持 `4.2s CRT 五幕` 与 `3D 点阵星体` 双风格冷启动演出，点击或按 `Esc` 秒跳，播完彻底销毁零常驻开销。

#### 4. 官方 `TURBO` 警示体系、零闪烁输入框与无损总开关
- **对称聚焦呼吸光晕输入框**：彻底消除焦点跳动与双层重影，请求审查（紫金）与 Turbo（冷绯红）均统一为「失焦柔光 → 聚焦四边完整提亮」的 140ms 平滑过渡，语音/发送/停止按钮统一 `26×26` 对齐。
- **Turbo 警示双风格（`fullAccessTint`）**：默认「边界警戒」（冷绯红右侧外框 + 顶部警示斜纹 + `TURBO` 铭牌 + 四边绯红输入框 + 去重状态栏 `ONLINE | TURBO`，完整保留各元素画布底色），并保留「整屏染红（经典）」切换开关；`[Px]` 下双模式严守纯黑白。
- **可选 CRT 质感与液态玻璃实验（Beta）**：静态扫描线与增强 CRT 辉光独立开关，严格保障聊天正文、代码块与弹窗文字 **0 像素模糊**；内置零依赖 Chromium SVG 光学折射实验开关（默认关闭，静止 0 RAF）。
- **无损总开关**：关闭「启用 Hakimi Orbit 皮肤」瞬间还原官方原生界面，左侧 `Hakimi Universe` 入口与六大 `Hakimi Boost` 模块照常独立运行。

---

### 二、`Hakimi Boost` — 六大实用增强模块

所有功能模块共享统一事件总线（`src/features/shared.js`）与独立 `try/catch` 熔断器，任意模块支持独立热开关且彼此隔离。

#### 1. Codex 单屏双 Tab 模型选择器（`featModelPicker`）
- **单屏双 Tab 一体设计（`316px`）**：`Gemini` / `其他模型` 滑块 Tab 与底部常驻 **Reasoning Effort 药丸滑条** 同屏展示，零页面跳转；附带一键闪电切换、重置均衡档（`Medium`）与触感滴答音效，拖拽走单 CSS 变量 144Hz 零回流快路径。
- **分模型思考强度双层记忆**：自动记住每个模型上次使用的思考强度（`Low` / `Medium` / `High` / `Extra High`），同步落盘至 `localStorage` 与 `~/.gemini/antigravity/hakimi-universe/state.json`，跨重启不丢失。
- **Orchestrator 内联子模型胶囊 & Base UI 零闪烁桥接**：选中 Orchestrator 直接原地展开子模型胶囊并独立记忆档位；对 Antigravity 2.38+ Base UI 菜单做 0 帧隐身捕获，右上角可随时一键回退原生菜单。

#### 2. Codex 划词多条批注（`featCodexQuote`）
- 在 AI 回复正文中划选任意片段即弹出轻量批注浮标，支持逐条补充评论；多条引用收纳为输入框上方紧凑胶囊与可展开多行卡片，按会话严格隔离，发送后在用户气泡中自动折叠回显。

#### 3. 图片预览关闭按钮避让（`featMediaModalFix`）
- 自动将 Windows 桌面端全屏/放大图片预览右上角操作条安全下移、避开系统标题栏三键并放大点击热区，杜绝误关窗口。

#### 4. 聊天文件右键本地增强（`featFileCtx`）
- 在聊天内容中右键本地文件链接（`file:///`）或 Brain Artifact 卡片，直接调用 **在资源管理器中显示**（`explorer /select`）、**使用默认程序打开** 或 **选择打开方式**（Windows `OpenAs_RunDLL`），全部经本地 Token 鉴权接口 `/api/local-open` 安全调度。

#### 5. 输入栏上下文统计条（`featStatsBar`）
- 紧贴输入框下方单行展示：**对话轮次与工具步数**、**实时生成速度（`tok/s`）**、**累计 Token 与缓存命中率（`%`）**、**上下文窗口占用进度环**（支持 `512K / 1M` 刻度切换与跨重启持久化记忆）与 **自动压缩次数徽章**。
- 点击展开完整拆解浮层：实时呈现当前模型、新输入 / 缓存读取 / 输出 Token 拆解、首字延迟（**TTFT**）以及 `System Prompt`、`MCP 工具`、`子智能体`、`技能`、`插件`、`规则` 各分组占比。

#### 6. 宇宙航行日志（`featChronicle`）
- **显式隐私知情同意 + 随时一键撤回清空**：未授权前零扫描、零请求、零落盘；开启后仅只读本机安装与会话目录时间戳，绝不读取任何聊天正文或代码路径，随时可在弹窗底部或设置页二次确认撤回并清空 `chronicle.json`。
- **4 行趣味航行月报**：自动汇总 **本月活跃（含当前连续打卡与最长连航天数）**、**本月对话（含历史累计次数）**、**常驻时段（24 小时数据自动拟合最密集 4 小时窗口 + 本月 23:00–05:00 深夜出没次数）** 与 **哈基米手记（本机首次启航日期与已相伴天数）**。
- **6 枚随色板联动隐藏成就 & PNG 纪念卡导出**：解锁前展示谜语、解锁后展示达成条件与日期，图标默认暖金并随当前元素色板自动变色，支持一键预览并导出 `720×420` 本地纪念卡 PNG。

---

## English Product Guide

**Hakimi Universe** unifies a full visual skin (**`Hakimi Orbit`**) and six modular productivity upgrades (**`Hakimi Boost`**) for **Antigravity Desktop** into a single zero-ASAR, zero-dependency Node.js ESM sidecar plugin.

### `Hakimi Orbit` (Visual Skin)
- **5 Chemistry-Aligned Independent Palettes**: `[Ne] 10 · Neon` (`#090816` violet-gold glow discharge), `[H] 1 · Hydrogen` (`#0B1016` cool Balmer silver-frost), `[C] 6 · Carbon` (`#110F0B` warm graphite-amber lattice), `[Px]` 1-Bit Pixel Ink & Paper (strict monochrome Bayer dithering + System 7 headers + video-invert hover), and archived `[Ar] 18 · Argon` (`#080C24` cobalt arc, marked `官方已下架` at slot 5), all meeting WCAG `>= 5.5:1` contrast.
- **Twin Stage, 21 RGBA Portraits & 5 + 9 Transitions**: Decoupled `Twin Cruise` / `Portrait Only` / `Terminal Only` modes with 340ms GPU-only CRT beam retune flips; director-weighted curation across **21 true RGBA scenes** (8 Hakimi daily + 3×4 DeepSeek/ChatGPT/Claude guest arcs + rare low-weight 10-character **Family Photo** easter egg) and **21 matching 256×256 avatars**; 5 optical portrait reveal FX (`scan`, `shutter`, `wipe`, `iris`, `prism`) and 9 mathematical 58×15 ASCII terminal transitions (`starRelay`, `vortex`, `matrixRain`, `orbitalReveal`, `irisShutter`, `horizonSplit`, `scan`, `shift`, `decode`) with live `UPTIME` & `ORBIT XX-XX` telemetry.
- **Live Interactive Preview, Organic Random Sky & Privacy-Gated Weather**: Real-time Settings preview with cursor-reactive 2px pixel weather, draggable 3D Dot-Matrix Planet, zero-network 5-sky shuffle-bag **Random** weather with micro-climate shifts, opt-in **Local Weather** behind explicit privacy consent + one-click revoke/cache clear, and dual Boot Intro styles (`4.2s CRT` / `3D Dot-Matrix`).
- **Symmetrical Composer Glow, Official `TURBO` Alignment & Optional FX**: Uniform 4-sided soft-to-bright `:focus-within` composer glow for both Standard and `TURBO` modes, cool-crimson `TURBO` border-alert default (with classic full-canvas tint opt-in), optional blur-free CRT FX, opt-in zero-dependency SVG **Liquid Glass (Beta)**, and a non-destructive master toggle.

### `Hakimi Boost` (6 Isolated Feature Modules)
Each module runs behind an independent error circuit-breaker and can be toggled individually from **Settings → Hakimi Boost**:

| Module | Setting Key | Summary |
| :--- | :--- | :--- |
| **Codex Single-Screen Model Picker** | `featModelPicker` | `316px` dual-tab (`Gemini` / `Other`) panel with persistent 144Hz Reasoning Effort pill slider, Bolt/Reset shortcuts, inline Orchestrator sub-model pills, cross-restart per-model effort memory, and zero-flash Base UI bridging. |
| **Codex Multi-Annotation Quote** | `featCodexQuote` | Highlight reply text to attach multi-item quote pills & expandable review cards above the composer, isolated per conversation and cleanly collapsible inside sent bubbles. |
| **Media Modal Avoidance** | `featMediaModalFix` | Shifts full-screen image preview top-right controls clear of the Windows titlebar and enlarges click targets. |
| **Local File Context Menu** | `featFileCtx` | Right-click chat file links or Brain Artifact cards to Reveal in Explorer, Open with Default App, or invoke Windows "Open With" via token-gated `/api/local-open`. |
| **Input Context Telemetry Bar** | `featStatsBar` | Live turns, steps, speed (`tok/s`), cumulative tokens, cache hit %, persistent `1M / 512K` cap ring, compaction counter, TTFT, and prompt-group breakdown popover. |
| **Orbital Chronicle** | `featChronicle` | Privacy-consent-gated local voyage log (read-only filesystem timestamps only) featuring monthly active & streak days, monthly/total conversations, auto-fitted 4-hour peak activity window & late-night count, 6 palette-synced hidden achievements, exportable PNG voyage card, and one-click revoke/wipe. |

---

## Architecture / 架构、安全与工程原理

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                        Antigravity Desktop Window                        │
│  ┌────────────────────────────────┐  ┌────────────────────────────────┐  │
│  │  Hakimi Orbit (CSS + Stage JS) │  │  Hakimi Boost (6 Isolated Mods)│  │
│  │  • 5 Palettes, Pixel Sky & CRT │  │  • Shared Bus + Circuit Breaker│  │
│  │  • Twin Stage (21 RGBA / 7 ART)│  │  • Model Picker / Quote / Stats│  │
│  │  • Live Preview & F8 Diag      │  │  • File Ctx / Media / Chronicle│  │
│  └───────────────┬────────────────┘  └───────────────┬────────────────┘  │
└──────────────────┼───────────────────────────────────┼───────────────────┘
                   │  CDP WebSocket + Runtime.addBinding (idempotent)
                   │  127.0.0.1:0 Local HTTP Bridge (Strict Origin + Token)
┌──────────────────▼───────────────────────────────────▼───────────────────┐
│              Unified Sidecar Daemon (daemon/main.mjs)                    │
│  • Auto-discovers DevToolsActivePort & hot-injects bundles (Zero-ASAR)   │
│  • Strict Origin allowlist (zero ACAO: *) & timingSafeEqual token auth   │
│  • X-Daemon-Nonce lock probe (/health hides pid/nonce when unauth)       │
│  • Atomic disk state + revision lock -> ~/.gemini/antigravity/.../state  │
│  • Parses transcript.jsonl + LS RPC  -> /stats & /api/chronicle          │
│  • Dispatches safe local OS actions  -> /api/local-open                  │
└──────────────────────────────────────────────────────────────────────────┘
```

### Repository Layout / 仓库目录说明

```text
Hakimi-Universe/
├── plugin.json                         # Antigravity 插件清单
├── package.json                        # npm 脚本（0 外部运行时依赖）
├── daemon/
│   ├── main.mjs                        # 统一 CDP 热注入器 + Runtime.addBinding + 全端点鉴权本地微服务
│   ├── telemetry.mjs                   # transcript.jsonl 与 Language Server RPC 遥测采集器
│   ├── local-open.mjs                  # 本地文件路径 / Brain Artifact 解析与 Windows 外壳动作
│   └── sidecar.json                    # Sidecar 描述符（安装时自动写入当前机器 Node 路径）
├── src/
│   ├── skin-orbit/                     # Hakimi Orbit 皮肤源码（tokens, frame, crt, stage, pixel-dither, pixel-engines, orbital-art, orbital-scenes, copy, runtime）
│   └── features/                       # Hakimi Boost 总线（shared, bootstrap）、六大功能模块与 liquid-glass.js 光学实验引擎
├── LICENSE                             # PolyForm Noncommercial License 1.0.0
├── NOTICE.md                           # 上游衍生与第三方美术署名声明
├── .github/workflows/
│   ├── ci.yml                          # GitHub Actions 双端 CI（Ubuntu + Windows, Node 22）
│   └── release.yml                     # 推送 v* 标签自动过测并从 CHANGELOG.md 发布 GitHub Release
├── assets/
│   ├── logo.svg                        # 插件图标
│   ├── sprites/                        # 9 套真 RGBA WebP 首页立绘（8 套哈基米日常 + 1 套十人全家福彩蛋）
│   ├── guests/                         # 12 张三组访客串门图（DeepSeek / ChatGPT / Claude 各 4 幕）与配置示例
│   ├── avatars/                        # 21 套 1:1 场景联动特写头像（256×256 RGBA WebP）
│   └── archive/                        # v1.4 旧版立绘与头像轻量归档（不参与打包）
├── docs/screenshots/                   # 11 张最新实机功能与素材展示截图
├── scripts/
│   ├── build-and-install.mjs           # 打包资源、生成 CSS/JS Bundle、安装并注册到插件目录
│   ├── pack-assets.mjs                 # 静态图像打包器（校验单图/总包体积与访客分组）
│   ├── locator.mjs                     # Antigravity 路径与 DevToolsActivePort 定位器
│   ├── release.mjs                     # SemVer 评估、全量测试门禁与原子发版脚本
│   └── verify-live.mjs                 # 实机 CDP 挂载健康巡检
└── tests/                              # 7 个测试套件 · 111 项自动化测试（regression, model-picker, redlines, reliability, chronicle, quote, orbital-art）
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
# 运行全部 111 项自动化测试（回归、模型选择器、红线/性能/哨兵、可靠度、航行日志、划词批注、ASCII 与立绘）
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
1. 将自定义 `.webp` 或 `.png` 图像放入 `assets/sprites/`（`default` / `happy` / `cheerful` / `serious` / `confused` / `patrol` / `sleepy` / `companion` / `family`）、`assets/guests/`（`guest-deepseek*` / `guest-gpt*` / `guest-claude*`）或同名对应的 `assets/avatars/`（1:1 跟随立绘切换，详见 [assets/sprites/README.md](assets/sprites/README.md) 与 [assets/guests/README.md](assets/guests/README.md)）。
2. 重新执行 `npm run build` 并执行一次 `--once` 热注入（或重启 Antigravity）即可生效，全程无需修改任何业务代码。

### 内置诊断浮层与锚点漂移提示 / Built-in Diagnostics
- 在 Antigravity 窗口内按 **`F8`**（或点设置页最底部 **`打开诊断面板 (F8)`**）可呼出轻量诊断浮层，实时查看当前版本、各模块异常分类计数、DOM 哨兵锚点与性能指标；若连续 3 次检测到宿主关键 DOM 锚点漂移，设置页底部诊断按钮会自动切换金色高亮提示，常态零打扰。

---

## FAQ / 常见问题与回滚

- **Q：Antigravity 客户端自动更新后插件会失效吗？**  
  不会。Hakimi Universe 从不修改 `resources/app.asar`，Sidecar 会在客户端启动后自动通过 CDP 幂等注入。
- **Q：我只想用六大实用功能（模型选择器、统计条、航行日志等），不想要皮肤怎么办？**  
  打开左侧 **`Hakimi Universe`** 设置页，在「皮肤 · Hakimi Orbit」分页关闭总开关即可无损恢复官方原界面，`Hakimi Boost` 的 6 个功能会继续独立工作。
- **Q：航行日志和本地天气会上传我的数据吗？**  
  不会。两项功能均默认关闭并前置隐私知情同意协议；航行日志仅在本机只读目录时间戳并存于本地 `chronicle.json`，绝不读取聊天正文或代码路径，且两项权限均支持随时一键撤回并清空本地数据/缓存。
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

- **v1.8.0 — 星轨双层点阵终端影院、64 帧「星轨奔月」全宽图集、全皮肤浅色宿主免疫护盾与私货台词扩编 (2026-12-15 20:55)**
  - **新增**：推出默认启用的双分辨率异瞳点阵 Canvas 终端（含 64 帧全宽星光桥奔跑猫猫图集、眨眼异瞳、肉垫猫爪捕星、3D 猫耳跃迁座舱与 3 幕高密度星舰雷达，支持设置页一键热切经典 5 层 ASCII）；扩编首页与终端共 30+ 条偏执甜味私货台词与极客彩蛋日志
  - **修复与测试**：落地全皮肤浅色宿主免疫护盾，彻底根治 Antigravity 浅色模式下的白底白字用户气泡、浅色代码语法高亮发黑与 Tooltip/Boost 漏色，同时保持待机态无损恢复原生浅色；全量测试增至 **140 / 140 全绿**
- **v1.7.0 — [Px] 像素双生制版（黑曜墨纸 / 氰版蓝图）、隐藏页签时钟冻结与自动化工程门禁 (2026-12-15 19:35)**
  - **新增**：`[Px]` 升级为「黑曜墨纸 / 氰版蓝图」双制版切换（含普鲁士蓝晒图网格、5 层景深蓝图终端、2px Bayer 棋盘投影与 140ms 暗房曝光切版）；新增 WCAG 六色板对比度自检、硬编码色值审计、PNG dHash 视觉回归、离线审片台与 `build --check` CI 门禁
  - **修复与优化**：修复对话态像素云朵压字、`[Px]` 切台阶跃卡顿、输入框四边描边不均与右上角航行日志按钮极性不匹配；新增后台页签时钟冻结补偿与 `role="status"` 无障碍解耦；`orbit-skin.css` 瘦身至 `255.6 KB`，全量测试 **132 / 132 全绿**
- **v1.6.3 — 十人全家福透明底彩蛋、本地桥接全端点鉴权与 CORS 加固、宿主锚点漂移可见告警 (2026-12-14 18:19)**
  - **新增**：新增哈基米宇宙十人「Family 全家福」真 `RGBA` 透明底立绘与居中联动头像（`/ shutter.all_hands()` 三套轮换台词，极低权重自然偶遇）；新增宿主锚点漂移告警（合并进设置页底部诊断按钮，常态零打扰）
  - **安全**：彻底移除本地桥接 `Access-Control-Allow-Origin: *` 并对非本机 `Origin` 直接 `403`；为 `GET /stats` 与 `GET /api/model-memory` 补齐 token 鉴权及前端请求头；公开 `/health` 去 `pid`/`nonce`、单实例探活改走 `X-Daemon-Nonce` 验签
  - **后续体验打磨（main）**：宇宙航行日志升级为 4 行趣味月报（本月活跃与连续打卡 / 本月与累计对话 / 自动拟合 4 小时常驻时段与深夜出没 / 哈基米手记）；统一请求审查与 Turbo 输入框四边完整聚焦呼吸光晕；新增 GitHub Actions 自动发版流水线，全量测试增至 **111 / 111 全绿**
- **v1.6.2 — 首页 5 套 CRT/光学立绘转场与 9 套纯数学终端星轨转场全量轮演 (2026-12-13 23:37)**
  - **新增**：立绘轮播升级为 5 套无重复洗牌转场（`scan` / `shutter` / `wipe` / `iris` / `prism`，`[Px]` 自动 10 步阶跃）；终端新增 `vortex` / `matrixRain` / `irisShutter` / `horizonSplit` 共 9 套纯数学字符转场并在全 7 幕均匀轮演
  - **测试与工程**：新增全 9 套终端转场与 5 套立绘洗牌袋自动化守卫，全量测试增至 **107/107 全绿**
- **v1.6.1 — 元素化学命名与色相拉开、隐私知情同意与撤回、有机随机天气、导演权重、CRT 切台与官方 Turbo 对齐 (2026-12-13 23:10)**
  - **新增**：宇宙航行日志与本地天气像素天幕新增隐私知情同意协议与一键撤回清空；新增纯本地 5 象随机动态气象、星轨导演权重编排与 340ms 纯 GPU CRT 电子束切台演出
  - **优化与修复**：五张元素色卡去数字零重词对齐化学特质，`[H]` 与 `[Ar]` 彻底拉开色相；全面对齐官方 `TURBO` 命名并消除状态栏重复；「仅立绘 / 仅终端」锁定单舞台；根治空白页与设置开关竞态及 `keepalive` 跨域坑，全量测试 **106/106 全绿**
- **v1.6.0 — 官方元素独立空间色板、边界警戒、双生舞台、54组双套台词与零闪屏瘦身 (2026-12-13 20:37)**
  - **新增**：四大官方元素独立 10 级空间色板 + `[Ar]` 末位归档；推出「双生舞台」解耦权限与首屏舞台；推出默认冷绯红「边界警戒」并保留「整屏染红（经典）」选项
  - **优化与性能**：全 27 张立绘卡片升级 54 组双套随机台词；大幅压降布局重排与常驻内存，消除全屏模糊阴影与偶发闪屏

---

## Credits & License / 致谢与协议

- **License**：[PolyForm Noncommercial License 1.0.0](LICENSE)（个人学习、交流与非商业使用免费；商业用途须另行授权）。
- **Upstream & Attribution**：上游衍生关系与美术致谢详见 [NOTICE.md](NOTICE.md)。
