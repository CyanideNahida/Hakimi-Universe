import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import http from 'node:http';
import { EventEmitter } from 'node:events';
import { buildInjectionExpression, PROBE_EXPRESSION } from '../daemon/injection.mjs';
import { normalizeLocalFilePath, resolveArtifactInBrain, runOsFileAction } from '../daemon/local-open.mjs';
import { listArchivedConversations, unarchiveConversation } from '../daemon/telemetry.mjs';
import * as daemon from '../daemon/main.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

test('Telemetry refreshes a cached model miss immediately and throttles further misses', async t => {
  const oldAddress = process.env.ANTIGRAVITY_LS_ADDRESS;
  const oldToken = process.env.ANTIGRAVITY_CSRF_TOKEN;
  t.after(() => {
    if (oldAddress === undefined) delete process.env.ANTIGRAVITY_LS_ADDRESS;
    else process.env.ANTIGRAVITY_LS_ADDRESS = oldAddress;
    if (oldToken === undefined) delete process.env.ANTIGRAVITY_CSRF_TOKEN;
    else process.env.ANTIGRAVITY_CSRF_TOKEN = oldToken;
  });
  process.env.ANTIGRAVITY_LS_ADDRESS = 'localhost';
  process.env.ANTIGRAVITY_CSRF_TOKEN = 'test';
  const { getConversationStats } = await import('../daemon/telemetry.mjs?catalog-test');
  let now = 100000;
  let calls = 0;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/GetCascadeModelConfigData')) {
      const configs = [{ label: 'Gemini 4 Neon', modelOrAlias: { model: 'NE' } }];
      if (++calls > 1) configs.push({ label: 'Gemini Helium (High)', modelId: 'gemini-helium-high', modelOrAlias: { model: 'HE', alias: 'he-alias' } });
      return Response.json({ clientModelConfigs: configs });
    }
    const model = JSON.parse(options.body).cascadeId;
    const chatStartMetadata = { contextWindowMetadata: { estimatedTokensUsed: 100 } };
    return Response.json({ generatorMetadata: [{ chatModel: { model, chatStartMetadata } }] });
  });
  const label = async id => (await getConversationStats(id, REPO_ROOT)).conv.modelLabel;
  assert.equal(await label('NE'), 'Gemini 4 Neon');
  assert.equal(calls, 1);
  assert.deepEqual(await Promise.all([label('HE'), label('he-alias')]), ['Gemini Helium (High)', 'Gemini Helium (High)']);
  assert.equal(await label('gemini-helium-high'), 'Gemini Helium (High)');
  assert.equal((await getConversationStats('HE', REPO_ROOT)).conv.contextMaxTokens, 1_000_000);
  assert.equal(calls, 2);
  now += 15000;
  assert.equal(await label('UNKNOWN'), 'UNKNOWN');
  assert.equal(calls, 2);
  now += 1;
  await label('NEXT');
  assert.equal(calls, 3);
});

test('Helium survives disk settings sanitization', () => {
  assert.equal(daemon.sanitizeDiskSettings({ element: 'helium' }).element, 'helium');
});

class MockWebSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0; // CONNECTING
    this.listeners = new Map();
    this.sent = [];
    this.closed = false;
    MockWebSocket.instances.push(this);
  }
  addEventListener(type, fn, opts) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push({ fn, once: Boolean(opts && opts.once) });
  }
  removeEventListener(type, fn) {
    const arr = this.listeners.get(type);
    if (!arr) return;
    const idx = arr.findIndex((x) => x.fn === fn);
    if (idx >= 0) arr.splice(idx, 1);
  }
  emit(type, ev = {}) {
    const arr = (this.listeners.get(type) || []).slice();
    for (const item of arr) {
      if (item.once) this.removeEventListener(type, item.fn);
      item.fn(ev);
    }
  }
  send(data) {
    this.sent.push(JSON.parse(String(data)));
    if (typeof this.onSend === 'function') this.onSend(JSON.parse(String(data)));
  }
  close() {
    this.closed = true;
    this.readyState = 3;
    if (this.emitCloseOnClose) {
      queueMicrotask(() => this.emit('close', {}));
    }
  }
}
MockWebSocket.instances = [];

