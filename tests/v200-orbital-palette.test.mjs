import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { setImmediate as settle } from 'node:timers/promises';
import { createFeatureRegistry } from '../src/core/feature-registry.js';
import { createEventBus } from '../src/core/event-bus.js';
import { createOrbitalDomHarness } from './orbital-dom.mjs';

const source = new Script(readFileSync(new URL('../src/features/orbital-palette.js', import.meta.url), 'utf8'));
const base = 'http://127.0.0.1:48123';
const conversation = { id: 'abc/123', projectId: 'a & b', title: '设计方案' };
const response = items => ({ ok: true, json: async () => ({ ok: true, items }) });

function setup(t) {
  const h = createOrbitalDomHarness();
  const { doc, win, body, html } = h;
  const errors = [], created = [], patches = [], requests = [], messages = [], calls = [];
  const settings = { enabled: true, featModelPicker: true, element: 'helium' };
  const target = doc.createElement('div');
  const editor = body.appendChild(doc.createElement('textarea'));
  editor.focus = () => { doc.activeElement = editor; };
  editor.focus();
  const make = doc.createElement;
  doc.createElement = tag => {
    const node = make(tag);
    created.push(node);
    node.focus = () => { doc.activeElement = node; };
    if (tag === 'dialog') {
      node.showModal = () => node.setAttribute('open', '');
      node.close = () => node.removeAttribute('open');
    }
    return node;
  };
  win.addEventListener = (name, fn, capture) => {
    assert.equal(capture, true);
    target.addEventListener(name, fn);
  };
  win.removeEventListener = target.removeEventListener.bind(target);
  const report = (scope, error) => errors.push([scope, error.message]);
  const bus = createEventBus(report);
  let subscriptions = 0;
  const subscribe = bus.on;
  bus.on = (...args) => {
    const off = subscribe(...args);
    subscriptions++;
    return () => { subscriptions--; off(); };
  };
  const registry = createFeatureRegistry({ win, doc, bus, report });
  const factory = new Script(readFileSync(new URL('../src/features/lazy/orbital-palette-chunk.js', import.meta.url), 'utf8')).runInContext(h.ctx);
  let sheet;
  win.__HAKIMI_UNIVERSE_HUB__ = {
    loadChunk(name, context, options) {
      assert.equal(name, 'orbital-palette');
      assert.equal(options.fresh, true);
      sheet = context.ctx.style('dialog{}');
      return factory(context);
    },
    unloadChunkCss() { sheet?.remove(); sheet = null; },
    ...bus, host: { selectors: { blockedDialog: '.native-modal' } },
    getSettings: () => settings, toast: message => messages.push(message),
    registerModule(id, def) {
      assert.equal(id, 'orbital-palette');
      assert.equal(def.key, 'featOrbitalPalette');
      assert.equal(def.styleKey, 'orbitalPalette');
      registry.registerModule(id, def);
    },
  };
  win.__AGY_ORBITAL_INTERNAL__ = {
    updateSettings(patch) {
      patches.push({ ...patch });
      Object.assign(settings, patch);
      if (patch.element) {
        for (const el of [html, body]) {
          el.setAttribute('data-orbital-element', patch.element);
          if (patch.pixelPolarity) el.setAttribute('data-orb-px-polarity', patch.pixelPolarity);
        }
      }
      return settings;
    },
  };
  win.__AGY_ORBITAL__ = {
    openSettings: () => calls.push('settings'),
    setEnabled: value => calls.push(value),
    toggleDiagnostics: () => calls.push('F8'),
  };
  win.__HAKIMI_UNIVERSE_API_BASE__ = base;
  win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'fixture';
  win.fetch = async (url, options) => {
    requests.push({ url, ...options });
    return response([conversation]);
  };
  const modal = () => doc.getElementById('hu-orbital-palette');
  const rows = () => modal().querySelectorAll('[data-index]');
  const selected = () => modal().querySelector('[aria-selected="true"]');
  function fire(type, node, extra = {}) {
    const event = {
      type, target: node, preventDefault() { this.defaultPrevented = true; },
      stopImmediatePropagation() { this.stopped = true; }, ...extra,
    };
    (type === 'keydown' ? target : modal()).dispatchEvent(event);
    return event;
  }
  const key = (key, props) => fire('keydown', doc.activeElement, { key, ...props });
  const hot = props => key('o', { altKey: true, ...props });
  const search = value => {
    const input = modal().querySelector('[data-palette-search="1"]');
    input.value = value;
    fire('input', input);
  };
  const listeners = () => [target, ...created].reduce((sum, node) =>
    sum + [...node._listeners.values()].reduce((n, set) => n + set.size, 0), 0);
  source.runInContext(h.ctx);
  registry.sync({ featOrbitalPalette: true });
  t.after(() => {
    registry.teardown();
    assert.deepEqual(errors, []);
    assert.equal(listeners(), 0);
    assert.equal(subscriptions, 0);
    assert.equal(doc.querySelectorAll('[data-hu-owner]').length, 0);
    assert.equal(h.activeTimeouts.size, 0);
  });
  return { ...h, editor, created, settings, patches, requests, messages, calls, bus, registry,
    modal, rows, selected, fire, key, hot, search, listeners };
}

