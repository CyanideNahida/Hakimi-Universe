import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { buildAndInstallPlugin } from '../scripts/build-and-install.mjs';
import { validateRuntime } from '../scripts/shell.mjs';
import { connect } from 'node:net';
import { fork, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { runCycle, startUnifiedBridgeServer, loadBundles, ensureBindingWatcher, createInjectionQueue,
  prepareDaemonHandover, resolveActiveBundle } from '../daemon/main.mjs';
import { reconcileUpdateJournal } from '../daemon/updater.mjs';
import { configureLsDiscovery, resolveLsCredentials, listArchivedConversations,
  getConversationTurns, parseTranscript, getConversationStats } from '../daemon/telemetry.mjs';
import { removePluginDirWithRetry, uninstall } from '../scripts/uninstall.mjs';

function sandbox(t) {
  const dir = fs.mkdtempSync(path.resolve('.daemon-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  return dir;
}

test('chunk bridge enforces raw paths, trusted origins, header-only tokens and correct MIME', async t => {
  const root = sandbox(t);
  const chunksDir = path.join(root, 'dist/chunks');
  fs.mkdirSync(chunksDir, { recursive: true });
  fs.mkdirSync(path.join(root, 'bundle'));
  const chunks = { 'link.js': 'a'.repeat(16) };
  const bridge = await startUnifiedBridgeServer({ chunksDir });
  t.after(bridge.close);
  const origin = 'http://localhost:4321';
  const auth = { origin, Authorization: 'Bearer ' + bridge.token };
  const request = (name, headers = auth, method = 'GET') => new Promise((resolve, reject) => {
    http.request(bridge.baseUrl, { path: '/api/chunk/' + name, headers, method }, async res => {
      let body = '';
      for await (const chunk of res) body += chunk;
      resolve({ status: res.statusCode, headers: res.headers, body });
    }).on('error', reject).end();
  });
  for (const base of ['settings', 'diagnostics', 'boot-intro', 'orbital-workbench', 'orbital-feel', 'orbital-pulse']) {
    for (const ext of ['js', 'css']) {
      const name = base + '.' + ext;
      fs.writeFileSync(path.join(chunksDir, name), name);
      chunks[name] = createHash('sha256').update(name).digest('hex').slice(0, 16);
      fs.writeFileSync(path.join(root, 'bundle/meta.json'), JSON.stringify({ chunks }));
      const result = await request(name);
      assert.equal(result.body, name);
      assert.equal(result.status, 200);
      assert.equal(result.headers['content-type'], (ext === 'js' ? 'application/javascript' : 'text/css') + '; charset=utf-8');
      assert.equal(result.headers['cache-control'], 'no-store');
      assert.equal(result.headers.vary, 'Origin');
      assert.equal(result.headers['access-control-allow-origin'], origin);
    }
  }
  const preflight = await request('settings.js', { origin }, 'OPTIONS');
  assert.equal(preflight.status, 204);
  for (const key of ['X-Hakimi-Token', 'X-Orbital-Token']) {
    assert.ok(preflight.headers['access-control-allow-headers'].includes(key));
    assert.equal((await request('settings.js', { origin, [key]: bridge.token })).status, 200);
  }
  for (const headers of [{ Authorization: auth.Authorization }, { ...auth, origin: 'https://localhost.example' },
    { origin }, { origin, Authorization: 'Bearer wrong' }]) {
    assert.equal((await request('settings.js?token=' + bridge.token, headers)).status, 403);
  }
  assert.equal((await request('settings.js', {}, 'OPTIONS')).status, 403);
  assert.equal((await request('settings.js', auth, 'POST')).status, 405);
  for (const name of ['../settings.js', 'a/../settings.js', '%2e%2e%2fsettings.js', 'a\\b.js', 'A.js', 'a.json', 'a_b.css']) {
    assert.equal((await request(name)).status, 400);
  }
  assert.equal((await request('missing.js')).status, 404);
  fs.writeFileSync(path.join(chunksDir, 'unknown.js'), 'unlisted');
  assert.equal((await request('unknown.js')).status, 404);
  fs.appendFileSync(path.join(chunksDir, 'settings.js'), '!');
  assert.equal((await request('settings.js')).status, 500);
  const outside = path.join(root, 'outside.js');
  fs.writeFileSync(outside, 'private');
  try {
    fs.symlinkSync(outside, path.join(chunksDir, 'link.js'), 'file');
  } catch (error) {
    if (error.code !== 'EPERM') throw error;
    fs.symlinkSync(root, path.join(chunksDir, 'link.js'), 'junction');
  }
  assert.equal((await request('link.js')).status, 404);
});

const files = { 'orbit-skin.css': 'skinCssHash', 'universe-features.css': 'featCssHash', 'universe-bundle.js': 'jsHash' };
function bundle(dir) {
  const meta = { version: '2.0.0' };
  fs.mkdirSync(dir, { recursive: true });
  for (const [file, field] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, file), file);
    meta[field] = createHash('sha256').update(file).digest('hex').slice(0, 16);
  }
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta));
}