test('Reliability #1: withCdpPage settles on silent timeout, pre/post-open disconnect, late reply, and normal reply without hanging', async () => {
  assert.equal(typeof daemon.withCdpPage, 'function', 'withCdpPage must be exported for deterministic CDP lifecycle testing');
  const unhandled = [];
  const onUnhandled = (reason) => unhandled.push(reason);
  process.on('unhandledRejection', onUnhandled);

  try {
    // 1A. Open succeeds, send succeeds, peer never responds, and ws.close() does NOT fire close event
    MockWebSocket.instances = [];
    class SilentDropSocket extends MockWebSocket {
      constructor(url) {
        super(url);
        this.emitCloseOnClose = false;
        setTimeout(() => {
          this.readyState = 1;
          this.emit('open', {});
        }, 5);
      }
    }
    const start = Date.now();
    await assert.rejects(
      () => daemon.withCdpPage('ws://mock/silent', (evalJs) => evalJs('1+1'), 30, SilentDropSocket),
      /timed out|timeout|closed/i,
      'Silent dropped response must reject on timeout even if ws.close() emits no event',
    );
    const elapsed = Date.now() - start;
    assert.ok(elapsed < 400, `Timeout should settle quickly (<400ms), took ${elapsed}ms`);
    assert.equal(MockWebSocket.instances[0].closed, true, 'Socket must be closed on timeout');

    // Late message arriving after timeout must NOT throw or trigger unhandledRejection
    const sentId = MockWebSocket.instances[0].sent[0]?.id || 1;
    MockWebSocket.instances[0].emit('message', { data: JSON.stringify({ id: sentId, result: { result: { value: 2 } } }) });

    // 1B. Disconnect before handshake open
    class PreOpenCloseSocket extends MockWebSocket {
      constructor(url) {
        super(url);
        setTimeout(() => this.emit('close', {}), 5);
      }
    }
    await assert.rejects(
      () => daemon.withCdpPage('ws://mock/preclose', (evalJs) => evalJs('1+1'), 200, PreOpenCloseSocket),
      /closed|error/i,
      'Pre-open disconnect must reject handshake immediately',
    );

    // 1C. Disconnect after open while Runtime.evaluate is in-flight
    class MidFlightCloseSocket extends MockWebSocket {
      constructor(url) {
        super(url);
        this.onSend = () => setTimeout(() => this.emit('close', {}), 5);
        setTimeout(() => {
          this.readyState = 1;
          this.emit('open', {});
        }, 5);
      }
    }
    await assert.rejects(
      () => daemon.withCdpPage('ws://mock/midclose', (evalJs) => evalJs('1+1'), 500, MidFlightCloseSocket),
      /closed/i,
      'Post-open disconnect must reject pending evalJs immediately',
    );

    // 1D. Normal response + Runtime.evaluate exception both settle cleanly
    class HealthySocket extends MockWebSocket {
      constructor(url) {
        super(url);
        this.onSend = (msg) => {
          setTimeout(() => {
            if (msg.params.expression === 'BOOM') {
              this.emit('message', { data: JSON.stringify({ id: msg.id, result: { exceptionDetails: { text: 'Eval boom' } } }) });
            } else {
              this.emit('message', { data: JSON.stringify({ id: msg.id, result: { result: { value: 42 } } }) });
            }
          }, 5);
        };
        setTimeout(() => {
          this.readyState = 1;
          this.emit('open', {});
        }, 5);
      }
    }
    const okVal = await daemon.withCdpPage('ws://mock/ok', (evalJs) => evalJs('40+2'), 300, HealthySocket);
    assert.equal(okVal, 42);
    await assert.rejects(
      () => daemon.withCdpPage('ws://mock/boom', (evalJs) => evalJs('BOOM'), 300, HealthySocket),
      /Eval boom/,
    );

    await new Promise((r) => setTimeout(r, 20));
    assert.equal(unhandled.length, 0, `Expected 0 unhandled rejections, got ${unhandled.length}`);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});

test('Reliability #2: CDP Binding model-memory updates preserve skin settings & lastSession, while explicit lastSession:null still clears', () => {
  assert.equal(typeof daemon.handleBindingPersistPayload, 'function', 'handleBindingPersistPayload must be exported');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-rel2-'));
  const stateFile = path.join(tmpDir, 'state.json');
  try {
    daemon.saveDiskState(
      {
        enabled: false,
        element: 'neon',
        featModelPicker: true,
        lastSession: { path: '/c/abcde', title: 'Keep Me', updatedAt: 1000 },
        _updatedAt: 1000,
      },
      stateFile,
    );

    // Binding fallback sends ONLY modelEffortMemory + _updatedAt
    const res = daemon.handleBindingPersistPayload(
      { modelEffortMemory: { 'gemini 4 neon': 'High' }, _updatedAt: 1100 },
      stateFile,
    );
    assert.equal(res.ok, true);

    const afterBinding = daemon.loadDiskState(stateFile);
    assert.equal(afterBinding.enabled, false, 'Binding model-memory save must preserve enabled=false');
    assert.equal(afterBinding.element, 'neon', 'Binding model-memory save must preserve element');
    assert.equal(afterBinding.featModelPicker, true, 'Binding model-memory save must preserve feature flags');
    assert.equal(afterBinding.lastSession?.path, '/c/abcde', 'Binding model-memory save must preserve lastSession');
    assert.equal(afterBinding.modelEffortMemory['gemini 4 neon'], 'High', 'Binding model-memory save must persist model effort');

    // Explicit lastSession: null via skin/settings save MUST still clear lastSession while keeping modelEffortMemory
    const clearRes = daemon.handleBindingPersistPayload(
      { enabled: true, element: 'carbon', lastSession: null, _updatedAt: 1200 },
      stateFile,
    );
    assert.equal(clearRes.ok, true);
    const afterClear = daemon.loadDiskState(stateFile);
    assert.equal(afterClear.enabled, true);
    assert.equal(afterClear.element, 'carbon');
    assert.equal(afterClear.lastSession, null, 'Explicit lastSession: null must still clear session');
    assert.equal(afterClear.modelEffortMemory['gemini 4 neon'], 'High', 'Skin save must preserve modelEffortMemory');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Reliability #3: Restart stale-state guard, multi-window per-key merge, out-of-order protection & independent skin/memory versions', () => {
  assert.equal(typeof daemon.resetSavedStateMetaCache, 'function', 'resetSavedStateMetaCache must be exported');
  assert.equal(typeof daemon.saveDiskStateDetailed, 'function', 'saveDiskStateDetailed must be exported');
  assert.equal(typeof daemon.saveModelEffortMemoryToDiskDetailed, 'function', 'saveModelEffortMemoryToDiskDetailed must be exported');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-rel3-'));
  const stateFile = path.join(tmpDir, 'state.json');
  try {
    // 3A. Restart simulation: save enabled=false @ ts=2000, wipe in-memory cache, reject stale enabled=true @ ts=1000
    const first = daemon.saveDiskStateDetailed({ enabled: false, element: 'neon', _updatedAt: 2000 }, stateFile);
    assert.equal(first.status, 'saved');

    daemon.resetSavedStateMetaCache();
    const stale = daemon.saveDiskStateDetailed({ enabled: true, element: 'carbon', _updatedAt: 1000 }, stateFile);
    assert.equal(stale.status, 'stale', 'Stale payload after restart must be rejected against disk _updatedAt');
    assert.equal(daemon.loadDiskState(stateFile).enabled, false, 'Disk enabled=false must remain intact');

    // Newer payload after restart succeeds
    const newer = daemon.saveDiskStateDetailed({ enabled: true, element: 'hydrogen', _updatedAt: 2500 }, stateFile);
    assert.equal(newer.status, 'saved');
    assert.equal(daemon.loadDiskState(stateFile).element, 'hydrogen');

    // 3B. Multi-window per-key memory merge: Win1 edits A, Win2 edits B -> both preserved
    daemon.saveModelEffortMemoryToDiskDetailed({ 'model a': 'High', 'model b': 'Medium' }, stateFile, { updatedAt: 3000 });
    daemon.saveModelEffortMemoryToDiskDetailed({ 'model a': 'Low' }, stateFile, { updatedAt: 3100 });
    daemon.saveModelEffortMemoryToDiskDetailed({ 'model b': 'Max' }, stateFile, { updatedAt: 3200 });
    const merged = daemon.loadDiskState(stateFile).modelEffortMemory;
    assert.equal(merged['model a'], 'Low', 'Window 1 edit to Model A must survive Window 2 edit to Model B');
    assert.equal(merged['model b'], 'Max', 'Window 2 edit to Model B must be persisted');

    // 3C. Same-model out-of-order protection: delayed older update for Model A must NOT revert newer value
    const ooo = daemon.saveModelEffortMemoryToDiskDetailed({ 'model a': 'Extra High' }, stateFile, { updatedAt: 3050 });
    assert.equal(ooo.memory['model a'], 'Low', 'Out-of-order older update for same model must not overwrite newer effort');

    // 3D. Independent version tracking: a model memory update at ts=9000 must NOT block a skin save at ts=2800 (> previous skin ts 2500)
    daemon.saveModelEffortMemoryToDiskDetailed({ 'model a': 'High' }, stateFile, { updatedAt: 9000 });
    const skinAfterMem = daemon.saveDiskStateDetailed({ enabled: false, element: 'pixel', _updatedAt: 2800 }, stateFile);
    assert.equal(skinAfterMem.status, 'saved', 'Model memory update must not bump skin _updatedAt and block valid skin edits');
    const finalDisk = daemon.loadDiskState(stateFile);
    assert.equal(finalDisk.element, 'pixel');
    assert.equal(finalDisk.modelEffortMemory['model a'], 'High');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Reliability #4: Write & rename failures return honest io_error without corrupting existing state or reporting ok:true', async () => {
  assert.equal(typeof daemon.saveModelEffortMemoryToDiskDetailed, 'function');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-rel4-'));
  const stateFile = path.join(tmpDir, 'state.json');
  try {
    daemon.saveModelEffortMemoryToDiskDetailed({ abc: 'High' }, stateFile, { updatedAt: 1000 });

    // Unchanged write returns ok:true, status:'unchanged'
    const sameRes = daemon.saveModelEffortMemoryToDiskDetailed({ abc: 'High' }, stateFile, { updatedAt: 1100 });
    assert.equal(sameRes.ok, true);
    assert.equal(sameRes.status, 'unchanged');

    // Simulated writeFileSync failure
    const failingWriteIo = {
      ...fs,
      writeFileSync() { throw new Error('EACCES: write denied'); },
    };
    const writeErr = daemon.saveModelEffortMemoryToDiskDetailed({ abc: 'Low' }, stateFile, { updatedAt: 1200, io: failingWriteIo });
    assert.equal(writeErr.ok, false, 'Write failure must report ok=false');
    assert.equal(writeErr.status, 'io_error');
    assert.equal(daemon.loadDiskState(stateFile).modelEffortMemory.abc, 'High', 'Original file must remain readable and unchanged');

    // Simulated renameSync failure
    const failingRenameIo = {
      ...fs,
      renameSync() { throw new Error('EPERM: rename denied'); },
    };
    const renameErr = daemon.saveModelEffortMemoryToDiskDetailed({ abc: 'Low' }, stateFile, { updatedAt: 1300, io: failingRenameIo });
    assert.equal(renameErr.ok, false, 'Rename failure must report ok=false');
    assert.equal(renameErr.status, 'io_error');
    assert.equal(daemon.loadDiskState(stateFile).modelEffortMemory.abc, 'High', 'Original file must remain intact after rename failure');

    // Ensure no orphan .tmp files left behind after failed rename
    const leftovers = fs.readdirSync(tmpDir).filter((f) => f.includes('.tmp.'));
    assert.equal(leftovers.length, 0, `No orphan tmp files allowed after failed rename, found: ${leftovers.join(', ')}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Reliability #5: Node.js >=22.4.0 contract & explicit WebSocket availability guard', () => {
  assert.equal(typeof daemon.assertWebSocketSupport, 'function', 'assertWebSocketSupport must be exported');
  assert.throws(
    () => daemon.assertWebSocketSupport(null, '20.11.0'),
    /WebSocket.*20\.11\.0.*22\.4/i,
    'Missing WebSocket must throw clear error mentioning current Node version and 22.4+ requirement',
  );
  assert.doesNotThrow(() => daemon.assertWebSocketSupport(globalThis.WebSocket, process.versions.node));

  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  assert.ok(pkg.engines && /22\.4/.test(pkg.engines.node), 'package.json must declare engines.node >=22.4.0');
});

test('Daemon health verifies lock ownership without revealing the nonce', async t => {
  const bridge = await daemon.startUnifiedBridgeServer();
  t.after(() => bridge.close());
  const publicHealth = { ok: true, plugin: 'hakimi-universe' };
  for (const route of ['/health', '/healthz']) {
    const url = bridge.baseUrl + route;
    for (const headers of [{}, { 'X-Daemon-Nonce': '0'.repeat(bridge.nonce.length) }]) {
      assert.deepEqual(await (await fetch(url, { headers })).json(), publicHealth);
    }
    const verified = await fetch(url, { headers: { 'X-Daemon-Nonce': bridge.nonce } });
    assert.deepEqual(await verified.json(), { ...publicHealth, verified: true, pid: process.pid });
  }
});

test('Reliability #6: HTTP /api/model-memory preserves skin/session, reports status semantics & isolates multi-window timeouts', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-rel6-'));
  const stateFile = path.join(tmpDir, 'state.json');
  const bridge = await daemon.startUnifiedBridgeServer({ stateFile, brainDir: tmpDir });
  try {
    // Save skin + lastSession first
    const s1 = await fetch(`${bridge.baseUrl}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Universe-Token': bridge.token },
      body: JSON.stringify({
        enabled: false,
        element: 'neon',
        lastSession: { path: '/c/keep123', title: 'Session' },
        _updatedAt: 5000,
      }),
    });
    assert.equal(s1.status, 200);
    const s1Json = await s1.json();
    assert.equal(s1Json.status, 'saved');

    // HTTP model-memory update preserves skin & lastSession
    const m1 = await fetch(`${bridge.baseUrl}/api/model-memory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Universe-Token': bridge.token },
      body: JSON.stringify({ memory: { 'gemini 4 neon': 'High', carbon: 'Extra' }, _updatedAt: 6000 }),
    });
    assert.equal(m1.status, 200);
    const m1Json = await m1.json();
    assert.equal(m1Json.ok, true);
    assert.equal(m1Json.status, 'saved');
    assert.equal(m1Json.memory.carbon, 'Extra High');
    assert.equal(m1Json.timestamps.carbon, 6000);
    daemon.resetSavedStateMetaCache();
    assert.equal(daemon.loadDiskState(stateFile).modelEffortMemory.carbon, 'Extra High');
    const restored = await (await fetch(bridge.baseUrl + '/api/model-memory', {
      headers: { 'X-Universe-Token': bridge.token },
    })).json();
    assert.deepEqual(restored.memory, m1Json.memory);
    assert.deepEqual(restored.timestamps, m1Json.timestamps);

    // Duplicate same-content write returns ok:true, status:'unchanged'
    const m2 = await fetch(`${bridge.baseUrl}/api/model-memory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Universe-Token': bridge.token },
      body: JSON.stringify({ memory: { 'gemini 4 neon': 'High' }, _updatedAt: 6100 }),
    });
    assert.equal(m2.status, 200);
    const m2Json = await m2.json();
    assert.equal(m2Json.ok, true);
    assert.equal(m2Json.status, 'unchanged');

    // Invalid memory payload returns HTTP 400 + ok:false
    const mBad = await fetch(`${bridge.baseUrl}/api/model-memory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Universe-Token': bridge.token },
      body: JSON.stringify({ memory: { bad: 'NotValidEffort' } }),
    });
    assert.equal(mBad.status, 400);
    const mBadJson = await mBad.json();
    assert.equal(mBadJson.ok, false);

    // Verify skin & lastSession remained intact after HTTP model-memory writes
    const disk = daemon.loadDiskState(stateFile);
    assert.equal(disk.enabled, false);
    assert.equal(disk.element, 'neon');
    assert.equal(disk.lastSession?.path, '/c/keep123');
    assert.equal(disk.modelEffortMemory['gemini 4 neon'], 'High');

    // Multi-window timeout isolation: Window 1 hangs & times out, Window 2 still completes in same sequential loop
    class HangingSocket extends MockWebSocket {
      constructor(url) {
        super(url);
        this.emitCloseOnClose = false;
        setTimeout(() => { this.readyState = 1; this.emit('open', {}); }, 5);
      }
    }
    class FastSocket extends MockWebSocket {
      constructor(url) {
        super(url);
        this.onSend = (msg) => setTimeout(() => {
          this.emit('message', { data: JSON.stringify({ id: msg.id, result: { result: { value: 'win2-ok' } } }) });
        }, 5);
        setTimeout(() => { this.readyState = 1; this.emit('open', {}); }, 5);
      }
    }
    const outcomes = [];
    for (const [label, Ctor, timeout] of [['win1', HangingSocket, 30], ['win2', FastSocket, 300]]) {
      try {
        const val = await daemon.withCdpPage(`ws://mock/${label}`, (evalJs) => evalJs('ping'), timeout, Ctor);
        outcomes.push({ label, ok: true, val });
      } catch (err) {
        outcomes.push({ label, ok: false, error: err.message });
      }
    }
    assert.equal(outcomes[0].ok, false, 'Window 1 must fail fast on timeout');
    assert.equal(outcomes[1].ok, true, 'Window 2 must still be processed after Window 1 times out');
    assert.equal(outcomes[1].val, 'win2-ok');
  } finally {
    bridge.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Stage and tint settings survive disk reload with active and legacy palettes', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-settings-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const file = path.join(dir, 'state.json');
  for (const element of ['emerald', 'unknown']) {
    assert.equal(daemon.sanitizeDiskSettings({ element }).element, 'neon');
    assert.deepEqual(daemon.sanitizeChronicleState({ elementsSeen: [element, 'argon'] }).elementsSeen, ['argon']);
  }
  for (const element of ['carbon', 'argon']) {
    const settings = {element, heroStageMode: 'terminal'};
    daemon.saveDiskStateDetailed(settings, file);
    const loaded = daemon.loadDiskState(file);
    for (const [key, value] of Object.entries(settings)) assert.equal(loaded[key], value);
  }
  const fallback = daemon.sanitizeDiskSettings({motion: false, fullAccessTint: 'red', heroStageMode: 'full'});
  assert.equal('fullAccessTint' in fallback || 'motion' in fallback, false);
  assert.equal(fallback.heroStageMode, 'auto');
});

function temporaryState(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-memory-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'state.json');
}

