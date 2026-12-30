import fs from 'node:fs';
import { destinations, id, read, write, syncWindow, cdp } from './shell.mjs';

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

async function retryWindows(operation, {
  platform = process.platform, sleep = delay,
} = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return operation();
    } catch (error) {
      if (platform !== 'win32' || attempt >= 5 ||
          !['EBUSY', 'EPERM', 'ENOTEMPTY'].includes(error.code)) throw error;
      await sleep(50 * attempt);
    }
  }
}

export function removePluginDirWithRetry(dir, options = {}) {
  return retryWindows(() => (options.remove ?? fs.rmSync)(dir, { recursive: true, force: true }), options);
}

export async function uninstall({ plugin, config, cfg, dry, skip } = destinations(), options) {
  if (dry) return console.log('Would uninstall', plugin, config);
  cfg.plugins[id] = { ...cfg.plugins[id], enabled: false };
  write(config, cfg);
  if (!skip && fs.existsSync(plugin) && (await cdp()).reachable) syncWindow(plugin, '--teardown');
  let target = plugin;
  if (fs.existsSync(plugin)) {
    const sibling = plugin + '.uninstall-' + process.pid + '-' + Date.now();
    try {
      await retryWindows(() => (options?.rename ?? fs.renameSync)(plugin, sibling), options);
      target = sibling;
    } catch { /* A locked root may still allow removal of its contents. */ }
  }
  try {
    await removePluginDirWithRetry(target, options);
    const parent = path.dirname(plugin);
    if (fs.existsSync(parent)) {
      for (const entry of fs.readdirSync(parent, { withFileTypes: true })) {
        if (!entry.isDirectory() || !entry.name.startsWith(path.basename(plugin) + '.uninstall-')) continue;
        const leftover = path.join(parent, entry.name);
        const manifest = path.join(leftover, 'plugin.json');
        if (fs.existsSync(manifest) ? read(manifest).name === id : /\.uninstall-\d+-\d+$/.test(entry.name)) {
          await removePluginDirWithRetry(leftover, options);
        }
      }
    }
  } catch (error) {
    throw Error('Plugin disabled. Close Antigravity and retry uninstalling ' + target +
      ' (' + (error.code || error.message) + ')', { cause: error });
  }
  // Preserve concurrent host edits during teardown and retries.
  const latest = read(config);
  if (latest.plugins && Object.hasOwn(latest.plugins, id)) {
    delete latest.plugins[id];
    write(config, latest);
  }
  console.log('Uninstalled', id);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  uninstall().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
