#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { buildFeaturesCss, buildModuleStyles, skinStyles, standbyStyles } from './styles.mjs';
import { buildInjectionExpression, PROBE_EXPRESSION, serializeEvaluation } from '../daemon/injection.mjs';
import { FAUCET_DEFAULTS } from '../daemon/faucet-settings.mjs';

export { buildFeaturesCss, buildModuleStyles };
import {
  DEFAULT_AVATARS_DIR,
  DEFAULT_GUESTS_DIR,
  DEFAULT_SPRITES_DIR,
  buildAssetManifestSnippet,
  buildInlineCopySnippet,
  loadCopyTable,
  packSprites,
} from './pack-assets.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, '..');
const ORBIT_SRC_DIR = path.join(REPO_ROOT, 'src', 'skin-orbit');
const FEATURES_SRC_DIR = path.join(REPO_ROOT, 'src', 'features');
export const PLUGIN_ID = 'hakimi-universe';
export const UNIVERSE_VERSION = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')).version || '1.0.0';

export function resolvePluginInstallDir(overrideDir = null) {
  if (overrideDir) return path.resolve(overrideDir);
  return path.join(os.homedir(), '.gemini', 'config', 'plugins', PLUGIN_ID);
}

export function resolveHostConfigPath(overridePath = null) {
  if (overridePath) return path.resolve(overridePath);
  return path.join(os.homedir(), '.gemini', 'config', 'config.json');
}

export const buildOrbitSkinCss = () => skinStyles(UNIVERSE_VERSION);
export const buildStandbyCss = () => standbyStyles(UNIVERSE_VERSION);

export const BYTE_BUDGETS = Object.freeze({
  skinCss: 230_000,
  featCss: 45_000,
  js: 1_200_000,
  lazyCss: 130_000,
  cssTotal: 380_000,
  serializedCdp: 1_600_000,
});

// Measure the actual wire encoding with representative populated settings and
// both evaluation envelopes. Never read the operator's profile during a build.
export function estimateInitialInject(bundle) {
  const baseUrl = 'http://127.0.0.1:65535';
  const bridge = { baseUrl, url: baseUrl + '/settings', token: '0'.repeat(32) };
  const state = {
    ...FAUCET_DEFAULTS, enabled: true, element: 'hydrogen', pixelPolarity: 'blueprint',
    showHero: true, guestNetwork: true, showStatusBar: true, motion: true, resumeLastSession: true,
    accessMode: 'standard', fullAccessTint: 'border', heroStageMode: 'terminal', terminalRenderer: 'canvas',
    crtScanlines: true, crtEnhanced: false, liquidGlass: false, bootIntro: true, bootIntroStyle: 'pixel-globe',
    pixelSky: true, pixelSkyMode: 'starfield', weatherConsent: false, chronicleConsent: false,
    featModelPicker: true, featCodexQuote: true, featMediaModalFix: true, featFileCtx: true,
    featStatsBar: true, statsCapMode: 'physical', featChronicle: true,
    lastSession: { path: '/c/' + 'a'.repeat(36), title: 'x'.repeat(120), updatedAt: 1_800_000_000_000 },
    modelEffortMemory: {}, _memoryTimestamps: {}, _updatedAt: 1_800_000_000_000,
  };
  for (let i = 0; i < 64; i++) {
    const label = String(i).padEnd(120, 'x');
    state.modelEffortMemory[label] = 'Extra High';
    state._memoryTimestamps[label] = state._updatedAt;
  }
  const expression = buildInjectionExpression(bundle, state, bridge);
  return Buffer.byteLength(serializeEvaluation(PROBE_EXPRESSION, 1))
    + Buffer.byteLength(serializeEvaluation(expression, 2));
}

function buildInlineCoreSnippet() {
  const coreSrc = fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-core.mjs'), 'utf8');
  const exportNames = [];
  const stripped = coreSrc.replace(/^export\s+(const|let|var|function)\s+([A-Za-z0-9_$]+)/gm, (_m, kw, name) => {
    exportNames.push(name);
    return `${kw} ${name}`;
  });
  return [
    'const AGY_ORBITAL_CORE = (() => {',
    stripped.trimEnd(),
    `  return { ${exportNames.join(', ')} };`,
    '})();',
  ].join('\n');
}

