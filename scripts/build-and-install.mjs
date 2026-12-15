#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_AVATARS_DIR,
  DEFAULT_GUESTS_DIR,
  DEFAULT_SPRITES_DIR,
  buildInlineAssetsSnippet,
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

function expandOrbitSelectors(cssText, includeStandaloneOnSettings = true) {
  return cssText
    .split('\n')
    .map((line) => {
      let out = line;
      if (out.includes('html[data-agy-theme="orbital"]')) {
        const isSettingsViewLine = includeStandaloneOnSettings && out.includes('#agy-orbital-settings-view');
        const target = isSettingsViewLine
          ? 'html:is([data-agy-theme="orbital"], [data-orb-active="1"], [data-orb-standalone="1"])'
          : 'html:is([data-agy-theme="orbital"], [data-orb-active="1"])';
        out = out
          .replaceAll(
            'html[data-agy-theme="orbital"][data-agy-theme="orbital"]',
            `${target}:is([data-agy-theme="orbital"], [data-orb-active="1"])`,
          )
          .replaceAll('html[data-agy-theme="orbital"]', target);
      }
      if (out.includes('data-agy-browser-hole="1"')) {
        out = out
          .replaceAll(
            ':not([data-agy-browser-hole="1"])',
            ':not([data-agy-browser-hole="1"]):not([data-orb-browser-hole="1"])',
          )
          .replace(
            /(?<!:not\()\[data-agy-browser-hole="1"\]/g,
            ':is([data-agy-browser-hole="1"], [data-orb-browser-hole="1"])',
          );
      }
      return out;
    })
    .join('\n');
}

// Preserve strings, escapes and descendant combinators. Keep a token boundary
// for comments between adjacent tokens (e.g. a/**/b).
function compactCss(css) {
  return css.replace(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]|\/\*[\s\S]*?\*\/|[ \t\r\n\f]+/g,
    (token, i) => {
      if (token.startsWith('/*')) {
        return !i || /\s/.test(css[i - 1]) || /\s/.test(css[i + token.length]) ? '' : '/**/';
      }
      return /^\s/.test(token) ? ' ' : token;
    }).trim();
}

export function buildOrbitSkinCss() {
  const parts = [
    fs.readFileSync(path.join(ORBIT_SRC_DIR, 'tokens.css'), 'utf8'),
    fs.readFileSync(path.join(ORBIT_SRC_DIR, 'frame.css'), 'utf8'),
    fs.readFileSync(path.join(ORBIT_SRC_DIR, 'stage.css'), 'utf8'),
    fs.readFileSync(path.join(ORBIT_SRC_DIR, 'pixel-dither.css'), 'utf8'),
    fs.readFileSync(path.join(ORBIT_SRC_DIR, 'crt.css'), 'utf8'),
  ];
  const expanded = expandOrbitSelectors(parts.join('\n\n'), true);
  const standaloneCss = fs.readFileSync(path.join(ORBIT_SRC_DIR, 'standalone.css'), 'utf8');
  return [
    `/* Hakimi Universe — Orbit Skin CSS Bundle (v${UNIVERSE_VERSION}) */`,
    compactCss(expanded),
    '',
    compactCss(standaloneCss),
    '',
  ].join('\n');
}

export function buildStandbyCss() {
  const standaloneCss = fs.readFileSync(path.join(ORBIT_SRC_DIR, 'standalone.css'), 'utf8');
  const stageCss = fs.readFileSync(path.join(ORBIT_SRC_DIR, 'stage.css'), 'utf8');
  const standbyMarker = '/* Standby mode (Standalone plugin active, master skin switch OFF):';
  const standbyIdx = standaloneCss.indexOf(standbyMarker);
  const standbyRules = standbyIdx >= 0 ? standaloneCss.slice(standbyIdx).replace(/\}\s*$/, '').trimEnd() : '';

  const svStartMarker = '/* ==================== 6. FIRST-CLASS MAIN-PANE SETTINGS VIEW (#agy-orbital-settings-view) ==================== */';
  const svEndMarker = '/* ==================== 7. WAVE 18:';
  const svStart = stageCss.indexOf(svStartMarker);
  const svEnd = stageCss.indexOf(svEndMarker, svStart > 0 ? svStart : 0);
  const rawSettingsView = svStart >= 0 ? stageCss.slice(svStart, svEnd > svStart ? svEnd : stageCss.length).trimEnd() : '';
  const settingsViewRules = expandOrbitSelectors(rawSettingsView, true);

  return [
    `/* Hakimi Universe Standby-Only CSS (v${UNIVERSE_VERSION}) — zero host skin selectors */`,
    '@layer orbital.stage, orbital.standalone;',
    '@layer orbital.stage {',
    '  #agy-orbital-settings-view { display: none; }',
    settingsViewRules,
    '}',
    '@layer orbital.standalone {',
    standbyRules,
    '}',
    '',
  ].join('\n');
}

