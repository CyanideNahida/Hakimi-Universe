import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildOrbitSkinCss,
  buildStandbyCss,
  buildFeaturesCss,
  buildModuleStyles,
  buildUniverseBundleJs,
  buildAndInstallPlugin,
  REPO_ROOT,
} from '../scripts/build-and-install.mjs';
import {
  loadDiskState,
  saveDiskState,
  sanitizeDiskSettings,
  startUnifiedBridgeServer,
} from '../daemon/main.mjs';
import { parseTranscript } from '../daemon/telemetry.mjs';
import { normalizeLocalFilePath, resolveArtifactInBrain } from '../daemon/local-open.mjs';

test('1. Bundle builds cleanly with Orbit skin, dual-tab UI, Standby CSS, and all 12 features', () => {
  const skinCss = buildOrbitSkinCss();
  const standbyCss = buildStandbyCss();
  const { js, chunks } = buildUniverseBundleJs();
  assert.match(chunks['settings.css'], /\.orb-px-polarity-row\[data-hidden="1"\]\s*\{\s*display:\s*none !important/);
  const featCss = [buildFeaturesCss(), ...Object.values(buildModuleStyles())].join('\n');
  assert.ok(chunks['settings.css'].includes('.hu-sv-tabs'));
  assert.ok(!skinCss.includes('.hu-sv-tabs') && !standbyCss.includes('.hu-sv-tabs'));
  assert.ok(standbyCss.includes('#agy-orbital-settings-view'), 'Standby CSS includes settings view rules');

  assert.ok(featCss.includes('html[data-hu-media-fix="1"]'), 'Features CSS has media modal fix');
  assert.ok(featCss.includes('#hu-file-ctx-menu'), 'Features CSS has file context menu');
  assert.ok(featCss.includes('#hu-model-picker'), 'Features CSS has model picker');
  assert.ok(featCss.includes('#hu-cq-bar'), 'Features CSS has codex quote');
  assert.ok(featCss.includes('#hu-chronicle-modal'));
  for (const id of ['hero-stage', 'brand-card', 'statusbar', 'settings-view']) {
    assert.match(id === 'settings-view' ? chunks['settings.css'] : skinCss, new RegExp('#agy-orbital-' + id + '\\s*\\{\\s*contain:\\s*layout\\s+style;?\\s*\\}'));
  }
  assert.match(skinCss, /#agy-orbital-pixel-sky\s*\{[^}]*contain:\s*strict;/);
  assert.ok(featCss.includes('#agy-input-stats-bar'), 'Features CSS has stats bar');

  assert.ok(js.includes('"entryLabel":"Hakimi Universe"') || js.includes('"entryLabel": "Hakimi Universe"'), 'Sidebar entry is Hakimi Universe');
  assert.ok(chunks['settings.js'].includes('data-hu-tab="skin"') && chunks['settings.js'].includes('data-hu-tab="features"'), 'Dual tabs exist in settings chunk');
  for (const key of ['featModelPicker', 'featCodexQuote', 'featMediaModalFix', 'featFileCtx', 'featStatsBar', 'featChronicle', 'featCommandDeck', 'featOrbitalPalette', 'featOrbitalWorkbench', 'featOrbitalFeel', 'featOrbitalContext', 'featOrbitalPulse']) {
    assert.ok(js.includes(key), `Bundle registers ${key}`);
  }
});

test('2. Manifest & display names use spaces with zero hyphens', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'plugin.json'), 'utf8'));
  assert.equal(manifest.name, 'hakimi-universe');
  assert.equal(manifest.displayName, 'Hakimi Universe');
  assert.ok(!manifest.displayName.includes('-'), 'Display name must not contain hyphen');

  const sidecar = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'daemon', 'sidecar.json'), 'utf8'));
  assert.equal(sidecar.command, 'node');
  assert.equal(sidecar.display_name, 'Hakimi Universe Daemon');
});