test('Same-value writes advance timestamps and mixed settings merge each effort independently', t => {
  const file = temporaryState(t);
  const save = (value, updatedAt) => daemon.saveModelEffortMemoryToDiskDetailed({ neon: value }, file, { updatedAt });
  assert.equal(save('High', 100).status, 'saved');
  assert.equal(save('High', 300).status, 'unchanged');
  assert.equal(save('Low', 200).status, 'stale');
  assert.equal(daemon.loadDiskState(file)._memoryTimestamps.neon, 300);
  daemon.saveModelEffortMemoryToDiskDetailed({ carbon: 'Min', helium: 'None' }, file, { updatedAt: 250 });
  const result = daemon.saveDiskStateDetailed({ enabled: false, _updatedAt: 500,
    modelEffortMemory: { neon: 'Low', carbon: 'Mid', hydrogen: 'Ultra' },
    _memoryTimestamps: { neon: 150, carbon: 400 } }, file);
  assert.equal(result.ok, true);
  const disk = daemon.loadDiskState(file);
  assert.deepEqual(disk.modelEffortMemory, { neon: 'High', carbon: 'Medium', helium: 'Off', hydrogen: 'Max' });
  assert.deepEqual(disk._memoryTimestamps, { neon: 300, carbon: 400, helium: 250, hydrogen: 500 });
});

