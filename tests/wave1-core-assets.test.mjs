import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { getEventListeners, once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { buffer } from 'node:stream/consumers';
import { setImmediate as tick } from 'node:timers/promises';
import vm from 'node:vm';

import { FAUCET_DEFAULTS, sanitizeFaucets } from '../daemon/faucet-settings.mjs';
import {
  injectIntoTarget, loadDiskState, sanitizeDiskSettings, saveDiskStateDetailed, startUnifiedBridgeServer,
} from '../daemon/main.mjs';
import { createRpcClient } from '../daemon/rpc-client.mjs';
import { buildUniverseBundleJs, REPO_ROOT, UNIVERSE_VERSION } from '../scripts/build-and-install.mjs';
import { createEventBus } from '../src/core/event-bus.js';
import { createFeatureRegistry } from '../src/core/feature-registry.js';
import { createHostAdapter } from '../src/core/host-adapter.js';
import { createResourceLoader } from '../src/core/resource-loader.js';
import { createOrbitalDomHarness } from './orbital-dom.mjs';

const { js, packed, lazyStyles } = buildUniverseBundleJs();
const bundle = new vm.Script(js, { filename: 'universe-bundle.js' });
const origin = 'http://127.0.0.1:4000';
const assetRoot = path.join(REPO_ROOT, 'assets');
const avatarPath = 'avatars/default';

function tempState(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-wave1-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'state.json');
}

function boot(t, h, settings) {
  h.win.__AGY_ORBITAL_DISK_SETTINGS__ = settings;
  bundle.runInContext(h.ctx);
  t.after(() => h.win.__AGY_ORBITAL__.teardownStandalone());
  h.flushRafs();
  return h.win.__AGY_ORBITAL_INTERNAL__;
}

async function startBridge(t) {
  const bridge = await startUnifiedBridgeServer({ assetRoot, stateFile: tempState(t) });
  assert.ok(bridge);
  t.after(bridge.close);
  return bridge;
}

// Pass the original request target to the daemon. URL and fetch normalize dot segments.
async function requestAsset(bridge, name, headers, method = 'GET') {
  const req = http.request(bridge.baseUrl, { method, path: '/api/asset/' + name, headers });
  const response = once(req, 'response');
  req.end();
  const [res] = await response;
  return { status: res.statusCode, headers: res.headers, body: await buffer(res) };
}

test('Asset bridge rejects missing and untrusted origins even with a valid token', async t => {
  const bridge = await startBridge(t);
  for (const value of [null, 'null', 'http://localhost.invalid', 'https://127.0.0.1:65536']) {
    const headers = { 'X-Universe-Token': bridge.token };
    if (value) headers.Origin = value;
    const res = await requestAsset(bridge, avatarPath, headers);
    assert.equal(res.status, 403);
    assert.equal(res.headers['access-control-allow-origin'], undefined);
    assert.equal(JSON.parse(res.body).error, 'forbidden_origin');
  }
});

test('Asset bridge requires a valid token in a request header', async t => {
  const bridge = await startBridge(t);
  for (const headers of [{}, { 'X-Universe-Token': 'invalid' }, { 'X-Orbital-Token': 'invalid' }]) {
    const res = await requestAsset(bridge, avatarPath, { origin, ...headers });
    assert.equal(res.status, 403);
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.equal(JSON.parse(res.body).error, 'forbidden');
  }
});

test('Asset bridge rejects traversal and invalid names and returns 404 for absent files', async t => {
  const bridge = await startBridge(t);
  const headers = { origin, 'X-Universe-Token': bridge.token };
  for (const name of [
    'sprites/../avatars/default', 'avatars/..', 'avatars/%2e%2e%2fdefault', 'avatars/..\\default',
    'other/default', 'avatars/', 'avatars/default.webp', 'avatars/CON', 'avatars/nul',
    'avatars/' + 'a'.repeat(97), 'avatars/default?extra=1',
  ]) {
    const res = await requestAsset(bridge, name, headers);
    assert.equal(res.status, 400, name);
    assert.equal(JSON.parse(res.body).error, 'invalid_asset');
  }
  const missing = await requestAsset(bridge, 'avatars/missing-wave1-asset', headers);
  assert.equal(missing.status, 404);
  assert.deepEqual(JSON.parse(missing.body), { ok: false, error: 'not_found' });
});