export function buildFeaturesCss() {
  return compactCss(fs.readFileSync(path.join(FEATURES_SRC_DIR, 'universe-features.css'), 'utf8'));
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
    { allowOversize: Boolean(options.allowOversize) },
  );
  const copy = loadCopyTable(options.copyPath || path.join(ORBIT_SRC_DIR, 'copy.json'));
  const assetsSnippet = buildInlineAssetsSnippet(packed);
  const copySnippet = buildInlineCopySnippet(copy);
  const coreSnippet = buildInlineCoreSnippet();
  const standbyCssSnippet = `const AGY_ORBITAL_STANDBY_CSS = ${JSON.stringify(buildStandbyCss())};`;
  const runtimeSrc = fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-runtime.js'), 'utf8');
  const pixelEnginesSrc = fs.readFileSync(path.join(ORBIT_SRC_DIR, 'pixel-engines.js'), 'utf8');
  const stageSrc = fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-stage.js'), 'utf8');

  const featureFiles = [
    'shared.js',
    'media-modal-fix.js',
    'file-ctx.js',
    'model-picker.js',
    'codex-quote.js',
    'stats-bar.js',
    'chronicle.js',
    'liquid-glass.js',
    'bootstrap.js',
  ];
  const featureSources = featureFiles.map((f) => fs.readFileSync(path.join(FEATURES_SRC_DIR, f), 'utf8').trimEnd());

  const leapAtlasPath = path.join(REPO_ROOT, 'assets', 'terminal', 'hakimi-leap-atlas.webp');
  const leapAtlasSnippet = fs.existsSync(leapAtlasPath)
    ? `const AGY_ORBITAL_LEAP_ATLAS = ${JSON.stringify('data:image/webp;base64,' + fs.readFileSync(leapAtlasPath).toString('base64'))};`
    : 'const AGY_ORBITAL_LEAP_ATLAS = "";';

  const js = [
    `// Hakimi Universe Unified JS Bundle (v${UNIVERSE_VERSION})`,
    `if (typeof window !== 'undefined') window.__HAKIMI_UNIVERSE_VERSION__ = ${JSON.stringify(UNIVERSE_VERSION)};`,
    assetsSnippet.trimEnd(),
    '',
    copySnippet.trimEnd(),
    '',
    coreSnippet.trimEnd(),
    '',
    standbyCssSnippet,
    '',
    runtimeSrc.trimEnd(),
    '',
    pixelEnginesSrc.trimEnd(),
    '',
    '(() => {',
    leapAtlasSnippet,
    fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-art.mjs'), 'utf8').replace(/^export /gm, ''),
    fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-terminal-canvas.mjs'), 'utf8').replace(/^export /gm, ''),
    'const scenes = ' + JSON.stringify(JSON.parse(fs.readFileSync(path.join(ORBIT_SRC_DIR, 'orbital-scenes.json'), 'utf8'))) + ';',
    stageSrc.trimEnd(),
    '})();',
    '',
    ...featureSources.flatMap((s) => [s, '']),
  ].join('\n');

  // Strict syntax verification before writing anything to disk
  new vm.Script(js, { filename: 'universe-bundle.js' });
  return { js, packed, copy };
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
  const { js, packed } = buildUniverseBundleJs(options);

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

  const bytes = {
    skinCss: Buffer.byteLength(skinCss),
    featCss: Buffer.byteLength(featCss),
    js: Buffer.byteLength(js),
  };
  if (options.check) {
    if (bytes.skinCss >= 265000) throw new Error(`Orbit CSS must be < 265000 bytes, got ${bytes.skinCss}`);
    const counts = { sprites: meta.spritesCount, avatars: meta.avatarsCount, guests: meta.guestsCount };
    return { ok: true, version: meta.version, bytes, counts };
  }

  atomicWrite(path.join(pluginDir, 'plugin.json'), fs.readFileSync(path.join(REPO_ROOT, 'plugin.json')));
  atomicWrite(path.join(pluginDir, 'assets', 'logo.svg'), fs.readFileSync(path.join(REPO_ROOT, 'assets', 'logo.svg')));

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
  for (const f of ['main.mjs', 'telemetry.mjs', 'local-open.mjs']) {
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
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMain) {
  const args = new Set(process.argv.slice(2));
  const check = args.has('--check');
  const res = buildAndInstallPlugin({ check, registerConfig: !args.has('--no-register') });
  console.log(JSON.stringify(res, null, check ? 0 : 2));
}