test('mount is DOM-free, bus open is idempotent, disable and remount release all listeners', t => {
  const h = setup(t);
  assert.equal(h.created.length, 0);
  assert.equal(h.listeners(), 1);
  h.bus.emit('palette:open');
  const first = h.modal();
  assert.ok(first);
  h.bus.emit('palette:open');
  assert.equal(h.modal(), first);
  h.bus.emit('palette:toggle');
  assert.equal(first.isConnected, false);
  assert.equal(h.listeners(), 1);
  h.bus.emit('palette:toggle');
  h.key('ArrowDown');
  h.registry.sync({ featOrbitalPalette: false });
  assert.equal(h.listeners(), 0);
  assert.equal(h.body.hasAttribute('data-orbital-element'), false);
  h.bus.emit('palette:open');
  assert.ok(!h.modal());
  h.registry.sync({ featOrbitalPalette: true });
  assert.equal(h.listeners(), 1);
});

test('Alt+O respects composition, repeat, password, approvals and visible modals, then restores focus', t => {
  const h = setup(t);
  for (const props of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }, { ctrlKey: true },
    { shiftKey: true }, { metaKey: true }, { defaultPrevented: true }]) {
    assert.ok(!h.hot(props).stopped);
  }
  h.doc.activeElement = Object.assign(h.doc.createElement('input'), { type: 'password' });
  h.hot();
  h.bus.emit('palette:open');
  assert.ok(!h.modal());
  h.doc.activeElement = h.editor;
  for (const [attr, value] of [['role', 'dialog'], ['data-testid', 'approval-card'], ['aria-modal', 'true']]) {
    const blocker = h.body.appendChild(h.doc.createElement('div'));
    blocker.setAttribute(attr, value);
    assert.ok(!h.hot().defaultPrevented);
    blocker.setAttribute('hidden', '');
  }
  assert.equal(h.hot().stopped, true);
  assert.equal(h.doc.querySelectorAll('style[data-hu-owner]').length, 1);
  assert.ok(h.doc.activeElement === h.modal().querySelector('input'));
  h.key('Escape', { isComposing: true });
  assert.ok(h.modal());
  h.hot();
  assert.ok(h.doc.activeElement === h.editor);
  assert.equal(h.doc.querySelectorAll('style[data-hu-owner]').length, 0);
  assert.equal(h.listeners(), 1);
});

test('Chinese, English and shorthand filtering, category wrapping and empty results', t => {
  const h = setup(t);
  h.hot();
  for (const [query, label] of [['碳金', '碳金晶'], ['HyDrGn', '氢星白'], ['px bp', '工程蓝图'],
    ['模型选择', 'Codex'], ['f8', '诊断'], ['he', '氦辉桃'], ['ar', '氩弧蓝'], ['mp', '模型选择器']]) {
    h.search(query);
    assert.ok(h.selected()?.textContent.includes(label), query);
  }
  h.search('不存在的指令');
  h.key('ArrowDown');
  h.key('Enter');
  assert.equal(h.rows().length, 0);
  h.search('');
  h.key('Tab');
  assert.equal(h.rows().length, 7);
  h.key('ArrowUp');
  assert.match(h.selected().textContent, /工程蓝图/);
  h.key('ArrowDown');
  assert.match(h.selected().textContent, /氖霓虹/);
  h.key('Tab', { shiftKey: true });
  h.key('Tab', { shiftKey: true });
  assert.equal(h.modal().querySelector('[aria-pressed="true"]').textContent, '控制台');
  assert.equal(h.requests.length, 0);
});