test('RISK-07 meta alone invalidates by timestamp, size or deletion', t => {
  const dir = sandbox(t);
  bundle(dir);
  const file = path.join(dir, 'meta.json');
  const first = loadBundles(dir);
  assert.equal(loadBundles(dir), first);
  for (const version of ['2.0.1', '2.0.10']) {
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file)), version }));
    fs.utimesSync(file, 123456, 123456);
    assert.equal(loadBundles(dir).version, version);
  }
  const last = loadBundles(dir);
  fs.unlinkSync(file);
  assert.notEqual(loadBundles(dir), last);
});

test('RISK-08 stalls, duplicate/out-of-order ACKs, command errors and socket replacement', t => {
  const timers = new Map(), saved = [];
  class Socket extends EventTarget {
    sent = [];
    send(data) { this.sent.push(JSON.parse(data)); }
    close() { this.closed = true; this.dispatchEvent(new Event('close')); }
    open() { this.dispatchEvent(new Event('open')); }
    message(msg) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(msg) })); }
  }
  const target = { id: 'page', webSocketDebuggerUrl: 'ws://localhost/1' };
  const opts = { WebSocketCtor: Socket, persist: data => saved.push(data),
    schedule(fn, ms) { timers.set(fn, ms); return fn; }, cancel: fn => timers.delete(fn) };
  const fire = ms => {
    assert.equal(timers.size, 1);
    const [[fn, delay]] = timers;
    assert.equal(delay, ms);
    timers.delete(fn);
    fn();
  };
  assert.equal(ensureBindingWatcher(target, opts), undefined);
  target.isHostPage = true;
  const w = ensureBindingWatcher(target, opts);
  t.after(w.stop);
  const first = w.ws;
  assert.equal(w.state, 'CONNECTING');
  fire(8000);
  assert.ok(first.closed);
  assert.equal(ensureBindingWatcher(target, opts), w);
  fire(250);
  w.ws.open();
  assert.deepEqual(w.ws.sent.map(m => m.method), ['Runtime.enable', 'Runtime.addBinding']);
  w.ws.message({ id: 2, result: {} });
  w.ws.message({ id: 2, result: {} });
  w.ws.message({ id: 3, result: {} });
  assert.equal(w.state, 'HANDSHAKING');
  fire(8000);
  fire(500);
  for (const delay of [1000, 2000, 4000, 8000, 10000, 10000]) {
    w.ws.open();
    w.ws.message({ id: 1, error: {} });
    fire(delay);
  }
  const event = { method: 'Runtime.bindingCalled', params: { name: '__agyOrbitalPersistState', payload: '{}' } };
  w.ws.open();
  w.ws.message(event);
  for (const id of [2, 1]) w.ws.message({ id, result: {} });
  assert.equal(w.state, 'READY');
  assert.equal(timers.size, 0);
  w.ws.message(event);
  assert.deepEqual(saved, [{}]);
  for (const [id, frameId, isDefault] of [[7, 'child', true], [8, 'main', false], [9, 'main', true]]) {
    w.ws.message({ method: 'Runtime.executionContextCreated', params: { context: { id, auxData: { isDefault, frameId } } } });
  }
  w.ws.message({ id: 3, result: { frameTree: { frame: { id: 'main' } } } });
  w.ws.message({ id: 4, result: { result: { value: true } } });
  for (const executionContextId of [7, 8, 9]) w.ws.message({ ...event, params: { ...event.params, executionContextId } });
  assert.equal(saved.length, 2);
  w.ws.close();
  fire(250);
  const old = w.ws;
  const next = ensureBindingWatcher({ ...target, webSocketDebuggerUrl: 'ws://localhost/2' }, opts);
  assert.ok(old.closed);
  next.stop();
  assert.equal(timers.size, 0);
});