test('Both save paths preserve unreadable and malformed files', t => {
  const file = temporaryState(t);
  for (const [text, io] of [
    ['{"enabled":false}', { ...fs, readFileSync() { throw new Error('EACCES'); } }],
    ['{"enabled":', fs],
  ]) {
    fs.writeFileSync(file, text);
    for (const save of [
      () => daemon.saveDiskStateDetailed({ enabled: true }, file, io),
      () => daemon.saveModelEffortMemoryToDiskDetailed({ neon: 'High' }, file, { io }),
    ]) {
      const result = save();
      assert.equal(result.status, 'io_error');
      assert.equal(result.ok, false);
      assert.ok(result.error);
      assert.equal(fs.readFileSync(file, 'utf8'), text);
    }
  }
});

test('Memory cap is applied after merge, sorting timestamps before insertion order', t => {
  const file = temporaryState(t);
  const keys = Array.from({ length: 64 }, (_, i) => 'model' + i);
  daemon.saveDiskStateDetailed({
    modelEffortMemory: Object.fromEntries(keys.map(k => [k, 'High'])),
    _memoryTimestamps: Object.fromEntries(keys.map((k, i) => [k, 64 - i])),
    _updatedAt: 100,
  }, file);
  daemon.saveModelEffortMemoryToDiskDetailed({ newest: 'Low' }, file, { updatedAt: 101 });
  const disk = daemon.loadDiskState(file);
  const expected = [...keys.slice(0, 63), 'newest'].sort();
  assert.deepEqual(Object.keys(disk.modelEffortMemory).sort(), expected);
  assert.deepEqual(Object.keys(disk._memoryTimestamps).sort(), expected);
});

