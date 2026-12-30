import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { buildAndInstallPlugin, buildUniverseBundleJs, buildOrbitSkinCss, atomicWrite } from '../scripts/build-and-install.mjs';
import { validateRuntime } from '../scripts/shell.mjs';
import { startUnifiedBridgeServer, sanitizeDiskSettings } from '../daemon/main.mjs';
import { compactCss } from '../scripts/styles.mjs';
import { hostDom, event, js, lazyStyles } from './tactile-dom.mjs';

const { chunks } = buildUniverseBundleJs();
const names = ['settings', 'diagnostics', 'boot-intro', 'orbital-workbench', 'orbital-feel', 'orbital-pulse'];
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

test('Initial payload excludes all six factories and sheets and saves over 100 KiB', () => {
  const { bytes } = buildAndInstallPlugin({ check: true });
  assert.ok(bytes.serializedCdp < 1372095 - 102400);
  assert.ok(bytes.skinCss + bytes.js < 212307 + 1053860 - 102400);
  const skin = buildOrbitSkinCss();
  assert.equal(Object.keys(chunks).length, 12);
  assert.equal(compactCss(' .a .b, .c { width: calc(100% - 8px); --x: ; color: red; } '), '.a .b,.c{width:calc(100% - 8px);--x: ;color:red}');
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
  assert.deepEqual(requests.map(([url]) => path.basename(url)).sort(), ['settings', 'diagnostics', 'boot-intro'].flatMap(n => [n + '.js', n + '.css']).sort());
  for (const [, opts] of requests) {
    assert.equal(opts.headers.Authorization, 'Bearer ' + bridge.token);
    assert.equal(opts.cache, 'no-store');
    assert.equal(opts.redirect, 'error');
    assert.ok(opts.signal instanceof AbortSignal);
  }
  h.api.teardownStandalone();
  assert.equal(h.doc.querySelectorAll('[data-hu-chunk]').length, 0);
});

function delayedChunks(t, auto = false) {
  const h = hostDom(t, { bootIntro: auto }, ({ win, html }) => {
    if (auto) html.removeAttribute('data-agy-motion');
    delete win.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__;
    win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1234';
    win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'fixture';
    // Fetch and response.text settle on later microtasks, after synchronous input.
    win.fetch = async url => url.includes('/api/chunk/')
      ? new Response(chunks[path.basename(url)]) : Response.json({ ok: true });
  });
  return h;
}

for (const action of ['Escape', 'route', 'sidebar', 'outside']) {
  test('Pending panels respect ' + action + ' before chunk activation', async t => {
    const h = delayedChunks(t);
    const pending = [h.api.openDiagnostics()];
    if (action !== 'outside') pending.push(h.api.openSettings());
    assert.ok(pending.every(p => typeof p.then === 'function'));
    if (action === 'Escape') h.doc.dispatchEvent(event('keydown', h.composer, { key: action }));
    if (action === 'route') {
      h.win.location.pathname = '/conversation/next';
      h.tickIntervals();
      h.flushRafs();
    }
    if (action === 'sidebar') {
      const row = h.body.appendChild(h.doc.createElement('button'));
      row.setAttribute('data-testid', 'conversation-row-sidebar');
      h.click(row);
    }
    if (action === 'outside') h.click(h.composer);
    for (const request of pending) assert.equal(await request, false);
    for (const name of ['settings', 'diagnostics']) assert.equal(h.doc.querySelector(css(name)), null);
  });
}

for (const key of [' ', 'Enter', 'Escape']) {
  test('Pending intro yields composer key ' + JSON.stringify(key), async t => {
    const h = delayedChunks(t, true);
    const pending = h.api.playBootIntro(false);
    assert.equal(typeof pending.then, 'function');
    const e = event('keydown', h.composer, { key });
    h.doc.dispatchEvent(e);
    assert.ok(!e.defaultPrevented && !e.stopped);
    assert.equal(await pending, false);
    assert.equal(h.doc.querySelector(css('boot-intro')), null);
    assert.ok(!h.win.__HU_BOOT_INTRO_DONE__);
  });
}

test('Automatic intro rechecks visibility and session before activation and allows forced preview', async t => {
  const h = delayedChunks(t, true);
  const pending = h.api.playBootIntro(false);
  h.doc.hidden = true;
  assert.equal(await pending, false);
  assert.ok(!h.win.__HU_BOOT_INTRO_DONE__);
  assert.equal(h.doc.getElementById('agy-orbital-boot-intro'), null);
  h.doc.hidden = false;
  assert.equal(h.api.playBootIntro(false), true);
  assert.equal(h.api.playBootIntro(false), false);
  assert.equal(h.api.playBootIntro(true), true);
  const e = event('keydown', h.composer, { key: 'Enter' });
  h.doc.dispatchEvent(e);
  assert.ok(e.defaultPrevented);
});