function transaction(t, phase) {
  const dir = sandbox(t);
  const pluginRoot = path.join(dir, 'plugin');
  const temp = fs.mkdtempSync(pluginRoot + '.update-');
  const backupDir = path.join(temp, 'previous'), stagingDir = path.join(temp, 'next');
  const journalPath = path.join(dir, 'journal.json');
  const record = { phase, pluginRoot, backupDir, stagingDir, targetVersion: '2.0.0', startedAt: Date.now() };
  fs.writeFileSync(journalPath, JSON.stringify(record));
  fs.mkdirSync(stagingDir);
  const original = phase === 'prepared' ? pluginRoot : backupDir;
  fs.mkdirSync(original);
  fs.writeFileSync(path.join(original, 'original'), 'saved');
  return { ...record, temp, journalPath, recover: () => reconcileUpdateJournal(pluginRoot, { journalPath }) };
}

for (const phase of ['prepared', 'original_moved', 'replacement_active', 'committed']) {
  test('SYS-01 idempotent reconciliation of ' + phase, t => {
    const tx = transaction(t, phase);
    const activated = phase === 'replacement_active' || phase === 'committed';
    if (activated) {
      bundle(path.join(tx.pluginRoot, 'bundle'));
      fs.writeFileSync(path.join(tx.pluginRoot, 'plugin.json'), JSON.stringify({ name: 'hakimi-universe', version: '2.0.0' }));
      const daemon = path.join(tx.pluginRoot, 'sidecars/universe-daemon');
      fs.mkdirSync(daemon, { recursive: true });
      for (const file of ['main.mjs', 'sidecar.json', 'assets.mjs', 'injection.mjs', 'rpc-client.mjs',
        'faucet-settings.mjs', 'telemetry.mjs', 'local-open.mjs', 'updater.mjs']) fs.writeFileSync(path.join(daemon, file), '{}');
    }
    assert.equal(tx.recover(), true);
    assert.equal(tx.recover(), false);
    assert.ok(fs.existsSync(path.join(tx.pluginRoot, activated ? 'plugin.json' : 'original')));
    assert.ok(!fs.existsSync(tx.temp));
    assert.ok(!fs.existsSync(tx.journalPath));
  });
}

test('SYS-01 restores after unrecorded rename, missing or corrupt replacement', t => {
  for (const phase of ['prepared', 'replacement_active', 'committed']) {
    const tx = transaction(t, phase);
    if (phase === 'prepared') fs.renameSync(tx.pluginRoot, tx.backupDir);
    if (phase === 'committed') fs.mkdirSync(tx.pluginRoot);
    tx.recover();
    assert.equal(fs.readFileSync(path.join(tx.pluginRoot, 'original'), 'utf8'), 'saved');
  }
});

test('SYS-01 locked restore preserves journal and backup, rejects unrelated paths', t => {
  const tx = transaction(t, 'replacement_active');
  fs.mkdirSync(tx.pluginRoot);
  const rename = fs.renameSync;
  const mock = t.mock.method(fs, 'renameSync', (from, to) => {
    if (from === tx.backupDir) throw Error('locked');
    rename(from, to);
  });
  assert.throws(tx.recover, /locked/);
  mock.mock.restore();
  assert.ok(fs.existsSync(path.join(tx.backupDir, 'original')));
  assert.ok(fs.existsSync(tx.journalPath));
  assert.ok(tx.recover());
  fs.writeFileSync(tx.journalPath, JSON.stringify({ ...tx, stagingDir: tx.pluginRoot }));
  assert.throws(tx.recover, /Invalid/);
  assert.ok(fs.existsSync(path.join(tx.pluginRoot, 'original')));
});

test('SYS-03 stop admission and drain queued injections before bridge, PID release and exit', async () => {
  const enqueue = createInjectionQueue();
  const events = [];
  let resume;
  const wait = new Promise(resolve => { resume = resolve; });
  enqueue(async () => { await wait; events.push('injected'); });
  enqueue(() => events.push('second'));
  const result = prepareDaemonHandover({
    stopLoops: () => events.push('stop'), drainQueue: enqueue.drain,
    closeBridge: async () => { await Promise.resolve(); events.push('close'); },
    releaseLock: () => events.push('unlock'), exitProcess: code => events.push(code),
  });
  await Promise.resolve();
  await assert.rejects(enqueue(() => {}), /stopping/);
  assert.deepEqual(events, ['stop']);
  resume();
  await result;
  assert.deepEqual(events, ['stop', 'injected', 'second', 'close', 'unlock', 0]);
});

