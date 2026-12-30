import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';
import { buildAndInstallPlugin, REPO_ROOT, UNIVERSE_VERSION } from './build-and-install.mjs';
import { daemon, validateRuntime } from './shell.mjs';

const { values: v } = parseArgs({ options: { out: { type: 'string' }, 'stage-only': { type: 'string' } } });
const stage = v['stage-only'] ? path.resolve(v['stage-only']) : fs.mkdtempSync(path.join(os.tmpdir(), 'hakimi-'));
const out = path.resolve(v.out || 'dist/hakimi-universe-v' + UNIVERSE_VERSION + '.zip');
fs.mkdirSync(stage, { recursive: true });
if (fs.readdirSync(stage).length) throw Error('Use an empty staging directory');
try {
  buildAndInstallPlugin({ pluginDir: stage, registerConfig: false });
  fs.copyFileSync(path.join(REPO_ROOT, 'daemon/sidecar.json'), path.join(stage, daemon, 'sidecar.json'));
  for (const file of ['LICENSE', 'NOTICE.md', 'README.md'])
    fs.copyFileSync(path.join(REPO_ROOT, file), path.join(stage, file));
  for (const file of ['CHANGELOG.md', 'SECURITY.md']) {
    const src = path.join(REPO_ROOT, file);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(stage, file));
  }
  for (const file of ['shell.mjs', 'install.mjs', 'install.cmd', 'install.ps1', 'install.sh', 'doctor.mjs', 'uninstall.mjs'])
    fs.copyFileSync(path.join(import.meta.dirname, file), path.join(stage, file));
  validateRuntime(stage);
  fs.chmodSync(path.join(stage, 'install.sh'), 0o755);
  if (!v['stage-only']) {
    if (!out.endsWith('.zip')) throw Error('Expected a .zip path');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const temp = out + '.' + process.pid + '.zip';
    try {
      if (process.platform === 'win32')
        execFileSync('tar.exe', ['-a', '-cf', temp, ...fs.readdirSync(stage)], { cwd: stage });
      else execFileSync('zip', ['-qr', temp, ...fs.readdirSync(stage)], { cwd: stage });
      fs.renameSync(temp, out);
    } finally { fs.rmSync(temp, { force: true }); }
  }
  console.log(v['stage-only'] ? stage : out);
} finally {
  if (!v['stage-only']) fs.rmSync(stage, { recursive: true, force: true });
}
