import fs from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';

export const id = 'hakimi-universe';
export const daemon = 'sidecars/universe-daemon';
export const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim() || '{}');
export function write(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  try { fs.renameSync(temp, file); } finally { fs.rmSync(temp, { force: true }); }
}

export function validateRuntime(root, requireHashes = true) {
  const hashes = {
    'orbit-skin.css': 'skinCssHash',
    'universe-features.css': 'featCssHash',
    'universe-bundle.js': 'jsHash',
  };
  const modules = ['main.mjs', 'sidecar.json', 'assets.mjs', 'injection.mjs', 'rpc-client.mjs',
    'faucet-settings.mjs', 'telemetry.mjs', 'local-open.mjs', 'updater.mjs'];
  for (const name of ['plugin.json', 'bundle/meta.json', ...modules.map(file => daemon + '/' + file),
    ...Object.keys(hashes).map(file => 'bundle/' + file)]) {
    const stat = fs.statSync(path.join(root, name), { throwIfNoEntry: false });
    if (!stat?.isFile() || !stat.size) throw Error('Missing or empty runtime file: ' + name);
  }
  const manifest = read(path.join(root, 'plugin.json'));
  const meta = read(path.join(root, 'bundle/meta.json'));
  if (manifest.name !== id || !meta.version || manifest.version !== meta.version)
    throw Error('Invalid plugin identity or bundle version');
  if (Object.hasOwn(meta, 'chunks')) {
    const names = ['settings', 'diagnostics', 'boot-intro', 'orbital-workbench', 'orbital-palette', 'orbital-feel', 'orbital-context', 'orbital-pulse'].flatMap(name => [name + '.js', name + '.css']);
    if (!meta.chunks || Object.keys(meta.chunks).length !== names.length) throw Error('Invalid chunk manifest');
    for (const name of names) {
      const file = path.join(root, 'dist', 'chunks', name);
      const stat = fs.lstatSync(file, { throwIfNoEntry: false });
      if (!stat?.isFile() || !stat.size) throw Error('Missing or empty chunk: ' + name);
      const hash = createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16);
      if (hash !== meta.chunks[name]) throw Error('Mismatched chunk SHA-256: ' + name);
    }
  }
  for (const [file, key] of Object.entries(hashes)) {
    if (!requireHashes && !Object.hasOwn(meta, key)) continue;
    const bytes = fs.readFileSync(path.join(root, 'bundle', file));
    if (createHash('sha256').update(bytes).digest('hex').slice(0, 16) !== meta[key])
      throw Error('Missing or mismatched SHA-256: bundle/' + file);
  }
  return true;
}

export function destinations() {
  const { values: v } = parseArgs({ options: {
    'plugin-dir': { type: 'string' }, 'config-file': { type: 'string' },
    'dry-run': { type: 'boolean' }, 'skip-cdp': { type: 'boolean' },
  } });
  const root = path.join(os.homedir(), '.gemini/config');
  const plugin = path.resolve(v['plugin-dir'] ?? path.join(root, 'plugins', id));
  const config = path.resolve(v['config-file'] ?? path.join(root, 'config.json'));
  if (fs.existsSync(plugin)) {
    if (fs.lstatSync(plugin).isSymbolicLink() || fs.existsSync(path.join(plugin, '.git')) ||
        fs.existsSync(path.join(plugin, 'src')) || fs.existsSync(path.join(plugin, 'install.mjs')) ||
        (fs.readdirSync(plugin).length && read(path.join(plugin, 'plugin.json')).name !== id)) {
      throw Error('Refusing to replace a source, release or unrelated directory');
    }
  }
  if (config === plugin || config.startsWith(plugin + path.sep)) throw Error('Config must be outside plugin');
  const cfg = fs.existsSync(config) ? read(config) : {};
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw Error('Invalid config');
  cfg.plugins ??= {};
  if (typeof cfg.plugins !== 'object' || Array.isArray(cfg.plugins)) throw Error('Invalid plugins');
  return { plugin, config, cfg, dry: v['dry-run'], skip: v['skip-cdp'] };
}

export async function probe(port, route) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  try {
    const r = await fetch('http://127.0.0.1:' + port + route, { redirect: 'error', signal: AbortSignal.timeout(1200) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

export async function cdp(home = os.homedir(), isolated = false) {
  const base = process.platform === 'win32'
    ? (!isolated && process.env.APPDATA) || path.join(home, 'AppData/Roaming')
    : process.platform === 'darwin' ? path.join(home, 'Library/Application Support')
    : (!isolated && process.env.XDG_CONFIG_HOME) || path.join(home, '.config');
  const files = [!isolated && process.env.ANTIGRAVITY_DEVTOOLS_PORT_FILE,
    path.join(base, 'Antigravity/DevToolsActivePort'), path.join(home, '.gemini/antigravity/DevToolsActivePort')];
  let found = false;
  for (const file of files.filter(Boolean)) {
    try {
      const port = Number(fs.readFileSync(file, 'utf8').split('\n')[0]);
      if (Number.isInteger(port) && port > 0 && port <= 65535) {
        found = true;
        if (Array.isArray(await probe(port, '/json/list'))) return { found, reachable: true };
      }
    } catch {}
  }
  return { found, reachable: false };
}

export function syncWindow(plugin, flag) {
  try {
    execFileSync(process.execPath, [path.join(plugin, daemon, 'main.mjs'), flag], { timeout: 20000, stdio: 'ignore' });
  } catch { console.warn('Window sync unavailable. Restart Antigravity.'); }
}
