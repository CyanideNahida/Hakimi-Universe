import fs from 'node:fs';
import { destinations, id, write, syncWindow, cdp } from './shell.mjs';

const { plugin, config, cfg, dry, skip } = destinations();
if (dry) {
  console.log('Would uninstall', plugin, config);
} else {
  if (!skip && fs.existsSync(plugin) && (await cdp()).reachable) syncWindow(plugin, '--teardown');
  if (Object.hasOwn(cfg.plugins, id)) {
    delete cfg.plugins[id];
    write(config, cfg);
  }
  fs.rmSync(plugin, { recursive: true, force: true });
  console.log('Uninstalled', id);
}
