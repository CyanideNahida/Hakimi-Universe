import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { parseArgs } from 'node:util';
import { validateRuntime, id, daemon, cdp, probe, read } from './shell.mjs';

const { values: v } = parseArgs({ options: {
  json: { type: 'boolean' }, sanitize: { type: 'boolean' },
  home: { type: 'string' }, 'config-dir': { type: 'string' },
} });
const home = path.resolve(v.home || os.homedir());
const root = path.resolve(v['config-dir'] || path.join(home, '.gemini/config'));
const plugin = path.join(root, 'plugins', id);
if (fs.existsSync(path.join(path.dirname(plugin), '.hakimi-update-journal.json'))) {
  const { reconcileUpdateJournal } = await import(
    fs.existsSync(path.join(import.meta.dirname, 'sidecars')) ? './sidecars/universe-daemon/updater.mjs' :
    fs.existsSync(path.join(import.meta.dirname, 'dist-plugin')) ? './dist-plugin/sidecars/universe-daemon/updater.mjs' :
    '../daemon/updater.mjs');
  reconcileUpdateJournal(plugin);
}
function inspect(fn, fallback = null) {
  try { return fn(); } catch { return fallback; }
}
const command = inspect(() => read(path.join(plugin, daemon, 'sidecar.json')).command);
const meta = inspect(() => read(path.join(plugin, 'bundle/meta.json')));
const assets = Object.fromEntries(['sprites', 'avatars', 'guests'].map(group => [group,
  inspect(() => fs.readdirSync(path.join(plugin, 'bundle/assets', group), { withFileTypes: true })
    .filter(file => file.isFile()).length, 0)]));
const isolated = Boolean(v.home || v['config-dir']);
const port = !v.home && v['config-dir'] ? null :
  inspect(() => read(path.join(home, '.gemini/antigravity/sidecar_data', id, 'daemon.pid')).port);
const health = await probe(port, '/health');
const [major, minor] = process.versions.node.split('.').map(Number);
const checks = {
  node: { version: process.version, supported: major > 22 || major === 22 && minor >= 4, webSocket: typeof WebSocket === 'function' },
  cdp: !v.home && isolated ? { skipped: true } : await cdp(home, isolated),
  plugin: { path: v.sanitize ? '~/.../plugins/' + id : plugin,
    installed: inspect(() => read(path.join(plugin, 'plugin.json')).name === id, false) },
  registered: inspect(() => read(path.join(root, 'config.json')).plugins[id].enabled === true, false),
  sidecar: inspect(() => {
    fs.accessSync(command, fs.constants.X_OK);
    return /^node(?:\.exe)?$/i.test(path.basename(command)) && fs.statSync(command).isFile();
  }, false),
  bundle: { version: /^\d+\.\d+\.\d+(?:\.\d+)?$/.test(meta?.version) ? meta.version : null, assets,
    matches: inspect(() => validateRuntime(plugin, false), false) &&
      Object.entries(assets).every(([key, n]) => n > 0 && n === meta?.[key + 'Count']) },
  daemon: health?.ok === true && health.plugin === id,
};
if (v.json) console.log(JSON.stringify({ checks }, null, 2));
else for (const [key, value] of Object.entries(checks)) console.log(key, JSON.stringify(value));
