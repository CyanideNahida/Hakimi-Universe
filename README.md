<div align="center">

<img src="assets/logo.svg" width="96" height="96" alt="Hakimi Universe Logo" />

# Hakimi Universe

**哈基米宇宙 — 为 Antigravity Desktop 打造的零侵入星轨终端皮肤与高效交互套件**  
**Zero-ASAR Orbital Terminal Skin (`Hakimi Orbit`) & Interactive Power Suite (`Hakimi Boost`) for Antigravity Desktop**

[![Version](https://img.shields.io/badge/Version-v2.0.0--beta.1-7c6cff)](CHANGELOG.md)
[![License: PolyForm NC 1.0.0](https://img.shields.io/badge/License-PolyForm%20NC%201.0.0-amber.svg)](LICENSE)
[![Zero ASAR](https://img.shields.io/badge/Architecture-Zero--ASAR%20CDP%20Sidecar-7c6cff)](#architecture--架构安全与工程原理)
[![Zero Dependencies](https://img.shields.io/badge/Runtime%20Deps-0%20Packages-10b981)](#requirements--运行环境)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D22.4%20ESM-339933)](#requirements--运行环境)
[![Tests](https://img.shields.io/badge/Automated%20Tests-365%20Passing-22c55e)](#development--开发调试与自检)

**非商业同人衍生** · 改编自 KeithTMaxwell 的 Deepsea TUI，视觉参考 MisakaZentai，详见[署名与授权](NOTICE.md) · 可按许可署名非商业分享、制作视频，禁止商业转售，权利人提出要求即刻替换相关素材。

[最新亮点](#whats-new--最新亮点) · [视觉预览](#visual-showcase--视觉预览) · [中文产品手册](#中文产品手册) · [English Product Guide](#english-product-guide) · [架构与安全](#architecture--架构安全与工程原理) · [快速上手](#quick-start--三步快速上手) · [更新日志](#changelog--更新日志)

</div>

---

## What's New / 最新亮点

> **v2.0.0-beta.1 · 星轨工作台、流式质感、脉冲灯带与模块化懒加载重构**
> - **三大 2.0 旗舰按需体验模块** · 全新推出 **星轨航道工作台**（`Alt+G` 全历史提问速搜与最新轮次默认置底、`Alt+↑/↓` 声呐瞬跳、长代码块吸顶折叠、一键收起步骤）、**星轨流式质感**（原生 `CSS.highlights` 5 阶丝绒墨迹 + 零回流 GPU 平滑光标）与 **星轨脉冲灯带**（侧边栏多会话运行/待审批/完成微光 + 生成时输入框内壁 `1px` 贴边细光束，冷启动零拉取、空闲零帧耗）。
> - **模块化懒加载引擎与体积瘦身** · 将单体 `orbital-stage.js` 拆分为 4 大子系统与 6 组按需拉取的 JS + CSS 懒加载块（`/api/chunk/*` + SHA-256），合并 `Alt+O` 与 `Alt+K` 为单一 **统一星图指令舱**（7 色板 + `/api/archived` 归档恢复 + Prompt 模板变量）并移除冗余开关；首次 CDP 注入压至 **`1,245 KB`**（较 `v1.9` 净减 `136 KB`）。
> - **守护进程全链路加固** · 清零全部 17 项遗留架构/性能债务（`PERF-01`、`SYS-01..03`、`RISK-06..09`、`T3-10/11/14/18`），支持 SemVer Beta 预发布更新校验；全套 **365 项**自动化测试（23 套件）与 14 张视觉基线全绿，详见 [docs/BACKLOG.md](docs/BACKLOG.md)。

---

## Visual Showcase / 视觉预览

### 1. `[He] 2 · 氦辉桃（日冕谱线 · 桃金）` 首页实机与 `Gemini Helium` 联动（`v1.9.0` 新增）
> 严格对齐官方 `Gemini Helium` 元素谱系：深酒黑曜底（`#130B11`）配日冕桃粉（`#FF9EC2`）与暖日金（`#FFD89B`）双色高光，完整联动首页像素天幕、双层点阵终端双磷光、输入框与底部 `1M` 上下文遥测条。

<p align="center">
  <img src="docs/screenshots/helium-stage.png" alt="Hakimi Orbit He-2 Helium Corona Peach-Gold Live Stage" width="96%" />
</p>

### 2. 星轨双层点阵终端影院 · 4 幕哈基米电影级演出 × 多元素磷光实机
> 底层粗颗粒 4×4 Bayer 有序抖动点阵 + 磷光余晖拖尾 + `1px` 物理晶格缝，顶层原生高 DPI 锐利标注；左上为 64 帧全宽精烘 **`ORBITAL SPRINT`（星轨奔月）**，右上为 **`GRAVITY PAW`（猫爪引力井）**，左下为 **`TWIN-EYE AWAKEN`（异瞳初醒）**，右下为 **`ORBITAL WARP`（环形猫舱超光速跃迁）**，全 7 套色板配置异瞳双磷光实时联动。

<p align="center">
  <img src="docs/screenshots/terminal-cinema-showcase.png" alt="Hakimi Orbit Dual-Layer Dot-Matrix Terminal Cinema 4-Scene Multi-Palette Showcase" width="96%" />
</p>

### 3. 首页「双生舞台」· 双层点阵终端全屏实机（含极客滚动日志与 28 句陪伴台词）
> 点击左上角 `>_ 终端`（340ms 纯 GPU CRT 电子束翻面，或双生巡航下空白页空闲 45 秒自动切入）即可进入 7 幕点阵终端（4 幕电影级演出 + 3 幕高密度星舰雷达算力图，含 `decode / shift / scan` 像素对齐切幕、实时 `UPTIME` 与随机轨道扇区）；设置页可随时一键切回经典 58×15 5 层着色 ASCII 终端。

<p align="center">
  <img src="docs/screenshots/hero-full-access-v150.png" alt="Hakimi Orbit Dual-Layer Dot-Matrix Canvas Terminal Full Stage" width="96%" />
</p>

### 4. 首页「双生舞台」· 立绘首屏与四边完整 `TURBO` 边界警戒
> 彻底解耦「权限模式」与「首页舞台」：无论标准还是 Turbo，新开空白页默认首屏亮出按「星轨导演权重」编排的真 RGBA 立绘与 3 套轮换台词（5 套 CRT 光学转场无重复轮演）；左上角常驻 `>_ 终端` 翻面钮，右上角对称停靠 `✦ 航行日志`，右侧边框与输入框以冷绯红四边完整警戒提示 `TURBO` 状态。

<p align="center">
  <img src="docs/screenshots/hero-twin-stage.png" alt="Hakimi Orbit Twin Stage Portrait and Turbo Border Alert" width="96%" />
</p>

<details>
<summary>展开更多实机截图（5–13）· 立绘、设置、模型选择与上下文统计</summary>

### 5. `[Px] 像素制版 · 氰版蓝图（Cyanotype Blueprint）` 首页实机
> 普鲁士蓝工程晒图底色（`#0D2447`）配 `16px/64px` 细密制图网格、纯白硬边与 2px 蓝晒像素云层，顶部 `>_ 终端` / `✦ 航行日志` 与底部对称四边输入框严格保持 1:1 制版极性一致。

<p align="center">
  <img src="docs/screenshots/pixel-blueprint-stage.png" alt="Hakimi Orbit Pixel Cyanotype Blueprint Blank Stage" width="96%" />
</p>

### 6. 21 套真 RGBA 星轨立绘（8 哈基米日常 + 3×4 跨轨访客 + 十人「Family 全家福」彩蛋）
> 哈基米日常 8 套全场景 16:9 透明底立绘 + DeepSeek / ChatGPT / Claude 三组各 4 幕串门剧情（单人 → 来访 → 打闹 → 余韵）+ 极低权重自然偶遇的十人「Family 全家福」教室合影彩蛋；全量保留 `RGBA` 透明通道并做深底边缘反污染净化，自然融入任意暗色星轨画布。

<p align="center">
  <img src="docs/screenshots/hero-v150-showcase.png" alt="Hakimi Universe 21 Curated RGBA Hero Portraits and Family Easter Egg Showcase" width="96%" />
</p>

### 7. 21 套全场景 1:1 联动特写头像矩阵（256×256 Retina RGBA）
> 空白首页每切换到一张哈基米、访客或全家福立绘，左侧栏顶部品牌头像实时 1:1 同步切换到对应的特写头像；支持零改代码放入 `assets/avatars/` 热替换。

<p align="center">
  <img src="docs/screenshots/avatars-v150-grid.png" alt="Hakimi Universe 21 Scene-Following RGBA Avatars" width="96%" />
</p>

### 8. `Hakimi Orbit` — 元素周期表 `3×2` 六色板、实时交互预览台与 3D 点阵星体（`v1.9.0` 更新）
> 一体化右侧设置中枢：支持总开关零损还原、顶部实时交互预览台（鼠标扰动 2px 像素气象、点击触发流星/落雷、可拖拽 3D 点阵星体）、对称 **`3×2` 六套独立空间底色化学元素色卡**（含全新 **`[He] 2 · 氦辉桃`**）一键热切、纯本地 5 象随机动态天幕与隐私授权本地天气。

<p align="center">
  <img src="docs/screenshots/settings-orbit.png" alt="Hakimi Orbit Settings Panel and 3x2 Chemistry Palettes with Helium" width="92%" />
</p>

### 9. `[Px] 像素制版` 双版面（黑曜墨纸 / 氰版蓝图）与实时预览台
> 选中 `[Px]` 自动展开「黑曜墨纸 / 氰版蓝图」双制版切换器，支持 `2px` Bayer 棋盘硬投影、Mac System 7 条纹标题栏、140ms 暗房曝光切版闪刷与同步配色 3D 点阵星体。

<p align="center">
  <img src="docs/screenshots/pixel-live-preview.png" alt="Pixel Ink and Cyanotype Blueprint Dual-Plate Live Preview Stage" width="92%" />
</p>

### 10. 宇宙航行日志 · 4 行趣味月报与 6 枚随色板联动隐藏成就
> 经显式隐私知情同意后启用，仅只读本机时间戳即可呈现「本月活跃与连续打卡」「本月与累计对话」「自动拟合 4 小时黄金常驻时段与深夜出没」「哈基米手记」，配齐 6 枚暖金隐藏成就（解锁后展示解锁条件、随色板变色，含 `element_collector` 5 色在役谱系成就）、PNG 纪念卡导出与随时一键撤回清空。

<p align="center">
  <img src="docs/screenshots/chronicle-showcase.png" alt="Orbital Chronicle Monthly Report and 6 Hidden Achievements" width="96%" />
</p>

### 11. `Hakimi Boost` — 八大熔断隔离实用增强模块（`8 / 8 ACTIVE`）
> 八大效率功能彼此独立 `try/catch` 熔断隔离、随时单独热开关，即使关闭皮肤总开关也可持续独立运行并自动跟随原生浅/深色宿主。

<p align="center">
  <img src="docs/screenshots/settings-boost.png" alt="Hakimi Boost settings before v1.9.1" width="92%" />
</p>

### 12. Codex 单屏双 Tab 模型选择器（`Gemini Helium 新` + 144Hz 药丸滑条，`v1.9.0` 更新）
> 告别多层嵌套悬停菜单：`316px` 单屏集成双分类 Tab、按 `Hydrogen → Helium → Neon → Carbon` 排位的官方元素模型列表（自动收敛旧模型过期 `新` 标，保留 `Gemini Helium` 对齐 `16px` 徽标）、底部常驻 144Hz Reasoning Effort 药丸滑条（兼容 `Extra` 档位别名）、闪电快切/一键重置、Orchestrator 原地内联子模型胶囊与分模型跨重启双层持久化记忆。

<p align="center">
  <img src="docs/screenshots/model-picker-showcase.png" alt="Codex Single-Screen Dual-Tab Model Picker with Gemini Helium" width="84%" />
</p>

### 13. 对称聚焦呼吸光晕输入框 + 上下文遥测统计条与拆解浮层
> 输入框下方单行居中展示轮次、步数、生成速度（`tok/s`）、总 Token、缓存命中率、上下文占用环（支持 `512K / 1M` 刻度切换与跨重启持久化记忆）与压缩次数；点击展开模型名、新输入/缓存/输出拆解、首字延迟（TTFT）与各模块上下文占比。

<p align="center">
  <img src="docs/screenshots/composer-stats.png" alt="CRT Composer and Context Telemetry Popover" width="84%" />
</p>

</details>

### 14. 终端渲染热切（`点阵终端 / 经典字符`）与 `Liquid Glass (Beta)` 光学折射实验
> 在「02 / 舞台与体验」中可随时切换「点阵终端 / 经典字符」及双生舞台策略；下方「03 / CRT 质感」内置零依赖 Chromium SVG `feDisplacementMap` 与 RGB 色散液态玻璃实验开关（默认关闭，静止 0 RAF 零开销）。

<p align="center">
  <img src="docs/screenshots/liquid-glass-beta.png" alt="Terminal Renderer Selector and Liquid Glass Experimental Toggle in Settings" width="92%" />
</p>

---

## Why Hakimi Universe? / 为什么做哈基米宇宙？

| 维度 | 官方原生体验 | 传统 `app.asar` 魔改补丁 | **Hakimi Universe** |
| :--- | :--- | :--- | :--- |
| **客户端升级抗性** | — | 官方每次自动更新直接覆写 `app.asar`，补丁全部消失 | **零修改 `app.asar`**，官方 Sidecar + CDP 幂等热注入，升级无损续命 |
| **浅色宿主兼容性** | — | 暗色补丁常在浅色宿主下出现白底白字、代码发黑 | **全皮肤浅色宿主免疫护盾**：单点压制行内浅色变量、气泡与语法高亮，关皮无损还原浅色 |
| **模型与思考强度切换** | 多层嵌套悬停菜单，切换易丢档位记忆、打开有挂载延迟 | 容易随前端打包哈希变化彻底失效 | **单屏双 Tab 一体面板**：`316px` 零跳转切换 + 144Hz 药丸滑条 + 分模型双层记忆 |
| **会话消耗与航行统计** | 缺少实时速度、缓存命中率、上下文拆解与月度回顾 | 需外挂独立窗口或手动翻日志 | **输入框实时遥测条**（含 `1M / 512K` 记忆）+ **纯本地隐私授权航行日志** |
| **首页仪式感与视觉定制** | 单一常规界面 | 容易破坏层级、弹窗发糊或裸开本地接口 | **元素六色板（含 `[He]` 氦辉桃）+ `[Px]` 双制版 + 双层点阵影院**、正文零模糊、全端点鉴权零通配 CORS |
| **依赖与安装复杂度** | — | 常需 Python / Electron 解包重打包 | **0 第三方运行时依赖**，纯 Node.js >= 22.4 原生 ESM，一条命令构建即用 |

---

## 中文产品手册

**Hakimi Universe（哈基米宇宙）** 将一套模块化按需懒加载的星轨终端皮肤系统（**`Hakimi Orbit`**）与八大高频交互效率模块（**`Hakimi Boost`**）收束进同一个零依赖本地插件，由单一后台守护进程（`universe-daemon`）统一驱动。

### 一、`Hakimi Orbit` — 星轨终端皮肤系统

#### 1. 元素周期表六色板与 `[Px]` 双生制版（全 7 套配置自动通过 WCAG 对比度矩阵）

| 元素代号 | 主题名称 | 化学意象与独立空间配色 |
| :---: | :--- | :--- |
| **`[Ne]`** | 10 · 氖霓虹 | 辉光放电 · 紫金（深空紫晶底 `#090816` 配霓虹电紫与暖金高光） |
| **`[He]`** | 2 · 氦辉桃 | 日冕谱线 · 桃金（深酒黑曜底 `#130B11` 配日冕桃粉 `#FF9EC2` 与暖日金 `#FFD89B` 高光） |
| **`[H]`** | 1 · 氢星白 | 巴尔末系 · 冰白（星白钛灰冷银底 `#0B1016` 配氢白与冰青刻度） |
| **`[C]`** | 6 · 碳金晶 | 石墨晶格 · 熔金（纯暖炭黑曜石底 `#110F0B` 配琥珀香槟金高光） |
| **`[Px]`** | 像素制版（双版面） | **`黑曜墨纸`**：纯黑白 1-Bit 抖动 + `2px` Bayer 棋盘硬投影 + System 7 标题栏<br>**`氰版蓝图`**：普鲁士蓝晒图底 `#0D2447` + `16px/64px` 制图网格 + 140ms 暗房曝光切版 |
| **`[Ar]`** | 18 · 氩弧蓝 `官方已下架` | 深蓝电弧（深钴蓝放电空间 `#080C24` 配电钴蓝与弧光青，归档末位供手动固定） |

#### 2. 首页「双生舞台」· 21 套真 RGBA 立绘与双层点阵终端影院
- **三档舞台策略（`heroStageMode`）+ 终端渲染热切（`terminalRenderer`）**：提供 **`双生巡航（默认）`** / **`仅立绘`** / **`仅终端`**，并在设置页提供 **`点阵终端（默认）`** 与 **`经典字符`** 原地热切（无 2D Canvas 环境自动静默回退经典 ASCII）。双生巡航下新开空白页默认先亮立绘，空闲 45 秒自动巡航切入点阵终端（敲字零吞键无缝唤醒），左上角随时支持 **340ms 纯 GPU CRT 电子束调谐** 60fps 顺滑翻面。
- **双分辨率异瞳点阵 Canvas 终端（`orbital-terminal-canvas.mjs`）**：
  - 底层粗颗粒缓冲走 4×4 Bayer 有序抖动查表量化（2 万像素单帧中位数 `0.038 ms`）与 `0.01ms` 磷光余晖衰减缓冲，硬边缘放大叠加 `1px` 物理点阵晶格缝，顶层叠加原生高 DPI（`dpr <= 2`）防碰撞锐利排版标注；配齐 `decode / shift / scan` 三类像素对齐切幕与 `full / narrow / micro` 三档响应式拓扑。
  - **4 幕哈基米电影级演出**：`星图归巢 · ORBITAL SPRINT`（64 帧全宽 `216×78` 按需加载的 WebP 图集，猫猫沿弧形双轨星光桥四拍狂奔、踢起星尘火花并腾空拍亮四角星晶）、`异瞳初醒 · TWIN-EYE AWAKEN`（尖猫耳紫金竖瞳眨眼与 Wink）、`猫爪引力井 · GRAVITY PAW`（4 颗发光肉垫猫爪拍散星晶与引力波环）、`环形猫舱 · ORBITAL WARP`（第一视角猫耳座舱 3D 超光速跃迁与星环行星）。
  - **3 幕高密度星舰雷达算力图**：`注意力星图 · STAR-ATTN`、`星轨记忆检索 · CHRONICLE`、`解码分支树 · COLLAPSE`，全 7 套色板配置双磷光同步变色，并配套 28 句偏执甜味陪伴台词与极客彩蛋滚动日志。
- **21 套真 `RGBA` 立绘、1:1 联动头像与 3 套随机台词**：内置 8 套哈基米日常立绘 + **DeepSeek / ChatGPT / Claude** 三组各 4 幕独立循环串门剧情 + **十人「Family 全家福」透明底彩蛋**（低权重自然偶遇，3 套专属台词），全 21 套均带 256×256 Retina 联动特写头像；10 张哈基米日常卡各配 3 套无连号随机变体（含温柔日常与黑糖甜病娇私货），搭配星轨导演权重与 5 套光学立绘转场 / 9 套经典 ASCII 数学转场。

#### 3. 2px 像素星轨天幕、实时交互预览台与双风格开机演出
- **实时交互预览台**：在设置页顶部无需退出即可实时试玩六套色板、2px 像素气象（鼠标扰动、点击触发流星/落雷）与可拖拽 **3D 点阵星体**；非空对话态自动压暗像素天幕并叠加上边缘渐隐蒙版，绝不遮挡正文。
- **有机「随机」与隐私授权「本地天气」**：零网络、免授权的「随机」天幕采用 5 象无重复袋装抽签与 2–4 分钟自然微气候流转；「本地天气」严格前置隐私知情同意协议，未同意零外网请求，已同意随时可一键撤回并清空缓存。
- **开机星轨点火动画**：支持 `4.2s CRT 五幕` 与 `3D 点阵星体` 双风格冷启动演出，点击或按 `Esc` 秒跳，播完彻底销毁零常驻开销；隐藏页签自动冻结时钟补偿，切回不跳帧。

#### 4. 全皮肤「浅色宿主免疫护盾」、官方 `TURBO` 警示与无损总开关
- **浅色宿主免疫护盾**：在 `tokens.css` 单点以 `!important` 接管 Antigravity 浅色模式写入 `<html style>` 的全量行内变量（`color-scheme: dark`、`--onyx-*`、`--glass*`、`--content`、`--shell`、`--placeholder`、`--link`、`--editor-diff-*` 等），并在 `frame.css` 独立兜底用户消息气泡 `.agy-user-bubble`、`.theme-light .token` 代码语法高亮与 `.reactTooltipComponentlight` 浅色浮窗；待机态（Standby）严格排除护盾，关皮即还原原生浅色。
- **对称聚焦呼吸光晕输入框 & Turbo 边界警戒**：请求审查（紫金）与 Turbo（冷绯红）均统一为「失焦柔光 → 聚焦四边完整提亮」，`[Px]` 墨纸与蓝图统一为对称四边 `1px / 2px` 锐利边框；Turbo 保留各元素画布底色，以边框、铭牌和状态灯提示权限。
- **可选 CRT 质感、液态玻璃实验（Beta）与无损总开关**：静态扫描线与增强 CRT 辉光独立开关，正文与代码块严格 **0 像素模糊**；内置零依赖 Chromium SVG 液态玻璃实验（默认关闭，静止 0 RAF）；关闭皮肤总开关瞬间还原官方原生界面，`Hakimi Boost` 八大功能继续独立运行。

---

### 二、`Hakimi Boost` — 九大实用增强模块

所有功能模块共享统一事件总线（`src/features/shared.js`）与独立 `try/catch` 熔断器，任意模块支持独立热开关且彼此隔离。

#### 1. Codex 单屏双 Tab 模型选择器（`featModelPicker`）
- **单屏双 Tab 一体设计（`316px`）**：`Gemini` / `其他模型` 滑块 Tab 与底部常驻 **Reasoning Effort 药丸滑条** 同屏展示，零页面跳转；完整支持 **`Gemini Helium`**（按 `Hydrogen → Helium → Neon → Carbon` 排位，智能收敛旧模型过期 `新` 标并保持 `16px` 居中对齐），附带一键闪电切换、重置均衡档（`Medium`）与触感滴答音效，拖拽走单 CSS 变量 144Hz 零回流快路径。
- **分模型思考强度双层记忆**：自动记住每个模型上次使用的思考强度（`Low` / `Medium` / `High` / `Extra High`，兼容 `Extra` 独立别名及 Helium 无记录默认 `High` 兜底），同步落盘至 `localStorage` 与 `~/.gemini/antigravity/hakimi-universe/state.json`，跨重启不丢失。
- **Orchestrator 内联子模型胶囊 & Base UI 零闪烁桥接**：选中 Orchestrator 直接原地展开子模型胶囊并独立记忆档位（每会话一次静默刷新子菜单缓存）；对 Antigravity 2.38+ Base UI 菜单做 0 帧隐身捕获，右上角可随时一键回退原生菜单。

#### 2. Codex 划词多条批注（`featCodexQuote`）
- 在 AI 回复正文中划选任意片段即弹出轻量批注浮标，支持逐条补充评论与按会话草稿持久化（上限 12 组、7 天自动清理，空白页纯内存隔离）；多条引用收纳为输入框上方紧凑胶囊与可折叠多行卡片，支持 `⋮⋮` FLIP 重排与一键复制完整 Review Markdown，发送后在用户气泡中自动折叠回显。

#### 3. 聊天文件右键本地增强（`featFileCtx`）
- 在聊天内容中右键本地文件链接（`file:///`）或 Brain Artifact 卡片，直接调用 **在资源管理器中显示**（`explorer /select`）、**使用默认程序打开** 或 **选择打开方式**（Windows `OpenAs_RunDLL`），全部经本地 Token 鉴权接口 `/api/local-open` 安全调度。

#### 4. 输入栏上下文统计条（`featStatsBar`）
- 紧贴输入框下方单行展示：**对话轮次与工具步数**、**实时生成速度（`tok/s`）**、**累计 Token 与缓存命中率（`%`）**、**上下文窗口占用进度环**（支持 `512K / 1M` 刻度切换与跨重启持久化记忆）与 **自动压缩次数徽章**。
- 点击展开完整拆解浮层：实时呈现当前模型、新输入 / 缓存读取 / 输出 Token 拆解、首字延迟（**TTFT**）以及 `System Prompt`、`MCP 工具`、`子智能体`、`技能`、`插件`、`规则` 各分组占比。

#### 5. 宇宙航行日志（`featChronicle`）
- **显式隐私知情同意 + 随时一键撤回清空**：未授权前零扫描、零请求、零落盘；开启后仅只读本机安装与会话目录时间戳，绝不读取任何聊天正文或代码路径，随时可在弹窗底部或设置页二次确认撤回并清空 `chronicle.json`。
- **4 行趣味航行月报**：自动汇总 **本月活跃（含当前连续打卡与最长连航天数）**、**本月对话（含历史累计次数）**、**常驻时段（24 小时数据自动拟合最密集 4 小时窗口 + 本月 23:00–05:00 深夜出没次数）** 与 **哈基米手记（本机首次启航日期与已相伴天数）**。
- **6 枚随色板联动隐藏成就 & PNG 纪念卡导出**：解锁前展示谜语、解锁后展示达成条件与日期（其中 `element_collector` 同步覆盖全 5 套在役元素色板，保留老用户已解锁状态），图标默认暖金并随当前元素色板自动变色，支持一键预览并导出 `720×420` 本地纪念卡 PNG。

#### 6. 统一星图指令舱（`featCommandDeck`）
- 按 `Alt+K`（可改 `Ctrl+Shift+K` / `Alt+P`）打开统一命令中枢，一站式切换全部 7 套元素色板（含 `[Px]` 电子墨水与工程蓝图）、按需检索与一键恢复 `/api/archived` 已归档会话、热切 Boost 开关与舞台模式，或插入支持动态上下文变量的本地 Prompt 片段（`{{selection}}`、`{{clipboard}}`、`{{file}}`、`{{cwd}}`、`{{date}}`、`{{time}}`、`{{cursor}}`）。

#### 7. 星轨航道工作台（`featOrbitalWorkbench`）
- 对话区左缘与原生轮次圆点中轴对齐的轻量目录入口（`Alt+G`），默认定位到最新轮次，支持经 `/api/turns` 读取全历史提问目录并标出「上下文压缩」节点、`Alt+↑/↓` 声呐瞬跳、一键收起全部展开步骤以及 48 行以上已完成长代码块吸顶折叠。

#### 8. 星轨流式质感（`featOrbitalFeel`）
- 采用原生 `CSS.highlights` API 实现 5 阶丝绒墨迹流式显色（零 DOM 改写、跳过代码块与表格），并配备 FastDOM 零回流 GPU 平滑光标，遇中文输入法、框选、失焦、切页或遮挡自动交还原生光标。

#### 9. 星轨脉冲灯带（`featOrbitalPulse`）
- 侧边栏多会话运行/待审批/后台完成微光指示与非侵入式 `[N]` 标题提醒，配合主会话生成期间紧贴输入框内壁的 `1px` 细扫光束；冷启动零拉取、空闲严格 0 FPS。

---

## English Product Guide

**Hakimi Universe** unifies a modular lazy-loading visual skin (**`Hakimi Orbit`**) and eight modular productivity upgrades (**`Hakimi Boost`**) for **Antigravity Desktop** into a single zero-ASAR, zero-dependency Node.js ESM sidecar plugin.

### `Hakimi Orbit` (Visual Skin)
- **6 Chemistry Palettes & `[Px]` Dual-Plate System (7 WCAG-Verified Modes)**: `[Ne] 10 · Neon` (`#090816` violet-gold), **`[He] 2 · Helium`** (`#130B11` corona peach-pink & solar gold), `[H] 1 · Hydrogen` (`#0B1016` cool Balmer frost), `[C] 6 · Carbon` (`#110F0B` warm obsidian-amber), **`[Px]` Dual-Plate** (`Obsidian Ink` 1-bit Bayer checkerboard dither + `Cyanotype Blueprint` Prussian `#0D2447` with `16px/64px` drafting grid and 140ms darkroom exposure flash), and archived `[Ar] 18 · Argon` (`#080C24` cobalt arc) arranged in a balanced `3×2` card grid.
- **Dual-Layer Dot-Matrix Canvas Terminal Cinema (Default, Hot-Swappable with Classic 5-Layer ASCII)**:
  - Coarse 4×4 Bayer ordered-dither geometry + `0.01ms` phosphor persistence trails + `1px` physical LED cell grid + native high-DPI sharp typography with collision pruning, pixel-aligned `decode / shift / scan` handoffs, and `full / narrow / micro` responsive topologies across all 7 heterochromia dual-tone phosphor palettes.
  - **4 Hakimi Cinematic Acts + 3 High-Density Starship Radar HUDs**: `ORBITAL SPRINT` (64-frame full-bleed `216×78` baked WebP atlas of a cosmic cat galloping across a starlight bridge under a crescent moon), `TWIN-EYE AWAKEN` (blinking/winking heterochromia cat eyes), `GRAVITY PAW` (glowing 4-toe-bean paw swatting an orbiting star crystal), `ORBITAL WARP` (first-person 3D cat-ear hyperspace cockpit), plus `STAR-ATTN`, `CHRONICLE`, and `COLLAPSE` radar consoles, paired with 28 captions and geek terminal logs.
- **Universal Light-Host Self-Defense Shield**: Single-point `!important` bridge neutralizing Antigravity's inline Light-Mode `<html>` variables (`--onyx-*`, `--glass*`, `--content`, `--shell`, `--editor-diff-*`, `color-scheme`), `.agy-user-bubble` user bubbles, `.theme-light .token` syntax highlighting, and light tooltips—while keeping Standby 100% excluded so toggling the skin off restores native Light Mode cleanly.
- **Twin Stage, 21 RGBA Portraits, Live Preview & Optional FX**: Decoupled `Twin Cruise` / `Portrait Only` / `Terminal Only` modes with smooth 60fps 340ms CRT beam flips, 21 true RGBA portraits + 21 matching 256×256 avatars (8 Hakimi daily with 3 dialogue variants each + 3×4 DeepSeek/ChatGPT/Claude guest arcs + rare 10-character Family Photo), cursor-reactive 2px Pixel Sky with conversation-mode auto-dimming, draggable 3D Dot-Matrix Planet, zero-network Random sky & consent-gated Local Weather, hidden-tab clock freeze, optional blur-free CRT FX, and opt-in zero-dependency SVG **Liquid Glass (Beta)**.

### `Hakimi Boost` (9 Isolated Feature Modules)
Each module runs behind an independent error circuit-breaker and can be toggled individually from **Settings → Hakimi Boost**:

| Module | Setting Key | Summary |
| :--- | :--- | :--- |
| **Codex Single-Screen Model Picker** | `featModelPicker` | `316px` dual-tab (`Gemini` / `Other`) panel with `Gemini Helium` ordering (`Hydrogen → Helium → Neon → Carbon`), clean `New` badge hygiene, persistent 144Hz Reasoning Effort pill slider (`Extra` alias support), Bolt/Reset shortcuts, inline Orchestrator sub-model pills, cross-restart per-model effort memory, and zero-flash Base UI bridging. |
| **Codex Multi-Annotation Quote** | `featCodexQuote` | Highlight reply text to attach multi-item quote pills & collapsible review cards with per-conversation draft persistence, FLIP drag-reorder, and one-click Review Markdown copy. |
| **Local File Context Menu** | `featFileCtx` | Right-click chat file links or Brain Artifact cards to Reveal in Explorer, Open with Default App, or invoke Windows "Open With" via token-gated `/api/local-open`. |
| **Input Context Telemetry Bar** | `featStatsBar` | Live turns, steps, speed (`tok/s`), cumulative tokens, cache hit %, persistent `1M / 512K` cap ring, compaction counter, TTFT, and prompt-group breakdown popover. |
| **Unified Command Deck** | `featCommandDeck` | Press `Alt+K` (`Ctrl+Shift+K` / `Alt+P`) for all 7 palettes (including `[Px]` ink & blueprint), lazy `/api/archived` search/restore, Boost switches, stage controls, and dynamic local prompt snippets (`{{selection}}`, `{{clipboard}}`, `{{file}}`, `{{cwd}}`, `{{date}}`, `{{time}}`, `{{cursor}}`). |
| **Orbital Workbench** | `featOrbitalWorkbench` | Center-aligned left-rail full-history outline (`Alt+G`, opens at latest turn), `Alt+↑/↓` sonar jump, one-click step collapse, and sticky fold bars for 48+ line completed code blocks. |
| **Orbital Feel** | `featOrbitalFeel` | Native `CSS.highlights` 5-step velvet ink streaming (zero DOM mutation) + FastDOM GPU smooth composer caret with IME/occlusion/blur auto-yield. |
| **Orbital Pulse** | `featOrbitalPulse` | Zero-idle-FPS sidebar multi-session running/waiting/done lightbands, non-intrusive `[N]` title badge, and 1px inset composer work beam while generating. |
| **Orbital Chronicle** | `featChronicle` | Privacy-consent-gated local voyage log (read-only filesystem timestamps only) with `409` event-journal replay, idempotent batch retries, monthly stats, 6 palette-synced achievements, PNG export, and one-click revoke/wipe. |

---

## Architecture / 架构、安全与工程原理

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                        Antigravity Desktop Window                        │
│  ┌────────────────────────────────┐  ┌────────────────────────────────┐  │
│  │  Hakimi Orbit (Lazy-Chunk UI)  │  │  Hakimi Boost (8 Isolated Mods)│  │
│  │  • 7 Modes + Light-Host Shield │  │  • Shared Bus + Circuit Breaker│  │
│  │  • 4 Subsystems + 3 Lazy Chunks│  │  • Model Picker / Quote / Stats│  │
│  │  • Twin Stage (21 RGBA / 7 DOT)│  │  • Deck / Alt+O Palette / Log  │  │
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
├── CONTRIBUTING.md                     # 工程红线、预算守卫与视觉审片贡献指南
├── daemon/
│   ├── main.mjs                        # 统一 CDP 热注入器 + Runtime.addBinding + 全端点鉴权本地微服务
│   ├── telemetry.mjs                   # transcript.jsonl 与 Language Server RPC 遥测采集器
│   ├── local-open.mjs                  # 本地文件路径 / Brain Artifact 解析与 Windows 外壳动作
│   └── sidecar.json                    # Sidecar 描述符（安装时自动写入当前机器 Node 路径）
├── src/
│   ├── core/                           # 共享核心引擎（chunk-loader, event-bus, host-adapter, feature-registry, resource-loader, drag-reorder, toast 等）
│   ├── skin-orbit/                     # Hakimi Orbit（subsystems/* 4 大核心子系统 + lazy/* 3 组按需懒加载块 + CSS/Canvas/Pixel 引擎）
│   └── features/                       # Hakimi Boost 总线（shared, bootstrap）、八大功能模块（含 Alt+O 星轨命令面板）与 liquid-glass.js
├── LICENSE                             # PolyForm Noncommercial License 1.0.0
├── NOTICE.md                           # 上游衍生与第三方美术署名声明
├── .github/workflows/
│   ├── ci.yml                          # GitHub Actions 双端 CI（Ubuntu + Windows, Node 22 + CSS 预算门禁）
│   └── release.yml                     # 推送 v* 标签自动过测并从 CHANGELOG.md 发布 GitHub Release
├── assets/
│   ├── logo.svg                        # 插件图标
│   ├── sprites/                        # 9 套真 RGBA WebP 首页立绘（8 套哈基米日常 + 1 套十人全家福彩蛋）
│   ├── guests/                         # 12 张三组访客串门图（DeepSeek / ChatGPT / Claude 各 4 幕）与配置示例
│   ├── avatars/                        # 21 套 1:1 场景联动特写头像（256×256 RGBA WebP）
│   ├── terminal/                       # 64 帧全宽「星轨奔月」双通道点阵图集（hakimi-leap-atlas.webp）
│   └── archive/                        # v1.4 旧版立绘与头像轻量归档（不参与打包）
├── preview/
│   ├── palette-audit.html              # 离线 7 套色板可读性与对比度审片台
│   └── terminal-canvas-demo.html       # 离线 7 幕 × 7 套色板 × 3 尺寸双层点阵终端审片台
├── docs/screenshots/                   # 14 张最新 v1.9.0 实机功能与视觉展示截图
├── scripts/
│   ├── build-and-install.mjs           # 打包资源、校验 CSS 预算（--check）、生成 Bundle 并安装注册
│   ├── bake-leap-atlas.py              # 64 帧「星轨奔月」双通道点阵图集离线烘焙脚本
│   ├── pack-assets.mjs                 # 静态图像打包器（校验单图/总包体积与访客分组）
│   ├── visual-regression.mjs           # 零依赖 PNG 解码 + 64-bit dHash 感知哈希视觉回归工具
│   ├── locator.mjs                     # Antigravity 路径与 DevToolsActivePort 定位器
│   ├── release.mjs                     # SemVer 评估、全量测试门禁与原子发版脚本
│   └── verify-live.mjs                 # 实机 CDP 挂载健康巡检
└── tests/                              # 21 个测试套件 / 369 项自动化测试（含懒加载架构、守护进程加固、Boost 并发、Alt+O 命令面板、双层点阵与视觉回归）
```

---

## Requirements / 运行环境

- **OS**：Windows 10 / 11（主力适配平台；文件右键 `explorer.exe` / 打开方式与图片预览标题栏避让为 Windows 专属）
- **Node.js**：`>= 22.4.0`（原生 ESM、稳定内置 `WebSocket` / `fetch` / `node:test`，**无需执行 `npm install`**）
- **Host**：Antigravity Desktop（自动读取 `DevToolsActivePort`，深色 / 浅色模式均原生兼容）

---

## Host Compatibility Matrix / 实测兼容矩阵

| 平台 | Antigravity Desktop | Node.js | 验证范围 |
| --- | --- | --- | --- |
| Windows 10 / 11 | 2.37.x–2.38.x | >= 22.4.0 | 主力适配平台，具体小版本以本机自检和窗口验证为准 |
| Linux | 2.37.x–2.38.x | >= 22.4.0 | CI 覆盖构建与模拟宿主，桌面实机待验证，Windows 专属功能除外 |

侧栏或主面板连续三次探测缺失时进入安全模式，暂时隐藏首页舞台与品牌卡片，保留皮肤、设置入口和 F8。两处锚点恢复后自动退出。紧凑窗口仅缺标题菜单不会进入安全模式。

## Quick Start / 三步快速上手

### 方式 A：GitHub Release 一键安装 / 升级

1. 安装 Node.js 22.4.0 或更新版本，从 [Releases](https://github.com/CyanideNahida/Hakimi-Universe/releases) 下载带安装脚本的 `hakimi-universe-v*.zip` 并解压。无需 Git 或 npm。
2. Windows 双击 `install.cmd`，也可在 PowerShell 运行 `.\install.ps1`。Linux / macOS 在解压目录运行 `sh install.sh`。升级时解压新版并重复此步。若窗口未更新，请重启 Antigravity。
3. 在解压目录运行 `node doctor.mjs --sanitize` 自检。卸载前可用 `node uninstall.mjs --dry-run` 预览，再运行 `node uninstall.mjs`。插件目录会被移除，个人设置保留在插件目录之外。

### 方式 B：源码构建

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

`npm run test:all` 依次检查构建预算、自动化测试和视觉基线。Windows 与 Ubuntu CI 运行 `npm run visual:check`，对照 `visual-baseline.json` 比较仓库截图的 64 位 dHash，缺图、多图或距离超过 8 都会失败。CI 不启动桌面客户端，截图未更新时无法发现界面变化。请在人工复核新图后再更新基线。

本机保持窗口可见，用 `node scripts/visual-regression.mjs --live --baseline settings-local.json --record` 单独记录皮肤和功能两个设置页。复查时去掉 `--record`，保持相同窗口尺寸和缩放。

在设置页或 F8 面板点击「复制诊断」，或运行 `npm run doctor -- --sanitize`，检查脱敏结果后再提交问题。

```powershell
# 运行全部自动化测试（回归、模型选择器、红线/浅色护盾、双层点阵、WCAG 对比度、颜色审计与视觉回归）
npm test

# 校验 CSS 体积红线与静态资源完整性（无写盘，CI 同款门禁）
node scripts/build-and-install.mjs --check

# 修改源码或素材后重新打包并同步到本机插件目录
npm run build

# 记录 / 比对 64-bit dHash 视觉回归基线
npm run visual:record
npm run visual:check

# 通过 CDP 实时巡检当前 Antigravity 窗口的注入状态与健康度
npm run verify

# 自动评估当前改动是否需要跳版本号（none / patch / minor / major）
npm run release:suggest
```

### 自定义立绘、头像与访客 / Hot-Swapping Visual Assets
1. 将自定义 `.webp` 或 `.png` 图像放入 `assets/sprites/`（`default` / `happy` / `cheerful` / `serious` / `confused` / `patrol` / `sleepy` / `companion` / `family`）、`assets/guests/`（`guest-deepseek*` / `guest-gpt*` / `guest-claude*`）或同名对应的 `assets/avatars/`（1:1 跟随立绘切换，详见 [assets/sprites/README.md](assets/sprites/README.md) 与 [assets/guests/README.md](assets/guests/README.md)）。
2. 重新执行 `npm run build` 并执行一次 `--once` 热注入（或重启 Antigravity）即可生效，全程无需修改任何业务代码。

### 内置诊断浮层与锚点漂移提示 / Built-in Diagnostics
- 在 Antigravity 窗口内按 **`F8`**（或点设置页最底部 **`打开诊断面板 (F8)`**）可呼出轻量诊断浮层，实时查看当前版本、各模块异常分类计数、DOM 哨兵锚点与性能指标；若连续 3 次检测到宿主关键 DOM 锚点漂移，设置页底部诊断按钮会自动切换金色高亮提示，常态零打扰。

---

## FAQ / 常见问题与回滚

- **Q：Antigravity 客户端在浅色模式下开皮肤会出现白底白字吗？**  
  不会。`v1.8.0` 内置全皮肤「浅色宿主免疫护盾」，自动接管浅色宿主的行内变量、用户气泡、代码语法高亮与浮窗；而且绝不篡改宿主本身的外观设置，关闭皮肤总开关后即刻无损恢复原生浅色。
- **Q：Antigravity 客户端自动更新后插件会失效吗？**  
  不会。Hakimi Universe 从不修改 `resources/app.asar`，Sidecar 会在客户端启动后自动通过 CDP 幂等注入。
- **Q：我只想用八大实用功能（模型选择器、统计条、航行日志、指令舱、命令面板等），不想要皮肤怎么办？**<br>
  打开左侧 **`Hakimi Universe`** 设置页，在「皮肤 · Hakimi Orbit」分页关闭总开关即可无损恢复官方原界面，`Hakimi Boost` 的 8 个功能会继续独立工作。
- **Q：航行日志和本地天气会上传我的数据吗？**  
  两项功能均默认关闭。航行日志仅在本机读取目录时间戳并存于本地 `chronicle.json`。启用天气后会请求 IP 定位和天气服务，详见[安全说明](SECURITY.md)。
- **Q：如何查看或备份持久化配置？**  
  所有设置与分模型思考强度记忆均保存在 `~/.gemini/antigravity/hakimi-universe/state.json`。
- **Q：之后如果用 nvm 切换了 Node 版本或挪动了 Node 安装路径，守护进程启动失败怎么办？**  
  `npm run build` 在本机安装时会将当前 `node.exe` 路径写入已安装的 `sidecar.json`；若后续更换了 Node 路径，重新执行一次 `npm run build` 即可自动刷新。
- **Q：如何彻底关闭或卸载？**  
  在源码目录执行 `npm run uninstall`，或在解压目录执行 `node uninstall.mjs`，然后重启 Antigravity。

---

## Changelog / 更新日志

完整历史补丁记录请见 **[CHANGELOG.md](CHANGELOG.md)**。

- **v2.0.0-beta.1 — 星轨工作台、流式质感、脉冲灯带与模块化懒加载重构 (2026-12-29 19:50)**
  - **新增**：推出按需懒加载 **星轨航道工作台（`Alt+G`）**（全历史提问速搜默认置底、与原生圆点 `0px` 中轴对齐、长代码吸顶折叠）、**星轨流式质感**（`CSS.highlights` 5 阶显色 + 防穿透 GPU 平滑光标）与 **星轨脉冲灯带**（侧边栏多会话微光 + 生成态 `1px` 输入框内壁扫光）。
  - **架构与精简**：拆分单体引擎为 4 大子系统 + 6 组按需分片并增强无损 CSS 压缩，首次 CDP 注入降至 `1,245 KB`；将 `Alt+O` 能力整合进单一 **统一星图指令舱（`Alt+K`）** 并移除冗余 `featMediaModalFix`；清零全套 17 项遗留架构/性能债务并支持 Beta 预发布更新校验。
  - **验证**：23 个测试套件 **365 / 365** 自动化测试全绿，14 张视觉基线距离均为 0。
- **v1.9.10.1 — 隐私撤回与多窗口同步加固、归档竞态与拖拽落点修复 (2026-12-29 09:00)**
  - **修复**：统一航行日志撤回删除态与 6s 硬超时交接；新增逐字段 `_consentTimestamps` 与跨窗口同步，防止旧窗口复活已撤回隐私授权并统一严格布尔口径；修复归档筛选覆盖报错、恢复/刷新竞态及写死「前 50 页」提示；FLIP 拖拽松手重算最终落点。
  - **验证**：280 项自动化测试通过，14 张视觉基线距离均为 0。
- **v1.9.10 — 季节限定下架与进阶实验舱精简 (2026-12-27 00:26)**
  - **优化**：圣诞季结束，正式下架圣诞星轨彩蛋（`Noel Orbit`）及全部关联样式、铃音、点阵特效与设置开关，自动清理旧配置与热更新属性。
  - **验证**：267 项自动化测试通过，14 张视觉基线距离均为 0。
- **v1.9.9.1 — 全栈三路可靠性加固、隐私撤回兜底与内存防漏 (2026-12-26 23:59)**
  - **修复**：守护进程原子锁 / 注入后置落戳 / 时间戳保护 / 归档 50 页分页；天气撤回中止请求、AudioContext 释放、Safe Mode 完整挂起、观察器空值解绑与待机 Hero 宽度恢复；航行日志持久化待删重试、模型选择器先解析再隐身、Orchestrator 精确档位、批注发送确认、`stats-bar` 空值修复与 Windows `#` 路径保留。
  - **验证**：272 项自动化测试通过，14 张视觉基线距离均为 0，`skinCss` 降至 `212,306 B`。
- **v1.9.9 — 原生触感打磨、设置页瘦身与紧凑窗哨兵修复 (2026-12-26 19:05)**
  - **新增**：空白首页立绘原生阻尼拖拽切幕（无进度条与数字干扰，概率与权重和自然等待完全一致）；指令舱与划词批注支持 `⋮⋮` 把手 FLIP 磁性拖拽排序。
  - **修复**：修复 Windows 紧凑窗因原生不含 `title-menu-bar` 而常驻误报 `⚠ 锚点漂移` 的问题。
  - **优化**：移除「界面动效」与「Turbo 警示风格」冗余开关（常驻动效并跟随系统无障碍减弱动态效果偏好，永久锁定边界警戒，`skinCss` 净减 12.7 KB）；移除 `04 / SYSTEM` 顶部三张开发者素材统计大卡片与构建说明（收归 `F8` 诊断浮层），让「已归档对话」与「版本更新」直接置顶。
  - **验证**：237 项自动化测试通过，14 张视觉基线距离均为 0。

---

## Credits & License / 致谢与协议

- **License**：[PolyForm Noncommercial License 1.0.0](LICENSE)（个人学习、交流与非商业使用免费；商业用途须另行授权）。
- **Upstream & Attribution**：上游衍生关系与美术致谢详见 [NOTICE.md](NOTICE.md)。