for (const mode of ['ipc', 'upgrade']) {
  test('SYS-03 supervised daemon releases real PID lock on ' + mode, { timeout: 12000 }, async t => {
    const root = sandbox(t);
    const plugin = path.join(root, 'plugin');
    const daemon = path.join(plugin, 'sidecars/universe-daemon');
    fs.cpSync(path.resolve('daemon'), daemon, { recursive: true });
    const bundleDir = path.join(plugin, 'bundle');
    bundle(bundleDir);
    const manifest = path.join(plugin, 'plugin.json');
    const writeVersion = version => fs.writeFileSync(manifest, JSON.stringify({ name: 'hakimi-universe', version }));
    writeVersion('2.0.0');
    const pid = path.join(root, '.gemini/antigravity/sidecar_data/hakimi-universe/daemon.pid');
    const child = fork(path.join(daemon, 'main.mjs'), ['--supervised-handover'], {
      cwd: root, silent: true, execArgv: [], timeout: 9000,
      env: { ...process.env, HOME: root, USERPROFILE: root, APPDATA: root, XDG_CONFIG_HOME: root,
        ANTIGRAVITY_DEVTOOLS_PORT_FILE: '' },
    });
    const closed = once(child, 'close');
    t.after(async () => {
      if (child.exitCode === null && child.signalCode === null) child.kill();
      await closed;
    });
    let errors = '';
    child.stderr.on('data', data => { errors += data; });
    const started = await Promise.race([once(child.stdout, 'data'), closed.then(() => [])]);
    assert.match(String(started[0]), /Started v2\.0\.0/, errors);
    assert.equal(JSON.parse(fs.readFileSync(pid)).pid, child.pid);
    if (mode === 'ipc') child.send({ type: 'hakimi:handover' });
    else {
      writeVersion('2.0.1');
      const meta = path.join(bundleDir, 'meta.json');
      fs.writeFileSync(meta, JSON.stringify({ ...JSON.parse(fs.readFileSync(meta)), version: '2.0.1', updated: true }));
    }
    assert.deepEqual(await closed, [0, null], errors);
    assert.ok(!fs.existsSync(pid));
  });
}

const pair = n => ({ lsAddress: 'localhost:' + (9000 + n), lsCsrf: 'test-' + n });

test('SYS-02 repeated network failure retries once, throttles rejection and coalesces discovery', async t => {
  let calls = 0, now = 100000;
  t.mock.method(Date, 'now', () => now);
  configureLsDiscovery({ discoverCredentials: async () => pair(++calls) });
  t.after(() => configureLsDiscovery());
  const initial = await resolveLsCredentials();
  const requests = [];
  const list = () => listArchivedConversations({ fetchImpl(url, { headers }) {
    requests.push([new URL(url).host, headers['x-antigravity-csrf-token']]);
    if (requests.length <= 2) throw Error('ECONNREFUSED');
    return requests.length === 3 ? Response.json({}) : new Response('', { status: 403 });
  } });
  assert.equal((await list()).code, 'network');
  assert.equal((await list()).ok, true);
  assert.deepEqual(requests.map(x => x.join('/')), ['localhost:9001/test-1', 'localhost:9001/test-1', 'localhost:9002/test-2']);
  assert.equal((await resolveLsCredentials()).lsGeneration, initial.lsGeneration + 1);
  assert.equal((await list()).code, 'http');
  assert.equal(calls, 2);
  now += 10001;
  await Promise.all([list(), list()]);
  assert.equal(calls, 3);
  assert.equal(requests.length, 8);
});