test('Volatile tool activity changes inside the same cached response', t => {
  let reply, tool, indicator;
  const script = new vm.Script(js.replace('const collectStatusSignals = () => {',
    'const collectStatusSignals = window.sample = () => {'));
  const h = hostDom(t, {}, ({ win, rightPane, doc }) => {
    win.MutationObserver.prototype.takeRecords = () => [];
    const view = rightPane.appendChild(doc.createElement('main'));
    view.setAttribute('data-testid', 'conversation-view');
    reply = view.appendChild(doc.createElement('div'));
    reply.setAttribute('data-testid', 'agent-response');
    tool = reply.appendChild(doc.createElement('div'));
    tool.setAttribute('data-testid', 'tool-group-collapsible');
    indicator = tool.appendChild(doc.createElement('span'));
    indicator.setAttribute('class', 'animate-shimmer-text');
  }, script);
  assert.equal(h.win.sample().running, true);
  const observer = h.observers.find(o => o.target === reply && o.options.characterData).observer;
  const check = (expected, type = 'attributes') => {
    observer.cb([{ target: type === 'attributes' ? indicator : tool, type,
      attributeName: type === 'attributes' ? 'class' : null }]);
    assert.equal(h.win.sample().running, expected);
  };
  indicator.removeAttribute('class');
  check(false);
  indicator.setAttribute('class', 'animate-shimmer-text');
  check(true);
  indicator.remove();
  check(false, 'childList');
  tool.appendChild(indicator);
  check(true, 'childList');
});

for (const failure of ['null', 'throw']) {
  test('Canvas context ' + failure + ' paints visible ASCII and retains the painter', t => {
    const h = hostDom(t, { heroStageMode: 'terminal', terminalRenderer: 'canvas' }, ({ win }) => {
      win.Element.prototype.getContext = () => {
        if (failure === 'throw') throw Error('unsupported');
        return null;
      };
    });
    const root = h.doc.querySelector('.orb-root-terminal');
    assert.equal(root.getAttribute('data-renderer'), 'ascii');
    const planes = root.querySelectorAll('.orb-art-plane');
    assert.ok(planes.some(p => p.firstChild?.data.trim()));
    const text = planes[0].firstChild;
    h.update({ terminalRenderer: 'ascii' });
    h.update({ terminalRenderer: 'canvas' });
    assert.equal(planes[0].firstChild, text);
    assert.ok(planes.some(p => p.firstChild?.data.trim()));
  });
}

