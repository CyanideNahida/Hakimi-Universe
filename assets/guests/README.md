# `assets/guests/` — 多角色访客串门配置与立绘目录

无需修改任何 JS 代码，即可扩展多幕跨轨串门访客、多张立绘轮播与自定义串门台词。投放素材后运行独立插件打包：

```bash
node patch/install-plugin.mjs
```

`orbital-daemon` 会在 2.5 秒内自动热更新当前窗口（或按 `Ctrl+R` 刷新），自动将目录内图片以 Base64 `data:` URI 内联打包到 `AGY_ORBITAL_PACKED_ASSETS.guests` 并激活多幕连续访客剧情（目录为空时零阻塞静默跳过，0 报错、0 警告、0 裂图）。

## 方式一：零配置按文件名前缀自动激活内置多幕壳子（推荐）

支持格式：`.webp` > `.png` > `.jpg` > `.jpeg`（同名优先 `.webp`）。单图上限 `600 KB`，总内联体积上限 `2.5 MB`（超限默认报错中止打包，仅 `--allow-oversize` 放行）。

- **Claude Code 多幕串门壳子（4 幕连续剧情）**：
  - `claude-code-1.webp`（第 1 幕：初遇串门）
  - `claude-code-2.webp`（第 2 幕：递小信物 / 聊代码）
  - `claude-code-3.webp`（第 3 幕：聊架构与测试门禁）
  - `claude-code-4.webp`（第 4 幕：约定再访）
  - 兼容前缀：`claude-code.webp`、`claude-1.webp`、`claude-visit.webp`、`claude.webp`（仅放 1 张也可完整走完 4 幕）
- **Codex 多幕串门壳子（4 幕连续剧情）**：
  - `codex-1.webp`（第 1 幕：空降巡检）
  - `codex-2.webp`（第 2 幕：抢着帮写代码）
  - `codex-3.webp`（第 3 幕：晒单测全绿）
  - `codex-4.webp`（第 4 幕：约定切磋）
  - 兼容前缀：`codex.webp`、`codex-visit.webp`、`codex-code.webp`（仅放 1 张也可完整走完 4 幕）
- **DeepSeek 兼容访客组**：`deepseek-1.webp`、`deepseek-2.webp`、`deepseek.webp`、`deepseek-visit.webp`
- **任意新角色**：直接放入 `<角色id>-1.webp`、`<角色id>-2.webp`（例如 `qwen-1.webp`、`qwen-2.webp`），运行时自动按前缀归组并生成默认串门剧本与多图轮播。

> 进度说明：访客进度保存在 `localStorage['agy-orbital-story:v1']` 的 `guestProgress` / `guestSeen` 中；在 Hakimi Orbit 设置页关闭「访客网络」会自动清空访客进度，重开后从初遇重新演绎。

## 方式二：通过可选 `guests.json` 自定义多角色与台词

复制同目录的 `guests.example.json` 为 `guests.json`，按角色 ID 配置：

- `name`：显示名称（例如 `"Claude Code"` / `"Codex"`）
- `prefix`：图片文件名前缀（自动收集所有 `<prefix>` 与 `<prefix>-*` 图片）
- `images`：可选，指定立绘轮播顺序（不含扩展名）
- `scripts`：多幕连续剧本数组，每条支持 `cmd`、`prompt`、`title`、`sub`、`hints: [胶囊1, 胶囊2]`、`motif: "grid" | "signal"` 与可选 `image`（指定单张立绘）

## 头像热替换说明（`assets/avatars/`）

- `assets/avatars/` 支持随时独立替换：放 1 张 `default.webp` 即全情绪自动回退；放齐 6 张（`default` / `cheerful` / `serious` / `happy` / `sleepy` / `confused`）即 6 态实时同步切换。
- 替换任意资产后重跑 `node patch/install-plugin.mjs` 即可自动热更新生效。