test('preview respects missing and distinct attributes, reverts on leaving colors and Escape', t => {
  const h = setup(t);
  h.html.setAttribute('data-orbital-element', 'helium');
  h.body.setAttribute('data-orb-px-polarity', 'ink');
  const attrs = () => [h.html, h.body].flatMap(el =>
    ['data-orbital-element', 'data-orb-px-polarity'].map(name => el.getAttribute(name)));
  const before = attrs();
  h.hot();
  assert.deepEqual(attrs(), before);
  h.key('ArrowDown');
  assert.deepEqual(attrs(), ['helium', null, 'helium', 'ink']);
  h.fire('pointerover', h.rows()[6]);
  assert.deepEqual(attrs(), ['pixel', 'blueprint', 'pixel', 'blueprint']);
  h.key('ArrowDown');
  assert.deepEqual(attrs(), before);
  h.key('ArrowUp');
  h.key('Escape');
  assert.deepEqual(attrs(), before);
  assert.deepEqual(h.patches, []);
  assert.ok(h.doc.activeElement === h.editor);
});

test('Enter commits each requested palette once and preserves runtime attributes', t => {
  const h = setup(t);
  for (const [index, element] of ['neon', 'helium', 'hydrogen', 'carbon', 'argon', 'pixel', 'pixel'].entries()) {
    h.hot();
    h.fire('pointerover', h.rows()[index]);
    assert.equal(h.patches.length, index);
    h.key('Enter');
    assert.ok(!h.modal());
    assert.deepEqual(h.patches[index], index < 5 ? { element } :
      { element, pixelPolarity: index === 5 ? 'ink' : 'blueprint' });
    assert.equal(h.body.getAttribute('data-orbital-element'), element);
  }
  assert.equal(h.messages.length, 7);
});

test('module badges follow external changes and toggles invert current settings', t => {
  const h = setup(t);
  h.hot();
  h.fire('click', h.modal().querySelector('[data-category="3"]'));
  assert.equal(h.rows().length, 10);
  assert.match(h.selected().textContent, /\[ON\]/);
  h.settings.featModelPicker = false;
  h.bus.emit('settings:changed');
  assert.match(h.selected().textContent, /\[OFF\]/);
  h.key('Enter');
  h.hot();
  h.search('model picker');
  assert.match(h.selected().textContent, /\[ON\]/);
  h.key('Enter');
  assert.deepEqual(h.patches, [{ featModelPicker: true }, { featModelPicker: false }]);
});

test('archive tab loads once, aborts on close and ignores late responses after reopen', async t => {
  const h = setup(t);
  const pending = Promise.withResolvers();
  let signal;
  h.win.fetch = (_, options) => { signal = options.signal; return pending.promise; };
  h.hot();
  h.key('Tab');
  assert.equal(signal, undefined);
  h.key('Tab');
  assert.equal(signal.aborted, false);
  h.key('Escape');
  assert.equal(signal.aborted, true);
  h.hot();
  h.key('ArrowDown');
  pending.resolve(response([conversation]));
  await settle();
  assert.match(h.selected().textContent, /氦辉桃/);
});