test('Injection invalidates stale markers, cleans partial stamps and retries until a fresh runtime is ready', () => {
  const keys = ['__AGY_ORBITAL_STANDALONE__', '__AGY_ORBITAL_BUNDLE_HASH__', '__AGY_ORBITAL_JS_HASH__',
    '__HAKIMI_UNIVERSE_JS_HASH__', '__HAKIMI_UNIVERSE_VERSION__'];
  const window = { __AGY_ORBITAL__: { repairSidebarEntry() {} } };
  for (const k of keys) window[k] = 'old';
  const ctx = vm.createContext({ window, document: {
    body: {}, head: { appendChild() {} }, getElementById() {}, querySelectorAll: () => [],
    createElement: () => ({ getAttribute() {}, setAttribute() {} }),
  }, check() { for (const k of keys) assert.equal(window[k], undefined); } });
  const inject = js => vm.runInContext(buildInjectionExpression({
    js: 'check();' + js, version: 'next', hash: 'all', jsHash: 'js',
  }, null, null), ctx);
  assert.throws(() => inject('window.__HAKIMI_UNIVERSE_VERSION__ = "next"; throw Error("broken")'), /broken/);
  ctx.check();
  assert.throws(() => inject(''), /not ready/);
  assert.throws(() => inject('window.__AGY_ORBITAL__ = {}'), /not ready/);
  assert.throws(() => inject('window.__AGY_ORBITAL__ = { repairSidebarEntry() {} }'), /not ready/);
  ctx.check();
  assert.throws(() => inject('window.__AGY_ORBITAL__ = { repairSidebarEntry() {}, status() { return { stageMounted: false }; } }; window.__AGY_ORBITAL_INTERNAL__ = { activateStandalone() { return false; } };'), /failed to mount/);
  ctx.check();
  assert.equal(vm.runInContext(PROBE_EXPRESSION, ctx).runtimeReady, false);
  assert.equal(vm.runInContext(PROBE_EXPRESSION, ctx).version, null);
  assert.equal(inject('window.__AGY_ORBITAL__ = { repairSidebarEntry() {}, status() { return { stageMounted: true }; } }; window.__AGY_ORBITAL_INTERNAL__ = { activateStandalone() { return true; } };').injected, true);
  assert.equal(vm.runInContext(PROBE_EXPRESSION, ctx).runtimeReady, true);
  assert.deepEqual(keys.map(k => window[k]), [true, 'all', 'js', 'js', 'next']);
});

