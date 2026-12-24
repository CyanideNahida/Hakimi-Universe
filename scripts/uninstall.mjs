import fs from 'node:fs';
import { destinations, id, read, write, syncWindow, cdp } from './shell.mjs';

const { plugin, config, cfg, dry, skip } = destinations();
if (dry) {
  console.log('Would uninstall', plugin, config);
} else {
  if (Object.hasOwn(cfg.plugins, id)) {
    cfg.plugins[id] = { ...cfg.plugins[id], enabled: false };
    write(config, cfg);
  }
  if (!skip && fs.existsSync(plugin) && (await cdp()).reachable) syncWindow(plugin, '--teardown');
  if (Object.hasOwn(cfg.plugins, id)) {
    // CDP teardown can take seconds. Preserve host edits made during that wait.
    const latest = read(config);
    if (latest.plugins && Object.hasOwn(latest.plugins, id)) {
      delete latest.plugins[id];
      write(config, latest);
    }
  }
  fs.rmSync(plugin, { recursive: true, force: true });
  console.log('Uninstalled', id);
}