export function buildUniverseBundleJs(options = {}) {
  const packed = packSprites(
    options.spritesDir || DEFAULT_SPRITES_DIR,
    options.avatarsDir || DEFAULT_AVATARS_DIR,
    options.guestsDir || DEFAULT_GUESTS_DIR,
    { allowOversize: Boolean(options.allowOversize), terminalDir: options.terminalDir },
  );
  const copy = loadCopyTable(options.copyPath || path.join(ORBIT_SRC_DIR, 'copy.json'));
  const assetsSnippet = buildAssetManifestSnippet(packed);
  const copySnippet = buildInlineCopySnippet(copy);
  const coreSnippet = buildInlineCoreSnippet();
  const standby = buildStandbyCss();
  const moduleStyles = buildModuleStyles();
  const runtimeSrc = fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-runtime.js'), 'utf8');
  const pixelEnginesSrc = fs.readFileSync(path.join(ORBIT_SRC_DIR, 'pixel-engines.js'), 'utf8');
  const stageSrc = fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-stage.js'), 'utf8');

  const featureFiles = [
    'media-modal-fix.js',
    'file-ctx.js',
    'model-picker.js',
    'codex-quote.js',
    'stats-bar.js',
    'chronicle.js',
    'command-deck.js',
    'liquid-glass.js',
    'bootstrap.js',
  ];
  const featureSources = featureFiles.map((f) => fs.readFileSync(path.join(FEATURES_SRC_DIR, f), 'utf8').trimEnd());

  const js = [
    `// Hakimi Universe Unified JS Bundle (v${UNIVERSE_VERSION})`,
    `if (typeof window !== 'undefined') window.__HAKIMI_UNIVERSE_VERSION__ = ${JSON.stringify(UNIVERSE_VERSION)};`,
    '(() => {',
    assetsSnippet.trimEnd(),
    '',
    copySnippet.trimEnd(),
    '',
    coreSnippet.trimEnd(),
    fs.readFileSync(path.join(REPO_ROOT, 'daemon', 'faucet-settings.mjs'), 'utf8').replace(/^export /gm, ''),
    '',
    'const AGY_ORBITAL_STANDBY_CSS = ' + JSON.stringify(standby) + ';',
    'const HU_MODULE_STYLES = ' + JSON.stringify(moduleStyles) + ';',
    '',
    ...['event-bus', 'host-adapter', 'conversation-state', 'feature-registry', 'resource-loader', 'number-flow', 'toast', 'floating']
      .map(name => fs.readFileSync(path.join(REPO_ROOT, 'src/core', name + '.js'), 'utf8')
        .replace("import { tactileMotion } from './number-flow.js';", '').replace(/^export /gm, '')),
    runtimeSrc.trimEnd(),
    fs.readFileSync(path.join(FEATURES_SRC_DIR, 'shared.js'), 'utf8').trimEnd(),
    '',
    pixelEnginesSrc.trimEnd(),
    '',
    '(() => {',
    fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-art.mjs'), 'utf8').replace(/^export /gm, ''),
    fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-terminal-canvas.mjs'), 'utf8').replace(/^export /gm, ''),
    'const scenes = ' + JSON.stringify(JSON.parse(fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-scenes.json'), 'utf8'))) + ';',
    fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-craft.js'), 'utf8').replace(/^export /gm, ''),
    stageSrc.trimEnd(),
    '})();',
    '',
    ...featureSources.flatMap((s) => [s, '']),
    '})();',
  ].join('\n').replaceAll('\r\n', '\n');

  // Strict syntax verification before writing anything to disk
  new vm.Script(js, { filename: 'universe-bundle.js' });
  return { js, packed, copy, lazyStyles: { standby, ...moduleStyles } };
}

function atomicWrite(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, filePath);
}

export function buildAndInstallPlugin(options = {}) {
  const pluginDir = resolvePluginInstallDir(options.pluginDir);
  const configPath = resolveHostConfigPath(options.configPath);
  const registerConfig = options.registerConfig !== false;

  const skinCss = buildOrbitSkinCss();
  const featCss = buildFeaturesCss();
  const { js, packed, lazyStyles } = buildUniverseBundleJs(options);

  const skinCssHash = crypto.createHash('sha256').update(skinCss).digest('hex').slice(0, 16);
  const featCssHash = crypto.createHash('sha256').update(featCss).digest('hex').slice(0, 16);
  const jsHash = crypto.createHash('sha256').update(js).digest('hex').slice(0, 16);

  const meta = {
    name: PLUGIN_ID,
    displayName: 'Hakimi Universe',
    version: UNIVERSE_VERSION,
    builtAt: new Date().toISOString(),
    skinCssHash,
    featCssHash,
    jsHash,
    spritesCount: Object.keys(packed.sprites || {}).length,
    avatarsCount: Object.keys(packed.avatars || {}).length,
    guestsCount: Object.keys(packed.guests || {}).length,
  };

  const lazyCss = Object.fromEntries(Object.entries(lazyStyles).map(([key, css]) => [key, Buffer.byteLength(css)]));
  const bytes = {
    skinCss: Buffer.byteLength(skinCss),
    featCss: Buffer.byteLength(featCss),
    js: Buffer.byteLength(js),
    lazyCss: Object.values(lazyCss).reduce((sum, n) => sum + n, 0),
    assetsBytes: packed.meta.combinedBytes,
    serializedCdp: estimateInitialInject({ ...meta, hash: '0'.repeat(16), skinCss, featCss, js }),
  };
  bytes.cssTotal = bytes.skinCss + bytes.featCss + bytes.lazyCss;
  for (const [key, limit] of Object.entries(BYTE_BUDGETS)) {
    if (bytes[key] > limit) throw new Error(key + ' exceeds ' + limit + ' UTF-8 bytes: ' + bytes[key]);
  }
  const counts = { sprites: meta.spritesCount, avatars: meta.avatarsCount, guests: meta.guestsCount };
  if (options.check) return { ok: true, version: meta.version, bytes, budgets: BYTE_BUDGETS, lazyCss, counts };

  atomicWrite(path.join(pluginDir, 'plugin.json'), fs.readFileSync(path.join(REPO_ROOT, 'plugin.json')));
  atomicWrite(path.join(pluginDir, 'assets', 'logo.svg'), fs.readFileSync(path.join(REPO_ROOT, 'assets', 'logo.svg')));

  for (const { record, ext, data } of packed.files) {
    atomicWrite(path.join(pluginDir, 'bundle', 'assets', record.group, record.id + ext), data);
  }
  atomicWrite(path.join(pluginDir, 'bundle', 'assets.json'), JSON.stringify(packed.manifest) + '\n');
  atomicWrite(path.join(pluginDir, 'bundle', 'orbit-skin.css'), skinCss);
  atomicWrite(path.join(pluginDir, 'bundle', 'universe-features.css'), featCss);
  atomicWrite(path.join(pluginDir, 'bundle', 'universe-bundle.js'), js);
  atomicWrite(path.join(pluginDir, 'bundle', 'meta.json'), JSON.stringify(meta, null, 2) + '\n');

  const daemonDst = path.join(pluginDir, 'sidecars', 'universe-daemon');
  const sidecarCfg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'daemon', 'sidecar.json'), 'utf8').replace(/^\uFEFF/, ''));
  if (!sidecarCfg.command || sidecarCfg.command === 'node') {
    sidecarCfg.command = process.execPath.replace(/\\/g, '/');
  }
  atomicWrite(path.join(daemonDst, 'sidecar.json'), JSON.stringify(sidecarCfg, null, 2) + '\n');
  for (const f of ['assets.mjs', 'injection.mjs', 'rpc-client.mjs', 'faucet-settings.mjs', 'telemetry.mjs', 'local-open.mjs', 'updater.mjs', 'main.mjs']) {
    atomicWrite(path.join(daemonDst, f), fs.readFileSync(path.join(REPO_ROOT, 'daemon', f)));
  }

  let configUpdated = false;
  if (registerConfig) {
    let cfg = {};
    if (fs.existsSync(configPath)) {
      const rawCfg = fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, '').trim();
      cfg = rawCfg ? JSON.parse(rawCfg) : {};
    }
    if (!cfg || typeof cfg !== 'object') cfg = {};
    if (!cfg.plugins || typeof cfg.plugins !== 'object') cfg.plugins = {};
    if (!cfg.plugins[PLUGIN_ID] || cfg.plugins[PLUGIN_ID].enabled !== true) {
      cfg.plugins[PLUGIN_ID] = { ...(cfg.plugins[PLUGIN_ID] || {}), enabled: true };
      atomicWrite(configPath, JSON.stringify(cfg, null, 2) + '\n');
      configUpdated = true;
    }
  }

  return {
    pluginDir,
    meta,
    configUpdated,
    bytes,
    lazyCss,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMain) {
  const args = new Set(process.argv.slice(2));
  const check = args.has('--check');
  const res = buildAndInstallPlugin({ check, registerConfig: !args.has('--no-register') });
  console.log(JSON.stringify(res, null, check ? 0 : 2));
}