test('Exclusive PID creation, fail-closed errors, stale takeover and nonce-bound release', async t => {
  const dir = path.dirname(temporaryState(t));
  const file = path.join(dir, 'daemon.pid');
  const take = () => daemon.acquirePidLock(null, dir);
  const locks = await Promise.all([take(), take()]);
  assert.equal(locks.filter(l => l.acquired).length, 1);
  const owner = locks.find(l => l.acquired);
  daemon.releasePidLock(file, 'wrong');
  assert.equal(JSON.parse(fs.readFileSync(file)).nonce, owner.nonce);
  fs.writeFileSync(file, JSON.stringify({ pid: 2147483647, nonce: owner.nonce }));
  daemon.releasePidLock(file, owner.nonce);
  assert.ok(fs.existsSync(file));
  const replacement = await take();
  assert.equal(replacement.acquired, true);
  daemon.releasePidLock(file, replacement.nonce);
  assert.equal(fs.existsSync(file), false);
  fs.writeFileSync(file, 'not a directory');
  assert.equal((await daemon.acquirePidLock(null, file)).acquired, false);
});

test('A busy daemon can recover on the second nonce health probe', async t => {
  const dir = path.dirname(temporaryState(t));
  const pid = process.ppid;
  let calls = 0;
  const server = http.createServer((req, res) => {
    if (++calls === 1) return res.writeHead(503).end();
    res.end(JSON.stringify({ pid, ok: true, plugin: 'hakimi-universe', verified: req.headers['x-daemon-nonce'] === 'test' }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  fs.writeFileSync(path.join(dir, 'daemon.pid'), JSON.stringify({ pid, port: server.address().port, nonce: 'test' }));
  assert.equal((await daemon.acquirePidLock(null, dir)).acquired, false);
  assert.equal(calls, 2);
});

test('Unchanged skin ceiling survives memory writes and restart, binding and HTTP respect per-key clocks', async t => {
  const stateFile = temporaryState(t);
  const skin = _updatedAt => daemon.saveDiskStateDetailed({ enabled: true, _updatedAt }, stateFile);
  assert.equal(skin(100).status, 'saved');
  assert.equal(skin(300).status, 'unchanged');
  daemon.handleBindingPersistPayload({ modelEffortMemory: { neon: 'High', carbon: 'Low' },
    _updatedAt: 900, _memoryTimestamps: { ' NEON ': 400, carbon: 500 } }, stateFile);
  daemon.resetSavedStateMetaCache();
  assert.equal(skin(200).status, 'stale');
  assert.equal(daemon.loadDiskState(stateFile)._updatedAt, 300);
  const bridge = await daemon.startUnifiedBridgeServer({ stateFile });
  t.after(bridge.close);
  const res = await fetch(bridge.baseUrl + '/api/model-memory', {
    method: 'POST', headers: { 'X-Universe-Token': bridge.token },
    body: JSON.stringify({ memory: { neon: 'Low', carbon: 'High', helium: 'Min' },
      _updatedAt: 1000, _memoryTimestamps: { neon: 350, carbon: 600, helium: -1 } }),
  });
  const result = await res.json();
  assert.equal(result.memory.neon, 'High');
  assert.equal(result.memory.carbon, 'High');
  assert.deepEqual(result.timestamps, { neon: 400, carbon: 600, helium: 1000 });
});

const service = fetchImpl => ({ lsAddress: 'localhost', lsCsrf: 'test', fetchImpl });

test('Archive scans beyond five pages, stopping on exhaustion, token cycles or the safety cap', async () => {
  for (const [limit, expected, truncated] of [[7, 7, false], [Infinity, 50, true], ['repeat', 3, true]]) {
    let calls = 0;
    const result = await listArchivedConversations(service(async (_, init) => {
      assert.equal(JSON.parse(init.body).pageToken, calls ? String(calls) : undefined);
      calls++;
      const nextPageToken = calls === limit ? '' : limit === 'repeat' && calls === 3 ? '1' : String(calls);
      return Response.json({ conversations: [{ id: String(calls), annotations: { archived: true } }], nextPageToken });
    }));
    assert.equal(result.ok, true);
    assert.equal(result.pagesScanned, expected);
    assert.equal(result.truncatedReason, limit === 'repeat' ? 'repeated_token' : truncated ? 'page_limit' : undefined);
    assert.equal(result.truncated, truncated);
    assert.equal(result.conversations.length, expected);
    assert.equal(calls, expected);
  }
});

test('Archive RPCs distinguish HTTP, timeout, network and invalid JSON, and validate the restored id', async () => {
  const id = 'a'.repeat(32);
  for (const [code, request] of [
    ['http', () => new Response('', { status: 503 })],
    ['timeout', () => { throw new DOMException('expired', 'TimeoutError'); }],
    ['network', () => { throw Error('offline'); }],
    ['decode', () => new Response('{')],
  ]) {
    assert.equal((await listArchivedConversations(service(request))).code, code);
    assert.equal((await unarchiveConversation(id, service(request))).code, code);
  }
  for (const body of [{}, { conversation: { id: 'wrong' } }, { conversation: { id, annotations: { archived: true } } }]) {
    assert.equal((await unarchiveConversation(id, service(() => Response.json(body)))).ok, false);
  }
  assert.equal((await unarchiveConversation(id, service(() => Response.json({ conversation: { id } })))).ok, true);
});

test('Local paths retain literal and escaped hashes and prefer an exact line-like filename', t => {
  for (const p of ['C:\\Work\\C#\\App.cs', 'D:\\notes\\part#2.md']) assert.equal(normalizeLocalFilePath(p), p);
  const exact = temporaryState(t) + '#L7';
  fs.writeFileSync(exact, '');
  assert.equal(normalizeLocalFilePath(exact), exact);
  assert.equal(normalizeLocalFilePath(exact + '#L2-L4'), exact);
  assert.match(normalizeLocalFilePath('file:///C:/C%23/part%232.md#L7'), /C#[\\/]part#2\.md$/);
});

test('OS file actions propagate thrown, emitted and callback errors without opening a real app', async () => {
  for (const launch of [
    () => { throw Error('failed'); },
    () => { const child = new EventEmitter(); queueMicrotask(() => child.emit('error', Error('failed'))); return child; },
    (_, args, opts, done) => done(Error('failed')),
  ]) {
    for (const action of ['open', 'reveal', 'open-with']) {
      const result = await runOsFileAction(action, import.meta.filename, launch);
      assert.equal(result.ok, false);
      assert.equal(result.error, 'failed');
    }
  }
});

test('Archive pagination reports only processed pages on a mid-scan error', async () => {
  let calls = 0;
  const result = await listArchivedConversations(service(() => ++calls === 1
    ? Response.json({ nextPageToken: 'second' }) : new Response('', { status: 503 })));
  assert.equal(result.ok, false);
  assert.equal(result.pagesScanned, 1);
  assert.equal(result.truncated, true);
  assert.equal(result.truncatedReason, 'error');
});

test('Consent timestamps are independently sanitized, retained and included in state deduplication', t => {
  const file = temporaryState(t);
  const save = patch => daemon.saveDiskStateDetailed(patch, file);
  const flags = { weatherConsent: false, chronicleConsent: false };
  assert.deepEqual(daemon.sanitizeDiskSettings({ ...flags,
    _consentTimestamps: { weatherConsent: 4, chronicleConsent: '5', injected: 6 },
  })._consentTimestamps, { weatherConsent: 4 });
  for (const invalid of [NaN, Infinity, -1, 0]) {
    assert.equal(daemon.sanitizeDiskSettings({ ...flags, _consentTimestamps: { weatherConsent: invalid } })._consentTimestamps, undefined);
  }
  save({ ...flags, _updatedAt: 10, _consentTimestamps: { weatherConsent: 9, chronicleConsent: 10 } });
  save({ ...flags, _updatedAt: 11, _consentTimestamps: { chronicleConsent: 11 } });
  save({ weatherConsent: true, chronicleConsent: true, _updatedAt: 12 });
  const disk = () => daemon.loadDiskState(file);
  assert.deepEqual(disk()._consentTimestamps, { weatherConsent: 9, chronicleConsent: 11 });
  assert.equal(disk().weatherConsent, false);
  assert.equal(disk().chronicleConsent, false);
  save({ weatherConsent: true, chronicleConsent: true, _updatedAt: 13,
    _consentTimestamps: { weatherConsent: 13, chronicleConsent: 10 } });
  assert.equal(disk().weatherConsent, true);
  assert.equal(disk().chronicleConsent, false);
  // Same-millisecond tie preserves revocation (false) over grant (true)
  save({ weatherConsent: true, chronicleConsent: true, _updatedAt: 13,
    _consentTimestamps: { weatherConsent: 13, chronicleConsent: 11 } });
  assert.equal(disk().chronicleConsent, false);
});

test('Non-host localhost CDP page receives only the read-only probe', async t => {
  const sent = [];
  const ctx = vm.createContext({ window: {}, document: { title: 'Foreign app', head: {}, body: {}, querySelector() {} } });
  class Socket extends EventTarget {
    constructor() { super(); queueMicrotask(() => this.dispatchEvent(new Event('open'))); }
    close() {}
    send(raw) {
      sent.push(raw);
      const { id, params } = JSON.parse(raw);
      const value = vm.runInContext(params.expression, ctx);
      this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ id, result: { result: { value } } }) }));
    }
  }
  const original = globalThis.WebSocket;
  globalThis.WebSocket = Socket;
  t.after(() => { globalThis.WebSocket = original; });
  const result = await daemon.injectIntoTarget({ type: 'page', url: 'http://localhost:8080/', webSocketDebuggerUrl: 'ws://localhost/1' },
    {}, { token: 'sensitive-token' });
  assert.equal(result.action, 'skipped_non_host');
  assert.deepEqual(sent.map(m => JSON.parse(m).params.expression), [PROBE_EXPRESSION]);
  assert.doesNotMatch(sent.join(''), /sensitive-token/);
  assert.deepEqual(ctx.window, {});
  assert.deepEqual(ctx.document.head, {});
});