test('SYS-02 auth rotation invalidates both model labels and cached conversation metadata', async t => {
  let n = 0, catalogs = 0;
  configureLsDiscovery({ resolver: () => pair(++n) });
  t.after(() => configureLsDiscovery());
  t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
    if (url.includes('ConversationService')) {
      return n === 1 ? new Response('', { status: 401 }) : Response.json({});
    }
    const label = headers['x-codeium-csrf-token'];
    if (url.endsWith('GetCascadeModelConfigData')) {
      catalogs++;
      return Response.json({ clientModelConfigs: [{ modelId: 'NE', label }] });
    }
    const chatStartMetadata = { contextWindowMetadata: { estimatedTokensUsed: 20 } };
    return Response.json({ generatorMetadata: [{ chatModel: { model: 'NE', chatStartMetadata } }] });
  });
  const label = async () => (await getConversationStats('NE')).conv.modelLabel;
  assert.equal(await label(), 'test-1');
  assert.ok((await listArchivedConversations()).ok);
  assert.equal(await label(), 'test-2');
  assert.equal(catalogs, 2);
});

test('BUG-08 detects same-size interior edits, prefix rewrites and unsampled checkpoint edits', t => {
  const root = sandbox(t), id = 'a'.repeat(32);
  const logs = path.join(root, id, '.system_generated/logs');
  fs.mkdirSync(logs, { recursive: true });
  const file = path.join(logs, 'transcript.jsonl');
  const line = n => JSON.stringify({ type: 'PLANNER_RESPONSE', input_tokens: n }) + '\n';
  const write = (pos, n, suffix = '') => {
    fs.writeFileSync(file, ' '.repeat(pos) + line(n) + ' '.repeat(8100 - pos) + '\n' + suffix);
    fs.utimesSync(file, 1000 + n, 1000 + n);
    assert.equal(parseTranscript(id, root).inputTokens, n);
  };
  write(900, 1);
  write(900, 2);
  write(4050, 3);
  write(4050, 4, '{}\n');
  write(900, 5);
  write(900, 6, '{"type":"CHECKPOINT"}\n');
  write(900, 7, '{"type":"CHECKPOINT"}\n{"type":"COMPACTION"}\n');
  assert.equal(parseTranscript(id, root).compactions, 2);
});

test('RISK-09 bounded Windows retries, no retry on unrelated errors', async () => {
  const waits = [], errors = ['EBUSY', 'EPERM', 'ENOTEMPTY'];
  await removePluginDirWithRetry('unused', { platform: 'win32', sleep: ms => waits.push(ms),
    remove() { if (errors.length) throw Object.assign(Error(), { code: errors.shift() }); } });
  assert.deepEqual(waits, [50, 100, 150]);
  await assert.rejects(removePluginDirWithRetry('unused', { platform: 'win32',
    remove() { throw Error('fatal'); }, sleep: () => assert.fail() }), /fatal/);
});

test('RISK-09 failed removal leaves explicit disable even for absent registration', async t => {
  const root = sandbox(t), plugin = path.join(root, 'plugin'), config = path.join(root, 'config.json');
  fs.mkdirSync(plugin);
  const cfg = { plugins: { sibling: {} } };
  const read = () => JSON.parse(fs.readFileSync(config));
  let attempts = 0;
  await assert.rejects(uninstall({ plugin, config, cfg, skip: true }, {
    platform: 'win32', sleep() {}, rename() { throw Object.assign(Error(), { code: 'EPERM' }); },
    remove(dir) {
      assert.equal(dir, plugin);
      attempts++;
      assert.equal(read().plugins['hakimi-universe'].enabled, false);
      throw Object.assign(Error(), { code: 'EBUSY' });
    },
  }), /Close Antigravity/);
  assert.equal(attempts, 5);
  assert.deepEqual(read().plugins, { sibling: {}, 'hakimi-universe': { enabled: false } });
  assert.ok(fs.existsSync(plugin));
});

test('Transient validation preserves both trees and journal even after commit', t => {
  for (const phase of ['replacement_active', 'committed']) {
    const tx = transaction(t, phase);
    fs.mkdirSync(tx.pluginRoot);
    let attempts = 0;
    const validate = () => {
      const code = ['EPERM', 'EBUSY', 'EACCES', 'EPERM'][attempts++];
      throw Object.assign(Error(code), { code });
    };
    assert.throws(() => reconcileUpdateJournal(tx.pluginRoot, { ...tx, validate }), /EPERM/);
    assert.equal(attempts, 4);
    for (const file of [tx.pluginRoot, tx.backupDir, tx.journalPath]) assert.ok(fs.existsSync(file));
    assert.ok(reconcileUpdateJournal(tx.pluginRoot, { ...tx, validate() {
      if (attempts++ === 4) throw Object.assign(Error(), { code: 'EBUSY' });
      return true;
    } }));
    assert.equal(attempts, 6);
    assert.ok(!fs.existsSync(path.join(tx.pluginRoot, 'original')));
  }
});

