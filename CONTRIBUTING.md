# Your first ten minutes in Hakimi Universe

Use Node.js 22.4 or newer. The build and tests use ESM and Node built-ins. No npm install is needed. Keep runtime dependencies at zero and leave Antigravity's `resources/app.asar` untouched.

## Minutes 0–2 · Check the checkout

```sh
node scripts/build-and-install.mjs --check
npm test
```

The first command packs sprites, avatars and guests, generates both stylesheets and the browser bundle in memory, then reports byte sizes and asset counts. It leaves the installed plugin and host configuration alone. CI runs both commands on Linux and Windows.

## Minutes 2–5 · Follow one setting

1. `scripts/build-and-install.mjs` assembles the browser code in load order. `scripts/pack-assets.mjs` supplies embedded assets. The builder stamps the package version. Keep `package.json` and `plugin.json` in sync through the release script.
2. `daemon/main.mjs` reads Antigravity's local `DevToolsActivePort`, finds a page through the Chrome DevTools Protocol (CDP), and injects CSS, JS and saved settings. Bundle hashes let the daemon detect changes.
3. `src/skin-orbit/orbital-runtime.js` normalizes settings and exposes `window.__AGY_ORBITAL__`. `orbital-stage.js` owns the Settings view, layout and heartbeat. Inspect `window.__AGY_ORBITAL__.status().perf` for timer and layout counters.
4. The daemon binds its HTTP bridge to an ephemeral loopback port and supplies credentials through CDP. Settings sync uses `X-Orbital-Token`, model memory uses `X-Universe-Token`, and Chronicle uses bearer authorization. Keep tokens out of logs, screenshots and git. Avoid `keepalive: true` on bridge requests.

## Minutes 5–8 · Choose a change

**Add a Boost module.** Start with `src/features/shared.js` and the registration at the end of `chronicle.js`. Register a unique name with `hub.registerModule`, a `feat…` key, a mount handler and an unmount handler. Release listeners, timers, observers and nodes on unmount. Include the file between shared code and `bootstrap.js` in the builder. Wire defaults, normalization and reset behavior in the runtime, the Boost toggle in the stage, and any persisted settings allowlists in the daemon. Exercise enable, disable and hot reload with `tests/orbital-dom.mjs`.

**Add a palette.** Define its `data-orbital-element` block in `src/skin-orbit/tokens.css`, following an existing selector group. Update runtime validation, the stage picker, copy and grid tests. The contrast suite resolves Neon defaults and tests Pixel polarity overrides (such as Cyanotype Blueprint) on top of Pixel. Check 7:1 for primary text and 4.5:1 for secondary and tertiary text, accents and danger.

The declared layer order is `orbital.tokens → orbital.stage → orbital.crt → orbital.frame → orbital.standalone → orbital.override`. Later layers win for normal declarations. Important declarations reverse that order. Pixel dither belongs to the stage layer. Keep the **expanded, compacted skin CSS below 265,000 UTF-8 bytes**. Check the build summary after selector changes.

## Minutes 8–10 · Verify the result

For local installation run `npm run build`. With Antigravity running, hot-sync the installed sidecar, then run the full suite. In PowerShell use

```powershell
node "$HOME/.gemini/config/plugins/hakimi-universe/sidecars/universe-daemon/main.mjs" --once
npm test
```

Record a trusted reference before changing the inputs. The npm shortcuts compare PNGs in `docs/screenshots` against a local `visual-baseline.json`. Regenerate the screenshots to test new UI, or capture the live window directly.

```sh
npm run visual:record
npm run visual:check
node scripts/visual-regression.mjs --check-dir docs/screenshots --baseline visual-baseline.json --threshold 8
node scripts/visual-regression.mjs --live --baseline live-baseline.json --record
node scripts/visual-regression.mjs --live --baseline live-baseline.json
```

Keep Antigravity visible with Orbit active, clear text selections and use the same window size, zoom and palette. Live mode visits Orbit and Boost, restores the tab, scroll offset and open state, and saves only hashes. Keep the two baselines separate. Each distance counts changed bits out of 64. Missing or added scenes and distances above the threshold fail the check. Inspect the affected scene before replacing a baseline. A low distance can miss color or small text changes, so also run the contrast suite and review the UI.