test('3. Disk state sanitization and seamless migration from legacy Orbit state.json', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-state-test-'));
  try {
    const legacyPath = path.join(tmpDir, 'legacy-orbit.json');
    const newPath = path.join(tmpDir, 'universe-state.json');

    fs.writeFileSync(
      legacyPath,
      JSON.stringify({
        enabled: true,
        element: 'argon',
        crtScanlines: false,
        crtEnhanced: true,
        _updatedAt: 1700000000000,
      }),
    );

    const migrated = loadDiskState(newPath, legacyPath);
    assert.ok(migrated, 'Migrated state loaded');
    assert.equal(migrated.element, 'argon', 'Preserved Orbit element');
    assert.equal(migrated.crtScanlines, false, 'Preserved Orbit crtScanlines');
    assert.equal(migrated.crtEnhanced, true, 'Preserved Orbit crtEnhanced');
    assert.equal(migrated.featModelPicker, true, 'Initialized featModelPicker');
    assert.equal(migrated.featStatsBar, true, 'Initialized featStatsBar');
    assert.ok(fs.existsSync(newPath), 'Migrated state persisted to new path');

    const saved = saveDiskState(
      { ...migrated, featCodexQuote: false, _updatedAt: 1700000005000 },
      newPath,
    );
    assert.equal(saved, true);

    const reloaded = loadDiskState(newPath, legacyPath);
    assert.equal(reloaded.featCodexQuote, false, 'Updated feature toggle persisted');
    assert.equal(sanitizeDiskSettings({ foo: 'bar' }), null, 'Rejects unknown-only payloads');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('4. Unified HTTP bridge server: /health, auth-gated /settings, /stats, and /api/local-open', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-http-test-'));
  const convId = '11111111-2222-3333-4444-555555555555';
  const brainDir = path.join(tmpDir, 'brain');
  const logDir = path.join(brainDir, convId, '.system_generated', 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  fs.writeFileSync(
    path.join(logDir, 'transcript.jsonl'),
    [
      JSON.stringify({ type: 'USER_INPUT', step_index: 0 }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        step_index: 1,
        input_tokens: 1000,
        cache_read_tokens: 9000,
        output_tokens: 500,
        model: 'gemini-4-neon',
      }),
    ].join('\n') + '\n',
  );
  const artifactFile = path.join(brainDir, convId, 'architecture_plan.md');
  fs.writeFileSync(artifactFile, '# Architecture Plan\n');

  const stateFile = path.join(tmpDir, 'state.json');
  const bridge = await startUnifiedBridgeServer({ stateFile, brainDir });
  assert.ok(bridge && bridge.port > 0, 'Bridge server started');

  try {
    // /health
    const hRes = await fetch(`${bridge.baseUrl}/health`);
    assert.equal(hRes.status, 200);
    const hJson = await hRes.json();
    assert.deepEqual(hJson, { ok: true, plugin: 'hakimi-universe' });
    assert.equal(hRes.headers.get('access-control-allow-origin'), null);

    const headers = { 'X-Universe-Token': bridge.token };
    for (const route of ['/stats', '/api/model-memory']) {
      for (const invalid of [{}, { 'X-Universe-Token': 'wrong' }]) {
        const denied = await fetch(bridge.baseUrl + route, { headers: invalid });
        assert.equal(denied.status, 403);
        assert.deepEqual(await denied.json(), { ok: false, error: 'forbidden' });
      }
    }
    for (const method of ['GET', 'OPTIONS']) {
      const denied = await fetch(bridge.baseUrl + '/stats', {
        method, headers: { ...headers, Origin: 'https://evil.example' },
      });
      assert.equal(denied.status, 403);
      assert.deepEqual(await denied.json(), { ok: false, error: 'forbidden_origin' });
      assert.equal(denied.headers.get('vary'), 'Origin');
      assert.equal(denied.headers.get('access-control-allow-origin'), null);
      const Origin = 'http://localhost:3000';
      const allowed = await fetch(bridge.baseUrl + '/health', { method, headers: { Origin } });
      assert.equal(allowed.status, method === 'GET' ? 200 : 204);
      assert.equal(allowed.headers.get('vary'), 'Origin');
      assert.equal(allowed.headers.get('access-control-allow-origin'), Origin);
    }

    // /settings auth check
    const unauth = await fetch(`${bridge.baseUrl}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(unauth.status, 403);

    const authSave = await fetch(`${bridge.baseUrl}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Universe-Token': bridge.token },
      body: JSON.stringify({ enabled: false, featModelPicker: false, _updatedAt: Date.now() }),
    });
    assert.equal(authSave.status, 200);
    const savedState = loadDiskState(stateFile);
    assert.equal(savedState.enabled, false);
    assert.equal(savedState.featModelPicker, false);

    // /api/model-memory (disk persistence across Antigravity restarts)
    const memUnauth = await fetch(`${bridge.baseUrl}/api/model-memory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memory: { 'gemini 4 neon': 'High' } }),
    });
    assert.equal(memUnauth.status, 403);

    const memSave = await fetch(`${bridge.baseUrl}/api/model-memory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Universe-Token': bridge.token },
      body: JSON.stringify({ memory: { 'Gemini 4 Neon': 'High', 'Gemini 4 Hydrogen': 'Extra High', bad: 'NotAnEffort' } }),
    });
    assert.equal(memSave.status, 200);
    const memJson = await memSave.json();
    assert.equal(memJson.ok, true);
    assert.equal(memJson.memory['gemini 4 neon'], 'High');
    assert.equal(memJson.memory['gemini 4 hydrogen'], 'Extra High');
    assert.equal(memJson.memory.bad, undefined);

    const memGet = await fetch(`${bridge.baseUrl}/api/model-memory`, { headers });
    assert.equal(memGet.status, 200);
    const memGetJson = await memGet.json();
    assert.equal(memGetJson.memory['gemini 4 neon'], 'High');

    // Subsequent /settings update must NOT erase disk modelEffortMemory
    const resSettings2 = await fetch(`${bridge.baseUrl}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Universe-Token': bridge.token },
      body: JSON.stringify({ enabled: true, _updatedAt: Date.now() + 100 }),
    });
    assert.equal(resSettings2.status, 200);
    const afterSettingsState = loadDiskState(stateFile);
    assert.equal(afterSettingsState.enabled, true);
    assert.equal(afterSettingsState.modelEffortMemory['gemini 4 neon'], 'High', 'modelEffortMemory preserved across /settings writes');

    // /stats
    const stRes = await fetch(`${bridge.baseUrl}/stats?convId=${convId}`, { headers });
    assert.equal(stRes.status, 200);
    const stJson = await stRes.json();
    assert.equal(stJson.ok, true);
    assert.equal(stJson.conv.rounds, 1);
    assert.equal(stJson.conv.steps, 2);
    assert.equal(stJson.conv.totalTokens, 10500);
    assert.equal(stJson.conv.cacheHitPct, 90);
    assert.equal(stJson.conv.contextTokens, 10500);

    // /api/local-open resolve (direct file + artifactTitle)
    const openUnauth = await fetch(`${bridge.baseUrl}/api/local-open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'resolve', path: artifactFile }),
    });
    assert.equal(openUnauth.status, 403);

    const resolveDirect = await fetch(`${bridge.baseUrl}/api/local-open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Universe-Token': bridge.token },
      body: JSON.stringify({ action: 'resolve', path: `file:///${artifactFile.replace(/\\/g, '/')}#L1-L5` }),
    });
    const rdJson = await resolveDirect.json();
    assert.equal(rdJson.ok, true);
    assert.equal(rdJson.name, 'architecture_plan.md');

    const resolveArtifact = await fetch(`${bridge.baseUrl}/api/local-open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Universe-Token': bridge.token },
      body: JSON.stringify({ action: 'resolve', artifactTitle: 'architecture_plan', convId }),
    });
    const raJson = await resolveArtifact.json();
    assert.equal(raJson.ok, true);
    assert.equal(path.resolve(raJson.path), path.resolve(artifactFile));
  } finally {
    bridge.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('5. Helper utilities: file URI normalization, artifact resolution, and install dry-run', () => {
  const norm = normalizeLocalFilePath('file:///C:/example/workspace/test.md#L10-L20');
  assert.ok(norm.endsWith('test.md'));
  assert.ok(!norm.includes('#L10'));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-install-test-'));
  try {
    const pluginOutDir = path.join(tmpDir, 'plugin');
    const missingCfgPath = path.join(tmpDir, 'fresh-config', 'config.json');
    const out = buildAndInstallPlugin({ pluginDir: pluginOutDir, configPath: missingCfgPath, registerConfig: true });
    assert.equal(out.meta.name, 'hakimi-universe');
    assert.equal(out.configUpdated, true);
    assert.ok(fs.existsSync(path.join(pluginOutDir, 'plugin.json')));
    assert.ok(fs.existsSync(path.join(pluginOutDir, 'bundle', 'orbit-skin.css')));
    assert.ok(fs.existsSync(path.join(pluginOutDir, 'bundle', 'universe-features.css')));
    assert.ok(fs.existsSync(path.join(pluginOutDir, 'bundle', 'universe-bundle.js')));
    assert.ok(fs.existsSync(path.join(pluginOutDir, 'sidecars', 'universe-daemon', 'main.mjs')));
    assert.ok(fs.existsSync(path.join(pluginOutDir, 'sidecars', 'universe-daemon', 'sidecar.json')));
    const createdCfg = JSON.parse(fs.readFileSync(missingCfgPath, 'utf8'));
    assert.equal(createdCfg.plugins['hakimi-universe'].enabled, true);

    // UTF-8 BOM resilience on Windows config.json
    const bomCfgPath = path.join(tmpDir, 'bom-config.json');
    fs.writeFileSync(bomCfgPath, '\uFEFF{"plugins":{}}', 'utf8');
    const outBom = buildAndInstallPlugin({ pluginDir: pluginOutDir, configPath: bomCfgPath, registerConfig: true });
    assert.equal(outBom.configUpdated, true);
    const parsedBom = JSON.parse(fs.readFileSync(bomCfgPath, 'utf8'));
    assert.equal(parsedBom.plugins['hakimi-universe'].enabled, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('6. Transcript parser handles missing/invalid conversation IDs gracefully', () => {
  const empty = parseTranscript('invalid-id');
  assert.equal(empty.exists, false);
  assert.equal(empty.rounds, 0);
  assert.equal(resolveArtifactInBrain('', ''), '');
});

test('7. Codex single-screen dual-tab model picker spec, zero prompt injection, and Orbit CSS isolation', () => {
  const mpJs = fs.readFileSync(path.join(REPO_ROOT, 'src', 'features', 'model-picker.js'), 'utf8');
  const featCss = [buildFeaturesCss(), ...Object.values(buildModuleStyles())].join('\n');
  const skinCss = buildOrbitSkinCss();

  // Pure model selector contract: never injects system prompts, English effort labels
  assert.ok(!/systemPrompt|ULTRA_PROMPT/i.test(mpJs), 'Model picker must not inject system prompts');
  assert.ok(mpJs.includes("return 'Medium'") && mpJs.includes("return 'Extra High'") && mpJs.includes("return 'Max'"), 'Uses English effort tier labels');

  // Unified single-screen dual-tab structure (no search box, no two-pane page jump) + tactile sound + Bolt/Reset
  assert.ok(mpJs.includes('hu-mp-tabs') && mpJs.includes('hu-mp-tab-glider') && mpJs.includes('hu-mp-effort-pane'), 'Has unified dual-tab + persistent effort structure');
  assert.ok(!mpJs.includes('hu-mp-search') && !mpJs.includes('hu-mp-models-pane'), 'Search input and legacy two-pane flip are removed');
  assert.ok(!mpJs.includes('data-hu-usage'), 'Useless Usage button is removed from model picker header');
  assert.ok(!mpJs.includes('data-agy-mp-capturing'), 'Model picker must never set third-party data-agy-mp-capturing (prevents black-box blanking)');
  assert.ok(mpJs.includes('data-hu-fast') && mpJs.includes('data-hu-reset'), 'Includes quick Bolt (lowest) and Reset (Medium) buttons');
  assert.ok(mpJs.includes('playTactileTick') && mpJs.includes('syncModelRowsInPlace'), 'Includes WebAudio tactile tick and in-place row sync');
  assert.ok(mpJs.includes("document.addEventListener('pointermove', drag.onMove, true)"), 'Owns slider drag at document capture phase');
  assert.ok(mpJs.includes('fireArrivalBloom') && mpJs.includes('triggerPeakWarning'), 'Has arrival bloom and peak warning sweep');
  assert.ok(mpJs.includes('MP_MEMORY_STORE') && mpJs.includes('rememberModelEffort'), 'Persists and restores per-model effort memory on model switch');
  assert.ok(!mpJs.includes('fallbackToModel'), 'Never falls back to top-level model click that resets effort to Medium');
  assert.ok(!/key:\s*['"]Enter['"]/.test(mpJs), 'hoverElementForSubmenu must never dispatch Enter (Base UI commits row at Medium)');
  assert.ok(mpJs.includes('reconcileIntent') && mpJs.includes('readTriggerState') && mpJs.includes('settleIntentFromTruth'), 'Verifies switches against the native trigger and adopts native truth');
  assert.ok(!mpJs.includes('if (mem) it.effortLabel = mem'), 'Never overrides native row efforts with remembered values');

  // Single-screen unified geometry & GPU sliding tab glider in CSS
  assert.ok(featCss.includes('width:316px;'), 'Popover width is 316px');
  assert.ok(featCss.includes('height:auto !important;'), 'Popover height is auto-driven by content');
  assert.ok(featCss.includes('.hu-mp-tabs[data-tab="other"] .hu-mp-tab-glider') && featCss.includes('transform:translateX(100%)'), 'Tab glider uses GPU translateX');
  assert.ok(featCss.includes('width:30px;') && featCss.includes('height:30px;'), 'Knob is 30x30px');
  assert.ok(featCss.includes('.hu-mp-fill-clip') && featCss.includes('.hu-mp-knob-pos'));
  assert.ok(featCss.includes('translate3d(calc((var(--hu-pos,0) - 1) * (100% - 30px) - 15px),0,0)'));
  assert.ok(featCss.includes('translate3d(calc(var(--hu-pos,0) * 100%),0,0)'));
  assert.doesNotMatch(featCss, /(?:width|left):[^;{}]*--hu-pos/);
  assert.doesNotMatch(mpJs.slice(mpJs.indexOf('function triggerPeakWarning'), mpJs.indexOf('function fireArrivalBloom')), /offsetWidth/);
  assert.ok(featCss.includes('.hu-mp-warn-glow') && featCss.includes('.hu-mp-warn-text'), 'Warning uses dual-layer glow + clipped text');

  // Orbit frame.css must isolate model picker dialog/menu from right-angle/opacity overrides
  assert.ok(skinCss.includes(':not(#hu-model-picker)'), 'Orbit CSS excludes #hu-model-picker dialog');
  assert.ok(skinCss.includes(':not(.hu-mp-mlist):not(.hu-mp-orch-list)'), 'Orbit CSS excludes internal model lists');
});

test('Performance: CSS bundles stay within budget and retain layer and glass contracts', () => {
  const skin = buildOrbitSkinCss();
  const features = buildFeaturesCss();
  const { bytes, lazyCss } = buildAndInstallPlugin({ check: true });
  assert.equal(bytes.skinCss, Buffer.byteLength(skin));
  assert.equal(bytes.featCss, Buffer.byteLength(features));
  assert.equal(bytes.lazyCss, Object.values(lazyCss).reduce((sum, n) => sum + n, 0));
  assert.equal(bytes.cssTotal, bytes.skinCss + bytes.featCss + bytes.lazyCss);
  assert.ok(bytes.skinCss <= 230_000);
  assert.ok(bytes.featCss <= 45_000);
  assert.ok(bytes.js <= 1_200_000);
  assert.ok(bytes.lazyCss <= 130_000);
  assert.ok(bytes.cssTotal <= 380_000);
  assert.ok(bytes.serializedCdp <= 1_600_000);
  assert.match(skin, /@layer orbital\.tokens, orbital\.stage, orbital\.crt, orbital\.frame, orbital\.standalone, orbital\.override;/);
  assert.match(skin, /backdrop-filter: url\(#hu-lg-lens\)/);
});

test('Performance: status cache reads pending mutations before reuse and releases old scopes', () => {
  const stage = fs.readFileSync(path.join(REPO_ROOT, 'src/skin-orbit/subsystems/telemetry-observer.js'), 'utf8');
  const snippet = stage.slice(stage.indexOf('let statusObserver;'), stage.indexOf('const countConversationTurns'));
  let queries = 0, pending = [], connected = false, notify;
  class Observer {
    constructor(cb) { notify = cb; }
    observe(target, opts) {
      assert.ok(opts.attributeFilter.includes('data-streaming'));
      assert.ok(opts.attributeFilter.includes('class'));
      connected = true;
    }
    takeRecords() { return pending.splice(0); }
    disconnect() { connected = false; }
  }
  const root = { contains: node => node === root, querySelector: () => ++queries };
  const [read, reset, bind] = new Function('skinActive', 'MutationObserver',
    snippet + 'return [statusQuery, resetStatusNodes, bindStatusRoots]')(true, Observer);
  bind([root]);
  assert.equal(read(root, '.streaming'), 1);
  notify([{ target: root, type: 'childList', addedNodes: [{ nodeType: 3 }], removedNodes: [] }]);
  assert.equal(read(root, '.streaming'), 1);
  pending.push({ target: root, type: 'attributes' });
  assert.equal(read(root, '.streaming'), 2);
  notify([{ target: root, type: 'childList', addedNodes: [], removedNodes: [{ nodeType: 1 }] }]);
  assert.equal(read(root, '.streaming'), 3);
  bind([]);
  assert.equal(connected, false);
  assert.equal(read({ ...root }, '.streaming'), 4);
  reset();
  assert.equal(connected, false);
});

test('Performance: typing defers sky uploads, resumes and preserves preview and meteor cadence', async () => {
  const { runInNewContext } = await import('node:vm');
  let now = 1, uploads = 0, task, delay;
  const ctx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() { uploads++; },
  };
  const window = { setTimeout(cb, ms) { task = cb; delay = ms; return 1; }, clearTimeout() { task = null; } };
  const document = { createElement: () => ({ style: {}, setAttribute() {}, getContext: () => ctx }) };
  runInNewContext(fs.readFileSync(path.join(REPO_ROOT, 'src/skin-orbit/pixel-engines.js'), 'utf8'),
    { window, document, performance: { now: () => now } });
  const make = (interactive) => {
    const sky = window.__AGY_PIXEL_ENGINES__.createPixelSky({ appendChild() {} }, {
      pixelSize: 4, interactive, getMinDelayMs: () => 420, inputDelay: t => 280 - t,
    });
    sky.setSize(1262, 326);
    sky.setActive(true);
    return sky;
  };
  const sky = make(false);
  now = 100;
  task();
  assert.equal(uploads, 0);
  assert.equal(delay, 180);
  now = 280;
  task();
  assert.equal(uploads, 1);
  assert.equal(delay, 420);
  now = 5000;
  task();
  assert.equal(delay, 60);
  sky.destroy();
  assert.equal(task, null);
  const preview = make(true);
  task();
  assert.equal(delay, 110);
  preview.destroy();
});