test('Asset bridge returns the packed bytes, MIME type and no-store headers', async t => {
  const bridge = await startBridge(t);
  for (const group of ['avatars', 'sprites', 'guests', 'terminal']) {
    const { record, data } = packed.files.find(file => file.record.group === group);
    const { status, headers, body } = await requestAsset(bridge, group + '/' + record.id, {
      origin, 'X-Universe-Token': bridge.token,
    });
    assert.equal(status, 200, group);
    assert.equal(headers['access-control-allow-origin'], origin);
    assert.equal(headers['content-type'], record.mime);
    assert.equal(Number(headers['content-length']), record.bytes);
    assert.equal(headers['x-content-type-options'], 'nosniff');
    assert.equal(headers['cache-control'], 'no-store');
    assert.match(headers.vary, /Origin, X-Universe-Token, X-Orbital-Token/i);
    assert.deepEqual(body, data);
  }
});

test('Asset OPTIONS preflight allows only trusted origins and advertises both token headers', async t => {
  const bridge = await startBridge(t);
  const preflight = headers => requestAsset(bridge, avatarPath, {
    'Access-Control-Request-Method': 'GET',
    'Access-Control-Request-Headers': 'x-universe-token',
    ...headers,
  }, 'OPTIONS');
  for (const allowed of [origin, 'https://localhost:443']) {
    const res = await preflight({ origin: allowed });
    assert.equal(res.status, 204);
    assert.equal(res.headers['access-control-allow-origin'], allowed);
    assert.equal(res.headers['access-control-allow-methods'], 'GET, OPTIONS');
    assert.match(res.headers['access-control-allow-headers'], /X-Orbital-Token, X-Universe-Token/i);
    assert.equal(res.body.length, 0);
  }
  for (const headers of [{}, { origin: 'https://example.org' }]) {
    const res = await preflight(headers);
    assert.equal(res.status, 403);
    assert.equal(res.headers['access-control-allow-origin'], undefined);
  }
});

const fallbackAvatar = 'data:image/webp;base64,AA==';
const testBridge = { apiBase: 'http://localhost:4001', token: 'test-header-value' };
const imageResponse = () => new Response(new Uint8Array([1]), { headers: { 'Content-Type': 'image/webp' } });

function loaderFixture(t, overrides = {}) {
  const manifest = ['avatars/default', 'sprites/default', 'sprites/next', 'guests/default'].map(name => {
    const [group, id] = name.split('/');
    return { group, id, mime: 'image/webp', bytes: 1 };
  });
  const loader = createResourceLoader({
    manifest, fallbackAvatar, getBridge: () => testBridge, fetchImpl: imageResponse, ...overrides,
  });
  t.after(loader.clear);
  return loader;
}

test('Resource cache refreshes recency and revokes exactly the evicted and cleared URLs', async t => {
  const revoke = t.mock.fn(URL.revokeObjectURL);
  const loader = loaderFixture(t, {
    limit: 2, urlApi: { createObjectURL: URL.createObjectURL, revokeObjectURL: revoke },
  });
  const first = await loader.load('avatars', 'default');
  const second = await loader.load('sprites', 'default');
  assert.equal(await loader.load('avatars', 'default'), first);
  const third = await loader.load('sprites', 'next');
  assert.deepEqual(revoke.mock.calls.map(call => call.arguments[0]), [second]);
  assert.equal(resolveObjectURL(second), undefined);
  assert.equal(loader.peek('sprites', 'default'), undefined);
  assert.ok(resolveObjectURL(first));
  assert.ok(resolveObjectURL(third));
  loader.clear();
  loader.clear();
  assert.deepEqual(revoke.mock.calls.map(call => call.arguments[0]), [second, first, third]);
});

