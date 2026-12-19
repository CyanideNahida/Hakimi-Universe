import fs from 'node:fs';
import path from 'node:path';
import { daemon, destinations, id, read, write, syncWindow } from './shell.mjs';

const { plugin, config, cfg, dry, skip } = destinations();
const source = [path.join(import.meta.dirname, 'dist-plugin'), import.meta.dirname]
  .find(dir => fs.existsSync(path.join(dir, daemon, 'main.mjs')));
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
      const file = path.join(next, daemon, 'sidecar.json');
      write(file, { ...read(file), command: process.execPath.split(path.sep).join('/') });
    } else {
      const { buildAndInstallPlugin } = await import('./build-and-install.mjs');
      buildAndInstallPlugin({ pluginDir: next, registerConfig: false });
    }
    if (read(path.join(next, 'plugin.json')).name !== id || !read(path.join(next, 'bundle/meta.json')).version)
      throw Error('Invalid package');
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
