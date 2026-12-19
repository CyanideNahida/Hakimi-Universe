import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { buildUniverseBundleJs, buildOrbitSkinCss } from '../scripts/build-and-install.mjs';
import { createOrbitalDomHarness } from './orbital-dom.mjs';

function sandbox(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hu private-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const run = (file, ...args) => execFileSync(process.execPath, [path.resolve(file), ...args], {
    cwd: home, encoding: 'utf8', env: { ...process.env, USERPROFILE: home, HOME: home, APPDATA: home,
      XDG_CONFIG_HOME: home, ANTIGRAVITY_DEVTOOLS_PORT_FILE: '' },
  });
  return { home, run };
}

test('doctor reports isolated missing host and masks paths', t => {
  const { home, run } = sandbox(t);
  const text = run('scripts/doctor.mjs', '--json', '--sanitize', '--home', home, '--config-dir', home);
  assert.doesNotMatch(text, /private-|nonce|token/i);
  const { checks } = JSON.parse(text);
  assert.equal(checks.node.supported, true);
  assert.equal(checks.node.webSocket, true);
  assert.equal(checks.cdp.found, false);
  assert.equal(checks.daemon, false);
  assert.equal(checks.plugin.installed, false);
});

test('portable stage, install, diagnostics, upgrade and uninstall preserve sibling state', t => {
  const { home, run } = sandbox(t);
  const stage = path.join(home, 'release');
  run('scripts/pack-release.mjs', '--stage-only', stage);
  const daemon = 'sidecars/universe-daemon/';
  const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const file of ['plugin.json', 'assets/logo.svg', 'LICENSE', 'NOTICE.md', 'README.md',
    'install.cmd', 'install.ps1', 'install.sh', 'install.mjs', 'doctor.mjs', 'uninstall.mjs', 'shell.mjs',
    'bundle/meta.json', 'bundle/assets.json', 'bundle/universe-bundle.js', 'bundle/orbit-skin.css',
    'bundle/universe-features.css', daemon + 'main.mjs', daemon + 'assets.mjs'])
    assert.ok(fs.statSync(path.join(stage, file)).size, file);
  assert.equal(json(path.join(stage, daemon, 'sidecar.json')).command, 'node');
  const config = path.join(home, 'config.json');
  const plugin = path.join(home, 'plugins/hakimi-universe');
  const original = { plugins: { sibling: { enabled: true } }, other: 7 };
  fs.writeFileSync(config, '\uFEFF' + JSON.stringify(original));
  const args = ['--skip-cdp', '--config-file', config, '--plugin-dir', plugin];
  const install = path.join(stage, 'install.mjs');
  const remove = path.join(stage, 'uninstall.mjs');
  run(install, ...args, '--dry-run');
  assert.ok(!fs.existsSync(plugin));
  run(install, ...args);
  assert.equal(path.normalize(json(path.join(plugin, daemon, 'sidecar.json')).command), process.execPath);
  fs.writeFileSync(path.join(plugin, 'obsolete'), 'old');
  run(install, ...args);
  assert.ok(!fs.existsSync(path.join(plugin, 'obsolete')));
  const report = run(path.join(stage, 'doctor.mjs'), '--home', home, '--config-dir', home, '--json', '--sanitize');
  assert.doesNotMatch(report, /private-|nonce|token/i);
  const { checks } = JSON.parse(report);
  assert.ok(checks.registered && checks.sidecar && checks.bundle.matches);
  run(remove, ...args, '--dry-run');
  assert.ok(fs.existsSync(plugin) && json(config).plugins['hakimi-universe'].enabled);
  run(remove, ...args);
  assert.deepEqual(json(config), original);
  assert.ok(!fs.existsSync(plugin));
  run('scripts/install.mjs', ...args);
  assert.ok(fs.existsSync(path.join(plugin, daemon, 'main.mjs')));
});

const bundle = buildUniverseBundleJs().js;
function mount(t) {
  const h = createOrbitalDomHarness();
  vm.runInContext('(() => {\n' + bundle + '\n})();', h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  t.after(() => api.teardownStandalone());
  h.flushRafs();
  return { ...h, api, probe() { api.relayout(); h.flushRafs(); return api.getDiagnostics().canary; } };
}

for (const key of ['sidebar', 'rightPane']) test('safe mode requires three critical misses and recovers for ' + key, t => {
  const h = mount(t);
  h.titleBar.remove();
  for (let n = 0; n < 4; n++) assert.equal(h.probe().safeMode, false);
  h[key].remove();
  for (let n = 1; n <= 3; n++) {
    const c = h.probe();
    assert.equal(c.criticalDriftStreak, n);
    assert.equal(c.safeMode, n === 3);
    assert.deepEqual([...c.criticalMissing], [key === 'sidebar' ? key : 'rightPaneZ0']);
  }
  assert.equal(h.html.getAttribute('data-orb-safe-mode'), '1');
  assert.match(h.doc.querySelector('[data-settings-diag="1"]').textContent, /安全模式/);
  if (key === 'sidebar') assert.ok(h.api.getDiagnostics().sidebarEntryVisible);
  assert.equal(h.api.openSettings(), true);
  h.flushRafs();
  assert.notEqual(h.doc.getElementById('agy-orbital-settings-view').getAttribute('data-hidden'), '1');
  h.api.openDiagnostics();
  assert.ok(h.doc.querySelector('[data-diag-field="safeMode"]'));
  assert.match(buildOrbitSkinCss(), /html\[data-orb-safe-mode="1"\] #agy-orbital-hero-stage,\s*html\[data-orb-safe-mode="1"\] #agy-orbital-brand-card\s*\{\s*display: none !important/);
  h.body.appendChild(h[key]);
  assert.equal(h.probe().safeMode, false);
  assert.equal(h.html.getAttribute('data-orb-safe-mode'), null);
  h[key].remove();
  const poll = [...h.activeIntervals.values()].find(x => x.ms === 1800);
  for (let i = 0; i < 3; i++) poll.fn();
  assert.equal(h.api.getDiagnostics().canary.safeMode, true);
  h.api.teardownStandalone();
  assert.equal(h.html.getAttribute('data-orb-safe-mode'), null);
});

test('both copy actions export only safe fields and release feedback timers', async t => {
  const h = mount(t);
  const error = { category: 'layout', message: 'TypeError C:\\Users\\private /home/private token=abc nonce=xyz chat-secret' };
  const bridge = h.win.__AGY_ORBITAL_INTERNAL__;
  bridge.getLastError = () => error;
  bridge.getDiagErrors = () => [error];
  const output = [];
  h.win.navigator.clipboard = { writeText(text) { output.push(text); } };
  h.api.openDiagnostics();
  for (const selector of ['[data-diag-copy="1"]', '[data-settings-copy-diag="1"]']) {
    const btn = h.doc.querySelector(selector);
    btn.click();
    await Promise.resolve();
    assert.equal(btn.textContent, '已复制');
  }
  assert.equal(output.length, 2);
  for (const text of [...output, h.api.exportDiagnosticsText()]) {
    assert.doesNotMatch(text, /private|users|home|token|nonce|chat-secret/i);
    const d = JSON.parse(text);
    assert.equal(d.lastError.message, 'TypeError');
    assert.equal(d.diagErrors[0].message, 'TypeError');
    assert.ok(Array.isArray(d.activeBoostModules));
  }
  assert.equal([...h.activeTimeouts.values()].filter(x => x.ms === 1800).length, 2);
  h.api.teardownStandalone();
  assert.ok(![...h.activeTimeouts.values()].some(x => x.ms === 1800));
});