test('Resource loader falls back without a usable bridge and after HTTP, network or manifest errors', async t => {
  const unused = t.mock.fn();
  for (const bridge of [null, {}, { ...testBridge, token: '' }, { ...testBridge, apiBase: 'https://example.org' }]) {
    const loader = loaderFixture(t, { getBridge: () => bridge, fetchImpl: unused });
    assert.equal(await loader.load('avatars', 'default'), fallbackAvatar);
    assert.equal(await loader.load('sprites', 'default'), '');
  }
  assert.equal(unused.mock.callCount(), 0);
  for (const failure of [
    () => new Response(null, { status: 404 }),
    async () => { throw new Error('Offline'); },
    () => new Response(new Uint8Array([1]), { headers: { 'Content-Type': 'image/png' } }),
    () => new Response(new Uint8Array(2), { headers: { 'Content-Type': 'image/webp' } }),
  ]) {
    const fetchImpl = t.mock.fn(failure);
    const loader = loaderFixture(t, { fetchImpl });
    assert.equal(await loader.load('avatars', 'default'), fallbackAvatar);
    assert.equal(await loader.load('avatars', 'default'), fallbackAvatar);
    assert.equal(fetchImpl.mock.callCount(), 1, 'Failed loads should back off');
    assert.equal(loader.peek('avatars', 'default'), undefined);
    assert.equal(await loader.load('sprites', 'default'), '');
  }
});

test('Inactive stages skip loads and preloads and discard late results after deactivation', async t => {
  const fetchImpl = t.mock.fn(imageResponse);
  const loader = loaderFixture(t, { skinActive: false, fetchImpl });
  const current = { group: 'sprites', id: 'default' };
  assert.deepEqual(await loader.preload(current, { group: 'sprites', id: 'next' }), []);
  assert.equal(await loader.load('avatars', 'default'), fallbackAvatar);
  assert.equal(await loader.load('sprites', 'default'), '');
  assert.equal(fetchImpl.mock.callCount(), 0);
  loader.setSkinActive(true);
  const pending = loader.load('sprites', 'default');
  loader.setSkinActive(false);
  assert.equal(fetchImpl.mock.calls[0].arguments[1].signal.aborted, true);
  loader.setSkinActive(true);
  assert.equal(await pending, '');
  assert.equal(loader.peek('sprites', 'default'), undefined);
  assert.match(await loader.load('sprites', 'default'), /^blob:/);
});

test('Concurrent loads share one request per group and id and keep tokens out of URLs', async t => {
  const fetchImpl = t.mock.fn(imageResponse);
  const loader = loaderFixture(t, { fetchImpl });
  const [a, b, guest] = await Promise.all([
    loader.load('sprites', 'default'), loader.load('sprites', 'default'), loader.load('guests', 'default'),
  ]);
  assert.equal(a, b);
  assert.match(a, /^blob:/);
  assert.match(guest, /^blob:/);
  assert.notEqual(a, guest);
  assert.deepEqual(fetchImpl.mock.calls.map(call => call.arguments[0]), [
    testBridge.apiBase + '/api/asset/sprites/default', testBridge.apiBase + '/api/asset/guests/default',
  ]);
  for (const { arguments: [, options] } of fetchImpl.mock.calls) {
    assert.equal(options.cache, 'no-store');
    assert.equal(options.headers['X-Universe-Token'], testBridge.token);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(options.referrerPolicy, 'no-referrer');
  }
});