test('Failed initialization removes styles, tokens and disk settings', () => {
  const window = {}, styles = new Set();
  const document = { title: 'Antigravity', head: { appendChild(el) { styles.add(el); } },
    getElementById() {}, createElement() { return { setAttribute() {}, getAttribute() {}, remove() { styles.delete(this); } }; } };
  assert.throws(() => vm.runInNewContext(buildInjectionExpression({ js: 'throw Error("failed")' },
    { enabled: true }, { baseUrl: 'base', url: 'sync', token: 'secret' }), { window, document }), /failed/);
  assert.deepEqual(window, {});
  assert.equal(styles.size, 0);
});

test('Local actions reject remote paths and never cross conversation boundaries', async t => {
  for (const file of ['relative.txt', '//server/share', '\\\\?\\C:\\foo', 'file://server/share']) {
    assert.equal(normalizeLocalFilePath(file), '');
  }
  const dir = path.dirname(temporaryState(t)), other = path.join(dir, '12345678');
  fs.mkdirSync(other);
  const file = path.join(other, 'plan.cmd');
  fs.writeFileSync(file, '');
  assert.equal(resolveArtifactInBrain('plan', '87654321', dir), '');
  assert.equal(resolveArtifactInBrain('plan', '', dir), file);
  if (process.platform === 'win32') {
    const calls = [];
    const launch = (exe, args, opts, cb) => { calls.push([exe, args]); cb(); };
    assert.equal((await runOsFileAction('open', file, launch)).downgraded, 'reveal');
    const safe = path.join(other, 'a&b.txt');
    fs.writeFileSync(safe, '');
    await runOsFileAction('open', safe, launch);
    assert.deepEqual(calls, [['explorer.exe', ['/select,"' + file + '"']], ['explorer.exe', [safe]]]);
  }
});