test('Journal protects a live owner but expires a reused PID', t => {
  const tx = transaction(t, 'original_moved');
  const recover = () => reconcileUpdateJournal(tx.pluginRoot, { ...tx, ownerAlive: () => true });
  const mark = age => fs.writeFileSync(tx.journalPath, JSON.stringify({ ...tx, ownerPid: 12345, startedAt: Date.now() - age }));
  mark(0);
  assert.throws(recover, /still active/);
  mark(300001);
  assert.ok(recover());
  assert.ok(fs.existsSync(path.join(tx.pluginRoot, 'original')));
});

test('External doctor and installer recover a crash before the phase write and manifest inspection', t => {
  const root = sandbox(t), parent = path.join(root, 'plugins');
  const pluginRoot = path.join(parent, 'hakimi-universe');
  const journal = path.join(parent, '.hakimi-update-journal.json');
  fs.mkdirSync(parent);
  for (const tool of ['doctor', 'install']) {
    const temp = fs.mkdtempSync(pluginRoot + '.update-');
    const backupDir = path.join(temp, 'previous');
    if (fs.existsSync(pluginRoot)) fs.renameSync(pluginRoot, backupDir);
    else {
      fs.mkdirSync(backupDir);
      fs.writeFileSync(path.join(backupDir, 'plugin.json'), '{"name":"hakimi-universe"}');
    }
    fs.writeFileSync(journal, JSON.stringify({ pluginRoot, backupDir, stagingDir: path.join(temp, 'next'),
      phase: 'prepared', targetVersion: '2.0.0' }));
    const args = tool === 'doctor' ? ['--config-dir', root, '--json', '--repair'] :
      ['--plugin-dir', pluginRoot, '--config-file', path.join(root, 'config.json'), '--skip-cdp'];
    const out = execFileSync(process.execPath, ['scripts/' + tool + '.mjs', ...args], { encoding: 'utf8' });
    if (tool === 'doctor') assert.ok(JSON.parse(out).checks.plugin.installed);
    else validateRuntime(pluginRoot);
    assert.ok(!fs.existsSync(journal) && !fs.existsSync(temp));
  }
});

test('Bridge forces a stalled HTTP request closed and handover always releases and exits', { timeout: 3000 }, async t => {
  const bridge = await startUnifiedBridgeServer({ stateFile: path.join(sandbox(t), 'state.json'), closeGraceMs: 25 });
  const socket = connect(bridge.port, '127.0.0.1');
  t.after(() => socket.destroy());
  socket.on('error', () => {});
  await once(socket, 'connect');
  socket.write('GET / HTTP/1.1\r\nHost: localhost\r\n');
  const closed = new Promise(resolve => socket.once('close', resolve));
  await bridge.close();
  await closed;
  const calls = [];
  await assert.rejects(prepareDaemonHandover({ stopLoops() {}, closeBridge() { throw Error('broken'); },
    releaseLock() { calls.push('release'); }, exitProcess() { calls.push('exit'); } }), /broken/);
  assert.deepEqual(calls, ['release', 'exit']);
});

test('Bundle snapshots detect same-size replacements with restored timestamps and stale metadata', t => {
  const dir = sandbox(t);
  bundle(dir);
  for (const [file, field] of Object.entries(files)) {
    const target = path.join(dir, file);
    fs.utimesSync(target, 1000, 1000);
    const before = loadBundles(dir);
    fs.writeFileSync(target + '.new', file.toUpperCase());
    fs.utimesSync(target + '.new', 1000, 1000);
    fs.renameSync(target + '.new', target);
    const after = loadBundles(dir);
    assert.notEqual(before.hash, after.hash);
    assert.equal(after[field], createHash('sha256').update(file.toUpperCase()).digest('hex').slice(0, 16));
  }
});

test('Watcher survives transient discovery failure until authoritative empty list', async t => {
  class Socket extends EventTarget { close() { this.closed = true; } }
  const w = ensureBindingWatcher({ id: 'live', isHostPage: true, webSocketDebuggerUrl: 'ws://localhost/1' }, { WebSocketCtor: Socket });
  t.after(w.stop);
  const socket = w.ws;
  const cycle = port => runCycle(null, 'inject', null, true, async () => ({ port, targets: [] }));
  await cycle(0);
  assert.ok(!socket.closed);
  await cycle(1234);
  assert.ok(socket.closed);
});

