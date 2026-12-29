import fs from 'node:fs';
import { destinations, id, read, write, syncWindow, cdp } from './shell.mjs';

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

export async function removePluginDirWithRetry(dir, {
  platform = process.platform, remove = fs.rmSync, sleep = delay,
} = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return remove(dir, { recursive: true, force: true });
    } catch (error) {
      if (platform !== 'win32' || attempt >= 5 ||
          !['EBUSY', 'EPERM', 'ENOTEMPTY'].includes(error.code)) throw error;
      await sleep(50 * attempt);
    }
  }
}

export async function uninstall({ plugin, config, cfg, dry, skip } = destinations(), options) {
  if (dry) return console.log('Would uninstall', plugin, config);
  cfg.plugins[id] = { ...cfg.plugins[id], enabled: false };
  write(config, cfg);
  if (!skip && fs.existsSync(plugin) && (await cdp()).reachable) syncWindow(plugin, '--teardown');
  try {
    await removePluginDirWithRetry(plugin, options);
  } catch (error) {
    throw Error('Plugin disabled. Close Antigravity and retry uninstalling ' + plugin +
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