test('Stage recovers from an old daemon 404 on bridge refresh and decodes a real asset blob', { timeout: 5000 }, async t => {
  const bridge = await startBridge(t);
  const h = createOrbitalDomHarness();
  const created = Promise.withResolvers();
  h.win.URL = class extends URL {
    static createObjectURL(blob) {
      const url = super.createObjectURL(blob);
      created.resolve(url);
      return url;
    }
  };
  h.win.__HAKIMI_UNIVERSE_API_BASE__ = testBridge.apiBase;
  h.win.__HAKIMI_UNIVERSE_API_TOKEN__ = testBridge.token;
  h.win.fetch = t.mock.fn((url, options) => {
    if (url.startsWith(testBridge.apiBase + '/')) return new Response(null, { status: 404 });
    // Node fetch does not add the browser's Origin header.
    return fetch(url, { ...options, headers: { ...options.headers, origin } });
  });
  boot(t, h, { showHero: false, bootIntro: false, featModelPicker: false, featChronicle: false });
  await tick();
  const front = h.doc.querySelector('.orb-brand-front img');
  assert.match(front.getAttribute('src'), /^data:image\/webp;base64,/);
  assert.equal(h.win.fetch.mock.calls[0].arguments[0], testBridge.apiBase + '/api/asset/' + avatarPath);

  h.win.__HAKIMI_UNIVERSE_API_BASE__ = bridge.baseUrl;
  h.win.__HAKIMI_UNIVERSE_API_TOKEN__ = bridge.token;
  h.win.__HAKIMI_UNIVERSE_HUB__.emit('bridge:updated', { baseUrl: bridge.baseUrl });
  const url = await created.promise;
  await tick();
  assert.match(url, /^blob:/);
  assert.equal(front.getAttribute('src'), url);
  const blob = resolveObjectURL(url);
  assert.equal(blob.type, packed.avatars.default.mime);
  assert.equal(blob.size, packed.avatars.default.bytes);
  assert.equal(h.win.__AGY_ORBITAL__.status().diagErrors.length, 0);
  h.win.__AGY_ORBITAL__.setEnabled(false);
  assert.equal(resolveObjectURL(url), undefined);
});

test('Faucet cycles release owned nodes, styles, listeners and scheduled work independently of Orbit', t => {
  const { win, doc, activeTimeouts, activeIntervals, activeRafs } = createOrbitalDomHarness();
  const bus = createEventBus();
  const subscribe = bus.on;
  const on = t.mock.method(bus, 'on', (...args) => t.mock.fn(subscribe(...args)));
  const target = new EventTarget();
  const listener = t.mock.fn();
  const unmount = t.mock.fn();
  const release = t.mock.fn();
  const registry = createFeatureRegistry({ win, doc, bus, styles: { sample: '.sample { display: flex; }' } });
  const other = doc.body.appendChild(doc.createElement('div'));
  other.setAttribute('data-hu-owner', 'other');
  const signals = [];
  registry.registerModule('sample', {
    key: 'featSampleA',
    mount(ctx) {
      signals.push(ctx.signal);
      doc.body.appendChild(ctx.own(doc.createElement('button')));
      doc.body.appendChild(ctx.own(doc.createElement('aside')));
      ctx.listen(target, 'click', listener);
      ctx.on('run:started', listener);
      ctx.timeout(listener, 100);
      ctx.interval(listener, 500);
      ctx.frame(listener);
      return release;
    },
    onDomMutation() {},
    unmount,
  });
  const owned = () => doc.querySelectorAll('[data-hu-owner="sample"]');
  const timers = () => [activeTimeouts.size, activeIntervals.size, activeRafs.size];
  for (const cycle of [1, 2]) {
    registry.sync({ enabled: true, featSampleA: true });
    registry.sync({ enabled: false, featSampleA: true });
    assert.equal(signals.length, cycle);
    assert.equal(signals.at(-1).aborted, false);
    assert.equal(registry.status().modules.sample.active, true);
    assert.equal(registry.needsObserver(), true);
    assert.equal(owned().length, 3);
    assert.equal(doc.head.querySelectorAll('style[data-hu-owner="sample"]').length, 1);
    assert.deepEqual(timers(), [1, 1, 1]);
    assert.equal(getEventListeners(target, 'click').length, 1);
    target.dispatchEvent(new Event('click'));
    bus.emit('run:started');
    assert.equal(listener.mock.callCount(), 2 * cycle);

    registry.sync({ enabled: false, featSampleA: false });
    assert.ok(signals.every(signal => signal.aborted));
    assert.equal(registry.needsObserver(), false);
    assert.deepEqual(doc.querySelectorAll('[data-hu-owner]'), [other]);
    assert.deepEqual(timers(), [0, 0, 0]);
    assert.equal(getEventListeners(target, 'click').length, 0);
    assert.equal(on.mock.calls.at(-1).result.mock.callCount(), 1);
    assert.equal(unmount.mock.callCount(), cycle);
    assert.equal(release.mock.callCount(), cycle);
  }
  registry.teardown();
  assert.equal(other.isConnected, true);
  assert.equal(release.mock.callCount(), 2);
});