test('Transcript checks every small prefix byte and reparses large files by append sixteen', t => {
  const root = sandbox(t), id = 'b'.repeat(32);
  const dir = path.join(root, id, '.system_generated/logs');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'transcript.jsonl');
  for (const length of [65536, 100000]) {
    const line = n => (' '.repeat(4096) + JSON.stringify({ type: 'PLANNER_RESPONSE', input_tokens: n })).padEnd(length - 1) + '\n';
    fs.writeFileSync(file, line(1));
    assert.equal(parseTranscript(id, root).inputTokens, 1);
    fs.writeFileSync(file, line(2));
    for (let i = 1; i <= (length === 65536 ? 1 : 16); i++) {
      fs.appendFileSync(file, '{}\n');
      const tokens = parseTranscript(id, root).inputTokens;
      if (length === 65536 || i === 16) assert.equal(tokens, 2);
    }
  }
});

test('Partial sibling removal leaves the install destination vacant and disabled', async t => {
  const root = sandbox(t), plugin = path.join(root, 'plugin'), config = path.join(root, 'config.json');
  fs.mkdirSync(plugin);
  fs.writeFileSync(path.join(plugin, 'plugin.json'), '{}');
  let attempts = 0;
  await assert.rejects(uninstall({ plugin, config, cfg: { plugins: {} }, skip: true }, {
    platform: 'win32', sleep() {}, rename(from, to) {
      if (++attempts === 1) throw Object.assign(Error(), { code: 'EBUSY' });
      fs.renameSync(from, to);
    },
    remove(dir) {
      assert.ok(dir.startsWith(plugin + '.uninstall-'));
      fs.rmSync(path.join(dir, 'plugin.json'), { force: true });
      throw Object.assign(Error(), { code: 'EPERM' });
    },
  }), /Plugin disabled/);
  assert.equal(attempts, 2);
  assert.ok(!fs.existsSync(plugin));
  assert.equal(JSON.parse(fs.readFileSync(config)).plugins['hakimi-universe'].enabled, false);
});

test('Windows locked build retries root rename then replaces all staged files and removes stale chunks', t => {
  const root = sandbox(t), pluginDir = path.join(root, 'plugin');
  const opts = { pluginDir, registerConfig: false, platform: 'win32' };
  buildAndInstallPlugin(opts);
  const stale = path.join(pluginDir, 'dist/chunks/old.js');
  fs.writeFileSync(stale, 'old');
  const originals = new Map();
  for (const name of ['assets/logo.svg', 'dist/chunks/settings.js', 'plugin.json', 'bundle/universe-bundle.js',
    'sidecars/universe-daemon/main.mjs']) {
    const file = path.join(pluginDir, name);
    originals.set(file, fs.readFileSync(file));
    fs.writeFileSync(file, 'old');
  }
  const rename = fs.renameSync;
  let attempts = 0;
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (from === pluginDir) throw Object.assign(Error(), { code: ++attempts % 2 ? 'EPERM' : 'EBUSY' });
    rename(from, to);
  });
  buildAndInstallPlugin(opts);
  assert.equal(attempts, 4);
  for (const [file, bytes] of originals) assert.deepEqual(fs.readFileSync(file), bytes);
  assert.ok(!fs.existsSync(stale));
  assert.deepEqual(fs.readdirSync(root), ['plugin']);
  validateRuntime(pluginDir);
});

test('Locked build rolls back replaced files and stale chunks on manifest publication failure', t => {
  const root = sandbox(t), pluginDir = path.join(root, 'plugin');
  const opts = { pluginDir, registerConfig: false, platform: 'win32' };
  const stale = path.join(pluginDir, 'dist/chunks/old.js');
  const skin = path.join(pluginDir, 'bundle/orbit-skin.css');
  fs.mkdirSync(path.dirname(stale), { recursive: true });
  fs.mkdirSync(path.dirname(skin));
  fs.writeFileSync(stale, 'old chunk');
  fs.writeFileSync(skin, 'old skin');
  const rename = fs.renameSync;
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (from === pluginDir) throw Object.assign(Error(), { code: 'EPERM' });
    if (to === path.join(pluginDir, 'plugin.json')) throw Error('manifest locked');
    rename(from, to);
  });
  assert.throws(() => buildAndInstallPlugin(opts), /manifest locked/);
  assert.equal(fs.readFileSync(stale, 'utf8'), 'old chunk');
  assert.equal(fs.readFileSync(skin, 'utf8'), 'old skin');
  assert.ok(!fs.existsSync(path.join(pluginDir, 'bundle/meta.json')));
  assert.deepEqual(fs.readdirSync(root), ['plugin']);
});

