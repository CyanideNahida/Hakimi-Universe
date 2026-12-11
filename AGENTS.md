# Hakimi Universe — Agent Engineering & Release Handbook

Read this file before editing, building, or releasing changes in **Hakimi Universe**.

## 1. Core Architectural Redlines

1. **Zero-ASAR**: Never patch or modify Antigravity's `resources/app.asar`. All UI/feature integration must run through the CDP sidecar daemon (`daemon/main.mjs`) and bundled JS/CSS (`scripts/build-and-install.mjs`).
2. **Zero Runtime Dependencies**: Keep `package.json` free of third-party runtime dependencies (`Node.js >= 20` built-ins + pure browser JS/CSS only).
3. **Single-Source Version & License**:
   - Version lives strictly in `package.json` and `plugin.json` (kept identical). `scripts/build-and-install.mjs` stamps `window.__HAKIMI_UNIVERSE_VERSION__`, CSS/JS headers, and daemon metadata automatically. Never hardcode stale version numbers in `src/`.
   - License is unified as `PolyForm-Noncommercial-1.0.0` across `LICENSE`, `NOTICE.md`, `package.json`, `plugin.json`, and `README.md`.
4. **Privacy & Portability Before Push**:
   - Never commit machine-specific paths (usernames, local drive paths like `D:\...` or `E:\...`), cookies, tokens, or personal screenshots.
   - Keep `daemon/sidecar.json` using `"command": "node"` in git (`npm run build` stamps the local `process.execPath` only into the installed plugin directory).
5. **Mandatory Verification Gate**:
   - After code/CSS changes: `npm run build` -> hot-sync live window (`node "<installed>/sidecars/universe-daemon/main.mjs" --once` when Antigravity is running) -> `npm test` (all suites must pass).

---

## 2. Release Versioning & Patch-Note Policy (SemVer)

Follow Semantic Versioning (`MAJOR.MINOR.PATCH`) and maintain game-style patch notes in `CHANGELOG.md` + `README.md`.

### When to Bump vs. Skip

| Bump Type | When to Trigger | Examples |
| :--- | :--- | :--- |
| **`patch` (`1.0.x`)** | User-visible bug fixes, UI alignment/layering hotfixes, host version compatibility fixes, security hardening, or build/install portability fixes **when ready to commit & push** | Fixing topbar dropdown z-index overlap (`v1.0.1`), fixing hover double-shadow, fixing BOM config crash |
| **`minor` (`1.x.0`)** | New user-facing feature modules, new elemental/model themes (e.g., new Gemini 4 canary model palettes), graduating a Beta toggle to stable, or major UX upgrades | Adding Liquid Glass, adding new model elements, adding a 6th Hakimi Boost module |
| **`major` (`x.0.0`)** | Breaking state/config schema changes, architectural rewrites, or breaking Antigravity host generation migrations | Incompatible `state.json` v2 schema or host engine rewrite |
| **`none` (No Bump)** | Local WIP/pixel-tuning iterations before push, pure documentation/README typo fixes, `AGENTS.md`/release-script tooling updates, or test-only commits with zero runtime behavior change | Updating comments, adding `AGENTS.md` / `scripts/release.mjs`, refactoring tests |

### Automated Release Workflow (Use `scripts/release.mjs`)

Always check and apply releases via the built-in CLI so `package.json`, `plugin.json`, `CHANGELOG.md`, and `README.md` stay 100% synchronized:

```powershell
# 1. Auto-evaluate whether current changes warrant none / patch / minor / major
npm run release:suggest

# 2. Preview a release update (safe dry-run by default)
npm run release -- --bump patch --title "Short Release Title" --fixed "Clear description of the fix"

# 3. Apply the version bump & patch notes atomically
npm run release -- --bump patch --title "Short Release Title" `
  --fixed "User-facing fix description" `
  --engineering "Regression test or internal hardening note" `
  --apply

# 4. Rebuild, hot-sync, test, commit, tag, and push
npm run build
npm test
git add -A
git commit -m "fix: release vX.Y.Z — Short Release Title"
git tag -a vX.Y.Z -m "Hakimi Universe vX.Y.Z — Short Release Title"
git push origin main --follow-tags
```

### Patch-Note Style Guidelines (`CHANGELOG.md` & `README.md`)
- Always write release titles and bullet descriptions in **Simplified Chinese** (optionally with a concise English title suffix), NEVER English-only — this applies to both `README.md` and `CHANGELOG.md` when invoking `scripts/release.mjs`.
- Always include a **24-hour local timestamp** (`YYYY-MM-DD HH:mm`, e.g., `2026-12-09 22:10`) in every version heading so multiple same-day patches remain clearly ordered (`scripts/release.mjs` generates this automatically via `localTimestamp24h()`).
- Write concise, player/user-readable patch notes grouped by `### Added / 新增功能`, `### Fixed / 问题修复`, `### Improved / 优化与加固`, and `### Engineering & Tests / 测试加固`.
- `CHANGELOG.md` holds the full reverse-chronological patch history.
- `README.md` (`## Changelog / 更新日志`) keeps only the latest 3 versions as concise summaries and links directly to `CHANGELOG.md`.
- Always create an annotated git tag (`vX.Y.Z`) matching the release version when pushing a bumped release.