test('An asynchronous listener failure trips only its module until the faucet is toggled', async t => {
  const { win, doc } = createOrbitalDomHarness();
  const bus = createEventBus();
  const report = t.mock.fn();
  const registry = createFeatureRegistry({ win, doc, bus, report });
  const failure = new Error('Listener failed');
  let signal;
  registry.registerModule('sample', {
    key: 'featSampleA',
    mount(ctx) {
      signal = ctx.signal;
      doc.body.appendChild(ctx.own(doc.createElement('div')));
      ctx.on('run:started', async () => { throw failure; });
    },
  });
  registry.registerModule('nav', { key: 'featSampleB', mount() {} });
  registry.sync();
  bus.emit('run:started');
  await tick();
  assert.deepEqual(report.mock.calls.map(call => call.arguments), [['sample.run:started', failure]]);
  assert.equal(signal.aborted, true);
  assert.equal(doc.querySelectorAll('[data-hu-owner="sample"]').length, 0);
  registry.sync();
  assert.deepEqual(registry.status().modules.sample, { key: 'featSampleA', active: false, tripped: true });
  assert.equal(registry.status().modules.nav.active, true);
  registry.sync({ featSampleA: false });
  registry.sync({ featSampleA: true });
  assert.equal(signal.aborted, false);
  assert.equal(registry.status().modules.sample.active, true);
  registry.teardown();
});

test('A rejected mount cannot trip a newer activation, while a current rejection unmounts cleanly', async t => {
  const { win, doc } = createOrbitalDomHarness();
  const report = t.mock.fn();
  const registry = createFeatureRegistry({ win, doc, bus: createEventBus(), report });
  const mounts = [];
  registry.registerModule('nav', {
    key: 'featSampleB',
    mount(ctx) {
      const pending = Promise.withResolvers();
      mounts.push(pending);
      doc.body.appendChild(ctx.own(doc.createElement('nav')));
      return pending.promise;
    },
  });
  registry.sync();
  registry.sync({ featSampleB: false });
  registry.sync();
  mounts[0].reject(new Error('Old activation'));
  await tick();
  assert.equal(report.mock.callCount(), 0);
  assert.equal(registry.status().modules.nav.active, true);
  assert.equal(doc.querySelectorAll('[data-hu-owner="nav"]').length, 1);
  mounts[1].reject(new Error('Current activation'));
  await tick();
  assert.equal(report.mock.calls[0].arguments[0], 'nav.mount');
  assert.equal(registry.status().modules.nav.tripped, true);
  assert.equal(doc.querySelectorAll('[data-hu-owner="nav"]').length, 0);
  registry.teardown();
});

test('History disposal restores own descriptors and inherited methods and cancels queued routes', async t => {
  const previous = t.mock.fn(function (state) { return state; });
  const history = Object.create({ pushState: previous });
  Object.defineProperty(history, 'replaceState', { value: previous, configurable: true, writable: true });
  const descriptors = Object.getOwnPropertyDescriptors(history);
  const emit = t.mock.fn();
  const host = createHostAdapter({ win: { history }, doc: {}, bus: { emit } });
  assert.equal(history.pushState('first', '', '/a'), 'first');
  assert.equal(history.replaceState('second', '', '/b'), 'second');
  await tick();
  assert.deepEqual(emit.mock.calls.map(call => call.arguments[0]), ['route:changed', 'route:changed']);
  assert.ok(previous.mock.calls.every(call => call.this === history));
  history.pushState('queued');
  host.dispose();
  await tick();
  assert.equal(emit.mock.callCount(), 2);
  assert.deepEqual(Object.getOwnPropertyDescriptors(history), descriptors);
  assert.equal(history.pushState, previous);
});