test('W2-P1-05 resolveActiveBundle survives transient rename ENOENT but yields null on uninstall or disable', async () => {
  const sleeps = [];
  const sleep = async ms => { sleeps.push(ms); };
  let calls = 0;
  const recovered = await resolveActiveBundle(
    () => (++calls < 3 ? null : { version: '2.0.0', hash: 'abc' }),
    () => true,
    { attempts: 4, delayMs: 120, sleep },
  );
  assert.deepEqual(recovered, { version: '2.0.0', hash: 'abc' });
  assert.deepEqual(sleeps, [120, 120]);

  sleeps.length = 0;
  const uninstalled = await resolveActiveBundle(() => null, () => true, { attempts: 3, delayMs: 50, sleep });
  assert.equal(uninstalled, null);
  assert.deepEqual(sleeps, [50, 50]);

  sleeps.length = 0;
  let readCalls = 0;
  const disabled = await resolveActiveBundle(() => { readCalls++; return { version: '2.0.0' }; }, () => false, { sleep });
  assert.equal(disabled, null);
  assert.equal(readCalls, 0);
  assert.deepEqual(sleeps, []);
});

test('W2-P2-05 buildAndInstallPlugin rejects foreign targets and preserves unmanaged files in valid installs', t => {
  const root = sandbox(t);
  const foreign = path.join(root, 'foreign');
  fs.mkdirSync(foreign);
  fs.writeFileSync(path.join(foreign, 'unrelated.txt'), 'keep');
  assert.throws(() => buildAndInstallPlugin({ pluginDir: foreign, registerConfig: false }), /Refusing to replace/);
  assert.equal(fs.readFileSync(path.join(foreign, 'unrelated.txt'), 'utf8'), 'keep');

  const wrongPlugin = path.join(root, 'other-plugin');
  fs.mkdirSync(wrongPlugin);
  fs.writeFileSync(path.join(wrongPlugin, 'plugin.json'), JSON.stringify({ name: 'other-plugin' }));
  assert.throws(() => buildAndInstallPlugin({ pluginDir: wrongPlugin, registerConfig: false }), /Refusing to replace/);

  const pluginDir = path.join(root, 'plugin');
  buildAndInstallPlugin({ pluginDir, registerConfig: false });
  const customNote = path.join(pluginDir, 'backups', 'local-note.txt');
  fs.mkdirSync(path.dirname(customNote), { recursive: true });
  fs.writeFileSync(customNote, 'do-not-delete');
  const staleChunk = path.join(pluginDir, 'dist', 'chunks', 'stale.js');
  fs.writeFileSync(staleChunk, 'remove-me');

  buildAndInstallPlugin({ pluginDir, registerConfig: false });
  assert.equal(fs.readFileSync(customNote, 'utf8'), 'do-not-delete');
  assert.ok(!fs.existsSync(staleChunk));
  validateRuntime(pluginDir);
});

test('Turn offsets survive a split UTF-8 record, cap history and reset on truncate', t => {
  const root = sandbox(t), id = 'c'.repeat(32);
  const dir = path.join(root, id, '.system_generated/logs');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'transcript.jsonl');
  const read = () => getConversationTurns(id, root);
  const line = JSON.stringify({ type: 'USER_INPUT', content: '星'.repeat(260) });
  const bytes = Buffer.from(line);
  fs.writeFileSync(file, (line + '\n').repeat(500));
  assert.equal(read().truncated, false);
  fs.appendFileSync(file, bytes.subarray(0, -3));
  assert.equal(read().total, 500);
  fs.appendFileSync(file, bytes.subarray(-3));
  assert.equal(read().turns.at(-1).text, '星'.repeat(240));
  fs.appendFileSync(file, '\n');
  assert.equal(read().total, 501);
  assert.equal(read().truncated, true);
  assert.equal(read().turns[0].index, 1);
  fs.writeFileSync(file, line);
  assert.equal(read().total, 1);
});
