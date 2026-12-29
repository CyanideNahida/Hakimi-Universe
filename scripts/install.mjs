import fs from 'node:fs';
import path from 'node:path';
import { validateRuntime, daemon, destinations, id, read, write, syncWindow } from './shell.mjs';

import os from 'node:os';
import { parseArgs } from 'node:util';

// destinations() inspects the manifest, which may be missing mid-swap.
const { values } = parseArgs({ options: {
  'plugin-dir': { type: 'string' }, 'config-file': { type: 'string' },
  'dry-run': { type: 'boolean' }, 'skip-cdp': { type: 'boolean' },
} });
const plugin = path.resolve(values['plugin-dir'] ?? path.join(os.homedir(), '.gemini/config/plugins', id));
if (!values['dry-run'] && fs.existsSync(path.join(path.dirname(plugin), '.hakimi-update-journal.json'))) {
  const { reconcileUpdateJournal } = await import(
    fs.existsSync(path.join(import.meta.dirname, 'sidecars')) ? './sidecars/universe-daemon/updater.mjs' :
    fs.existsSync(path.join(import.meta.dirname, 'dist-plugin')) ? './dist-plugin/sidecars/universe-daemon/updater.mjs' :
    '../daemon/updater.mjs');
  reconcileUpdateJournal(plugin);
}
const { config, cfg, dry, skip } = destinations();
const dist = path.join(import.meta.dirname, 'dist-plugin');
const source = fs.existsSync(dist) ? dist :
  fs.existsSync(path.join(import.meta.dirname, 'build-and-install.mjs')) ? null : import.meta.dirname;
if (dry) {
  console.log('Would install', source ? 'release' : 'source', plugin, config);
} else {
  fs.mkdirSync(path.dirname(plugin), { recursive: true });
  const temp = fs.mkdtempSync(plugin + '.install-');
  const next = path.join(temp, 'next');
  const old = path.join(temp, 'previous');
  try {
    if (source) {
      fs.mkdirSync(next);
      for (const name of ['plugin.json', 'assets', 'bundle', 'sidecars'])
        fs.cpSync(path.join(source, name), path.join(next, name), { recursive: true });
      if (fs.existsSync(path.join(source, 'dist')))
        fs.cpSync(path.join(source, 'dist'), path.join(next, 'dist'), { recursive: true });
      const file = path.join(next, daemon, 'sidecar.json');
      write(file, { ...read(file), command: process.execPath.split(path.sep).join('/') });
    } else {
      const { buildAndInstallPlugin } = await import('./build-and-install.mjs');
      buildAndInstallPlugin({ pluginDir: next, registerConfig: false });
    }
    validateRuntime(next);
    cfg.plugins[id] = { ...cfg.plugins[id], enabled: true };
    if (fs.existsSync(plugin)) fs.renameSync(plugin, old);
    try {
      fs.renameSync(next, plugin);
      write(config, cfg);
    } catch (error) {
      if (!fs.existsSync(next)) fs.renameSync(plugin, next);
      if (fs.existsSync(old)) fs.renameSync(old, plugin);
      throw error;
    }
    fs.rmSync(old, { recursive: true, force: true });
  } finally {
    if (!fs.existsSync(old)) fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log('Installed', plugin);
  if (!skip) syncWindow(plugin, '--once');
}
