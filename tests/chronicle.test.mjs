import { renderNumberFlow } from '../src/core/number-flow.js';
import { createOrbitalDomHarness } from './orbital-dom.mjs';
import { createOrbitalToast } from '../src/core/toast.js';
import { computeFloatingPosition } from '../src/core/floating.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { createEventBus } from '../src/core/event-bus.js';
import { createFeatureRegistry } from '../src/core/feature-registry.js';
import { createConversationState } from '../src/core/conversation-state.js';
import { createHostAdapter } from '../src/core/host-adapter.js';
import * as AGY_ORBITAL_CORE from '../src/skin-orbit/orbital-core.mjs';
import { detectAntigravityActiveDates, detectAntigravityActivityMeta, detectAntigravityFirstRunDate, sanitizeDiskSettings, saveDiskStateDetailed, loadDiskState, sanitizeChronicleState, saveChronicleState, loadChronicleState, startUnifiedBridgeServer } from '../daemon/main.mjs';
import { parseTranscript } from '../daemon/telemetry.mjs';

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-log-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const source = name => fs.readFileSync(new URL('../src/features/' + name + '.js', import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

test('Hub isolates listeners, rolls back failed mounts and stops idle observation', () => {
  let active = 0, calls = 0, attempts = 0, cleanup = 0, observer;
  class MutationObserver {
    constructor(fn) { observer = fn; }
    observe() { active++; }
    disconnect() { active--; }
  }
  const window = { setTimeout: () => 7, clearTimeout: id => assert.equal(id, 7) };
  vm.runInNewContext(source('shared'), {
    createOrbitalToast, window, MutationObserver, document: { body: {}, getElementById() {} },
    createEventBus, createFeatureRegistry, createConversationState, createHostAdapter,
    AGY_ORBITAL_CORE, AGY_ORBITAL_COPY: {}, HU_MODULE_STYLES: {},
  });
  const hub = window.__HAKIMI_UNIVERSE_HUB__, api = window.__HAKIMI_UNIVERSE_FEATURES__;
  assert.equal(hub.getSettings().featChronicle, true);
  const off = hub.on('e', () => { throw Error('isolated'); });
  const inc = () => calls++;
  hub.on('e', inc);
  hub.emit('e');
  off();
  hub.off('e', inc);
  hub.emit('e');
  assert.equal(calls, 1);
  hub.on('e', inc);
  hub.registerModule('static', { key: 's', mount() {}, unmount() {} });
  hub.registerModule('watch', { key: 'w', mount() { if (!attempts++) throw Error('fail'); },
    unmount() { cleanup++; }, onDomMutation() {} });
  api.sync();
  assert.equal(api.status().modules.watch.active, false);
  assert.equal(cleanup, 1);
  assert.equal(active, 0);
  api.sync();
  assert.equal(active, 1);
  observer([{ target: {} }]);
  api.sync({ w: false });
  assert.equal(active, 0);
  api.teardown();
  hub.emit('e');
  assert.equal(calls, 1);
  assert.equal(api.status().errorCount, 2);
});

test('Chronicle whitelist bounds dates, projects, names and badges', () => {
  const dates = Array.from({ length: 410 }, (_, i) => new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10));
  const projects = Object.fromEntries(Array.from({ length: 70 }, (_,i) => ['ws_' + String(i).padStart(8,'0'),
    { alias: '白昼海', labelHint: i ? 'a'.repeat(60) : 'C:/private/test', code: 'private', title: 'private' }]));
  const s = sanitizeChronicleState({ projects: { bad: {}, ...projects }, text: 'private', version: 99,
    firstSeenDate: '2025-02-29', activeDates: [...dates.reverse(), dates[0], 'no'],
    elementsSeen: ['pixel','pixel','other'], achievements: { bad: {}, minimalist: { unlockedAt: 42, code: 'private' } } });
  assert.equal(s.version, 1);
  assert.equal(s.firstSeenDate, '');
  assert.deepEqual(s.activeDates, dates.reverse().slice(-400));
  assert.equal(Object.keys(s.projects).length, 64);
  assert.doesNotMatch(JSON.stringify(s), /labelHint/);
  assert.deepEqual(s.elementsSeen, ['pixel']);
  assert.deepEqual(s.achievements, { minimalist: { unlockedAt: 42 } });
  assert.doesNotMatch(JSON.stringify(s), /private|bad/);
});

test('Atomic log save keeps original and removes failed temporary writes', t => {
  const dir = temp(t), file = path.join(dir, 'chronicle.json');
  assert.ok(saveChronicleState({ interactionsCount: 4 }, file).ok);
  for (const key of ['renameSync','writeFileSync']) {
    const io = { ...fs, [key]() { throw Error('disk'); } };
    assert.deepEqual(saveChronicleState({}, file, io), { ok: false, status: 'io_error' });
    assert.deepEqual(fs.readdirSync(dir), ['chronicle.json']);
    assert.equal(loadChronicleState(file).state.interactionsCount, 4);
  }
});

const localNoon = (year, month, day) => new Date(year, month - 1, day, 12).getTime();

test('First run uses earliest local creation date across platform profiles without reading content', t => {
  const readFileSync = t.mock.fn();
  for (const [platform, base] of [
    ['win32', 'roaming'], ['darwin', path.join('home', 'Library', 'Application Support')], ['linux', 'xdg'],
  ]) {
    const profile = path.join(base, 'Antigravity');
    const files = new Map([
      [path.join('home', '.gemini', 'antigravity'), localNoon(2025, 3, 1)],
      [path.join(profile, 'Local State'), localNoon(2025, 2, 1)],
      [path.join(profile, 'Preferences'), new Date(2025, 0, 2, 0, 15).getTime()],
    ]);
    const io = { readFileSync, statSync(file) {
      if (!files.has(file)) throw Error('missing');
      return { birthtimeMs: files.get(file), mtimeMs: localNoon(2024, 5, 1) };
    } };
    assert.equal(detectAntigravityFirstRunDate({ io, platform, homeDir: 'home', appData: 'roaming',
      xdgConfigHome: 'xdg', nowMs: localNoon(2026, 1, 1) }), '2025-01-02');
  }
  assert.equal(readFileSync.mock.callCount(), 0);
});

test('Linux falls back to modification dates and checks at most 500 direct brain entries', t => {
  const brain = path.join('home', '.gemini', 'antigravity', 'brain');
  const io = {
    readFileSync: t.mock.fn(),
    readdirSync: t.mock.fn(() => Array.from({ length: 501 }, (_, i) => String(i))),
    statSync: t.mock.fn(file => ({
      isDirectory: () => path.basename(file) !== '0', birthtimeMs: 0,
      mtimeMs: localNoon(2025, 1, file === brain ? 10 : ['0','500'].includes(path.basename(file)) ? 1 : 2),
    })),
  };
  assert.equal(detectAntigravityFirstRunDate({ io, platform: 'linux', homeDir: 'home',
    candidates: [brain], nowMs: localNoon(2026, 1, 1) }), '2025-01-02');
  assert.equal(io.statSync.mock.callCount(), 501);
  assert.equal(io.readdirSync.mock.callCount(), 1);
  assert.equal(io.readFileSync.mock.callCount(), 0);
});

test('First run ignores invalid, pre-2024, future and missing timestamps', t => {
  const nowMs = localNoon(2026, 1, 1);
  const times = [NaN, Infinity, Date.UTC(2024, 0, 1) - 1, nowMs + 86400001];
  const io = { readFileSync: t.mock.fn(), statSync(file) {
    if (file === 'missing') throw Error('missing');
    return { birthtimeMs: times[file], mtimeMs: times[file] };
  } };
  for (const candidates of [[], ['missing'], Object.keys(times)]) {
    assert.equal(detectAntigravityFirstRunDate({ io, candidates, nowMs }), '');
  }
  assert.equal(io.readFileSync.mock.callCount(), 0);
});

test('Bridge keeps host first run read-only across pause and reset', async t => {
  const dir = temp(t), hostFirstRunDate = '2025-01-02';
  fs.writeFileSync(path.join(dir, 'state.json'), '{"chronicleConsent":true}');
  const bridge = await startUnifiedBridgeServer({ stateFile: path.join(dir, 'state.json'), hostFirstRunDate });
  t.after(() => bridge.close());
  const headers = { Authorization: 'Bearer ' + bridge.token, Origin: 'http://localhost' };
  for (const method of ['GET', 'POST', 'GET', 'DELETE', 'GET']) {
    const body = method === 'POST' ? JSON.stringify({ paused: true, hostFirstRunDate: '2024-02-01' }) : undefined;
    const data = await (await fetch(bridge.baseUrl + '/api/chronicle', { method, headers, body })).json();
    assert.ok(data.ok);
    assert.equal(data.hostFirstRunDate, method === 'DELETE' ? undefined : hostFirstRunDate);
    assert.equal('hostFirstRunDate' in data.state, false);
    if (method !== 'GET') {
      assert.equal(data.state.paused, method === 'POST');
      assert.doesNotMatch(fs.readFileSync(path.join(dir, 'chronicle.json'), 'utf8'), /hostFirstRunDate/);
    }
  }
});

test('Bridge authenticates every method, freezes paused counters and clears independently', async t => {
  const stateFile = path.join(temp(t), 'state.json');
  fs.writeFileSync(stateFile, '{"enabled":true,"chronicleConsent":true}');
  const bridge = await startUnifiedBridgeServer({ stateFile, hostFirstRunDate: '' });
  t.after(() => bridge.close());
  const url = bridge.baseUrl + '/api/chronicle';
  const headers = { Authorization: 'Bearer ' + bridge.token, Origin: 'http://localhost:1234' };
  const post = async data => (await fetch(url, { method: 'POST', headers, body: JSON.stringify(data) })).json();
  for (const method of ['GET','POST','DELETE']) {
    assert.equal((await fetch(url, { method, headers: { Origin: headers.Origin } })).status, 403);
    assert.equal((await fetch(url, { method, headers: { Authorization: headers.Authorization } })).status, 403);
    const res = await fetch(url, { method, headers: { ...headers, Origin: 'https://example.org' } });
    assert.equal(res.status, 403);
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  }
  const pre = await fetch(url, { method:'OPTIONS', headers: { Origin: headers.Origin } });
  assert.equal(pre.headers.get('access-control-allow-origin'), headers.Origin);
  const saved = await post({ interactionsCount: 3, paused: false });
  assert.ok((await post({ paused: true })).state.paused);
  for (const paused of [true, false]) {
    assert.equal((await post({ paused, interactionsCount: 10 })).state.interactionsCount, 3);
  }
  assert.equal((await post({ paused: false })).state.paused, false);
  assert.ok((await fetch(url, { method:'DELETE', headers })).ok);
  assert.equal((await fetch(url, { method:'POST', headers: { ...headers, 'If-Match': saved.revision },
    body: JSON.stringify(saved.state) })).status, 409);
  assert.deepEqual((await (await fetch(url, { headers })).json()).state, sanitizeChronicleState({ consentEpoch: 1 }));
  assert.equal(fs.readFileSync(stateFile,'utf8'), '{"enabled":true,"chronicleConsent":true}');
});

test('Transcript appends from byte offset, buffers split UTF-8 and resets on truncate or replacement', t => {
  const dir = temp(t), id = 'a'.repeat(32), file = path.join(dir,id,'.system_generated','logs','transcript.jsonl');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const read = () => parseTranscript(id, dir);
  const buf = Buffer.from('{"type":"USER_INPUT"}\n{"type":"PLANNER_RESPONSE","input_tokens":10,"model":"星"}');
  fs.writeFileSync(file, buf.subarray(0,-3));
  assert.equal(read().rounds, 1);
  fs.appendFileSync(file, buf.subarray(-3));
  const spy = t.mock.method(fs,'readSync');
  assert.equal(read().model, '星');
  assert.ok(spy.mock.calls.some(call => call.arguments[4] === buf.length - 3 && call.arguments[3] === 3));
  fs.appendFileSync(file, '\n{"type":"CHECKPOINT"}\n');
  assert.equal(read().inputTokens, 10);
  assert.equal(read().compactions, 1);
  const row = n => JSON.stringify({ type: 'PLANNER_RESPONSE', input_tokens: n }) + '\n';
  const padding = ' '.repeat(600) + '\n';
  fs.writeFileSync(file, row(1) + padding + row(2));
  assert.equal(read().inputTokens, 3);
  fs.writeFileSync(file, row(4) + padding + row(2) + row(3));
  assert.equal(read().inputTokens, 9);
  fs.writeFileSync(file, row(4) + padding + row(8) + row(3) + row(5));
  assert.equal(read().inputTokens, 20);
  fs.writeFileSync(file,'{"type":"USER_INPUT"}');
  assert.equal(read().compactions, 0);
  fs.renameSync(file, file+'.old');
  fs.writeFileSync(file,'{"type":"CHECKPOINT"}\n{"type":"CHECKPOINT"}');
  assert.equal(read().compactions, 2);
  assert.equal(read().rounds, 0);
});

function harness() {
  const modules = {}, events = new Map(), timers = new Map();
  let now = Date.UTC(2026, 5, 1, 12);
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const hub = {
    registerModule(name, mod) { modules[name] = mod; },
    on(name, fn) { events.set(name, fn); return () => events.delete(name); },
    emit(name, data) { events.get(name)?.(data); },
    getSettings: () => ({ chronicleConsent: true }),
    getApiBase: () => 'http://localhost', getApiToken: () => 'secret',
  };
  const document = { getElementById() {}, querySelector() {}, querySelectorAll: () => [{ textContent: 'Project' }],
    addEventListener() {}, removeEventListener() {} };
  const window = { __HAKIMI_UNIVERSE_HUB__: hub, addEventListener() {}, removeEventListener() {},
    setTimeout(fn, ms) { timers.set(ms, fn); return ms; }, clearTimeout(ms) { timers.delete(ms); } };
  hub.host = createHostAdapter({ win: window, doc: document, bus: hub });
  return { modules, hub, timers, events, window, document, Date: Clock, AbortSignal, AbortController,
    advance(ms) { now += ms; } };
}

test('Monthly report and card share the earliest valid departure and inclusive local days', async () => {
  for (const [hostFirstRunDate, firstSeenDate, expected] of [
    ['2026-05-30', '2026-06-01', '2026-05-30 · 已相伴 3 天'],
    [undefined, '2026-05-31', '2026-05-31 · 已相伴 2 天'],
    ['2026-02-30', '2026-06-01', '2026-06-01 · 已相伴 1 天'],
    ['2026-06-01', '2026-05-31', '2026-05-31 · 已相伴 2 天'],
    ['2026-06-02', '', '2026-06-02'],
  ]) {
    const h = harness(), calls = [], handlers = {};
    h.advance(localNoon(2026, 6, 1) - h.Date.now());
    const state = sanitizeChronicleState({ paused: true, firstSeenDate });
    h.fetch = async () => ({ json: async () => ({ ok: true, state, hostFirstRunDate }) });
    h.hub.escHtml = String;
    h.hub.getSettings = () => ({ chronicleConsent: true });
    h.getComputedStyle = () => ({ getPropertyValue: () => '' });
    const canvas = { getContext: () => ({
      fillRect() {}, strokeRect() {}, beginPath() {}, ellipse() {}, stroke() {}, arc() {}, fill() {},
      fillText(...args) { calls.push(args); },
    }) };
    const dialog = {
      classList: { add() {} }, setAttribute() {}, showModal() {}, remove() {},
      addEventListener(name, fn) { handlers[name] = fn; }, querySelector: () => canvas,
    };
    h.document.body = { appendChild() {} };
    h.document.createElement = () => dialog;
    vm.runInNewContext(source('chronicle'), h);
    h.modules.chronicle.mount();
    await tick();
    h.hub.emit('chronicle:open');
    const note = '第一次出航是 ' + expected;
    assert.ok(dialog.innerHTML.includes('<span>哈基米手记</span><b>' + note + '</b>'));
    handlers.click({ target: { closest: () => ({ dataset: { act: 'preview' } }) } });
    assert.deepEqual([canvas.width, canvas.height], [720, 420]);
    const row = calls.find(([text]) => text === note);
    assert.ok(row && row[3] >= 300 && row[1] + row[3] <= 470);
    h.modules.chronicle.unmount();
  }
});

test('Chronicle preserves the original six silent badges, deduplicates days and throttles interaction', async () => {
  const h = harness();
  let s = sanitizeChronicleState();
  h.fetch = async (_, opts) => {
    assert.equal(opts.headers.Authorization, 'Bearer secret');
    if (opts.body) s = JSON.parse(opts.body);
    return { json: async () => ({ ok: true, state: structuredClone(s) }) };
  };
  vm.runInNewContext(source('chronicle'), h);
  const m = h.modules.chronicle;
  const fire = (name, element) => h.hub.emit('chronicle:' + name, { element });
  const flush = async () => { await h.timers.get(1600)(); await tick(); };
  m.mount();
  await tick();
  m.onDomMutation();
  await flush();
  assert.deepEqual(s.achievements, {});
  const id = Object.keys(s.projects)[0];
  assert.match(id, /^ws_[0-9a-f]{8}$/);
  assert.equal(s.projects[id].activeDays, 1);
  fire('hero-visible');
  for (const el of ['neon','carbon','carbon','bad','helium','helium','hydrogen']) fire('element-change',el);
  fire('interaction');
  h.advance(799);
  fire('interaction');
  h.advance(1);
  fire('interaction');
  await flush();
  assert.equal(s.interactionsCount, 2);
  assert.deepEqual(Object.keys(s.achievements), ['first_ignition']);
  h.advance(13 * 86400000);
  m.onDomMutation();
  fire('element-change','pixel');
  fire('compaction');
  await flush();
  assert.equal(s.projects[id].revivedCount, 0);
  assert.deepEqual(s.elementsSeen, ['neon', 'carbon', 'helium', 'hydrogen', 'pixel']);
  assert.ok(s.achievements.element_collector);
  assert.equal(s.compactionsSeen, 1);
  h.advance(14 * 86400000);
  m.onDomMutation();
  for (let i = 0; i < 8; i++) { fire('interaction'); h.advance(800); }
  await flush();
  assert.equal(s.projects[id].revivedCount, 1);
  assert.equal(s.interactionsCount, 10);
  assert.deepEqual(Object.keys(s.achievements).sort(), ['big_bang','element_collector','first_ignition','fourth_wall','lost_civilization','minimalist']);
  m.unmount();
  assert.equal(h.events.size + h.timers.size, 0);
});

test('Historical argon survives reload but cannot substitute for an active spectrum', async () => {
  const h = harness();
  let state = sanitizeChronicleState({ elementsSeen: ['argon', 'neon', 'carbon'] });
  h.fetch = async (_, opts) => {
    if (opts.body) state = sanitizeChronicleState(JSON.parse(opts.body));
    return { json: async () => ({ ok: true, state: structuredClone(state) }) };
  };
  vm.runInNewContext(source('chronicle'), h);
  h.modules.chronicle.mount();
  await tick();
  for (const element of ['helium', 'pixel', 'hydrogen']) {
    h.hub.emit('chronicle:element-change', { element });
    h.timers.get(1600)();
    await tick();
    assert.ok(state.elementsSeen.includes('argon'));
    assert.ok(state.elementsSeen.includes('helium'));
    assert.equal(Boolean(state.achievements.element_collector), element === 'hydrogen');
  }
  h.modules.chronicle.unmount();
});

test('Stats emits only on same-session increases and recovers after timeout', async () => {
  const h = harness(), seen = [];
  let id = 'a', count = 3, poll;
  h.document.querySelectorAll = () => [];
  h.history = {};
  h.window.setInterval = fn => { poll = fn; return 1; };
  h.window.clearInterval = () => {};
  h.hub.getConvId = () => id;
  h.hub.setConvStats = createConversationState({
    bus: h.hub, core: AGY_ORBITAL_CORE, getConvId: h.hub.getConvId,
  }).setTelemetry;
  h.hub.on('chronicle:compaction', e => seen.push([e.convId, e.compactions]));
  h.fetch = async (_, { signal }) => count < 0 ? new Promise((_, reject) => signal.addEventListener('abort', reject)) :
    { ok: true, json: async () => ({ conv: { id, compactions: count } }) };
  vm.runInNewContext(source('stats-bar'), h);
  h.modules.statsBar.mount();
  await tick();
  for (count of [3,2,2,4]) { poll(); await tick(); }
  id = 'b';
  count = 9;
  poll(); await tick();
  count = -1;
  poll();
  h.timers.get(6000)();
  await tick();
  count = 10;
  poll(); await tick();
  assert.deepEqual(seen, [['a',4],['b',10]]);
  h.modules.statsBar.unmount();
  assert.equal(h.timers.size, 0);
});

test('Cap chip persists physical via settings and restores 1M on a fresh origin', async t => {
  const file = path.join(temp(t), 'state.json');
  assert.equal(sanitizeDiskSettings({ statsCapMode: 'other' }).statsCapMode, 'compact');
  const start = async (settings, local = null) => {
    const h = harness();
    h.computeFloatingPosition = computeFloatingPosition;
    const { doc } = createOrbitalDomHarness();
    h.renderNumberFlow = (el, value, opts) => {
      el.ownerDocument = doc;
      renderNumberFlow(el, value, opts);
    };
    let bar, click, pop;
    const input = { parentElement: {}, getAttribute: () => 'agent-input-box',
      insertAdjacentElement(_, el) { bar = el; doc.body.appendChild(el); } };
    doc.body.appendChild(doc.createElement('div')).setAttribute('data-testid', 'agent-input-box');
    h.document.querySelectorAll = () => [input];
    h.document.body = { appendChild(node) { pop = node; } };
    h.document.createElement = () => Object.assign(doc.createElement('div'), {
      getBoundingClientRect: () => ({}), remove() { pop = null; },
      addEventListener(_, fn) { if (!bar) click = fn; } });
    h.document.getElementById = id => id === 'agy-input-stats-bar' ? bar : pop;
    h.history = {};
    h.window.localStorage = { getItem: () => local, setItem(_, val) { local = val; } };
    h.window.setInterval = () => 1;
    h.window.clearInterval = () => {};
    h.window.__AGY_ORBITAL_INTERNAL__ = { updateSettings(patch) {
      const saved = saveDiskStateDetailed({ ...settings, ...patch, _updatedAt: Date.now() }, file);
      assert.ok(saved.ok);
    } };
    h.hub.escHtml = String;
    h.hub.getSettings = () => settings;
    h.hub.getConvId = () => 'a';
    h.fetch = async () => ({ ok: true, json: async () => ({ conv: { id: 'a', contextMaxTokens: 1048576, contextTokens: 262144 } }) });
    vm.runInNewContext(source('stats-bar'), h);
    h.modules.statsBar.mount();
    await tick();
    return { bar, local: () => local, pop: () => pop,
      open: () => click({ stopPropagation() {} }),
      reset() { settings = { statsCapMode: 'compact' }; h.hub.emit('settings:changed', settings); },
      click: () => click({ stopPropagation() {}, target: { closest: () => true } }) };
  };
  const first = await start({ statsCapMode: 'compact' });
  assert.match(first.bar.innerHTML, />512K<\/button>/);
  first.click();
  const disk = loadDiskState(file);
  assert.equal(disk.statsCapMode, 'physical');
  for (const local of [null, 'compact']) {
    const reboot = await start(disk, local);
    assert.match(reboot.bar.innerHTML, />1M<\/button>/);
    assert.equal(reboot.local(), 'physical');
    reboot.open();
    assert.match(reboot.pop().innerHTML, /data-isb-cap="physical" data-active="1"/);
    assert.match(reboot.bar.textContent, /25%/);
    reboot.reset();
    assert.equal(reboot.local(), 'compact');
    assert.match(reboot.bar.innerHTML, />512K<\/button>/);
    assert.match(reboot.bar.textContent, /50%/);
    assert.match(reboot.pop().innerHTML, /data-isb-cap="compact" data-active="1"/);
  }
});

test('detectAntigravityActiveDates scans brain metadata without readFileSync and unions into monthly active days', () => {
  const dir = path.join('X:', 'mock-brain');
  const t1 = new Date(2026, 11, 2, 10, 0, 0).getTime();
  const t2 = new Date(2026, 11, 8, 15, 0, 0).getTime();
  const t3 = new Date(2026, 11, 13, 9, 0, 0).getTime();
  const mockIo = {
    readdirSync: () => ['c1', 'c2'],
    statSync: (p) => {
      if (p.endsWith('c1')) return { isDirectory: () => true, birthtimeMs: t1, mtimeMs: t1 };
      if (p.endsWith('c2')) return { isDirectory: () => true, birthtimeMs: t2, mtimeMs: t3 };
      if (p.endsWith('transcript.jsonl')) return { isDirectory: () => false, birthtimeMs: t2, mtimeMs: t3 };
      throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    },
    readFileSync: () => { throw new Error('must never read file contents'); },
  };
  const dates = detectAntigravityActiveDates({ io: mockIo, brainDir: dir, nowMs: t3 });
  assert.deepEqual(dates, ['2026-12-02', '2026-12-08', '2026-12-13']);
  const meta = detectAntigravityActivityMeta({ io: mockIo, brainDir: dir, nowMs: t3 });
  assert.equal(meta.totalConvs, 2);
  assert.equal(meta.monthConvs, 2);
  assert.match(meta.peakWindow, /^\d{2}:\d{2}–\d{2}:\d{2}$/);
  assert.equal(meta.monthLateNight, 0);
});

test('Monthly report shows streak, conversation totals, and 4-hour peak window without boring planet alias rows', async () => {
  const h = harness();
  h.advance(localNoon(2026, 12, 14) - h.Date.now());
  const state = sanitizeChronicleState({
    paused: true,
    firstSeenDate: '2026-11-17',
    activeDates: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-12', '2026-12-13', '2026-12-14'],
  });
  h.fetch = async () => ({
    json: async () => ({
      ok: true,
      state,
      hostFirstRunDate: '2026-11-17',
      hostActiveDates: state.activeDates,
      hostActivity: { totalConvs: 114, monthConvs: 73, peakWindow: '16:00–20:00', monthLateNight: 11 },
    }),
  });
  h.hub.escHtml = String;
  h.hub.getSettings = () => ({ chronicleConsent: true });
  const dialog = {
    classList: { add() {} }, setAttribute() {}, showModal() {}, remove() {},
    addEventListener() {}, querySelector: () => null,
  };
  h.document.body = { appendChild() {} };
  h.document.createElement = () => dialog;
  vm.runInNewContext(source('chronicle'), h);
  h.modules.chronicle.mount();
  await tick();
  h.hub.emit('chronicle:open');
  assert.ok(dialog.innerHTML.includes('<span>本月活跃</span><b>7 天 · 连续 3 天（最长 4 天）</b>'));
  assert.ok(dialog.innerHTML.includes('<span>本月对话</span><b>73 次（累计 114 次）</b>'));
  assert.ok(dialog.innerHTML.includes('<span>常驻时段</span><b>16:00–20:00 · 深夜 11 次</b>'));
  assert.ok(dialog.innerHTML.includes('<span>哈基米手记</span><b>第一次出航是 2026-11-17 · 已相伴 28 天</b>'));
  assert.ok(!dialog.innerHTML.includes('本月活跃星球'));
  assert.ok(!dialog.innerHTML.includes('最常回访'));
  h.modules.chronicle.unmount();
});

test('Chronicle skips steady navigation scans and refreshes on context and selection changes', async () => {
  const h = harness();
  let id = 'A', label = 'First', notify, state = sanitizeChronicleState();
  const counts = { nav: 0, headers: 0, selected: 0 };
  h.window.location = { href: '/a' };
  h.hub.getConvId = () => id;
  h.MutationObserver = class { constructor(fn) { notify = fn; } observe() {} disconnect() {} };
  h.document.querySelector = sel => {
    if (sel.includes('navigation')) counts.nav++;
    if (sel.includes('data-selected')) counts.selected++;
  };
  h.document.querySelectorAll = () => { counts.headers++; return [{ textContent: label }]; };
  h.fetch = async (_, opts) => {
    if (opts.body) {
      assert.equal(opts.headers['X-Chronicle-Epoch'], '0');
      state = JSON.parse(opts.body);
    }
    return { json: async () => ({ ok: true, state: structuredClone(state) }) };
  };
  vm.runInNewContext(source('chronicle'), h);
  const m = h.modules.chronicle;
  m.mount();
  await tick();
  for (let i = 0; i < 100; i++) m.onDomMutation();
  assert.deepEqual(counts, { nav: 1, headers: 1, selected: 1 });
  id = 'B';
  label = 'Second';
  m.onDomMutation();
  assert.equal(counts.nav, 2);
  h.advance(86400000);
  m.onDomMutation();
  assert.equal(counts.nav, 3);
  h.window.location.href = '/b';
  m.onDomMutation();
  assert.equal(counts.nav, 4);
  label = 'Third';
  const target = { matches: () => false, hasAttribute: () => true, getAttribute: () => 'true' };
  notify([{ type: 'attributes', target, attributeName: 'data-selected', oldValue: 'false' }]);
  m.onDomMutation();
  assert.equal(counts.nav, 5);
  h.timers.get(1600)();
  await tick();
  assert.deepEqual(Object.values(state.projects).map(p => p.activeDays), [1, 2, 1]);
  assert.doesNotMatch(JSON.stringify(state.projects), /labelHint|First|Second|Third/);
  m.unmount();
});

test('Chronicle badges show unlock condition once unlocked and keep riddle when locked', async () => {
  const h = harness(), handlers = {};
  const state = sanitizeChronicleState({
    achievements: {
      first_ignition: { unlockedAt: localNoon(2026, 12, 13) },
      element_collector: { unlockedAt: localNoon(2026, 12, 13) },
    },
  });
  h.fetch = async () => ({ json: async () => ({ ok: true, state, revision: 'r1' }) });
  h.hub.escHtml = String;
  h.hub.getSettings = () => ({ chronicleConsent: true });
  const dialog = {
    classList: { add() {} }, setAttribute() {}, showModal() {}, remove() {},
    addEventListener(name, fn) { handlers[name] = fn; },
  };
  h.document.body = { appendChild() {} };
  h.document.createElement = () => dialog;
  vm.runInNewContext(source('chronicle'), h);
  h.modules.chronicle.mount();
  await tick();
  h.hub.emit('chronicle:open');
  handlers.click({ target: { closest: () => ({ dataset: { act: 'badges' } }) } });
  assert.match(dialog.innerHTML, /初次点火 <span class="hc-star">✦<\/span><\/b><p class="hc-how">打开空白新建会话，点亮星轨首页<\/p><small>2026-12-13<\/small>/);
  assert.match(dialog.innerHTML, /元素收藏家 <span class="hc-star">✦<\/span><\/b><p class="hc-how">体验氖霓虹 \/ 氦辉桃 \/ 氢星白 \/ 碳金晶 \/ 像素墨纸 5 套色板<\/p><small>2026-12-13<\/small>/);
  assert.match(dialog.innerHTML, /未解锁<\/b><small>两周以后，旧港口仍留着灯。<\/small>/);
  assert.doesNotMatch(dialog.innerHTML, /间隔 14 天以上重访同一工作区星球/);
  assert.doesNotMatch(dialog.innerHTML, /05　航行月报|06　隐藏成就|显示项目短名/);
  h.modules.chronicle.unmount();
});

test('Chronicle recovers from transient bridge failure on reopen and bridge rotation without losing unsaved badges', async () => {
  const h = harness(), handlers = {};
  let apiBase = 'http://127.0.0.1:10001', apiToken = 'tok1', failNext = false;
  let serverState = sanitizeChronicleState({ elementsSeen: ['neon', 'helium', 'hydrogen', 'carbon'] });
  h.hub.getApiBase = () => apiBase;
  h.hub.getApiToken = () => apiToken;
  h.hub.escHtml = String;
  h.hub.getSettings = () => ({ chronicleConsent: true });
  h.fetch = async (url, opts) => {
    if (failNext) throw new TypeError('Failed to fetch');
    assert.equal(url, apiBase + '/api/chronicle');
    assert.equal(opts.headers.Authorization, 'Bearer ' + apiToken);
    if (opts.method === 'POST') serverState = sanitizeChronicleState(JSON.parse(opts.body));
    return { status: 200, ok: true, json: async () => ({ ok: true, state: structuredClone(serverState), revision: 'rev-1' }) };
  };
  let dialog = null;
  const makeDialog = () => ({
    classList: { add() {} }, setAttribute() {}, showModal() {}, remove() { dialog = null; },
    addEventListener(name, fn) { handlers[name] = fn; },
  });
  h.document.body = { appendChild(el) { dialog = el; } };
  h.document.createElement = () => makeDialog();
  vm.runInNewContext(source('chronicle'), h);
  h.modules.chronicle.mount();
  await tick();
  // Simulate daemon restart causing a transient save failure after unlocking element_collector.
  failNext = true;
  h.hub.emit('chronicle:element-change', { element: 'pixel' });
  await h.timers.get(1600)();
  await tick();
  h.hub.emit('chronicle:open');
  assert.match(dialog.innerHTML, /本地日志暂时不可用，请稍后重试。/);
  assert.match(dialog.innerHTML, /data-act="retry"/);
  assert.equal(Boolean(serverState.achievements.element_collector), false);
  // Daemon comes back on a new port/token; bridge:updated flushes dirty state and clears warning immediately.
  failNext = false;
  apiBase = 'http://127.0.0.1:10002';
  apiToken = 'tok2';
  h.hub.emit('bridge:updated', { baseUrl: apiBase });
  await tick();
  assert.doesNotMatch(dialog.innerHTML, /本地日志暂时不可用/);
  assert.equal(Boolean(serverState.achievements.element_collector), true);
  // Close, trigger another transient failure, then reopen modal -> open() auto-recovers.
  handlers.click({ target: { closest: () => ({ dataset: { act: 'close' } }) } });
  failNext = true;
  h.hub.emit('chronicle:compaction');
  await h.timers.get(1600)();
  await tick();
  failNext = false;
  h.hub.emit('chronicle:open');
  await tick();
  assert.doesNotMatch(dialog.innerHTML, /本地日志暂时不可用/);
  assert.equal(Boolean(serverState.achievements.big_bang), true);
  h.modules.chronicle.unmount();
  assert.equal(h.events.size + h.timers.size, 0);
});

test('Chronicle requires explicit privacy consent before scanning and deletes data on revoke', async () => {
  const h = harness(), handlers = {};
  let consent = false;
  const calls = [];
  let confirmWrite;
  const synced = new Promise(resolve => { confirmWrite = resolve; });
  let serverState = sanitizeChronicleState({ interactionsCount: 5 });
  h.hub.escHtml = String;
  h.hub.getSettings = () => ({ chronicleConsent: consent });
  h.window.__AGY_ORBITAL_INTERNAL__ = {
    flushConsent: () => synced,
    updateSettings(patch) {
      if (Object.hasOwn(patch, 'chronicleConsent')) consent = patch.chronicleConsent === true;
    },
  };
  h.fetch = async (url, opts = {}) => {
    calls.push(opts.method || 'GET');
    if (opts.method === 'DELETE') serverState = sanitizeChronicleState();
    return { status: 200, json: async () => ({ ok: true, state: structuredClone(serverState), revision: 'rev-c' }) };
  };
  const dialog = {
    classList: { add() {} }, setAttribute() {}, showModal() {}, remove() {},
    addEventListener(name, fn) { handlers[name] = fn; },
  };
  h.document.body = { appendChild() {} };
  h.document.createElement = () => dialog;
  vm.runInNewContext(source('chronicle'), h);
  h.modules.chronicle.mount();
  h.modules.chronicle.onDomMutation();
  h.hub.emit('chronicle:interaction');
  await tick();
  assert.deepEqual(calls, []);
  h.hub.emit('chronicle:open');
  assert.match(dialog.innerHTML, /隐私与本地数据知情同意/);
  assert.match(dialog.innerHTML, /class="hc-close" aria-label="关闭" title="关闭">×<\/button>/);
  assert.match(dialog.innerHTML, /data-act="consent-accept"/);
  assert.doesNotMatch(dialog.innerHTML, /航行月报/);
  handlers.click({ target: { closest: () => ({ dataset: { act: 'consent-accept' } }) } });
  await tick();
  assert.equal(consent, true);
  assert.deepEqual(calls, []);
  confirmWrite(true);
  await tick();
  assert.equal(calls[0], 'GET');
  assert.match(dialog.innerHTML, /航行月报/);
  assert.doesNotMatch(dialog.innerHTML, /05　航行月报|06　隐藏成就|显示项目短名/);
  const revokeBtn = { dataset: { act: 'revoke' }, textContent: '撤回授权' };
  handlers.click({ target: { closest: () => revokeBtn } });
  assert.equal(revokeBtn.dataset.act, 'confirm-revoke');
  handlers.click({ target: { closest: () => revokeBtn } });
  await tick();
  assert.equal(consent, false);
  assert.ok(calls.includes('DELETE'));
  assert.match(dialog.innerHTML, /隐私与本地数据知情同意/);
  h.modules.chronicle.unmount();
});

test('Offline revocation persists across remount and blocks recording until DELETE succeeds', async () => {
  const h = harness(), store = new Map(), calls = [];
  let status = 409, online = false;
  h.window.localStorage = { getItem: k => store.get(k), setItem: (k,v) => store.set(k,v), removeItem: k => store.delete(k) };
  h.hub.getApiToken = () => online ? 'secret' : '';
  h.fetch = async (_, { method }) => {
    calls.push(method);
    return { status, ok: status === 200, json: async () => ({ ok: status === 200, state: sanitizeChronicleState() }) };
  };
  vm.runInNewContext(source('chronicle'), h);
  const m = h.modules.chronicle;
  m.mount();
  h.hub.emit('chronicle:revoke');
  assert.equal(store.size, 1);
  m.unmount();
  online = true;
  m.mount();
  await tick();
  assert.equal(store.size, 1);
  h.hub.emit('chronicle:interaction');
  m.onDomMutation();
  assert.deepEqual(calls, ['DELETE']);
  status = 200;
  h.hub.emit('bridge:updated');
  await tick();
  assert.deepEqual(calls, ['DELETE', 'DELETE']);
  assert.equal(store.size, 0);
  h.hub.emit('bridge:updated');
  assert.equal(calls.length, 2);
  m.unmount();
});

test('Interaction and visibility restoration each roll over an idle local day', async () => {
  const h = harness();
  let state = sanitizeChronicleState();
  h.fetch = async (_, opts) => {
    if (opts.body) state = JSON.parse(opts.body);
    return { json: async () => ({ ok: true, state: structuredClone(state) }) };
  };
  vm.runInNewContext(source('chronicle'), h);
  h.modules.chronicle.mount();
  await tick();
  h.advance(86400000);
  h.hub.emit('chronicle:interaction');
  h.advance(86400000);
  h.hub.emit('visibility:changed');
  h.timers.get(1600)();
  await tick();
  assert.equal(state.activeDates.length, 3);
  h.modules.chronicle.unmount();
});

test('Revocation retries on independent backoff timer without bridge:updated and cleans up on unmount', async () => {
  const h = harness(), store = new Map(), calls = [];
  let status = 500, consent = true;
  h.window.localStorage = { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  h.window.__AGY_ORBITAL_INTERNAL__ = { updateSettings(patch) { if ('chronicleConsent' in patch) consent = patch.chronicleConsent; } };
  h.hub.getSettings = () => ({ chronicleConsent: consent });
  h.fetch = async (_, { method }) => {
    calls.push(method);
    return { status, ok: status === 200, json: async () => ({ ok: status === 200, state: sanitizeChronicleState() }) };
  };
  vm.runInNewContext(source('chronicle'), h);
  const m = h.modules.chronicle;
  m.mount();
  await tick();
  calls.length = 0;
  h.hub.emit('chronicle:revoke');
  await tick();
  assert.equal(consent, false);
  assert.equal(store.size, 1);
  assert.deepEqual(calls, ['DELETE']);
  assert.ok(h.timers.has(5000), 'failed DELETE must schedule independent backoff retry timer');
  // Daemon recovers on the same port/token (no bridge:updated event); timer retry completes deletion
  status = 200;
  h.timers.get(5000)();
  await tick();
  assert.deepEqual(calls, ['DELETE', 'DELETE']);
  assert.equal(store.size, 0);
  m.unmount();
  assert.equal(h.events.size + h.timers.size, 0);
});

test('Remote revocation cancels a dirty Chronicle save and discards stale queued activity', async () => {
  const h = harness(), calls = [];
  let consent = true;
  h.hub.getSettings = () => ({ chronicleConsent: consent });
  h.fetch = async (_, { method }) => {
    calls.push(method);
    return Response.json({ ok: true, state: sanitizeChronicleState(), revision: 'test' });
  };
  vm.runInNewContext(source('chronicle'), h);
  h.modules.chronicle.mount();
  await tick();
  h.hub.emit('chronicle:interaction');
  const lateSave = h.timers.get(1600);
  assert.ok(lateSave);
  consent = false;
  h.hub.emit('settings:changed', h.hub.getSettings());
  assert.equal(h.timers.size, 0);
  lateSave();
  h.hub.emit('chronicle:interaction');
  h.hub.emit('bridge:updated');
  h.modules.chronicle.unmount();
  assert.deepEqual(calls, ['GET']);
  assert.equal(h.events.size, 0);
});

test('Chronicle recognizes lost acknowledgements before If-Match, bounds IDs and clears on DELETE', async t => {
  const stateFile = path.join(temp(t), 'state.json');
  fs.writeFileSync(stateFile, '{"chronicleConsent":true}');
  const bridge = await startUnifiedBridgeServer({ stateFile, hostFirstRunDate: '' });
  t.after(() => bridge.close());
  const url = bridge.baseUrl + '/api/chronicle';
  const headers = { Authorization: 'Bearer ' + bridge.token, Origin: 'http://localhost:1234' };
  const preflight = await fetch(url, { method: 'OPTIONS', headers });
  assert.match(preflight.headers.get('Access-Control-Allow-Headers'), /X-Chronicle-Batch-Id/i);
  const initial = await (await fetch(url, { headers })).json();
  const post = (id, revision) => fetch(url, { method: 'POST',
    headers: { ...headers, 'X-Chronicle-Batch-Id': String(id), ...(revision ? { 'If-Match': revision } : {}) },
    body: JSON.stringify({ paused: false, interactionsCount: id }) });
  assert.equal((await post(1, initial.revision)).status, 200);
  for (let i = 2; i <= 16; i++) assert.equal((await post(i)).status, 200);
  const retry = await post(1, initial.revision);
  assert.equal(retry.status, 200);
  const data = await retry.json();
  assert.ok(data.ok && data.duplicate && data.revision);
  assert.equal(data.state.interactionsCount, 16);
  await post(17);
  assert.equal((await post(1, initial.revision)).status, 409);
  assert.ok((await fetch(url, { method: 'DELETE', headers })).ok);
  assert.equal((await post(17, data.revision)).status, 409);
});

test('Unconsented requests and DELETE never scan, old epochs cannot recreate a cleared log', async t => {
  const dir = temp(t), stateFile = path.join(dir, 'state.json'), file = path.join(dir, 'chronicle.json');
  const bridge = await startUnifiedBridgeServer({ stateFile, brainDir: dir });
  t.after(bridge.close);
  const scan = t.mock.method(fs, 'readdirSync');
  const call = (method, epoch = 0) => fetch(bridge.baseUrl + '/api/chronicle', {
    method, headers: { Origin: 'http://localhost', Authorization: 'Bearer ' + bridge.token, 'X-Chronicle-Epoch': String(epoch) },
    body: method === 'POST' ? '{"paused":false,"interactionsCount":8,"consentEpoch":0}' : undefined,
  });
  for (const method of ['GET', 'POST']) {
    const res = await call(method);
    assert.equal(res.status, 403);
    assert.deepEqual(await res.json(), { ok: false, error: 'consent_required' });
  }
  for (const consentEpoch of [1, 2]) {
    const cleared = await (await call('DELETE')).json();
    assert.equal(cleared.cleared, true);
    assert.equal(cleared.consentEpoch, consentEpoch);
    assert.deepEqual(JSON.parse(fs.readFileSync(file)), { consentEpoch });
    assert.doesNotMatch(JSON.stringify(cleared), /hostFirstRunDate|hostActiveDates|hostActivity/);
  }
  assert.equal(scan.mock.callCount(), 0);
  fs.writeFileSync(stateFile, '{"chronicleConsent":true}');
  const late = await call('POST', 1);
  assert.equal(late.status, 409);
  assert.equal((await late.json()).error, 'consent_epoch_mismatch');
  assert.deepEqual(JSON.parse(fs.readFileSync(file)), { consentEpoch: 2 });
  fs.writeFileSync(file, JSON.stringify({ consentEpoch: 2, projects: { ws_abcd1234: { labelHint: 'secret' } } }));
  assert.equal((await call('GET')).status, 200);
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /labelHint|secret/);
  assert.equal((await (await call('POST', 2)).json()).state.consentEpoch, 2);
});