test('Standby hides the sidebar entry on collapse or browser hole', () => {
  assert.match(lazyStyles.standby, /#agy-orbital-sidebar-entry\[data-hidden="1"\]\s*\{\s*display:\s*none\s*!important;/);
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

test('Automatic checks announce available updates before and after opening Settings', async t => {
  const checks = [];
  const h = hostDom(t, { autoCheckUpdate: true }, ({ win }) => {
    win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1234';
    win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'fixture';
    win.fetch = async (url, opts) => {
      if (url.endsWith('/api/update/check')) checks.push(JSON.parse(opts.body));
      return Response.json({ ok: true, updateAvailable: true, latestVersion: '9.9.9' });
    };
  });
  const messages = [];
  h.hub.toast = message => messages.push(message);
  await runTimer(h, 6000);
  assert.deepEqual(checks, [{ force: false }]);
  assert.deepEqual(messages, ['发现新版本 v9.9.9']);
  assert.equal(h.doc.querySelector(css('settings')), null);
  assert.equal(h.api.openSettings(), true);
  h.api.closeSettings();
  await runTimer(h, 12 * 3600 * 1000);
  assert.deepEqual(checks, [{ force: false }, { force: false }]);
  assert.deepEqual(messages, ['发现新版本 v9.9.9', '发现新版本 v9.9.9']);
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
  const h = hostDom(t, { terminalRenderer: 'canvas' }, ({ win, doc }) => {
    win.Element.prototype.ownerDocument = doc;
    win.Element.prototype.getContext = () => ({ createImageData() {} });
  }, script);
  assert.equal(h.doc.querySelector('.orb-root-terminal').getAttribute('data-renderer'), 'canvas');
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

test('Unified Command Deck (Alt+K) handles all 7 palettes including Pixel polarity, archived restore, and persistent faucet', async t => {
  const archived = [{ id: '11111111-1111-1111-1111-111111111111', title: 'Old Archive Chat', projectId: 'proj-1' }];
  const calls = [];
  const h = hostDom(t, {}, ({ win }) => {
    win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:4199';
    win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'tok-deck';
    win.fetch = async (url, opts) => {
      calls.push([url, opts?.method || 'GET']);
      if (url.endsWith('/api/archived')) return { ok: true, async json() { return { ok: true, items: archived }; } };
      if (url.endsWith('/api/archived/unarchive')) return { ok: true, async json() { return { ok: true }; } };
      return { ok: false, async json() { return { ok: false }; } };
    };
  });
  h.hot();
  assert.ok(h.modal());
  for (const [key, element, pol] of [
    ['palette-neon', 'neon', null], ['palette-helium', 'helium', null], ['palette-hydrogen', 'hydrogen', null],
    ['palette-carbon', 'carbon', null], ['palette-argon', 'argon', null],
    ['palette-pixel', 'pixel', 'ink'], ['palette-pixel-blueprint', 'pixel', 'blueprint'],
  ]) {
    if (!h.modal()) h.hot();
    h.command(key);
    assert.equal(h.api.getSettings().element, element);
    if (pol) assert.equal(h.api.getSettings().pixelPolarity, pol);
  }
  // Archived conversations lazy fetch and one-click restore inside unified Command Deck
  h.hot();
  const input = h.modal().querySelector('input');
  input.value = '归档 Old';
  h.modal().dispatchEvent(event('input', input));
  await new Promise(r => setImmediate(r));
  assert.equal(calls.filter(([u]) => u.endsWith('/api/archived')).length, 1);
  const restoreBtn = h.modal().querySelector('[data-deck="archived-11111111-1111-1111-1111-111111111111"]');
  assert.ok(restoreBtn);
  h.click(restoreBtn, h.modal());
  await new Promise(r => setImmediate(r));
  assert.equal(calls.filter(([u]) => u.endsWith('/api/archived/unarchive')).length, 1);
  assert.equal(h.modal(), null);
});

test('Failed chunks cool down independently and retry immediately on bridge rotation', async t => {
  let calls = 0;
  const h = hostDom(t, { featOrbitalPulse: true }, ({ win, body, doc }) => {
    delete win.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__;
    win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:4321';
    win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'a';
    body.appendChild(doc.createElement('span')).setAttribute('aria-label', '审批');
    win.fetch = async url => {
      if (!url.includes('/api/chunk/orbital-pulse')) return Response.json({});
      calls++;
      return win.__HAKIMI_UNIVERSE_API_TOKEN__ === 'b'
        ? new Response(chunks[path.basename(url)]) : new Response('', { status: 503 });
    };
  });
  const retry = async () => {
    for (let n = 0; n < 10; n++) h.hub.emit('bridge:updated');
    await new Promise(resolve => setImmediate(resolve));
  };
  await retry();
  let now = h.win.Date.now();
  let expected = 2;
  for (const ms of [2000, 6000, 15000, 30000, 30000]) {
    now += ms;
    h.setTime(new Date(now - 1));
    await retry();
    assert.equal(calls, expected);
    h.setTime(new Date(now));
    await retry();
    expected += 2;
    assert.equal(calls, expected);
  }
  h.win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:4322';
  await retry();
  assert.equal(calls, expected + 2);
  h.win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'b';
  await retry();
  assert.ok(h.doc.querySelector(css('orbital-pulse')));
});

for (const close of [true, false]) test('Archive restore is single-flight and respects ' + (close ? 'Escape' : 'route changes'), async t => {
  const id = '11111111-1111-1111-1111-111111111111';
  let resolve, signal, posts = 0, navigations = 0;
  const h = hostDom(t, {}, ({ win }) => {
    win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:4199';
    win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'test';
    win.history = { pushState() { navigations++; } };
    win.location.assign = () => navigations++;
    win.fetch = async (url, opts) => {
      if (url.endsWith('/unarchive')) {
        posts++;
        signal = opts.signal;
        await new Promise(r => { resolve = r; });
      }
      return Response.json({ ok: true, items: [{ id, title: 'Old' }] });
    };
  });
  h.hot();
  h.change(h.modal().querySelector('input'), '归档 Old');
  await new Promise(r => setImmediate(r));
  h.command('archived-' + id);
  h.command('archived-' + id);
  assert.equal(posts, 1);
  if (close) h.key('Escape');
  h.win.location.pathname = '/c/22222222-2222-2222-2222-222222222222';
  assert.equal(signal.aborted, close);
  resolve();
  await new Promise(r => setImmediate(r));
  assert.equal(navigations, 0);
  if (!close) h.key('Escape');
});

test('File preview duplicate sidebar-toggle does not collapse primary navigation frame', t => {
  let primaryToggle, previewToggle;
  const h = hostDom(t, {}, ({ doc, body, rightPane }) => {
    const region = rightPane.appendChild(doc.createElement('div'));
    region.setAttribute('role', 'region');
    previewToggle = region.appendChild(doc.createElement('button'));
    previewToggle.setAttribute('data-testid', 'sidebar-toggle');
    previewToggle.setAttribute('aria-expanded', 'false');
    previewToggle.getBoundingClientRect = () => ({ left: 1496, top: 52, right: 1524, bottom: 80, width: 28, height: 28 });

    primaryToggle = body.appendChild(doc.createElement('button'));
    primaryToggle.setAttribute('data-testid', 'sidebar-toggle');
    primaryToggle.setAttribute('aria-expanded', 'true');
    primaryToggle.getBoundingClientRect = () => ({ left: 58, top: 11, right: 86, bottom: 39, width: 28, height: 28 });
  });
  const leftFrame = h.doc.querySelector('#agy-orbital-frame-overlay .orb-frame-left');
  const rightFrame = h.doc.querySelector('#agy-orbital-frame-overlay .orb-frame-right');
  assert.equal(h.api.getDiagnostics().sidebarVisible, true);
  assert.notEqual(leftFrame.getAttribute('data-hidden'), '1');
  assert.ok(parseInt(rightFrame.style.left, 10) >= 240);

  primaryToggle.setAttribute('aria-expanded', 'false');
  previewToggle.setAttribute('aria-expanded', 'true');
  h.tickIntervals();
  h.flushRafs();
  assert.equal(h.api.getDiagnostics().sidebarVisible, false);
  assert.equal(leftFrame.getAttribute('data-hidden'), '1');
});

test('Stats polling refreshes once when focus and visibility both return', t => {
  let calls = 0;
  const h = hostDom(t, { featStatsBar: true }, ({ win }) => {
    win.location.pathname = '/c/11111111-2222-3333-4444-555555555555';
    win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1234';
    win.fetch = async url => {
      if (url.includes('/stats?')) calls++;
      return Response.json({});
    };
  });
  const polls = () => [...h.activeIntervals.values()].filter(v => v.ms === 2000);
  const focus = type => h.target.dispatchEvent(event(type, h.target));
  const hide = hidden => {
    h.doc.hidden = hidden;
    h.doc.dispatchEvent(event('visibilitychange', h.doc));
  };
  assert.equal(polls().length, 1);
  const start = calls;
  focus('blur');
  assert.equal(polls().length, 0);
  hide(true);
  hide(false);
  assert.equal(calls, start);
  focus('focus');
  focus('focus');
  assert.equal(calls, start + 1);
  assert.equal(polls().length, 1);
  hide(true);
  focus('blur');
  focus('focus');
  assert.equal(polls().length, 0);
  hide(false);
  assert.equal(calls, start + 2);
  h.update({ featStatsBar: false });
  focus('blur');
  focus('focus');
  assert.equal(polls().length, 0);
  assert.equal(calls, start + 2);
});

test('Workbench defers queued and new geometry scans while blurred', t => {
  let cv;
  const h = hostDom(t, { featOrbitalWorkbench: true }, ({ win, doc, rightPane }) => {
    win.location.pathname = '/c/11111111-2222-3333-4444-555555555555';
    cv = rightPane.appendChild(doc.createElement('div'));
    cv.setAttribute('data-testid', 'conversation-view');
  });
  const trigger = h.doc.getElementById('hu-wb-trigger');
  const initialTop = trigger.style.top;
  const pre = cv.appendChild(h.doc.createElement('pre'));
  pre.textContent = 'line\n'.repeat(50);
  cv._rect.top = 180;
  let scans = 0;
  const query = cv.querySelectorAll.bind(cv);
  cv.querySelectorAll = selector => {
    if (selector === 'pre') scans++;
    return query(selector);
  };
  h.target.dispatchEvent(event('resize', h.target));
  h.target.dispatchEvent(event('blur', h.target));
  h.flushRafs();
  h.target.dispatchEvent(event('resize', h.target));
  h.flushRafs();
  assert.equal(trigger.style.top, initialTop);
  assert.equal(scans, 0);
  assert.equal(pre.hasAttribute('data-hu-wb-code'), false);
  h.target.dispatchEvent(event('focus', h.target));
  h.doc.dispatchEvent(event('visibilitychange', h.doc));
  h.flushRafs();
  assert.notEqual(trigger.style.top, initialTop);
  assert.equal(scans, 1);
  assert.equal(pre.getAttribute('data-hu-wb-code'), '1');
});
