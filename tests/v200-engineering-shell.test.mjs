import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import { once } from 'node:events';
import { cdp } from '../scripts/shell.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { buildUniverseBundleJs, buildOrbitSkinCss } from '../scripts/build-and-install.mjs';
import { createOrbitalDomHarness } from './orbital-dom.mjs';

function sandbox(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hu private-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const run = (file, ...args) => execFileSync(process.execPath, [path.resolve(file), ...args], {
    cwd: home, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, USERPROFILE: home, HOME: home, APPDATA: home,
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
  for (const file of ['plugin.json', 'assets/logo.svg', 'LICENSE', 'NOTICE.md', 'README.md', 'CHANGELOG.md', ...(fs.existsSync('SECURITY.md') ? ['SECURITY.md'] : []),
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
  assert.equal(checks.bundle.version, json(path.join(stage, 'plugin.json')).version);
  const initialConfig = fs.readFileSync(config, 'utf8');
  fs.writeFileSync(path.join(plugin, 'sentinel'), 'keep');
  for (const name of ['bundle/universe-bundle.js', 'bundle/orbit-skin.css', 'bundle/universe-features.css', daemon + 'main.mjs']) {
    const staged = path.join(stage, name);
    const installed = path.join(plugin, name);
    const originalBytes = fs.readFileSync(staged);
    for (const file of [staged, installed]) {
      if (name.endsWith('main.mjs')) fs.unlinkSync(file);
      else fs.appendFileSync(file, 'corruption');
    }
    const broken = run(path.join(stage, 'doctor.mjs'), '--config-dir', home, '--json', '--sanitize');
    assert.equal(JSON.parse(broken).checks.bundle.matches, false);
    fs.writeFileSync(installed, originalBytes);
    assert.throws(() => run(install, ...args), /Missing or (empty runtime file|mismatched SHA-256)/);
    assert.equal(fs.readFileSync(config, 'utf8'), initialConfig);
    assert.equal(fs.readFileSync(path.join(plugin, 'sentinel'), 'utf8'), 'keep');
    fs.writeFileSync(staged, originalBytes);
  }
  run(remove, ...args, '--dry-run');
  assert.ok(fs.existsSync(plugin) && json(config).plugins['hakimi-universe'].enabled);
  const leftover = plugin + '.uninstall-123-456';
  fs.mkdirSync(leftover);
  run(remove, ...args);
  assert.equal(fs.existsSync(leftover), false);
  assert.deepEqual(json(config), original);
  assert.ok(!fs.existsSync(plugin));
  run('scripts/install.mjs', ...args);
  assert.ok(fs.existsSync(path.join(plugin, daemon, 'main.mjs')));
});

test('Uninstall disables the registration before CDP teardown and preserves concurrent edits', async t => {
  const { home, run } = sandbox(t);
  const plugin = path.join(home, 'plugin');
  const config = path.join(home, 'config.json');
  const args = ['--plugin-dir', plugin, '--config-file', config];
  run('scripts/install.mjs', ...args, '--skip-cdp');
  const states = [];
  const server = http.createServer((req, res) => {
    const cfg = JSON.parse(fs.readFileSync(config, 'utf8'));
    states.push([cfg.plugins['hakimi-universe']?.enabled, fs.existsSync(plugin)]);
    fs.writeFileSync(config, JSON.stringify({ ...cfg, concurrent: true }));
    res.end('[]');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const file = path.join(home, 'DevToolsActivePort');
  fs.writeFileSync(file, String(server.address().port));
  const child = spawn(process.execPath, ['scripts/uninstall.mjs', ...args], {
    timeout: 12000, env: { ...process.env, HOME: home, USERPROFILE: home,
      APPDATA: home, XDG_CONFIG_HOME: home, ANTIGRAVITY_DEVTOOLS_PORT_FILE: file },
  });
  assert.deepEqual(await once(child, 'close'), [0, null]);
  assert.deepEqual(states, [[false, true], [false, true]]);
  assert.deepEqual(JSON.parse(fs.readFileSync(config, 'utf8')), { plugins: {}, concurrent: true });
  assert.equal(fs.existsSync(plugin), false);
});

test('Daemon skips stale CDP files and exits cleanly after bundle deletion', async t => {
  const { home, run } = sandbox(t);
  const plugin = path.join(home, 'release');
  run('scripts/pack-release.mjs', '--stage-only', plugin);
  const base = process.platform === 'win32' ? 'AppData/Roaming' :
    process.platform === 'darwin' ? 'Library/Application Support' : '.config';
  const stale = path.join(home, base, 'Antigravity/DevToolsActivePort');
  const live = path.join(home, '.gemini/antigravity/DevToolsActivePort');
  const server = http.createServer((req, res) => res.end('[]'));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  for (const file of [stale, live]) fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(stale, '1\n');
  fs.writeFileSync(live, String(server.address().port));
  assert.deepEqual(await cdp(home, true), { found: true, reachable: true });
  const child = spawn(process.execPath, [path.join(plugin, 'sidecars/universe-daemon/main.mjs')], {
    cwd: home, timeout: 8000, env: { ...process.env, HOME: home, USERPROFILE: home,
      APPDATA: home, XDG_CONFIG_HOME: home, ANTIGRAVITY_DEVTOOLS_PORT_FILE: stale },
  });
  const closed = once(child, 'close');
  const pid = path.join(home, '.gemini/antigravity/sidecar_data/hakimi-universe/daemon.pid');
  let requests = 0;
  server.on('request', () => {
    if (++requests === 1) fs.unlinkSync(path.join(plugin, 'bundle/orbit-skin.css'));
  });
  assert.deepEqual(await closed, [0, null]);
  assert.equal(requests, 2, 'injection and final teardown');
  assert.equal(fs.existsSync(pid), false);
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

test('Conversation pane remains healthy while the composer is detached', t => {
  const h = mount(t);
  h.composer.remove();
  h.rightPane.appendChild(h.doc.createElement('div')).setAttribute('data-testid', 'conversation-view');
  for (let n = 0; n < 4; n++) assert.equal(h.probe().safeMode, false);
});

test('Non-chat full-page module inside wrapped sidebar-split stays out of safe mode', t => {
  const h = mount(t);
  h.composer.remove();
  const split = h.body.appendChild(h.doc.createElement('div'));
  split.setAttribute('data-testid', 'sidebar-split');
  const leftWrap = split.appendChild(h.doc.createElement('div'));
  leftWrap.appendChild(h.sidebar);
  split.appendChild(h.doc.createElement('div')).className = 'w-[1px]';
  const rightWrap = split.appendChild(h.doc.createElement('div'));
  rightWrap.appendChild(h.rightPane);
  for (let n = 0; n < 4; n++) {
    const c = h.probe();
    assert.equal(c.safeMode, false);
    assert.deepEqual([...c.criticalMissing], []);
  }
  assert.equal(h.html.getAttribute('data-orb-safe-mode'), null);
  const unrelated = h.body.appendChild(h.doc.createElement('div'));
  unrelated.className = 'relative z-0';
  h.rightPane.remove();
  for (let n = 1; n <= 3; n++) {
    const c = h.probe();
    assert.equal(c.safeMode, n === 3);
    assert.deepEqual([...c.criticalMissing], ['rightPaneZ0']);
  }
});

for (const key of ['sidebar', 'rightPane']) test('safe mode requires three critical misses and recovers for ' + key, t => {
  const h = mount(t);
  h.titleBar.remove();
  for (let n = 0; n < 4; n++) assert.equal(h.probe().safeMode, false);
  const unrelated = h.body.appendChild(h.doc.createElement('div'));
  unrelated.className = 'relative z-0';
  h[key].remove();
  for (let n = 1; n <= 3; n++) {
    const c = h.probe();
    assert.equal(c.criticalDriftStreak, n);
    assert.equal(c.safeMode, n === 3);
    assert.deepEqual([...c.criticalMissing], [key === 'sidebar' ? key : 'rightPaneZ0']);
  }
  assert.equal(h.html.getAttribute('data-orb-safe-mode'), '1');
  assert.equal(h.api.openSettings(), true);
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
  h.api.openSettings();
  for (const selector of ['[data-diag-copy="1"]', '[data-settings-copy-diag="1"]']) {
    const btn = h.doc.querySelector(selector);
    btn.click();
    await Promise.resolve();
    assert.equal(btn.textContent, '已复制');
    assert.equal(h.doc.getElementById('agy-orbital-toast-stack').textContent.includes('已复制脱敏诊断 JSON'), true);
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

test('Tracked text contains no personal Windows profile or brain UUID paths', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const leak = /(?:[a-z]:[\\/]+Users[\\/]+lenovo\b|brain[\\/]+[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})/i;
  for (const file of files) {
    if (file.startsWith('docs/screenshots/')) continue;
    const bytes = fs.readFileSync(file);
    if (!bytes.includes(0)) assert.ok(!leak.test(bytes.toString()), file);
  }
});

test('Doctor leaves pending journal untouched by default', t => {
  const { home, run } = sandbox(t);
  fs.mkdirSync(path.join(home, 'plugins'));
  const journal = path.join(home, 'plugins/.hakimi-update-journal.json');
  fs.writeFileSync(journal, '{}');
  const { checks } = JSON.parse(run('scripts/doctor.mjs', '--json', '--config-dir', home));
  assert.equal(checks.pendingUpdateJournal, true);
  assert.equal(fs.readFileSync(journal, 'utf8'), '{}');
});

test('GA promotion and changelog insertion preserve CRLF', async () => {
  const { bumpSemver, updateChangelogContent } = await import('../scripts/release.mjs');
  assert.equal(bumpSemver('2.0.0-beta.1', 'ga'), '2.0.0');
  const log = updateChangelogContent('# Log\r\n\r\n---\r\n\r\n## old\r\n', '## new\ntext\n');
  assert.ok(log.indexOf('## new') < log.indexOf('## old'));
  assert.doesNotMatch(log, /(?<!\r)\n/);
});

test('Legacy cleanup validates config before deletion and backs up the original', { skip: process.platform !== 'win32' }, t => {
  const { home } = sandbox(t);
  const root = path.join(home, '.gemini/config');
  const retired = path.join(root, 'plugins/theme-canvas');
  const config = path.join(root, 'config.json');
  fs.mkdirSync(retired, { recursive: true });
  const run = () => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    '$env:USERPROFILE = $env:HU_TEST_HOME; & ./scripts/cleanup-legacy.ps1'], {
    env: { ...process.env, HU_TEST_HOME: home }, stdio: 'pipe',
  });
  fs.writeFileSync(config, '{');
  assert.throws(run);
  assert.ok(fs.existsSync(retired));
  const original = '{"plugins":{"theme-canvas":{},"keep":{}}}';
  fs.writeFileSync(config, original);
  run();
  assert.equal(fs.existsSync(retired), false);
  assert.deepEqual(JSON.parse(fs.readFileSync(config)), { plugins: { keep: {} } });
  const backup = fs.readdirSync(root).find(name => name.endsWith('.bak'));
  assert.equal(fs.readFileSync(path.join(root, backup), 'utf8'), original);
});