test('archive query authenticates, filters locally and navigates using encoded SPA route', async t => {
  const h = setup(t);
  const events = [];
  h.win.history = { pushState: (_, __, path) => events.push(path) };
  h.win.PopStateEvent = class { constructor(type) { this.type = type; } };
  h.win.dispatchEvent = event => events.push(event.type);
  h.hot();
  h.search('archive');
  h.search('归档 设计');
  await settle();
  assert.equal(h.requests.length, 1);
  const [req] = h.requests;
  assert.equal(req.url, base + '/api/archived');
  assert.equal(req.method, 'GET');
  assert.equal(req.headers.Authorization, 'Bearer fixture');
  assert.equal(req.redirect, 'error');
  assert.match(h.selected().textContent, /设计方案/);
  h.key('Enter');
  assert.ok(!h.modal());
  assert.deepEqual(events, ['/c/abc%2F123?project=a%20%26%20b', 'popstate']);
});

test('inline restore posts the conversation id and removes only the restored result', async t => {
  const h = setup(t);
  h.hot();
  h.search('归档');
  await settle();
  h.fire('click', h.modal().querySelector('[data-archived-restore]'));
  await settle();
  const post = h.requests[1];
  assert.equal(post.url, base + '/api/archived/unarchive');
  assert.equal(post.method, 'POST');
  assert.equal(post.headers.Authorization, 'Bearer fixture');
  assert.deepEqual(JSON.parse(post.body), { id: conversation.id });
  assert.equal(h.rows().length, 0);
  assert.match(h.messages[0], /已恢复/);
});

test('untrusted API base or absent token never receives archive requests', async t => {
  const h = setup(t);
  for (const url of [base + '@example.org', 'https://127.0.0.1:444', base]) {
    h.win.__HAKIMI_UNIVERSE_API_BASE__ = url;
    if (url === base) h.win.__HAKIMI_UNIVERSE_API_TOKEN__ = '';
    h.hot();
    h.search('归档');
    await settle();
    assert.match(h.modal().textContent, /无法读取/);
    h.key('Escape');
  }
  assert.equal(h.requests.length, 0);
});

test('failed restore stays available, and closing cancels a pending retry without a late toast', async t => {
  const h = setup(t);
  h.hot();
  h.search('归档');
  await settle();
  const recover = () => h.fire('click', h.modal().querySelector('[data-archived-restore]'));
  h.win.fetch = async () => ({ ok: false, json: async () => ({ ok: false }) });
  recover();
  await settle();
  assert.match(h.messages[0], /失败/);
  assert.equal(h.rows().length, 1);
  const pending = Promise.withResolvers();
  let signal;
  h.win.fetch = (_, options) => { signal = options.signal; return pending.promise; };
  recover();
  assert.equal(signal.aborted, false);
  h.key('Escape');
  assert.equal(signal.aborted, true);
  pending.resolve(response([]));
  await settle();
  assert.equal(h.messages.length, 1);
});

test('console dispatches after closing and uses runtime stage values', t => {
  const h = setup(t);
  const releases = ['chronicle:open', 'deck:open'].map(name =>
    h.bus.on(name, () => { assert.ok(!h.modal()); h.calls.push(name); }));
  for (const term of ['设置', '待机', '立绘', '终端影院', '双生巡航', 'F8', '打开宇宙', '打开星图', '更新']) {
    h.hot();
    h.search(term);
    h.key('Enter');
  }
  for (const release of releases) release();
  assert.deepEqual(h.calls, ['settings', false, 'F8', 'chronicle:open', 'deck:open', 'settings']);
  assert.deepEqual(h.patches.map(p => p.heroStageMode), ['persona', 'terminal', 'auto']);
});

test('Console warns on false and rejected lazy opens after dismissal', async t => {
  const h = setup(t);
  const warnings = [];
  h.win.__HAKIMI_UNIVERSE_HUB__.toast = (msg, opts) => warnings.push([msg, opts.tone]);
  h.win.__AGY_ORBITAL__.openSettings = async () => false;
  h.win.__AGY_ORBITAL__.toggleDiagnostics = async () => { throw Error('offline'); };
  for (const term of ['设置', 'F8', '更新']) {
    h.hot();
    h.search(term);
    h.key('Enter');
    assert.ok(!h.modal());
  }
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(warnings, [
    ['无法打开设置页，请检查本地连接', 'warn'],
    ['请先开启皮肤或检查本地连接', 'warn'],
    ['无法打开设置页，请检查本地连接', 'warn'],
  ]);
});
