# Changelog / 更新日志

All notable changes to **Hakimi Universe** are documented in this file.  
Version format follows [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`
- **PATCH (`1.0.x`)**: User-facing bug fixes, UI alignment/layering hotfixes, compatibility or security patches.
- **MINOR (`1.x.0`)**: New feature modules, new model/element themes, or major UX upgrades.
- **MAJOR (`x.0.0`)**: Breaking config/architecture changes or major Antigravity host generation rewrites.

---

## v2.0.4 — 双轴自适应排版与跨缩放容器流式布局 (2026-12-31 22:16)

### Improved / 自适应与布局优化
- **物理像素密度轴（`@media (max-resolution: 1.05dppx)`）**：
  - 在 `tokens.css` 的 `:root` 层引入 `--orb-fs-micro` 与 `--orb-fs-meta` 语义微字号变量：125%+ 高分缩放保持原版纤细观感（`9.5px` / `10.5px`），100% 缩放（`dpr <= 1.05`）自动抬升至 `10.5px` / `11px` 以保障物理像素清晰度，跨不同缩放比例的多显示器拖拽时当帧自动切换；
  - 底部状态栏与输入统计条分别接入 `--orb-fs-micro` 与 `--hu-fs-meta`（含脱离皮肤独立运行时的低分屏兜底规则）。
- **容器几何空间轴（`@container` + `clamp()`）**：
  - **空屏 Hero 欢迎舞台**：`layout-engine.js` 与 `stage.css` 将宽度封顶由固定 `440px` 升级为 `Math.max(440, Math.min(540, Math.round(stageBox.width * 0.34)))`（继续受 16:9 高度与水平边距约束），标题与副标题改用 `clamp()` 随容器宽度连续微调；
  - **阅读列宽三档流式化（`density.css`）**：`compact` / `standard` / `spacious` 分别升级为 `clamp(660px, 50vw, 780px)`、`clamp(760px, 56vw, 940px)`、`clamp(880px, 66vw, 1120px)`，兼顾 125% 原手感、100%/2K 宽屏展开与半屏防挤；
  - **设置页与像素实时舞台全容器化**：主容器宽度改为 `clamp(680px, 66cqi, 940px)`，6 元素色板网格按 `@container orb-settings` 自动在 3 列（>560px）/ 2 列（<=560px）/ 1 列（<=380px）之间切换，`.orb-sv-live-stage` 折行条件从整窗 `@media (max-width: 640px)` 修正为 `@container orb-settings (max-width: 520px)`；
  - **底栏与输入统计条分级优雅退让**：底部状态栏按 `<1120px`（藏日期）→ `<900px`（藏 `TURN` 并收紧间距）→ `<720px`（藏 `SKY` 胶囊）分级让位，始终保留命令、`ACTIVE`、`TURBO` 安全警示与设置入口；输入统计条按 `<1020px`（先隐 `tok/s`）→ `<820px`（再隐总 token 计数）分级退让，避免窄屏硬截断核心上下文占比与 `512K/1M` 刻度；
  - **像素天空弹性封顶**：对话态 `skyCap` 由 `340px` 放宽至 `400px`、欢迎态由 `420px` 放宽至 `480px`。

### Fixed / 问题修复
- **默认侧边栏品牌卡窄栏误触发修复（`stage.css`）**：默认 `246px` 侧边栏下品牌卡内容区宽正好 `210px`，此前直接命中 `@container orb-brand (max-width: 210px)` 导致头像被误压成 `40×40px`、副标题压成 `8.5px`；阈值收紧至 `185px`，恢复默认宽度下的 `50×50px` 头像与 `9.5px` 副标题。

### Engineering & Tests / 测试加固
- 更新 `orbital-redlines.test.mjs` 与 `wave3-craft.test.mjs` 补齐双轴分辨率 Token、容器查询、流式阅读列宽与分级退让断言，全量 **399 / 399** 自动化测试（23 个测试套件）与 14 张视觉基线全部通过。

---

## v2.0.3 — 后台失焦零重绘防闪屏与脉冲灯带纯合成层优化 (2026-12-31 00:30)

### Fixed / 问题修复
- **Windows Electron 44 后台挂机防闪屏（统一失焦 + 可见性门控）**：
  - 针对宿主 `--disable-features=CalculateNativeWinOcclusion` 导致窗口被遮挡时 `document.hidden` 仍保持 `false` 的特性，在 `shared.js` 暴露 `hub.canAnimate()`（要求 `focused && visible`）并同步维护根节点 `html[data-hu-bg="1"]`；
  - 失焦瞬间冻结 `#agy-orbital-pixel-sky` 画布绘制、暂停 `125ms` 心跳、`1s` 状态栏时钟、`1.8s` 布局轮询、Hero 故障/翻台计时、设置页预览引擎与演示定时器，清零底栏/品牌卡脉冲及全部 `infinite` CSS 动画；恢复前台时顺延过期流星/闪电/故障截止时间，杜绝切回瞬间补炸；
  - 移除 `#agy-orbital-frame-overlay` 全视口残留的 `transform: translateZ(0) !important`（保留 `contain: strict` 隔离），消除多余全屏 GPU 合成层。
- **脉冲灯带与 Boost 后台渲染优化（`Orbital Pulse` / `Orbital Feel` / `Stats Bar` / `Workbench`）**：
  - 将 `Orbital Pulse` 侧边栏 `hu-pulse-row` 的主线程 `background-position` 重绘替换为纯 GPU `transform: translate3d` 滑条，失焦时移除 `#hu-pulse-beam` 并释放 `will-change: auto`（同时保留后台完成未读 `[N]` 标题提醒）；修复原先 `:is(...::before, ...::after)` 非法选择器导致 `data-agy-motion="off"` 无法停止侧边栏脉冲的缺陷；
  - `Orbital Feel` 失焦清墨迹并暂停观察器；`Stats Bar` 失焦停 2s 轮询与数字滚轮（失焦热装仍静态渲染初始条）；`Orbital Workbench` 推迟非前台几何同步。

### Engineering & Tests / 测试加固
- 新增 7 项失焦静音、空首页 180s 零故障、50 次 Alt+Tab 零泄漏与 Pulse CSS 守卫回归测试，全量 **399 / 399** 自动化测试（23 个测试套件）与 14 张视觉基线全部通过。

---

## v2.0.2 — 修复文件预览同名侧栏按钮误折叠与本地桥接避让禁连端口 (2026-12-30 22:20)

### Fixed / 问题修复
- **分屏文件/图片预览主导航框误收起修复（`Hakimi Orbit`）**：
  - 打开右侧文件或图片预览页时，宿主会在预览窗右上角额外渲染一个同样带有 `data-testid="sidebar-toggle"` 的文件树切换按钮且在 DOM 中排在主侧栏按钮之前；
  - 新增 `findPrimarySidebarToggle()` 排除 `[data-testid="sidebar-split"]` / `[role="region"]` 内部按钮并按最靠近左上角锁定主导航切换按钮，同时更新 `syncMoodObserverScope()` 观察目标，彻底消除预览分屏时 `/ hakimi.nav` 左框、品牌卡与侧栏入口消失及 `/ orbital.core` 右框左移遮挡 `+ 新建对话` 的问题。
- **守护进程回环桥接自动避开 WHATWG / Chromium 禁连端口（`daemon/main.mjs`）**：
  - Windows 低区间随机端口分配到 `6000`、`6665–6669`、`6697`、`10080` 等浏览器禁连端口时，Electron 渲染进程与 Node `fetch()` 会直接以 `ERR_UNSAFE_PORT` / `bad port` 拒绝连接；
  - `startUnifiedBridgeServer()` 新增 `isFetchUnsafePort()` 检测，撞上禁连端口时暂持旧句柄重绑直至获取安全端口后再统一释放，根治偶发性桥接/懒加载失联。

### Engineering & Tests / 测试加固
- 新增同名双 `sidebar-toggle` 折叠与禁连端口自动重绑专项回归测试，全量 **392 / 392** 自动化测试（23 个测试套件）与 14 张视觉基线全部通过。

---

## v2.0.1 — 模型选择器闪电拉满最高档与重置回次高档 (2026-12-30 19:15)

### Improved / 优化与调整
- **模型选择器快捷按钮语义重写（`featModelPicker`）**：
  - 左侧闪电按钮（`[data-hu-fast="1"]`）改为一键拉满当前模型最高思考档位（`n - 1`，如四档模型直达 `Extra High`、三档模型直达 `High`），拉满时触发峰顶触感滴答音与到达光晕；
  - 右侧重置按钮（`[data-hu-reset="1"]`）改为统一回退至对比闪电降一级（`Math.max(0, n - 2)`，四档模型回到 `High`、三档模型回到 `Medium`），避免与最高档重叠；
  - 两个按钮的悬停提示（`title`）按当前模型实际档位动态刷新。

### Engineering & Tests / 测试加固
- 新增三档模型闪电/重置与动态提示回归用例，全量 **390 / 390** 自动化测试（23 个测试套件）与 14 张视觉基线全部通过。

---

## v2.0.0 — 模块化懒加载架构、三大星轨新功能与发版前红队全面加固 (2026-12-30 08:40)

### Highlights / 正式版核心交付
- **模块化按需懒加载引擎**：将原单体 `orbital-stage.js` 拆分为 4 大核心子系统（`layout-engine`、`telemetry-observer`、`status-signals`、`terminal`）与 6 组按需鉴权拉取的 JS + CSS 分片（`settings`、`diagnostics`、`boot-intro`、`orbital-workbench`、`orbital-feel`、`orbital-pulse`，经 `/api/chunk/*` + SHA-256 核验），在纳入全部 2.0 新功能与安全加固后，首次 CDP 注入总载荷稳定在 **`1,251.5 KB`**（较 `v1.9` 净减 `129.7 KB`，6 项字节预算全部绿灯）。
- **三大 2.0 旗舰按需效率模块**：
  - **星轨航道工作台（`Orbital Workbench`, `Alt+G` / `Alt+↑/↓`）**：对话区左缘窄导轨与原生轮次圆点中轴 `0px` 对齐（独立 CSS `translate: 13px 0`），按需拉取 `/api/turns` 全历史提问目录并默认精准定位至最新一轮底部，支持 `Alt+↑/↓` 声呐瞬跳、一键收起全部展开步骤与 48 行以上已完成长代码块吸顶折叠。
  - **星轨流式质感（`Orbital Feel`）**：基于原生 `CSS.highlights` API 实现 5 阶丝绒墨迹流式显色（零 DOM 改写、跳过代码块与表格），搭配 FastDOM 零回流 GPU 平滑光标与输入法/遮挡/失焦自动交还机制。
  - **星轨脉冲灯带（`Orbital Pulse`）**：侧边栏多会话运行/待审批（中英文标签全覆盖）/后台完成微光指示与非侵入式 `[N]` 标题提醒，生成态紧贴输入框内壁渲染 `1px` 细扫光束，冷启动零拉取、空闲严格 0 FPS。
- **统一星图指令舱（`Command Deck`, `Alt+K`）与精简收敛**：将原 `Alt+O` 能力完整并入单一星图指令舱（7 套官方元素色板、`/api/archived` 懒加载搜索与单飞归档恢复、模块热开关与动态上下文变量模板），移除冗余 `featMediaModalFix` 与独立 `Alt+O` 入口，全套 `Hakimi Boost` 收敛为 9 大零重叠实用模块。

### Security, Upgrade & Privacy Hardening / 发版前红队 31 项全面加固
- **旧稳定版 `v1.9.10.1` 无损直升与分片完整性校验**：发行包与构建产物同步提供 `dist/chunks/` 与 `bundle/chunks/` 兼容副本；更新器、运行校验器与 `/api/chunk/*` 服务统一强制校验 12 份分片清单与 SHA-256 哈希，杜绝旧版直升丢分片或残缺安装误过检。
- **隐私撤权与航行日志后端强边界**：
  - 设置持久化将普通偏好与 `weatherConsent` / `chronicleConsent` 分轨比对时间戳，全局快照过期时仍合并更新的撤权字段，同毫秒打平强制保留 `false`；
  - `DELETE /api/chronicle` 独立零扫描清空路径并引入单调递增 `consentEpoch`，`GET` / `POST` 强制核验磁盘持久化授权状态（`POST` 在读取请求体后二次复核，拒收旧代次重放），前后端共同移除明文项目前缀 `labelHint` 并对齐知情同意说明。
- **CDP 宿主隔离、Zero-ASAR 洁净度与本地打开加固**：
  - 探针、注入与 binding 绑定前统一校验宿主窗口身份（`HOST_CHECK`），非宿主 localhost 页面零设置、零 Token 下发，初始化失败或卸载时对称清理桥接全局变量与样式；
  - `local-open.mjs` 移除 Windows `cmd.exe` 壳调用、拒收 UNC/远程路径、高风险可执行扩展名自动降级定位，已知会话 ID 时严格限定在对应目录绝不串会话；
  - 移除遗留清理脚本中的 ASAR 操作入口与美术脚本中的硬编码本机路径，新增全仓跟踪文件绝对路径泄漏检测。
- **异步生命周期与边界竞态收口**：
  - 懒加载器新增挂载票据所有权、桥接换代重置与指数退避（`2s -> 6s -> 15s -> 30s`），无桥接冷启模块在 `bridge:updated` 抵达后自动唤醒；
  - 修复 Workbench 切页/回首页残留旧会话列表、`mergeLiveTail` 重复追加行、列表重绘监听器累积以及首帧提前读取全历史等热点（后端改为按字节偏移增量解析）；
  - 修复 Command Deck 关窗后过期归档恢复劫持路由、多输入框定向歧义、Model Picker 失败档位污染记忆与全局 `[role="listbox"]` 捕获样式越界（改为定向 `[data-hu-mp-stealth="1"]`）、Orbital Feel 中文输入法合成期模拟光标误重现、Pulse 误删外部标题前缀与 Quote 误清草稿等问题；
  - 修复 Windows CRLF 下发版脚本日志顺序、预发布版本号解析、`doctor` 默认只读模式与实机截图懒加载等待，发行包补齐 `CHANGELOG.md` 与 `SECURITY.md`。

### Engineering & Tests / 测试与验证
- 全量 **389 / 389** 自动化测试通过（23 个测试套件，含 `v1.9.10.1` 真实跨版本升级、乱序撤权、非宿主 CDP 隔离、路径防泄漏与前端竞态专项回归），14 张视觉基线距离均为 0，Electron 44 真机实测 492 轮长会话 `0px` 中轴对齐与全 12 分片加载通过。

---

## v2.0.0-beta.1 — 星轨工作台、流式质感、脉冲灯带与模块化懒加载重构 (2026-12-29 19:50)

### Added / 新增功能
- **星轨航道工作台（`Orbital Workbench`, `Alt+G` / `Alt+↑/↓`, `featOrbitalWorkbench`）**：
  - 新增本机鉴权接口 `GET /api/turns`，对话区左缘导航圆点正上方精确中心对齐悬浮目录入口（`0px` 中轴对齐并自动避让星轨边框），打开默认自动定位至最新对话底部；
  - 支持全历史提问目录速搜（含「上下文压缩」分隔线）、`Alt+↑` / `Alt+↓` 瞬跳与 720ms 星轨声呐脉冲、一键收起全部展开思考/工具步骤，以及 48 行以上已完成长代码块吸顶折叠与滚动锚点补偿。
- **星轨流式质感（`Orbital Feel`, `featOrbitalFeel`）**：
  - 基于浏览器原生 `CSS.highlights` API 实现 5 阶丝绒墨迹流式显色（零 DOM 改写、跳过代码块与表格、上限 48 区、停产即归零）；
  - 新增 FastDOM 零回流 GPU 平滑光标（`[Px]` 模式自动切为 7px 1-bit 反色块光标），遇中文输入法、框选、失焦、切页、遮挡（`elementFromPoint` 检测）或减动效立即退隐还原。
- **星轨脉冲灯带（`Orbital Pulse`, `featOrbitalPulse`）**：
  - 侧边栏多会话状态灯带：运行中行底 `1.5px` 渐变流光、待审批/待输入行左 `2px` 暗金呼吸条、后台跑完亮静态完成竖条与未读 `[N]` 标题提示（尊重宿主原生 `(N)` 不叠标）；
  - 主会话生成期间沿 `.surface-composer-card` 内壁贴边渲染 `1px` 细扫光束，冷启动零拉取、空闲与切后台彻底卸载零帧耗。
- **统一星图指令舱升级（`Command Deck`, `Alt+K`, `featCommandDeck`）**：
  - 将原 `Alt+O` 星轨命令面板能力完整并入单一星图指令舱，一站直达全部 7 套官方元素色板（含 `[Px]` 电子墨水 / 工程蓝图双极性）、`/api/archived` 已归档会话懒加载搜索与一键恢复、皮肤待机/舞台/Boost 模块快捷开关，以及支持动态模板变量（`{{selection}}`/`{{clipboard}}`/`{{file}}`/`{{cwd}}`/`{{date}}`/`{{time}}`/`{{cursor}}`）与 Web Locks 跨窗同步的本地 Prompt 片段。
- **划词多条批注草稿持久化与 Review Markdown 一键复制（`Codex Quote`）**：
  - 批注草稿按会话 ID 独立持久化（上限 12 组、7 天自动过期，空白路由保持纯内存隔离不落盘），支持 3 条起折叠/展开与一键复制完整多行 Review Markdown（含剪贴板降级回退）。

### Removed & Streamlined / 精简与收敛
- 移除冗余的「图片预览关闭按钮避让（`featMediaModalFix`）」模块与开关，以及重复的 `Alt+O` 独立入口，将 `Hakimi Boost` 收敛为 9 个零重叠实用模块。
- `scripts/styles.mjs` 无损 CSS 压缩增强（保留引号、十六进制转义后代空格、`calc()` 与空自定义属性值），在纳入全部懒加载分片后仍释放约 `6.3 KB` 样式预算余量。
- 升级 `daemon/updater.mjs`、`scripts/release.mjs` 与 GitHub Release 工作流原生支持 SemVer 预发布版本号（如 `2.0.0-beta.1` 自动标记 GitHub Pre-release，并在未来正式版 `2.0.0` 发布时自动识别可升级）。

### Architecture & Performance / 引擎架构与性能飞跃
- **真正按需懒加载架构（`src/core/chunk-loader.js` + `/api/chunk/*`）**：
  - 将 443.9 KB 单体 `orbital-stage.js` 拆分为 4 个核心子系统（`layout-engine`、`telemetry-observer`、`status-signals`、`terminal`）与 6 组真正按需加载的 JS + CSS 懒加载块（`settings`、`diagnostics`、`boot-intro`、`orbital-workbench`、`orbital-feel`、`orbital-pulse`），经本机鉴权 `/api/chunk/*` 拉取并由 SHA-256 清单校验；
  - `skinCss` 降至 **`175.3 KB`**，`featCss` 降至 **`7.5 KB`**，`standbyCss` 降至 **`6.9 KB`**，首次 CDP 注入总载荷压在 **`1,245.0 KB`**（较 `v1.9` 净减 **`136.2 KB`**，6 项字节预算全部绿灯）。
- **全套待办性能债务清零（`PERF-01` / `P2-07`–`P2-11` / Layout Read-Write 分离）**：
  - `PERF-01` 分区 `statusObserver`：结构观察器按活动作用域分区，待机态彻底挂起皮肤遥测，同时保留流式工具活动与错误节点的实时精准检测；
  - `Layout READ/WRITE` 阶段分离，集中采集宿主几何并缓存，避免布局抖动；
  - `P2-07` 待机态节点引用身份比对，同形 React 替换 `<main>` 或侧栏即刻重排；
  - `P2-09` Canvas 点阵模式下彻底跳过 ASCII 帧栅格化与缓存分配（自动在 2D Canvas 不可用时无缝回退经典 ASCII）；
  - `P2-10` `F8` 诊断浮层改为按键值单元格原地更新，消除整树 `innerHTML` 重建；
  - `P2-11` 虚拟列表冷启动续接保护，目标行暂未渲染时不误删 `lastSession`。

### Reliability & Hardening / 守护进程与交互可靠性加固
- **守护进程全链路加固（`SYS-01` / `SYS-02` / `SYS-03` / `BUG-08` / `RISK-06`–`RISK-09`）**：
  - `SYS-01` 热更新跨目录事务日志与开机/安装器/`doctor` 幂等崩溃恢复；
  - `SYS-02` Language Server 凭证轮换重试、节流与缓存失效框架（接入自定义凭据源时支持无重启热切；若宿主轮换环境变量注入的 LS 凭据且无外部发现接口，需重启 Sidecar 获取新凭据）；
  - `SYS-03` 受控 `--supervised-handover` 优雅交接、2 秒桥接关闭截止保护与 PID 复用防误判守卫；
  - `BUG-08` `transcript.jsonl` 小文件全前缀校验与大文件定期完整复核；
  - `RISK-06` 开发构建与热装统一原子分段切换、目录身份校验、非托管本地文件保留、Windows 锁目录按文件回退与 `.tmp.*` 清理；守护进程增加瞬态换目录 `ENOENT` 重试；
  - `RISK-07` 打包缓存键纳入 `meta.json` 与实际内容哈希；`RISK-08` CDP Binding 显式握手状态机与瞬态断连观察器保留；`RISK-09` Windows 卸载有界重试与同盘兄弟改名安全清理。
- **Boost 并发与边界加固（`T3-10` / `T3-11` / `T3-14` / `T3-18`）**：
  - `T3-10` 指令舱粘贴取消确认机制，精准区分异步受理与静默拒收，杜绝重复插入；
  - `T3-11` 指令舱与批注草稿引入 Web Locks + 跨窗口 `storage` 实时刷新，基于唯一 UID 安全合并离线变更；
  - `T3-14` 航行日志 `409` 冲突事件重放与 `X-Chronicle-Batch-Id` 幂等重传，防止丢包重复计数；
  - `T3-18` 隐藏窗口 Mutation 脏标并在恢复可见时单次补刷。

### Engineering & Tests / 测试加固
- 全量 **365 / 365** 自动化测试通过（23 个测试套件，含 `v200-daemon-hardening`、`v200-boost-evolution`、`v200-lazy-architecture`、`v200-orbital-workbench`、`v200-orbital-feel`、`v200-orbital-pulse`），14 张视觉基线距离均为 0。

---

## v1.9.10.1 — 隐私撤回与多窗口同步加固、归档竞态与拖拽落点修复 (2026-12-29 09:00)

### Fixed / 问题修复
- **航行日志撤回协调与重授权保护**：
  - 统一 `chronicle.js` 与 `orbital-stage.js` 的删除态同步（`chronicle:deletion-state` + generation 守卫）：删除确认后同步清理双方待删标记，避免重新授权积累新记录后在关闭开关 + 桥接刷新时误发旧 `DELETE`；
  - 首次撤回删除失败重试期间关闭「航行日志」开关时，立即将待删任务移交给设置页兜底删除并补齐覆盖 `fetch()` 与 `res.json()` 的 6000 ms 硬超时，杜绝异常挂起锁死重试。
- **多窗口隐私授权防回滚与严格布尔校验**：
  - 守护进程与浏览器端引入逐字段 `_consentTimestamps` 及跨窗口 `storage` 同步（同毫秒打平优先保留撤回），防止另一窗口修改无关设置或保存 `lastSession` 时把已撤回的航行日志 / 本地天气授权悄悄复活；
  - 浏览器端 `weatherConsent` / `chronicleConsent` 统一收紧为严格 `=== true`，与守护进程清洗口径完全一致。
- **已归档面板与 FLIP 拖拽边界修复**：
  - 已归档面板显式维护 `loading / loaded / error` 状态，加载失败后输入筛选关键词不再误显示「当前没有已归档的对话」；
  - 引入变更版本与请求序号守卫，防止先发后至的 `/api/archived` 响应复活已恢复对话；后端返回真实 `pagesScanned` 与 `truncatedReason`，前端按实际扫描页数提示而非写死「前 50 页」；
  - `drag-reorder.js` 在 `pointerup` 时按松手 `clientY` 重算最终目标行索引，修复快速跨行松手时少移一格的边角问题。

### Engineering & Tests / 测试加固
- 新增 13 项针对性回归测试并加固 Hero 快滑确定性断言，全量 **280 / 280** 自动化测试通过，14 张视觉基线距离均为 0。

---

## v1.9.10 — 季节限定下架与进阶实验舱精简 (2026-12-27 00:26)

### Improved / 优化与精简
- **下架圣诞星轨限定彩蛋（Noel Orbit）**：圣诞季结束，正式移除 `christmasEgg` 设置项、`christmas.css` 懒加载样式、底栏 `* NOEL` 铃音按钮、点阵星树/雪幕渲染与节日台词覆盖，进一步精简 `03 / LAB（进阶实验舱）` 与运行包体。
- 读取旧配置或热更新时自动忽略退役的 `christmasEgg` 字段并清理 `data-orb-christmas` 属性。

### Engineering & Tests / 测试加固
- 将 `christmasEgg` 纳入退役配置回归守卫，全量 **267 / 267** 自动化测试通过，14 张视觉基线距离均为 0。

---

## v1.9.9.1 — 全栈三路可靠性加固、隐私撤回兜底与内存防漏 (2026-12-26 23:59)

### Fixed / 问题修复
- **守护进程、注入与热更新加固**：
  - `injection.mjs` 改为在 `(0, eval)(jsText)` 执行并确认运行时就绪后再提交版本/Hash 标记，防止注入异常被误判为成功安装；
  - `acquirePidLock()` 改为原子排他锁（`wx`）并移除异常时的 `fail-open` 放行；巡检与热更新共享串行队列，避免跨版本生成重叠；
  - 修复同值设置写入后模型记忆覆盖时间戳防回退、以及纯记忆通道漏传逐模型 `_memoryTimestamps` 的问题；
  - 热更新在 Windows 目录替换及回滚重命名上增加 5 次退避重试，诚实区分 `runningVersion` / `installedVersion` / `restartRequired`，并仅在目标窗口实测就绪后才上报 `hotReloaded: true`；
  - 已归档会话列表分页上限由 5 页提升至 50 页并检测重复分页令牌，区分 RPC 畸形响应与连接超时；
  - 修复 `local-open.mjs` 与 `file-ctx.js` 将有效 Windows 路径中的字面 `#`（如 `C#` 目录或 `part#2.md`）误当行号锚点截断的问题，并正确透传打开失败错误。
- **星轨皮肤生命周期、隐私撤回与内存防漏**：
  - 本地天气撤回权限或卸载时立即 `abort` 在途的 `ipwho.is` / `Open-Meteo` 请求并在每次 `await` 后复核授权，彻底杜绝撤回后仍回写缓存；
  - 为像素微音效 `AudioContext` 补充 `disposeAudio()` 销毁路径；
  - Safe Mode 激活时完整挂起 Hero/终端/心率/像素天幕渲染并释放原生首页问候；
  - 所有 `ResizeObserver` 与观察器改用空值感知解绑，切至模块页时立即释放游离 DOM 树；`applyCssVarDiff` 按元素身份校验并随待机清空，修复开关皮肤后重建 Hero 丢失 `--orb-hero-stage-w` 的问题；
  - 修复输入冷却期间像素天幕恢复定时器被误清及非 `streaming` 状态切换遗漏，并清理 5 处无用死 CSS（`skinCss` 再降至 `212,306 B`）。
- **Boost 七大模块边界与交互修复**：
  - 航行日志撤回授权持久化待删标志，断连或卸载后在重连时继续重试 `DELETE` 直到确认清盘，并修复跨午夜活跃日漏记；
  - 模型选择器改为先解析原生菜单成功后再应用隐身类、超时必清隐身类，杜绝宿主改版时菜单变全透明幽灵；Orchestrator 缺档时不再静默点击中间档并篡改记忆；修复多窗口离线记忆互踩与 `Escape` 关闭归还焦点；
  - 划词批注改为确认宿主受理发送后再清空批注，保留缩进与换行校验并补全 IME 组合态守卫；指令舱插入前校验原草稿未被改动；FLIP 拖拽提交前校验 DOM 节点连通与顺序；
  - 修复输入栏统计条 `contextTokens: null` 被转为 `0%` 覆盖真实百分比的问题，隔离模块冲突检测器异常，并补齐中文边栏选择器 `[aria-label="边栏"]`。

### Engineering & Tests / 测试加固
- 新增 35 项专项回归测试，全量测试跃升至 **272 / 272 通过**，14 张视觉基线距离均为 0。

---

## v1.9.9 — 原生触感打磨、设置页瘦身与紧凑窗哨兵修复 (2026-12-26 19:05)

### Added / 新增功能
- **首页立绘阻尼拖拽翻卡**：空白首页原生支持按住立绘左右阻尼拖拽切换下一幕，无进度条与数字打扰，出卡概率与权重与自然等待完全一致。
- **指令舱与划词批注磁性拖拽排序**：星图指令舱（`Alt+K`）片段与多条批注卡片支持 `⋮⋮` 把手 FLIP 磁性让位重排与安全落盘（按 `Esc` 取消）。

### Fixed / 问题修复
- 修复 Windows 紧凑标题栏（`html[data-agy-compact]`）因原生不含 `title-menu-bar` 而常驻误报 `⚠ 锚点漂移` 警告的问题。

### Improved / 优化与加固
- **设置页深度瘦身（`skinCss` 净减 12.6 KB）**：
  - 精简 `02 / STAGE`：移除冗余「界面动效」开关（动效默认常驻，底层自动跟随系统与宿主减弱动态效果偏好）与「Turbo 警示风格」开关（永久锁定「边界警戒」，移除整屏染红死样式）。
  - 精简 `04 / SYSTEM（归档、更新与系统诊断）`：移除顶部三张开发者素材统计大卡片与构建命令行说明（素材计数收归 `F8` 轻量诊断浮层），将高频的「已归档对话」与「版本更新」直接置顶。
- 读取旧设置或热更新时自动清理已退役偏好与残留 DOM 属性，重置设置也不会恢复它们。

### Engineering & Tests / 测试加固
- 237 项自动化测试通过，覆盖旧设置清理、减弱动态效果与 Turbo 边框。14 张视觉基线距离均为 0。

---

## v1.9.8.1 — 设置页全部分区统一箭头折叠与默认展开 (2026-12-25 21:38)

### Improved / 优化与打磨
- 统一设置页「皮肤」与「功能」两个分页下全部 6 个二级分区（`01 / LIVE PREVIEW`、`02 / STAGE`、`03 / LAB 进阶实验舱`、`04 / ASSETS`、`交互与体验增强`、`02 / TELEMETRY`）为同款带旋转箭头的可折叠标题栏，并全部默认展开，既一眼看清所有功能，也能按需随手收纳任意分区。

---

## v1.9.8 — 设置页「已归档对话」快捷入口与 Windows GPU 合成层闪屏根治 (2026-12-25 21:30)

### Added / 新增功能
- **设置页「已归档对话」快捷入口**：在设置页「资源与诊断」新增 `已归档对话` 入口与可展开检索面板（通过本地鉴权桥接直连宿主 `ConversationService`），支持关键词筛选、点击直达历史归档会话、一键恢复到侧边栏，并附带 `宿主搜索` 兜底入口。

### Fixed / 问题修复
- **根治聊天输出 / 打字 / 滚动时的 GPU 合成层闪屏**：移除 `#agy-orbital-pixel-sky` 上的全宽 `mask-image` 离屏合成层与 `translateZ(0)`（改由 1-bit 像素缓冲内置渐变完成过渡）；在 AI 思考/流式输出、打字与滚动期间统一暂停像素天幕并加入 650ms 恢复冷却；移除全视口框体 `.orb-frame-box` 边框过渡重绘；为输入栏统计条增加 `contain: layout style` 隔离、动画结束后自动清理 `data-roll` 伪元素并对高频流式数字滚轮做节流，大幅消除 Windows Electron D3D11 瓦片驱逐闪烁。

---

## v1.9.7.1 — 修复统计条数字滚轮垂直对齐偏移 (2026-12-25 20:54)

### Fixed / 问题修复
- 修复输入栏统计条启用原生数字滚轮后，因 `display: inline-block` 覆盖原有 `inline-flex` 居中并与 `text-box-trim` 叠加导致数字偏高 4.6 px 的问题，改用 `display: inline-flex; align-items: center; overflow: clip` 实现与图标及 `512K / 1M` 胶囊 0 px 误差垂直居中对齐。

---

## v1.9.7 — 原生丝滑数字滚轮、星轨堆叠 Toast 与智能防裁切浮层 (2026-12-25 20:50)

### Added / 新增功能
- **原生数字滚轮（`src/core/number-flow.js`）**：借鉴 `number-flow` 手感，基于伪元素 `data-prev` 与纯 GPU `translateY` 实现按位平滑滚动，接入输入栏统计条（轮次、步数、速率、Token、缓存命中与上下文占比）与航行月报关键指标，严格保持 `.textContent` 原文不污染。
- **原生星轨堆叠 Toast（`src/core/toast.js`）**：借鉴 `sonner` 手感，右下角最多叠放 3 张轻提示卡，悬停自动展开并暂停倒计时、点击即关；接入复制诊断、检查/热更新、指令舱保存删除与恢复默认设置。
- **原生智能防裁切浮层定位（`src/core/floating.js`）**：借鉴 `floating-ui` 思路，纯几何实现上下自动翻面、视口边界收敛与 `maxHeight` 限制，接入统计条弹窗、划词批注浮卡与模型选择器。

### Engineering & Tests / 测试加固
- 零第三方依赖、主皮肤 `skinCss` 零增重，完整支持减弱动态、待机与安全模式清理；新增 `tests/tactile-ui.test.mjs`，全量测试增至 229 项全绿。

---

## v1.9.6 — 零依赖检测更新与一键原子热更新 (2026-12-25 16:40)

### Added / 新增功能
- 设置页可手动检查 GitHub Releases。自动检查默认关闭，开启后每 12 小时仅检查版本，点击更新才下载。

### Improved / 优化与加固
- 更新前校验 SHA-256 和运行文件，替换失败时回滚，成功后立即尝试热重载。

### Engineering & Tests / 测试加固
- 覆盖重定向、解压边界、鉴权、设置开关和真实发布包回滚测试。

---

## v1.9.4.5 — 圣诞星轨彩蛋「Noel Orbit」(2026-12-25 16:15)

### Added / 新增功能
- 本地时间 12 月 24–26 日，点阵终端飘雪，星树亮起。点击状态栏 * NOEL，听四声轻铃，收下一句节日问候。

### Improved / 优化与加固
- 进阶实验舱可选自动、常开或关闭。减弱动态时雪点静止，清淡极客与错误提示保留原文。

### Engineering & Tests / 测试加固
- 节日样式按需挂载，新增跨日、待机、安全模式、铃音回收及多色点阵回归测试。

---

## v1.9.5 — 适配 Antigravity 2.43.1 官方中文界面与中文档位兼容 (2026-12-25 08:45)

### Fixed / 问题修复
- **官方中文思考档位解析与切换**：`model-picker.js` 支持识别 Antigravity 2.43.1 官方中文宿主菜单中的档位词（`关闭` / `极低` / `低` / `中` / `高` / `超高` / `极高` / `最大` 及全角括号与繁体写法），确保分组排序、滑条联动与切换回写准确无误，同时保持选择器界面清爽的英文档位显示（`Low` / `Medium` / `High` / `Extra High`）。
- **官方中文宿主选择器适配**：为 `frame.css`、`liquid-glass.css`、`copy.json` 与 `orbital-stage.js` 补全官方中文 `aria-label` 匹配（`边栏`、`消息输入`、`添加上下文`、`录制语音备忘录`、`关闭通知`、`新建对话`、`极速`），避免开启官方中文界面后局部样式或按钮高亮漏配；顺带将改动涉及的 3 处旧 `rgba` 悬停背景改为 `--orb-text-primary` 的 `color-mix` 令牌以通过色彩审计。
- **回归测试补齐**：`tests/model-picker-behavior.test.mjs` 新增官方中文档位端到端回归测试，自动化测试总数提升至 204 项。

---

## v1.9.4 — 修复非聊天全页视图误触发安全模式隐藏品牌卡 (2026-12-24 21:20)

### Fixed / 问题修复
- 修复在 Powertools、插件、自动化等无输入框的全页视图中，`sidebar-split` 右侧包装层下方的 `div.relative.z-0` 未被识别而误触发安全模式（`data-orb-safe-mode="1"`）、导致左上角品牌卡消失的回归问题，并补充对应回归测试。

---

## v1.9.3 — 安装、卸载与多窗口状态修复 (2026-12-24 17:45)

### Fixed / 问题修复
- 卸载或删除安装包后，守护进程会清理窗口并退出。调试端口失效时自动尝试其他端口。
- 安装前检查运行文件和资源哈希，体检可识别缺失或损坏的文件。安全模式只认宿主右侧面板。
- 重置 Boost 后，统计栏和弹窗同步切换 512K / 1M。模型列表及时更新新模型标记、即将下线分组和子菜单。
- 修正会话记录改写后统计重复累加的问题，跨窗口保存或删除片段时保留其他窗口的修改。

### Improved / 优化与加固
- 正式版 ZIP 收录品牌卡微软雅黑与 Consolas 字重、基线对齐调整（8148b6d）。

---

## v1.9.2 — 工程化交付外壳：视觉回归真门禁、一键安装/升级/体检/卸载、安全模式、脱敏诊断与模型选择器零重排优化 (2026-12-19 22:52)

### Added / 新增功能
- **视觉回归真门禁（CI 接入）**：提交 `visual-baseline.json`（覆盖 `docs/screenshots/` 14 张实机基准图），把 `npm run visual:check` 正式接进 Windows / Ubuntu 双平台 CI，并新增 `npm run test:all` 一键串联体积预算、197 项单测与视觉基线比对。
- **零门槛安装 / 原地升级 / 环境体检 / 安全卸载**：新增零依赖 `scripts/install.mjs`（配 `install.cmd` / `install.ps1` / `install.sh`）、`scripts/doctor.mjs`、`scripts/uninstall.mjs` 与 `scripts/pack-release.mjs`；GitHub Release 工作流自动打包并上传 `hakimi-universe-v*.zip`，解压双击即可安装或升级，无需 Git / npm。
- **关键锚点安全模式与一键复制脱敏诊断**：严格区分核心锚点（`sidebar` / `rightPaneZ0`）与紧凑模式可选锚点（`titleMenuBar`），核心锚点连续 3 次缺失自动进入纯 CSS 安全模式（`data-orb-safe-mode="1"`）并在恢复后自动退出；设置页与 F8 面板新增「复制诊断」按钮，输出不含本机路径、用户名与 Token 的脱敏 JSON。
- **社区支持通道与文档升级**：新增 `.github/ISSUE_TEMPLATE/bug_report.yml`、`SECURITY.md`，并在 `README.md` 顶部前移非商业同人署名声明、新增实测兼容矩阵、折叠次级大图优化弱网与移动端加载。

### Improved / 优化与加固
- **模型选择器交互与性能打磨**：切换等档位模型与拖拽思考滑条时原地复用轨道与圆点 DOM，消除无谓重排与强制宽度读取；支持外部点击立即关闭弹窗同时在后台完成切换，并隔离内部 `Escape` 避免误关选择器。

---

## v1.9.1 — 架构瘦身 84%、星图指令舱、密度/昼夜/语气精修与品牌卡逐像素校准 (2026-12-19 22:05)

### Added / 新增功能
- 在原生设置中启用星图指令舱（Alt+K），随时调用本地 Prompt 片段。布局密度和语气温度各有三档，昼夜双谱在空白首页自动切换色板，进阶实验舱可折叠。

### Fixed / 问题修复
- 校准品牌卡中英文的像素级光学对齐，保护 512K / 1M 上下文上限切换，统一氢、氦待机色板。

### Improved / 优化与加固
- CDP 注入载荷从 7.83 MB 降至约 1.26 MB（减少 84%）。图片通过 `/api/asset/*` 按需加载为 Blob，立绘和头像失败后限次重试。各功能按需挂载 CSS，并合并并发 RPC 请求。

---

## v1.9.0 — 官方 Gemini Helium 全链路适配、[He] 2 · 氦辉桃色板、`3×2` 六卡矩阵与模型选择器精细化打磨 (2026-12-19 02:20)

### Added / 新增功能
- **`[He] 2 · 氦辉桃` 官方元素色板与 `3×2` 六卡矩阵**：严格对齐 Antigravity 官方新发布的 `Gemini Helium` 模型谱系，新增独立空间色板 **`[He] 2 · 氦辉桃`**（`日冕谱线 · 桃金`，深酒黑曜底 `#130B11` 配日冕桃粉 `#FF9EC2` 与暖日金 `#FFD89B` 高光）；完整配套 10 级表面底色、WCAG 对比度达标文字阶梯、双层点阵终端桃金异瞳双磷光（`src/skin-orbit/orbital-terminal-canvas.mjs`）、10 条氦基米专属状态栏陪伴台词（`src/skin-orbit/copy.json`）及离线色板校样（`preview/palette-audit.html`）；设置页元素矩阵升级为对称 **`3×2` 六卡布局**（`[Ne]` / `[He]` / `[H]` / `[C]` / `[Px]` / `[Ar]`），且首页 21 套立绘体系保持纯粹的「星轨日常 + 跨轨访客 + 全家福」叙事，不与元素色板耦合
- **模型选择器 `Gemini Helium` 全链路支持（`featModelPicker`）**：精准识别无版本号命名的 **`Gemini Helium`**，按官方元素定位排位为 **`Hydrogen → Helium → Neon → Carbon`**；支持单独 `Extra` 档位别名归一化至 `Extra High`，在原生菜单与本地记忆均缺失时为 `Gemini Helium` 默认兜底 `High` 档位（原生值或已记忆档位始终优先）；新增 `Orchestrator` 每会话一次静默刷新子菜单缓存（`orchRefreshedOnce`）
- **守护进程遥测模型识别加固（`daemon/telemetry.mjs`）**：新增 `modelId` 标识兜底查找、未知模型物理上下文默认值提升至 `1,000,000`（对齐状态栏 `1M` 物理窗 / `512K` 压缩线口径），并新增缓存未命中时的 15 秒节流强制刷新，确保新发布模型首次使用即可准确识别上报

### Improved / 优化与打磨
- **模型选择器 `新` 徽标降噪与像素居中对齐**：新增 `shouldShowNewBadge` 规则，仅保留 `Gemini Helium` 等最新上线模型的 `新` 标，自动收敛已发布一段时间的 `Gemini 4 Neon` 与 `Orchestrator` 过期 `新` 标；修复 `.hu-mp-badge-new` 在 Windows DPI 下的微偏移（`height: 16px`、`inline-flex` 严格水平居中对齐）
- **宇宙航行日志隐藏成就同步升级（`featChronicle`）**：`element_collector` 成就解锁条件由 4 套升级为全 **5 套在役元素色板**（`neon / helium / hydrogen / carbon / pixel`），并严格保留此前已解锁用户的成就状态

### Engineering & Tests / 测试加固
- 扩展 `tests/model-picker-behavior.test.mjs`、`tests/daemon-reliability.test.mjs`、`tests/chronicle.test.mjs`、`tests/palette-contrast.test.mjs`、`tests/orbital-terminal-canvas.test.mjs` 与 `tests/orbital-redlines.test.mjs`（覆盖 Helium 排位 / 四档切换 / `Extra` 别名 / `新` 标收敛、15 秒遥测缓存刷新、`element_collector` 5 色门槛与 `[He]` WCAG 对比度矩阵），全量自动化测试增至 **145 / 145 全绿**，`orbit-skin.css` 严控在 **`261.0 KB`**（`< 265 KB`），`universe-features.css` 严控在 **`52.9 KB`**（`< 53 KB`）

---

## v1.8.0 — 星轨双层点阵终端影院、64 帧「星轨奔月」全宽图集、全皮肤浅色宿主免疫护盾与私货台词扩编 (2026-12-15 20:55)

### Added / 新增功能
- **双分辨率异瞳点阵 Canvas 终端（默认开启，设置页支持热切经典字符）**：新增零第三方依赖的双层合成渲染引擎（`src/skin-orbit/orbital-terminal-canvas.mjs`）——底层粗颗粒缓冲走 4×4 Bayer 有序抖动查表量化与超轻量磷光余晖拖尾，硬边缘放大叠 `1px` 物理 LED 点阵晶格缝，顶层叠加原生高 DPI（`dpr <= 2`）防碰撞锐利排版标注；配齐 6 套全元素异瞳双磷光色板、`decode / shift / scan` 三类像素对齐切幕、三档响应式拓扑（`full / narrow / micro`）以及设置页「终端渲染（`点阵终端` / `经典字符`）」持久化切换（无 Canvas 环境自动降级）
- **4 幕哈基米电影级演出 + 3 幕高密度星舰雷达算力图**：
  - **`星图归巢 · ORBITAL SPRINT`**：离线精烘 64 帧全宽 `216×78` 双通道 WebP 点阵图集（`assets/terminal/hakimi-leap-atlas.webp`，`133.1 KB`，内联零外网依赖，附可复现烘焙脚本 `scripts/bake-leap-atlas.py`），呈现猫科四拍步态沿弧形双轨星光桥狂奔、踏轨星尘火花、中段腾空拍亮四角星晶与弯月流星演出
  - **`异瞳初醒 · TWIN-EYE AWAKEN`** / **`猫爪引力井 · GRAVITY PAW`** / **`环形猫舱 · ORBITAL WARP`**：大特写尖猫耳紫金竖瞳眨眼与 Wink、4 颗发光肉垫猫爪拍散引力星晶、第一视角猫耳座舱 3D 超光速跃迁星芒与星环行星
  - **`注意力星图 · STAR-ATTN`** / **`星轨记忆检索 · CHRONICLE`** / **`解码分支树 · COLLAPSE`**：升级为 1px 细线同心雷达盘、四角战术瞄准框、游标刻度尺、异瞳贝塞尔注意力弧线与星芒星座树
- **独立交互审片台**：新增离线多尺寸审片页 `preview/terminal-canvas-demo.html`（一键预览全 7 幕 × 6 色板 × 3 视口档位与切幕转场）
- **首页与终端偏执甜味私货台词扩编**：10 张哈基米日常立绘各新增第 3 套随机变体（共 30 组日常变体），终端 7 幕台词由 21 句扩充至 28 句（贴合星光桥奔跑演出与故障态演出），滚动终端日志新增 8 条极客彩蛋命令与状态片段

### Fixed / 问题修复
- **全皮肤「浅色宿主免疫护盾」（彻底根除 Antigravity 浅色模式下的白底白字与漏色）**：
  - 在 `src/skin-orbit/tokens.css` 单点补全 Antigravity 浅色模式写入 `<html>` 行内 `style` 的全量变量桥接（`color-scheme: dark !important`、`--onyx-raised / --onyx-frame / --onyx-well / --onyx-selected / --onyx-key`、`--glass*`、`--content / --shell / --shell-canvas`、`--card-border / --sidebar-muted / --placeholder / --link / --scrim`、`--code-foreground`、`--editor-code-block-background / --editor-diff-*`），全 6 套色板自动继承且严格排除待机态（Standby）以保证关闭皮肤后无损还原宿主浅色
  - 在 `src/skin-orbit/frame.css` 为用户消息气泡 `.agy-user-bubble` 补齐独立背景/文字/边框双保险，完整重映射 `.theme-light .token` 浅色代码语法高亮至 `--orb-*` 语义色阶，并接管 `.reactTooltipComponentlight` 与非主输入框占位符；在 `src/features/universe-features.css` 补齐划词批注按钮与占位符的浅色宿主适配

### Engineering & Tests / 测试加固
- 新增 `tests/orbital-terminal-canvas.test.mjs`（覆盖全 7 幕数学模型、6 套异瞳磷光色板、Bayer 4×4 量化、64 帧图集时序、像素对齐切幕、设置持久化与无 Canvas 自动退回 ASCII）；扩展 `tests/palette-contrast.test.mjs`（气泡/输入框/链接对比度矩阵）与 `tests/orbital-redlines.test.mjs`（浅色宿主变量护盾与 Standby 隔离契约），全量自动化测试增至 **140 / 140 全绿**，`orbit-skin.css` 严控在 **`260.2 KB`**（`< 265 KB`），`universe-features.css` 严控在 **`52.7 KB`**（`< 53 KB`）

---

## v1.7.0 — [Px] 像素双生制版（黑曜墨纸 / 氰版蓝图）、隐藏页签时钟冻结与自动化工程门禁 (2026-12-15 19:35)

### Added / 新增功能
- **`[Px] 像素制版` 双版面切换（`黑曜墨纸` / `氰版蓝图`）**：精简聚焦为两套原创 1-Bit 制版风味——**黑曜墨纸（`ink`）**保留经典高反差纯黑白与 `2px` Bayer 棋盘抖动硬投影；新增**氰版蓝图（`blueprint`）**引入普鲁士蓝晒图底色（`#0B213F`）、`16px/64px` 工程制图网格、蓝晒 5 层景深星轨终端、同步配色 3D 点阵星体与像素天幕，以及双极性自适应 140ms 暗房曝光闪刷（尊重 `prefers-reduced-motion`）
- **工程质量与视觉回归自动化门禁**：新增零依赖 PNG 64-bit dHash 感知哈希对比脚本（`scripts/visual-regression.mjs`）、六色板 WCAG AAA/AA 对比度矩阵自检（`tests/palette-contrast.test.mjs`）、样式硬编码颜色增量审计（`tests/color-audit.test.mjs`）、`scripts/build-and-install.mjs --check` CSS 预算守卫（接入 GitHub Actions CI）、离线全色板审片台（`preview/palette-audit.html`）与工程贡献红线指南（`CONTRIBUTING.md`）

### Fixed / 问题修复
- **非空对话像素天幕压字与 `[Px]` 切台流畅度**：对话态自动将像素天幕压暗至柔和水印（`opacity: 0.24`）并叠加上边缘渐隐蒙版，彻底避免像素云朵遮挡正文；移除 `[Px]` 切台电子束与立绘进场的生硬低帧阶跃限制，双生舞台翻面与其余元素保持同等 60fps 顺滑手感
- **`[Px]` 蓝图与墨纸 UI 细节统一**：修复 `[Px]` 模式下外层输入框左侧/右侧多余竖线与四边描边粗细不一的问题（统一为对称 `1px` 细框 → 聚焦对称 `2px` 亮框）；同步右上角 `✦ 航行日志` 胶囊配色跟随当前制版极性，与左上角 `>_ 终端` 保持 1:1 视觉一致；在待机态自动隐藏 `[Px]` 制版切换栏
- **隐藏页签时钟补偿与辅助功能解耦**：后台切换页签回来后不再导致终端轮播计时跳变或后台静默推进剧情进度；为舞台播报节点补全独立 `role="status"` 无障碍解耦

### Improved / 优化与性能
- 使用原生 CSS 嵌套与变量收敛 `stage.css` 与 `pixel-dither.css`，在新增整套氰版蓝图制版体系后，打包产物体积反而大幅瘦身至 **`orbit-skin.css = 255.6 KB`**（较 `265 KB` 红线余量近 `9.4 KB`）

### Engineering & Tests / 测试加固
- 将部分静态正则红线重构为行为契约测试，新增对比度矩阵、硬编码色值审计、dHash 视觉回归、双制版极性归一化与时钟冻结等自动化测试，全量测试增至 **132 / 132 全绿**

---

## v1.6.3 — 十人全家福透明底彩蛋、本地桥接全端点鉴权与 CORS 加固、宿主锚点漂移可见告警 (2026-12-14 18:19)

### Added / 新增功能
- **十人「Family 全家福」透明底彩蛋立绘与联动头像**：新增哈基米宇宙全员教室合影真 `RGBA` 透明底立绘（`assets/sprites/family.webp`，1280×720 软 Alpha 精抠 + 边缘反污染净化）与居中特写头像（`assets/avatars/family.webp`，256×256），配套 `/ shutter.all_hands()` / `RARE / FAMILY PHOTO` 三套轮换台词；不做锁隐藏，以极低彩蛋权重（`0.25`，近期展示后降至 `0.03`）融入空白首页自然偶遇
- **宿主 DOM 锚点漂移可见化告警**：`runCanaryProbe()` 连续 3 次检测到宿主关键锚点缺失时，在底部状态栏自动亮出可点击的 `⚠ 锚点漂移` 徽章（悬停展示缺失锚点名，点击直开 `F8` 诊断面板），锚点恢复后自动隐藏，常态零占位

### Security / 安全加固
- **本地桥接全读端点鉴权与严格 Origin / CORS 边界**：彻底移除 `daemon/main.mjs` 的 `Access-Control-Allow-Origin: *` 通配回落，所有携带非本机 `Origin` 的请求（含 `OPTIONS` 预检）直接返回 `403 forbidden_origin` + `Vary: Origin`；为 `GET /stats` 与 `GET /api/model-memory` 补齐 `X-Universe-Token` / `X-Orbital-Token` 强鉴权并同步补齐前端调用方请求头；公开 `GET /health` / `/healthz` 移除 `pid` 与 `nonce` 进程指纹，单实例锁探活改走 `X-Daemon-Nonce` 验签

### Engineering & Tests / 测试加固
- 强化全 9 张立绘 WebP 二进制 `VP8X + ALPH` 透明通道检验，新增全家福低权重资格、跨源 403 / 无 token 403 / `X-Daemon-Nonce` 探活、连续 3 次锚点漂移徽章与恢复等自动化测试，全量测试增至 **110/110 全绿**，`orbit-skin.css` 严控在 `264.7 KB`

---

## v1.6.2 — 首页 5 套 CRT/光学立绘转场与 9 套纯数学终端星轨转场全量轮演 (2026-12-13 23:37)

### Added / 新增功能
- **5 套立绘轮播 CRT / 光学转场无重复洗牌轮换**：告别单一垂直显影，空白首页每次 10 秒轮播或手动翻面自动从 5 格洗牌袋轮换不同光学入场——`scan`（18 步 CRT 电子束垂直显影）、`shutter`（14 步双瞳水平光圈展开）、`wipe`（16 步星轨横向扫频）、`iris`（径向星环聚焦）与 `prism`（异瞳棱镜定焦），`[Px]` 像素墨纸自动统一切为 10 步阶跃 1-Bit 质感
- **9 套终端纯数学星轨字符转场全 7 幕均匀轮演**：新增 4 套带动态辉光前沿的 58×15 纯栅格字符转场——`vortex`（双臂星轨漩涡 + 星尘火花）、`matrixRain`（58 列错峰星尘矩阵瀑布）、`irisShutter`（双瞳虹膜合拢基准线再绽放）与 `horizonSplit`（反重力偶奇行反向百叶剪切），并修复早年 4 幕索引限制，让全部 9 套转场在 7 幕终端间均匀无连号轮播

### Engineering & Tests / 测试加固
- 新增全 9 套终端转场可打印 ASCII / 零孤立墨水守卫与 5 套立绘洗牌袋全覆盖单测，保持 `orbit-skin.css` 严控在 `264.5 KB` 性能预算线内，全量测试增至 **107/107 全绿**

---

## v1.6.1 — 元素化学命名与色相拉开、隐私知情同意与撤回、状态栏去重、单舞台锁定与官方 Turbo 对齐 (2026-12-13 21:10)

### Added / 新增功能
- **隐私知情同意协议与一键撤回清空（航行日志 & 本地天气）**：
  - **宇宙航行日志（`chronicleConsent`）**：未同意隐私说明前零扫描、零请求、零记录；首次打开展示明确数据范围说明，支持一键「同意并开启」；已授权后可在日志底部或设置页一键「撤回授权并清空」，立即删除本机 `chronicle.json` 记录并停止统计
  - **本地天气像素天幕（`weatherConsent`）与纯本地「随机」动态气象**：未授权前绝不发起 `ipwho.is` / `open-meteo.com` 外网请求（静默回退本地星雨）；点选「本地天气」时先展示网络与位置授权说明，同意后再启用；已授权后随时可在设置页一键「撤回天气权限」，立即清除本地天气缓存并切回星雨；新增零网络、免授权的「随机」模式，采用 5 种气象无重复袋装抽签 + 动态微气候参数（密度 / 风向斜度 / 速率 / 流星与落雷节律）+ 2–4 分钟自然流转，每次新建空白页或再次点选自动与预览台同步切换新天象
- **首页「星轨导演权重」立绘编排**：升级空白首页抽卡与轮播排布——融合本机时段共鸣（深夜侧重热牛奶/陪聊/巡逻、清晨侧重开机亮星与元气、下午侧重棱镜推演/抱需求/访客串门）、主客 7:3 稳态配比、最近 4 张降权防撞脸，以及相近情绪主题亲和承接（如抱需求 → 抓 Bug / GPT 拎工具箱、棱镜推演 → DeepSeek 验逻辑、深夜热牛奶 → 共享耳机 / Claude 书签），同时严格保持相邻零同图
- **立绘 ↔ 终端「CRT 电子束调谐」切台演出**：新增纯 GPU 合成层（仅 `transform` / `opacity`，零 `clip-path`、零常驻层）的 340ms 电子束收束闪光 + 上下双向荧光扫频波 + 画面微弹性锁帧；`[Px]` 像素墨纸下自动切为纯白 6 步阶跃栅格扫频，播完即隐藏零开销

### Fixed / 问题修复
- **新开空白页与反复开关设置页偶发空白**：修复 `closeSettings()` 未立即触发 `layoutAll()` 导致空白页反复点右下角「设置」后偶发主舞台空白的问题，以及已载入会话下 `MutationObserver` 收窄作用域导致新开空白页偶发露出原生欢迎页的竞态；同时为设置页「撤回日志授权」补上 4 秒二次确认防误触清空
- **航行日志弹窗头部间距与关闭按钮**：右上角 `关闭` 改为紧凑图标按钮 `×`，并补充知情同意卡片顶部间距消除边框贴紧

### Improved / 优化与视觉打磨
- **元素周期表化学命名去重与 `[H]` / `[Ar]` 视觉分层**：五张色卡简介全面去数字、零重词并贴近化学特质——`[Ne] 10 · 氖霓虹`（辉光放电 · 紫金）、`[H] 1 · 氢星白`（巴尔末系 · 冰白，独立高冷星白钛灰底 `#0B1016`）、`[C] 6 · 碳金晶`（石墨晶格 · 熔金）、`[Px] 像素墨纸`（黑白栅格 · 抖动）与 `[Ar] 18 · 氩弧蓝`（深蓝电弧，`官方已下架` 置底，独立深钴蓝放电底 `#080C24`），所有阶梯文字对比度严格满足 WCAG `>= 5.5:1`
- **官方 `Turbo` 权限命名对齐与状态栏去重**：全部用户可见权限标签对齐 Antigravity 原生 `Turbo` 命名（`TURBO` / `! TURBO !` / `ORBITAL / TURBO` / `强制 Turbo`，内部键 100% 向下兼容）；底部状态栏彻底分离运行状态与权限状态（`ONLINE | TURBO` / `ONLINE | LOCK · TURBO` / `ONLINE | STD`），消除 `TURBO | AUTO · TURBO` 重复显示
- **首页单舞台严格锁定**：在设置中选择「仅立绘」或「仅终端」时自动隐藏左上角翻面按钮并锁定单一舞台，不再误切至另一侧；仅「双生巡航」模式下保留手动翻面与 45 秒空闲巡航
- **航行日志界面精简与皮肤跟随**：移除冗余的「显示项目短名」勾选项及无意义的 `05` / `06` 编号；明确「本月活跃星球」按本月访问的不同工作区计数；成就图标、标题星标与纪念卡标识默认使用亮眼暖金黄（`#FFD16A`）并随当前元素色板自动联动变色
- **侧边栏填充块几何与阴影统一**：统一 `+ 新建会话` 与选中会话行（含 user-origin 样式桥接）为一致底色、平齐 `1px` 细描边并彻底消除圆角左侧月牙阴影差
- **终端场景匿名化与动态遥测**：移除暴露幕数的 `03 / ...` 与 `SCENE 03/07` 编号（含首帧占位），升级为 `◈ <场景名>`、实时 `UPTIME MM:SS` 计时与随机轨道扇区 `ORBIT XX-XX`

### Engineering & Tests / 测试加固
- 新增隐私授权拦截与撤回清空（航行日志 & 本地天气）、纯本地随机动态气象、CRT 电子束切台演出、反复开关设置防空白、空白页防默认界面回弹、单舞台锁定、状态栏去重、色卡简介无数字零重词、化学色相与对比度及终端遥测等自动化测试，全量测试增至 **106/106 全绿**

---

## v1.6.0 — 官方元素独立空间色板、全权限边界警戒、双生舞台、54组双套台词与零闪屏瘦身 (2026-12-13 20:37)

### Added / 新增功能
- **四大主力独立空间色板 + 氩光青末尾归档**：严格对齐官方 Gemini 4 元素模型谱系，为 `[Ne] 霓虹紫`（深空紫晶）、`[H] 星白冰`（极地冰川蓝钢底）、`[C] 暗金星炭`（纯暖炭黑曜石 × 琥珀香槟金，彻底剔除橘红防撞车）各自补齐完整 10 级表面底色、WCAG 对比度达标文字阶梯、边框与星空令牌，保留 `[Px] 像素墨纸` 1-Bit 极简异类；已下架的 `[Ar] 氩光青` 置于设置页末尾第 5 位并标注「官方已下架」（升级冰蓝底 + 专属蓝紫冰青双色条，不计入成就解锁门槛）；设置页每张色板卡直接预览各自真实空间底色渐变
- **双生舞台（`heroStageMode`）**：彻底解耦「舞台内容」与「权限模式」，提供 `双生巡航（默认）` / `仅立绘` / `仅终端` 三档设置；无论 Standard 还是 FULL ACCESS，新开空白会话默认首屏亮出 20 张真 RGBA 立绘与 1:1 联动头像，左上角常驻 `[ >_ 终端 ]` / `[ ◇ 立绘 ]` 300ms 扫线翻面按钮（与右上角 `✦ 航行日志` 左右对称零重叠）；双生巡航下空白页连续空闲 45 秒自动切入 7 幕异瞳 ASCII 终端，回到输入框首字零吞键无缝切回原立绘，手动翻面则锁定不误弹回；Standard 模式下终端标题动态显示 `ORBITAL / TWIN-EYE`
- **全权限边界警戒**：新增独立冷绯红 `--orb-danger*` 体系，默认采用「边界警戒」（右侧 2px 绯红外框 + 顶部警示斜纹 + 顶栏 `FULL ACCESS` 铭牌 + 输入框警戒描边 + 状态栏红灯，完整保留所选色板底色与立绘原色，消除重复 `FULL ACCESS` 标签）。`[Px]` 像素墨纸严守纯黑白 1-Bit 警戒

### Performance / 性能优化与低内存瘦身
- **布局、零闪屏与重绘大幅减负**：收敛 `orbital-stage.js` 布局合并与锚点缓存，流式对话与悬停期间零冗余整页布局重算；彻底移除全视口 `.orb-frame-right` / `.orb-frame-box` 多层大模糊 `box-shadow` 与全仓 `650ms` 慢过渡；关闭扫描线时严格 `display: none` 隐藏 `#agy-orbital-crt-layer`（移除 `translateZ(0)` 全屏合成层消除 Windows D3D11 偶发闪屏）；翻面动画改纯 `opacity` 替代 `clip-path`；`tokens.css` 根节点继承令牌全面预计算为静态 `rgba`（零 `color-mix()` 继承链）；工作区像素天幕限帧 `<= 20fps` 并在隐藏、零尺寸、滚动与流式期间自动暂停 rAF 循环
- **显存与常驻内存瘦身**：600ms 信号干扰结束后立即释放 3 张隐藏复制立绘显存，进入对话隐藏 Hero 时同步释放背面过渡层显存；后台守护进程 `daemon/main.mjs` 改为仅常驻 300 字节哈希元数据、按需懒读 6.5MB+ Bundle，大幅压降常驻内存占用

### Fixed / 问题修复
- **宇宙航行日志自愈、POST 修复与成就说明**：移除 `chronicle.js` 跨域 `POST/DELETE` 请求上的 `keepalive: true`（修复 Electron/Chromium 拦截预检 `POST` 导致「暂停记录 / 保存成就 / 清空数据」报 `本地日志暂时不可用` 的根因）；暂停态新增清晰说明条与按钮提示；已解锁成就卡片补全解锁条件说明（未解锁保留谜语）；新增端口/Token 变更 `bridge:updated` 自动重连、打开弹窗自动恢复与退避重试
- **全局硬编码紫 RGBA 与输入框边框分割清理**：清理 `stage.css`（含 Hero 底部 92% 紫黑渐变）、`frame.css`（统一 FULL ACCESS 边界模式下 `.surface-composer` 整块外框消除顶部上下文栏紫红分割缝，修复高对比度回紫）、`crt.css`、`universe-features.css` 与 `pixel-engines.js` 中的固定紫漏色

### Improved / 优化与加固
- 全 27 张首页卡片（哈基米日常 10 + 剧情 5 + 访客 12）升级为**双套随机台词（共 54 组）**且同卡连续出现自动轮换不撞车；全 27 张卡片顶部命令与左下角标牌全局唯一零重复、零同卡自重复词；15 条哈基米单人立绘文案精修自然暧昧表达（零机械 `[you]` 堆砌）

### Engineering & Tests / 测试加固
- 新增 14 项自动化单测（覆盖 4 色板对比度与底色预览、边界/经典全权限与 `[Px]` 纯黑白守卫、双生舞台翻面头像回正与加权随机切图、45s 空闲巡航、27 张卡片命令与标牌零重复、流式零布局重算与零 `color-mix()` 性能门禁、航行日志成就解锁文案与断联并发恢复），全量自动化测试增至 **98/98 全绿**

---

## v1.5.1 — 彻底根除设置同步样式表重挂与全屏滤镜闪屏、访客名规范展示 (2026-12-13 18:23)

### Fixed / 问题修复
- 封死 orbital-runtime.js 中 syncOrbitalBodyAttrs / pinOrbitalCssToHeadTail 与 daemon/main.mjs 全量注入路径对已挂载 256KB #agy-orbital-css 的二次 appendChild 拆装搬运，根除切设置或宿主插样式时的 1 帧整屏白闪
- 移除全视口 #agy-orbital-frame-overlay .orb-frame-box::after / .orb-frame-right::after 上的 4 处 filter: drop-shadow 离屏 GPU 滤镜与 650ms 全屏 box-shadow 过渡，消除 Windows D3D11 合成层纹理逐出闪屏

### Improved / 优化与加固
- 设置页访客网络列表改为展示人类可读名称（Claude / ChatGPT / DeepSeek），替代内部键名 claude-code / codex / deepseek

### Engineering & Tests / 测试加固
- tests/orbital-redlines.test.mjs 扩展 Head Observer 零闪屏守卫覆盖设置更新、themeObserver 同步与 frame.css 全视口 ::after 禁用 drop-shadow 滤镜门禁，全量 84/84 测试通过

---

## v1.5.0 — 2.0全新立绘与三组访客轮播、全场景联动头像与7幕异瞳星轨终端 (2026-12-13 17:46)

### Added / 新增功能
- 全新 20 张真 RGBA 无毛边 16:9 首页立绘与访客串门图（哈基米日常 8 张 + DeepSeek / GPT / Claude 三组各 4 幕），配合 27 条润色中文标语与相邻同图防连播机制
- 全套 20 张 256x256 RGBA 侧栏特写头像，空白首页轮播时左上角品牌头像实时 1:1 跟随当前哈基米或访客画面同步切换（旧版立绘与头像已隔离归档至 assets/archive/）
- FULL ACCESS 终端升级为 5 层着色 7 幕异瞳星轨 ASCII 演出（含注意力星图 [you]、星轨记忆检索、解码分支树、每会话随机顺序、6 行动态日志与 21 条陪伴台词），并新增设置页实时预览自动演示与事件脉冲

### Fixed / 问题修复
- 修复访客进度达到第 4 幕后被 Math.min 锁死在第一幕无法循环演进的问题，并为 DeepSeek 补齐独立 4 幕进度轨道；移除旧半身立绘 1.1x 强制缩放偏移使 16:9 全场景图无裁切展示

### Improved / 优化与加固
- 新增跨窗口剧情进度前向合并与独立重置代次保护，pack-assets.mjs 原生兼容 guest-deepseek* / guest-gpt* / guest-claude* 访客分组

### Engineering & Tests / 测试加固
- 新增 tests/orbital-art.test.mjs 与 tests/orbital-dom.mjs（覆盖 7 幕 ASCII 渲染、RGBA 通道校验、20 头像与 3x4 访客打包门禁及跨窗口进度合并），全量自动化测试增至 84/84 全通过

---

## v1.4.5 — 根除253KB样式表重复搬运引发的偶发闪屏 (2026-12-13 13:46)

### Fixed / 问题修复
- 修复 orbital-runtime.js 中 head 监听器与 daemon/main.mjs 轮询探活在宿主或其它插件动态插入 style/script 时反复对 253KB #agy-orbital-css 执行 appendChild 拆装搬运导致的偶发全屏闪屏：竞品皮肤改为原地 disabled 禁用，守护进程仅在哈希变化或节点缺失时同步样式

### Engineering & Tests / 测试加固
- tests/orbital-redlines.test.mjs 新增 Head Observer 零闪屏回归测试覆盖良性 head 写入与竞品皮肤原地禁用，自动化测试增至 65/65 全通过

---

## v1.4.4 — 冷启动空白右侧辅助栏自动收起守卫 (2026-12-13 12:17)

### Fixed / 问题修复
- 新增冷启动空白右侧辅助栏自动收起守卫：仅当重启后右侧辅助栏展开且处于无标签空白启动页（data-active-tab-id=newTab__empty 且无真实面板/iframe/终端内容）时单次自动收起，并同步兼容启动自动恢复会话，绝不误关真实标签或用户手动打开的侧栏

### Engineering & Tests / 测试加固
- tests/orbital-redlines.test.mjs 新增 3 路径回归测试覆盖冷启动自动收起、活跃面板防误关与手动点击立即取消守卫，同步对齐 README Node.js >= 22.4 口径，自动化测试增至 64/64 全通过

---

## v1.4.3 — 内核性能深度减负与划词引用跨会话隔离加固 (2026-12-13 10:53)

### Fixed / 问题修复
- 修复划词引用（codex-quote.js）两项高优可靠性缺陷：引用草稿按 convId 分桶隔离并绑定触发事件所属 Composer 防止跨会话/多分屏串发；发送改为带 500ms 注入校验的可取消事务，粘贴未生效、切会话或卸载时保留草稿并取消延迟发送

### Improved / 优化与加固
- 优化状态栏热路径 DOM 采集缓存（稳态与流式查询降幅 93%、耗时降幅 67%-69%）、像素星空输入 280ms 静默暂缓与长对话/推理期自适应降频（持续打字上传归零）、液态玻璃读前写后回流消除、安全 CSS 注释空白压缩（体积减少 53.8 KB / 15.1%）与 CDP 探活零列表分配
- 全面消除功能模块 240ms 高频全表扫描：codex-quote.js 升级为 MutationObserver 增量气泡维护（稳态历史气泡扫描与 textContent 读取降幅 100%），chronicle.js 升级为会话/路由/跨日/侧栏变化驱动（稳态导航查询归零）

### Engineering & Tests / 测试加固
- 新增 tests/quote-behavior.test.mjs 及回归性能守卫，同步接入 package.json 与发版门禁，自动化测试增至 63/63 全通过

---

## v1.4.2 — 侧栏入口零重叠防跳动、本月真实活跃天数回填与间距保底 (2026-12-13 10:31)

### Added / 新增功能
- 守护进程新增只读元数据扫描 detectAntigravityActiveDates()（仅对 ~/.gemini/antigravity/brain 目录与日志调用 statSync，零内容读取），通过 /api/chronicle 返回 hostActiveDates 并在月报与纪念卡中回填本月真实活跃天数（清空数据时仍可归零）

### Fixed / 问题修复
- 根治重启水合或插件折叠时侧栏 Hakimi Universe 入口与自动化重叠并上下跳动的问题：候选扫描结构化锁死在顶部导航容器内、彻底排除底部页脚、移除易抖动的 headerRect.top 误裁、补齐 ResizeObserver/transitionend/topNavObs 属性失效链并提前为分割线占位

### Engineering & Tests / 测试加固
- tests/orbital-redlines.test.mjs 与 tests/chronicle.test.mjs 新增 3 项回归测试覆盖侧栏水合防跳动、页脚隔离与活跃日期只读元数据扫描，全量测试增至 52/52 通过

---

## v1.4.1 — 宇宙航行日志接入本机首次启航日期与相伴天数 (2026-12-13 10:07)

### Added / 新增功能
- 守护进程新增只读元数据检测 detectAntigravityFirstRunDate()（跨 Windows/macOS/Linux 仅调用 statSync，不读取任何配置文件或对话正文），在 /api/chronicle 响应中返回只读 hostFirstRunDate

### Improved / 优化与加固
- 航行月报与 720x420 Canvas 纪念卡的哈基米手记自动取本机首次运行日期与日志首日之更早者，并展示闭区间相伴天数（同时优化纪念卡文字排布防溢出）

### Engineering & Tests / 测试加固
- tests/chronicle.test.mjs 新增 5 项测试覆盖多平台日期探测、Linux mtime 回退、零文件内容读取断言、API 透传与前端展示，全量测试增至 49/49 通过

---

## v1.4.0 — 前端减负、宇宙航行日志、隐藏成就与统计条 1M 跨重启记忆 (2026-12-13 09:42)

### Added / 新增功能
- 新增独立可关闭的 05 宇宙航行日志（src/features/chronicle.js）与守护进程隔离持久化文件 chronicle.json（GET/POST/DELETE /api/chronicle，严格 Bearer 鉴权、本机 Origin 限制、If-Match 并发保护与零正文隐私白名单），支持航行月报、暂停/恢复、二次确认清空与 720x420 Canvas 2D 纪念卡实时预览及默认脱敏 PNG 导出
- 新增 06 隐藏成就（初次点火、元素收藏家、极简主义者、宇宙大爆炸、失落的文明、第四面墙），全部基于可确认本地信号静默解锁（含同会话 CHECKPOINT 精确压缩与 >=14 天休眠项目重燃），零打扰弹窗，并完整适配 1-Bit 像素墨纸黑白高对比主题
- 底部输入统计条 512K 压缩线 / 1M 物理窗刻度切换（statsCapMode）接入 state.json 跨重启持久化链路，重启换端口清空 localStorage 后仍自动恢复上次选择

### Fixed / 问题修复
- 基于宿主实测动态补偿 user 源 section-header 顶距，并将非吸顶态项目标题顶区设为透明点击穿透，把置顶胶囊与项目之间的空档从 20px 精准收紧至 9px（纯原生环境自动回落 -14px），且保持 Gemini 零裁切

### Improved / 优化与加固
- 全面推进前端减负：在 shared.js 建立异常隔离事件总线、挂载失败自动回滚不误标、无 DOM 监听模块启用时主动断开共享 MutationObserver；orbital-stage.js 缓存会话/输入框 DOM 锚点并控制净增仅 15 行；四个核心舞台浮层在对应 @layer 内补齐 CSS contain: layout style 隔离；daemon/telemetry.mjs 升级为字节偏移 + 原始 Buffer 尾行增量解析，消除长会话轮询阻塞

### Engineering & Tests / 测试加固
- 新增 tests/chronicle.test.mjs 等 10 项自动化测试覆盖事件总线、隐私清洗、鉴权/并发/暂停、6 项成就精确触发、增量日志解析与 1M 跨重启恢复，同步接入发版门禁，自动化测试增至 44/44 全通过

---

## v1.3.5 — 跨平台 CI 修复、分屏 Hero 与像素天空隔离及侧栏间距零裁切收紧 (2026-12-13 08:54)

### Fixed / 问题修复
- 移除模型选择器悬停展开子菜单时在 216ms 误触发的 Enter 键逻辑，根治 Linux/macOS/Windows CI 上 E2E 4 因提前提交父行导致的 Medium 回退失败
- 将像素天空从高 z-index 框体层独立拆出为背景层 #agy-orbital-pixel-sky（z-index: 2），彻底解决像素云遮挡 Hero 面板文字的问题
- 为 Hero 舞台、加载提示与像素天空接入对话列水平裁切（conversation-view / composer 分栏容器），防止开启右侧 Powertools 等分屏时跨栏溢出覆盖
- 修复左侧边栏「已置顶」与「项目」之间的间距问题：移除内层 section-header 负拉导致的 Gemini 裁切，改为对「项目」及后续虚拟列表行统一上移 -14px，在 0px 重叠前提下严密收紧空档

---

## v1.3.4 — 守护进程 CDP/落盘可靠性五连修与统计条亚像素中线对齐 (2026-12-12 20:24)

### Fixed / 问题修复
- 根除 daemon/main.mjs 中 withCdpPage() 的超时与断线死锁：超时、close、error 与发送异常统一触发 abortAll 立即中断握手与挂起请求并彻底清理监听器，避免轮询链永久挂死
- 修复 CDP Binding 备用通道（Runtime.bindingCalled）保存模型记忆时误调 saveDiskState() 导致皮肤设置与 lastSession 被清空的问题，现与 HTTP 接口共用同一合并路径并保留显式 lastSession:null 清空语义
- 修复守护进程重启后旧状态回写覆盖新配置及双窗口模型记忆互踩：持久化写入始终比对磁盘 _updatedAt 基线，前端改为单键增量提交并按 _memoryTimestamps 独立合并，互不阻塞皮肤更新
- 修复模型记忆与设置写盘/重命名 I/O 失败时仍误报 ok:true 的问题：明确区分 saved/unchanged/stale/invalid/io_error 五态，失败时清理临时文件并返回 HTTP 500，前端自动降级走 Binding 兜底
- 使用 Chromium 原生 text-box-trim / text-box-edge 与统一 10.5px 字号将底部统计条正文、百分比、1M 刻度芯片与压缩胶囊拉平至 0.00px 亚像素中线对齐

### Improved / 优化与加固
- 对齐 Node.js >=22.4.0 原生稳定 WebSocket 运行环境要求（补全 package.json engines 与 README 说明），守护进程启动与建连前显式校验 WebSocket 可用性并输出清晰指引

### Engineering & Tests / 测试加固
- 新增 tests/daemon-reliability.test.mjs（6 项独立模拟 WebSocket/内存 I/O 可靠性测试）并接入 package.json 与发版门禁，自动化测试增至 34 项全通过

---

## v1.3.3 — 模型选择器流畅度重构、统计条水平居中对齐与发版门禁加固 (2026-12-12 20:09)

### Fixed / 问题修复
- 取消液态玻璃实验态下模型选择器滑块被拉伸为半透明椭圆并暴露进度条切口的效果，并剥离模型选择器上的 SVG 位移折射模糊与全局追光重排
- 底部输入统计条（#agy-input-stats-bar）全面重排至 20px / 16px 等高垂直居中基线：仪表盘与数据库 SVG 光学居中、以 2.5px 几何圆点替换飘移分隔字符，并统一 512K/1M 刻度芯片与压缩胶囊为相同 16px 几何高度
- 修复 hasBlockingHostModal() 因误调用 isPluginOverlayNode() 导致原生 [role=dialog][aria-modal=true] 宿主模态框被跳过、Hero 舞台未及时让位的隐蔽逻辑缺陷（由新升级的行为守卫测试当场捕获）

### Improved / 优化与加固
- 重构模型选择器渲染与交互链路：移除 36px 面板毛玻璃模糊与文字离屏 blur、关闭态切为 display:none 零常驻图层、拖拽滑条升级为单 CSS 变量 144Hz 零回流快路径、22 个 CPU 布局粒子改为 10 个纯 GPU 合成粒子、打开前先测坐标消除同步回流、吸收快速子菜单触发与事件委托

### Engineering & Tests / 测试加固
- 发版脚本 scripts/release.mjs --apply 焊死测试与构建门禁并自动解析通过用例数；将滚动重排、紧凑顶栏与二级模态让位守卫升级为真实运行时行为测试；CI 扩展至 Ubuntu / Windows / macOS 三端矩阵；将 ORB_VERSION 兜底值改为 dev 并在 README 补充浅克隆 --depth 1 提示

---

## v1.3.2 — 天气停帧死锁修复、深度性能减负与底栏像素级对齐 / Weather Deadlock Fix, Deep Perf Pass & Status Bar Polish (2026-12-12 19:34)

### Fixed / 问题修复
- 修复窗口最小化/切屏触发 document.hidden 后像素天幕与 3D 点阵星体永久停帧卡死的死锁问题（setActive 强制恢复调度并内置 visibilitychange 自动休眠与唤醒）。

### Improved / 优化与加固
- 深度性能优化：shared.js 全页 MutationObserver 由 60Hz rAF 改为 240ms 尾部节流并过滤自有节点，model-picker 新增 O(1) 按钮快路径消除流式回流；工作区像素天幕从 CRT 辉光框抽离为独立 4px GPU 合成层并新增滚动/流式自动停帧；彻底移除全文档 body:has() 改用 html[data-orb-settings-open] 属性；放宽统计条与兜底轮询频率。
- 底部状态栏右侧取消历史 152px 留白贴齐最右下角，将 SKY 按钮统一为无框仪表盘样式并补齐分割线与全分区等距对齐。

### Engineering & Tests / 测试加固
- 新增禁止 universe-features.css 使用全文档 body:has() 的性能红线护栏测试（全量 28 / 28 项测试通过）。

---

## v1.3.1 — 划词批注防穿透与错位修复、512K/1M 刻度切换及 2.37+ 外壳预适配 / Quote Hardening, 512K/1M Context Toggle & 2.37+ Inset Shell (2026-12-12 12:57)

### Fixed / 问题修复
- 修复底层对话残留文本选区在设置页松开鼠标时将「引用 | 侧边对话」浮条叠在设置页顶层的问题（入口逻辑拦截 + 打开设置清场 + CSS :has() 三道防穿透锁）。
- 修复多段划词批注在 Lexical 光标不在末尾时插入错位，以及引文包含双引号或多行时解析截断的问题（粘贴前强制折叠光标至末尾并等待 Lexical 同步，重写编号锚点解析器）。

### Improved / 优化与加固
- 输入栏上下文统计条新增「512K 自动压缩线 ↔ 1M 物理上限」一键切换（默认 512K 更贴合实际自动压缩线，进度环旁刻度芯片与详情浮层均可原地切换并持久化）。
- 提前绑定 Antigravity 2.37+ 自绘外壳（.agy-inset-shell / .agy-sheet[data-sheet-inset]）画框令牌与顶部 1px 主题微光发丝线。

### Engineering & Tests / 测试加固
- 补齐 2.37+ 外壳令牌、Lexical 末尾折叠与 512K 刻度红线断言（全量 28 / 28 项测试通过）。

---

## v1.3.0 — 1-Bit 像素墨纸色板、实时交互预览台、全工作区像素天幕与 Argon 归档 / 1-Bit Pixel Suite, Live Preview Stage & Argon Archival (2026-12-12 12:18)

### Added / 新增功能
- 新增 [Px] 像素墨纸色板：1-Bit 黑白高对比、4x4 Bayer 抖动、Mac System 7 条纹标题栏、阶跃反色悬停与零杂色纯黑白像素气象；在 [Ne]/[H]/[C]/[Ar] 色板下自动切换复古彩色像素气象。
- 新增设置页「实时交互预览台」与 3D 点阵星体：无需退出设置即可实时切换色板与天幕，支持鼠标扰动雨雪风向/点亮星芒、点击天幕触发流星或闪电并附带 WebAudio 触感音、拖拽 3D 星体旋转并实时跳动经纬度坐标。
- 新增全工作区 2px/3px Bayer 抖动像素天幕（覆盖实时对话与空白首页，底部状态栏一键切气象）与「3D 点阵星体」开机演出双风格选项。

### Fixed / 问题修复
- 修复动效偏好变化时设置页重播进场动画导致的整页闪屏，以及全页通配符停动效造成的样式重算卡顿。
- 修复在设置页停留或使用外部截图工具时，侧边栏相对时间跳变与焦点回弹残留 Escape 误触发退出设置页的问题。

### Improved / 优化与加固
- 按官方模型策略将 [Ar] 氩光青归档至色板末尾并标注「官方已下架」徽标（保留手动固定能力与旧配置兼容，模型选择器排序同步沉底）；移除首页悬浮 NOW 看板保持空白舞台清爽，并将天幕与开机风格精简合并进单行控制。
- 像素引擎由 60Hz rAF 改为按需自适应低频定时器，工作区天幕采用 3px 栅格 + 独立 GPU 合成层并在 AI 流式输出期间自动暂停，3D 星体在 pixelated 画布下采用 dpr=1 降低 75% 光栅化开销。

### Engineering & Tests / 测试加固
- 新增 1-Bit 像素墨纸、实时预览台、Argon 末位归档、动效防闪屏与零泄漏红线测试（全量 28 / 28 项测试通过）。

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