test('History disposal leaves subsequent plugin wrappers and their delegation chains intact', async t => {
  const history = { pushState: state => state, replaceState: state => state };
  const emit = t.mock.fn();
  const host = createHostAdapter({ win: { history }, doc: {}, bus: { emit } });
  const wrappers = {};
  for (const method of ['pushState', 'replaceState']) {
    const delegate = history[method];
    wrappers[method] = function (...args) { return Reflect.apply(delegate, this, args); };
    history[method] = wrappers[method];
  }
  host.dispose();
  for (const [method, wrapper] of Object.entries(wrappers)) {
    assert.equal(history[method], wrapper);
    assert.equal(history[method]('after disposal'), 'after disposal');
  }
  await tick();
  assert.equal(emit.mock.callCount(), 0);
});

test('resolveContextMetrics preserves reported ceilings while keeping 512K/1M toggle for nominal 512K hosts', () => {
  const source = fs.readFileSync(path.join(REPO_ROOT, 'src/features/stats-bar.js'), 'utf8');
  for (const statsCapMode of ['physical', 'compact']) {
    const window = { __HAKIMI_UNIVERSE_HUB__: { getSettings: () => ({ statsCapMode }), registerModule() {} } };
    vm.runInNewContext(source.replace('const resolveContextMetrics =', 'const resolveContextMetrics = window.metrics ='), { window });
    for (const [contextMaxTokens, expectedPhysical, expectedToggle] of [
      [131072, 131072, false],
      [262144, 262144, false],
      [400000, 400000, false],
      [512000, 1048576, true],
      [524288, 1048576, true],
      [1000000, 1000000, true],
    ]) {
      const result = window.metrics({ contextMaxTokens, contextTokens: expectedPhysical / 2 });
      assert.equal(result.physicalMax, expectedPhysical);
      assert.equal(result.canToggle, expectedToggle);
      assert.equal(result.effectiveMax, statsCapMode === 'compact' && expectedToggle ? 524288 : expectedPhysical);
    }
  }
});

test('RPC coalesces outstanding calls by method and conversation and releases both settled outcomes', async t => {
  const request = t.mock.fn(async () => 'first');
  const call = createRpcClient(request);
  const read = () => call('stats', { cascadeId: 'a' });
  const pending = read();
  assert.equal(read(), pending);
  assert.equal(await pending, 'first');
  assert.equal(request.mock.callCount(), 1);
  request.mock.mockImplementationOnce(() => Promise.reject(new Error('offline')));
  const failed = read();
  assert.equal(read(), failed);
  await assert.rejects(failed, /offline/);
  assert.equal(request.mock.callCount(), 2);
  await Promise.all([read(), read(), call('stats', { conversationId: 'b' }), call('models', { cascadeId: 'a' })]);
  assert.equal(request.mock.callCount(), 5);
});

