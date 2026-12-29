import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { buildAndInstallPlugin, buildUniverseBundleJs, buildOrbitSkinCss, atomicWrite } from '../scripts/build-and-install.mjs';
import { validateRuntime } from '../scripts/shell.mjs';
import { startUnifiedBridgeServer, sanitizeDiskSettings } from '../daemon/main.mjs';
import { hostDom, event, js } from './tactile-dom.mjs';

const { chunks } = buildUniverseBundleJs();
const names = ['settings', 'diagnostics', 'boot-intro'];
const css = name => 'style[data-hu-chunk="' + name + '"]';
function sandbox(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-lazy-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
function runTimer(h, ms) {
  const timer = [...h.activeTimeouts].find(([, value]) => value.ms === ms);
  assert.ok(timer, 'missing timer ' + ms);
  h.activeTimeouts.delete(timer[0]);
  return timer[1].fn();
}

test('Initial payload excludes all three factories and sheets and saves over 100 KiB', () => {
  const { bytes } = buildAndInstallPlugin({ check: true });
  assert.ok(bytes.serializedCdp < 1372095 - 102400);
  assert.ok(bytes.skinCss + bytes.js < 212307 + 1053860 - 102400);
  const skin = buildOrbitSkinCss();
  assert.equal(Object.keys(chunks).length, 6);
  for (const name of names) {
    const body = chunks[name + '.js'];
    assert.ok(body.length > 1000);
    assert.ok(!js.includes(body.split('\n')[0]));
    new vm.Script(body);
  }
  for (const marker of ['.hu-sv-tabs', '.orb-diag-grid', 'orb-boot-grid-drift']) {
    assert.ok(!skin.includes(marker) && !js.includes(marker));
  }
  assert.match(chunks['settings.css'], /\.orb-sv-btn-sm/);
  assert.doesNotMatch(chunks['boot-intro.css'], /\.orb-sv-btn-sm/);
  for (const marker of ['orb-error-viewport-jitter', 'data-error-jitter', 'data-orb-safe-mode']) {
    assert.ok(skin.includes(marker) && !chunks['diagnostics.css'].includes(marker));
  }
});

test('Installed chunks load through the authenticated HTTP bridge once per name and teardown cleanly', async t => {
  const pluginDir = path.join(sandbox(t), 'plugin');
  buildAndInstallPlugin({ pluginDir, registerConfig: false });
  const bridge = await startUnifiedBridgeServer({ chunksDir: path.join(pluginDir, 'dist/chunks') });
  t.after(bridge.close);
  const requests = [];
  const h = hostDom(t, {}, ({ win }) => {
    delete win.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__;
    win.__HAKIMI_UNIVERSE_API_BASE__ = bridge.baseUrl;
    win.__HAKIMI_UNIVERSE_API_TOKEN__ = bridge.token;
    win.fetch = (url, opts) => {
      if (!url.includes('/api/chunk/')) return Promise.resolve(Response.json({ ok: true }));
      requests.push([url, opts]);
      // Node fetch lacks the Origin header automatically supplied by Chromium.
      return fetch(url, { ...opts, headers: { ...opts.headers, Origin: 'http://localhost:4321' } });
    };
  });
  assert.equal(requests.length, 0);
  assert.equal(h.doc.getElementById('agy-orbital-settings-view'), null);
  for (const [name, open] of [['settings', 'openSettings'], ['diagnostics', 'openDiagnostics'], ['boot-intro', 'playBootIntro']]) {
    const first = h.api[open]();
    const second = h.api[open]();
    assert.equal(await second, true, name);
    assert.ok(first === second);
    assert.equal(await first, true);
    assert.equal(h.doc.head.querySelectorAll(css(name)).length, 1);
    assert.equal(h.doc.head.querySelector(css(name)).textContent, chunks[name + '.css']);
    assert.equal(h.api[open](), true);
  }
  assert.deepEqual(requests.map(([url]) => path.basename(url)).sort(), Object.keys(chunks).sort());
  for (const [, opts] of requests) {
    assert.equal(opts.headers.Authorization, 'Bearer ' + bridge.token);
    assert.equal(opts.cache, 'no-store');
    assert.equal(opts.redirect, 'error');
    assert.ok(opts.signal instanceof AbortSignal);
  }
  h.api.teardownStandalone();
  assert.equal(h.doc.querySelectorAll('[data-hu-chunk]').length, 0);
});

test('Reject untrusted origins and abort both pending requests on teardown', async t => {
  const signals = [];
  const h = hostDom(t, {}, ({ win }) => {
    delete win.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__;
    win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'fixture';
    win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:80@invalid.test';
    win.fetch = (url, { signal }) => new Promise((resolve, reject) => {
      if (!url.includes('/api/chunk/')) return resolve(new Response(null, { status: 404 }));
      signals.push(signal);
      signal.addEventListener('abort', () => reject(signal.reason));
    });
  });
  assert.equal(h.api.openSettings(), false);
  assert.equal(signals.length, 0);
  h.win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1234';
  const pending = h.api.openSettings();
  h.api.teardownStandalone();
  assert.equal(await pending, false);
  assert.equal(signals.length, 2);
  assert.ok(signals.every(s => s.aborted));
  assert.equal(h.doc.querySelectorAll('[data-hu-chunk]').length, 0);
});

test('Cold boot and replay release their sheet after completion, skip and skin shutdown', t => {
  const h = hostDom(t, { bootIntro: true }, ({ html }) => html.removeAttribute('data-agy-motion'));
  const sheet = () => h.doc.head.querySelector(css('boot-intro'));
  assert.ok(sheet());
  runTimer(h, 4180);
  runTimer(h, 440);
  assert.equal(sheet(), null);
  assert.equal(h.api.playBootIntro(), true);
  h.doc.getElementById('agy-orbital-boot-intro').click();
  runTimer(h, 440);
  assert.equal(sheet(), null);
  h.api.playBootIntro();
  h.api.setEnabled(false);
  assert.equal(sheet(), null);
});

test('Automatic update check runs while Settings has never been fetched', async t => {
  const checks = [];
  const h = hostDom(t, { autoCheckUpdate: true }, ({ win }) => {
    win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1234';
    win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'fixture';
    win.fetch = async (url, opts) => {
      if (url.endsWith('/api/update/check')) checks.push(JSON.parse(opts.body));
      return Response.json({ ok: true });
    };
  });
  await runTimer(h, 6000);
  assert.deepEqual(checks, [{ force: false }]);
  assert.equal(h.doc.querySelector(css('settings')), null);
});

test('Chronicle retries a pending deletion on bridge recovery before Settings opens', async t => {
  const calls = [];
  const marker = 'hu-chronicle-deletion-pending';
  const h = hostDom(t, { featChronicle: false, chronicleConsent: false }, ({ win }) => {
    win.localStorage.setItem(marker, '1');
    win.fetch = async (url, opts) => {
      if (url.endsWith('/api/chronicle')) calls.push(opts.method);
      return Response.json({ ok: true });
    };
  });
  assert.equal(h.win.localStorage.getItem(marker), '1');
  h.win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1234';
  h.win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'fixture';
  h.hub.emit('bridge:updated');
  await new Promise(setImmediate);
  assert.deepEqual(calls, ['DELETE']);
  assert.equal(h.win.localStorage.getItem(marker), null);
  assert.equal(h.doc.querySelector(css('settings')), null);
});

test('PERF-01 scopes observers and reply reads to active hosts, suspends telemetry in standby', t => {
  let view, reply, samples = 0;
  const script = new vm.Script(js.replace('const collectStatusSignals = () => {',
    'const collectStatusSignals = () => { window.countSample();'));
  const h = hostDom(t, {}, ({ win, rightPane, doc }) => {
    win.countSample = () => samples++;
    win.MutationObserver.prototype.takeRecords = () => [];
    view = rightPane.appendChild(doc.createElement('main'));
    view.setAttribute('data-testid', 'conversation-view');
    reply = view.appendChild(doc.createElement('div'));
    reply.setAttribute('data-testid', 'agent-response');
    reply.setAttribute('data-streaming', 'true');
    reply.textContent = 'one';
  }, script);
  const roots = () => h.observers.filter(o => o.options?.attributeFilter?.includes('data-streaming'));
  const observer = roots().find(o => o.target === reply)?.observer;
  assert.ok(observer);
  assert.ok(roots().some(o => o.target === view));
  assert.ok(roots().some(o => o.target === h.composer));
  assert.ok(roots().every(o => o.target !== h.doc && o.target !== h.body));
  let reads = 0;
  Object.defineProperty(reply, 'textContent', { get() { reads++; return 'more'; } });
  observer.cb([{ target: reply, type: 'characterData' }]);
  h.tickIntervals();
  assert.equal(reads, 1);
  h.tickIntervals();
  assert.equal(reads, 1);
  const modal = h.body.appendChild(h.doc.createElement('div'));
  modal.setAttribute('role', 'alertdialog');
  h.tickIntervals();
  assert.ok(roots().some(o => o.target === modal));
  h.api.setEnabled(false);
  const before = samples;
  assert.ok(before > 0);
  h.tickIntervals(4);
  assert.equal(samples, before);
  assert.equal(observer.connected, false);
});

test('P2-07 same-shape main and sidebar replacements force immediate standby layout', t => {
  const h = hostDom(t, { enabled: false }, ({ body, doc }) => body.appendChild(doc.createElement('main')));
  for (const node of [h.doc.querySelector('main'), h.sidebar]) {
    const observer = h.observers.find(o => o.target === h.body && o.options?.childList && !o.options.subtree)?.observer;
    assert.ok(observer);
    const before = h.api.getDiagnostics().perf.layoutCallCount;
    node.remove();
    const next = h.body.appendChild(h.doc.createElement(node === h.sidebar ? 'div' : 'main'));
    if (node === h.sidebar) {
      next.setAttribute('role', 'navigation');
      next.className = 'bg-sidebar';
    }
    observer.cb([{ type: 'childList', target: h.body, addedNodes: [next], removedNodes: [node] }]);
    h.flushRafs();
    assert.ok(h.api.getDiagnostics().perf.layoutCallCount > before);
    assert.ok(h.observers.some(o => o.observer === observer && o.target === next));
  }
});

test('Layout reads host rectangles before the first overlay write', t => {
  const h = hostDom(t);
  const ops = [];
  const proto = h.win.Element.prototype;
  const rect = proto.getBoundingClientRect, set = proto.setAttribute;
  proto.getBoundingClientRect = function () { ops.push('read'); return rect.call(this); };
  proto.setAttribute = function (...args) { ops.push('write'); return set.apply(this, args); };
  h.win.innerWidth -= 80;
  h.html.setAttribute('data-agy-browser-hole', '1');
  ops.length = 0;
  assert.equal(h.api.relayout(), true);
  assert.ok(ops.includes('read') && ops.includes('write'));
  assert.ok(ops.lastIndexOf('read') < ops.indexOf('write'));
});

test('P2-09 Canvas schedules scenes without raster or frame cache, ASCII is opt-in', t => {
  const script = new vm.Script(js.replace('const renderVoyage = voyage(scenes);',
    'const renderVoyage = voyage(scenes); window.scene = ms => orbitalTerminalScene(ms);')
    .replace('let bases, frames, scratch;', 'let bases, frames, scratch; window.hasFrames = () => !!(bases || frames || scratch);'));
  const h = hostDom(t, { terminalRenderer: 'canvas' }, undefined, script);
  for (let ms = 0; ms < 80000; ms += 125) assert.equal(h.win.scene(ms).art, undefined);
  assert.equal(h.win.hasFrames(), false);
  h.update({ terminalRenderer: 'ascii' });
  assert.equal(h.win.scene(3000).art.glyphs.length, 870);
  assert.equal(h.win.hasFrames(), true);
  h.update({ terminalRenderer: 'canvas' });
  assert.equal(h.win.hasFrames(), false);
});

test('P2-10 F8 refresh updates keyed values without replacing cells', t => {
  const h = hostDom(t);
  h.doc.dispatchEvent(event('keydown', h.body, { key: 'F8' }));
  const cell = () => h.doc.querySelector('[data-diag-cell="perf"]');
  const first = cell(), text = first.textContent;
  h.api.relayout();
  h.tickIntervals();
  assert.ok(cell() === first);
  assert.notEqual(first.textContent, text);
});

test('P2-11 virtualized history never erases an offscreen lastSession', t => {
  const lastSession = { path: '/c/hidden123', title: 'saved', updatedAt: 1234 };
  const h = hostDom(t, { resumeLastSession: true, lastSession }, ({ win, doc, sidebar }) => {
    win.location = { pathname: '/', search: '', hash: '' };
    sidebar.appendChild(doc.createElement('a')).setAttribute('data-testid', 'conversation-row-sidebar');
  });
  for (let i = 0; i < 3; i++) runTimer(h, 400);
  assert.equal(h.api.getLastSession().path, lastSession.path);
  h.api.clearLastSession();
  assert.equal(h.api.getLastSession(), null);
});

test('RISK-06 failed writes and staged swaps preserve previous install, verify every digest', t => {
  const root = sandbox(t);
  const pluginDir = path.join(root, 'plugin');
  const { meta } = buildAndInstallPlugin({ pluginDir, registerConfig: false });
  assert.equal(validateRuntime(pluginDir), true);
  assert.deepEqual(Object.keys(meta.chunks).sort(), Object.keys(chunks).sort());
  assert.throws(() => atomicWrite(pluginDir, 'not a directory'));
  const marker = path.join(pluginDir, 'previous');
  fs.writeFileSync(marker, 'intact');
  const configPath = path.join(root, 'config.json');
  fs.writeFileSync(configPath, '{');
  assert.throws(() => buildAndInstallPlugin({ pluginDir, configPath }), SyntaxError);
  assert.equal(fs.readFileSync(marker, 'utf8'), 'intact');
  assert.ok(fs.readdirSync(root, { recursive: true }).every(file => !/\.tmp\.|\.install-/.test(file)));
  for (const [name, body] of Object.entries(chunks)) {
    const file = path.join(pluginDir, 'dist/chunks', name);
    assert.match(meta.chunks[name], /^[a-f0-9]{16}$/);
    assert.equal(fs.readFileSync(file, 'utf8'), body);
    fs.appendFileSync(file, 'corrupt');
    assert.throws(() => validateRuntime(pluginDir, false), /SHA-256/);
    fs.writeFileSync(file, body);
  }
  fs.unlinkSync(path.join(pluginDir, 'dist/chunks/settings.js'));
  assert.throws(() => validateRuntime(pluginDir), /Missing/);
});

test('Bundled Alt+O, Alt+K, deck:open, palette commits and persistent faucet', t => {
  const h = hostDom(t);
  const sheet = () => h.doc.head.querySelectorAll('style[data-hu-owner="orbital-palette"]');
  const open = () => {
    h.key('o', { altKey: true });
    const dialog = h.doc.getElementById('hu-orbital-palette');
    assert.ok(dialog);
    assert.match(dialog.textContent, /ALT \+ O/);
    assert.equal(sheet().length, 1);
    assert.ok(!h.modal());
    return dialog;
  };
  h.hot();
  assert.ok(h.modal());
  h.key('Escape');
  assert.equal(sheet().length, 0);
  for (const [index, element] of ['neon', 'helium', 'hydrogen', 'carbon', 'argon', 'pixel', 'pixel'].entries()) {
    const dialog = open();
    const row = dialog.querySelectorAll('.hu-palette-row')[index];
    h.click(row, dialog);
    assert.equal(h.api.getSettings().element, element);
    if (index >= 5) assert.equal(h.api.getSettings().pixelPolarity, index === 5 ? 'ink' : 'blueprint');
  }
  const dialog = open();
  h.click(dialog.querySelectorAll('.hu-palette-row').find(n => n.textContent.includes('打开星图指令舱')), dialog);
  assert.ok(h.modal());
  h.key('Escape');
  h.api.openSettings();
  h.doc.querySelector('[data-setting="featOrbitalPalette"]').click();
  assert.equal(sheet().length, 0);
  const saved = JSON.parse(h.win.localStorage.getItem('agy-orbital-settings:v1'));
  assert.equal(saved.featOrbitalPalette, false);
  assert.equal(sanitizeDiskSettings(saved).featOrbitalPalette, false);
});