test('BOM settings are readable and corrupt settings never trigger legacy migration', t => {
  const file = temporaryState(t), legacy = file + '.legacy';
  fs.writeFileSync(file, '\uFEFF{"enabled":false}');
  assert.equal(daemon.loadDiskState(file).enabled, false);
  fs.writeFileSync(file, '{');
  fs.writeFileSync(legacy, '{"enabled":true}');
  assert.equal(daemon.loadDiskState(file, legacy), null);
  assert.equal(fs.readFileSync(file, 'utf8'), '{');
});

test('Unified bridge skips WHATWG/Chromium fetch-unsafe ephemeral ports and releases rejected binds', async t => {
  for (const unsafe of [80, 1719, 2049, 5060, 6000, 6667, 6697, 10080]) {
    assert.equal(daemon.isFetchUnsafePort(unsafe), true, 'unsafe ' + unsafe);
  }
  assert.equal(daemon.isFetchUnsafePort(14567), false);
  const ports = [6000, 10080, 14567];
  const closed = [];
  const bridge = await daemon.startUnifiedBridgeServer({
    stateFile: temporaryState(t),
    createServer() {
      const assigned = ports.shift();
      return {
        on() {},
        listen(_p, _h, cb) { queueMicrotask(cb); },
        address() { return { port: assigned }; },
        close(cb) { closed.push(assigned); cb?.(); },
      };
    },
  });
  assert.equal(bridge.port, 14567);
  assert.deepEqual(closed.sort((a, b) => a - b), [6000, 10080]);
  await bridge.close();
  assert.ok(closed.includes(14567));
});