test('v1.9 settings migrate losslessly with sanitized faucet defaults and survive partial writes', t => {
  const file = tempState(t);
  const legacy = {
    enabled: false, element: 'argon', showHero: false, liquidGlass: true, statsCapMode: 'physical',
    featStatsBar: false, featMediaModalFix: false, featFileCtx: false, featCodexQuote: true,
    featChronicle: false, featModelPicker: true, chronicleConsent: false, weatherConsent: false,
    modelEffortMemory: { test: 'High' }, _memoryTimestamps: { test: 100 },
    lastSession: { path: '/c/test', title: 'Test', updatedAt: 100 }, _updatedAt: 120,
  };
  fs.writeFileSync(file, JSON.stringify(legacy));
  assert.deepEqual(sanitizeFaucets(legacy), FAUCET_DEFAULTS);
  assert.deepEqual(loadDiskState(file), { ...legacy, ...FAUCET_DEFAULTS });
  const patch = { featCommandDeck: false, dayNightEnabled: 1, commandDeckHotkey: 'invalid', _updatedAt: 130 };
  const migrated = { ...legacy, ...FAUCET_DEFAULTS, featCommandDeck: false, _updatedAt: 130 };
  assert.deepEqual(sanitizeDiskSettings({ ...legacy, ...patch }), migrated);
  assert.equal(saveDiskStateDetailed(patch, file).status, 'saved');
  assert.deepEqual(loadDiskState(file), migrated);
  assert.equal(saveDiskStateDetailed({ enabled: true, _updatedAt: 140 }, file).status, 'saved');
  assert.deepEqual(loadDiskState(file), { ...migrated, enabled: true, _updatedAt: 140 });
});

function artworkHost(t, fetchAsset) {
  const h = createOrbitalDomHarness();
  let now = 100000;
  h.win.Date = class extends Date { static now() { return now; } };
  h.win.__HAKIMI_UNIVERSE_API_BASE__ = testBridge.apiBase;
  h.win.__HAKIMI_UNIVERSE_API_TOKEN__ = testBridge.token;
  h.win.fetch = url => url.includes('/api/asset/') ? fetchAsset(url) : new Response(null, { status: 404 });
  boot(t, h, { showHero: true, heroStageMode: 'persona', bootIntro: false, featChronicle: false, featModelPicker: false });
  const retries = () => [...h.activeTimeouts].filter(([, timer]) => timer.ms === 15500);
  const retry = () => {
    now += 15500;
    for (const [id, timer] of retries()) {
      h.activeTimeouts.delete(id);
      timer.fn();
    }
  };
  const hero = h.doc.getElementById('agy-orbital-hero-stage');
  return { ...h, hero, front: hero.querySelector('.orb-portrait-front img'), retry, retries,
    refresh: () => h.win.__HAKIMI_UNIVERSE_HUB__.emit('bridge:updated', testBridge) };
}

function artworkResponse(url) {
  const record = packed.manifest.find(r => url.endsWith('/' + r.group + '/' + r.id));
  return new Response(new Uint8Array(record.bytes), { headers: { 'Content-Type': record.mime } });
}

test('Hero and avatar recover once after cooldown and cancel timers on standby', async t => {
  let offline = true;
  const h = artworkHost(t, url => offline ? null : artworkResponse(url));
  await tick();
  assert.equal(h.retries().length, 2);
  offline = false;
  h.retry();
  await tick();
  assert.match(h.front.getAttribute('src'), /^blob:/);
  assert.match(h.doc.querySelector('.orb-brand-front img').getAttribute('src'), /^blob:/);
  offline = true;
  h.refresh();
  await tick();
  assert.equal(h.hero.getAttribute('data-has-sprite'), '1');
  h.retry();
  await tick();
  assert.equal(h.retries().length, 0);
  h.refresh();
  await tick();
  assert.equal(h.retries().length, 2);
  h.win.__AGY_ORBITAL__.setEnabled(false);
  assert.equal(h.retries().length, 0);
});

test('Superseded bridge loads cannot clear Hero loading or replace a newer portrait', async t => {
  let requests = [];
  const h = artworkHost(t, url => new Promise(resolve => requests.push(() => resolve(artworkResponse(url)))));
  const first = requests;
  requests = [];
  h.refresh();
  const second = requests;
  requests = [];
  h.refresh();
  first.forEach(done => done());
  await tick();
  assert.equal(h.hero.getAttribute('data-sprite-loading'), '1');
  requests.forEach(done => done());
  await tick();
  const src = h.front.getAttribute('src');
  assert.match(src, /^blob:/);
  second.forEach(done => done());
  await tick();
  assert.equal(h.front.getAttribute('src'), src);
  assert.equal(h.hero.getAttribute('data-has-sprite'), '1');
  assert.equal(h.retries().length, 0);
});
