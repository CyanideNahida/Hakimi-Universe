import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { hostDom, event, textarea, js } from './tactile-dom.mjs';
import { sanitizeChronicleState } from '../daemon/main.mjs';
import { createEventBus } from '../src/core/event-bus.js';
import { createFeatureRegistry } from '../src/core/feature-registry.js';
import { createConversationState } from '../src/core/conversation-state.js';
import { createHostAdapter } from '../src/core/host-adapter.js';
import { createOrbitalToast } from '../src/core/toast.js';
import * as AGY_ORBITAL_CORE from '../src/skin-orbit/orbital-core.mjs';

const source = name => readFileSync(new URL('../src/features/' + name + '.js', import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
const key = 'hu-prompt-snippets:v1', draftKey = 'hu-cq-drafts:v1';
const seed = (h, ...texts) => h.win.localStorage.setItem(key, JSON.stringify(
  texts.map(text => ({ text, title: text.slice(0, 32), id: text }))));
const rows = h => JSON.parse(h.win.localStorage.getItem(key));

test('Deck expands captured context and local clock, reads clipboard lazily once and places first cursor', async t => {
  const h = hostDom(t), editor = textarea(h);
  editor.setAttribute('data-file-path', 'index.js');
  h.composer.setAttribute('data-cwd', '/work');
  let reads = 0;
  h.win.navigator.clipboard.readText = async () => { reads++; return '📌{{date}}'; };
  seed(h, '{{selection}} {{file}} {{cwd}} {{date}} {{time}}', '{{clipboard}}{{cursor}}!{{cursor}}{{clipboard}}', 'plain');
  h.hot();
  assert.equal(h.modal().querySelectorAll('.hu-deck-token').length, 2);
  h.command('insert-0');
  assert.equal(editor.value, 'alpha beta index.js /work 2026-01-02 12:00 gamma');
  h.hot();
  assert.equal(reads, 0);
  editor.setSelectionRange(0, 0);
  h.command('insert-1');
  await tick();
  assert.equal(reads, 1);
  const prefix = 'alpha beta index.js /work 2026-01-02 12:00📌{{date}}';
  assert.equal(editor.value, prefix + '!📌{{date}} gamma');
  assert.deepEqual([editor.selectionStart, editor.selectionEnd], [prefix.length, prefix.length]);
});

test('Deck excludes passwords, tolerates clipboard denial and discards stale async insertion', async t => {
  const h = hostDom(t), editor = textarea(h);
  const pwd = h.body.appendChild(h.doc.createElement('input'));
  pwd.type = 'password';
  pwd.value = 'secret';
  pwd.setSelectionRange(0, 6);
  pwd.focus();
  seed(h, 'X{{selection}}{{clipboard}}');
  h.win.navigator.clipboard.readText = async () => { throw Error('denied'); };
  h.hot();
  h.command('insert-0');
  await tick();
  assert.equal(editor.value, 'alpha beta gammaX');
  h.win.navigator.clipboard.readText = async () => 'late';
  h.hot();
  h.command('insert-0');
  h.key('Escape');
  await tick();
  assert.equal(editor.value, 'alpha beta gammaX');
});

test('T3-11 locks create, reorder and delete against fresh IDs and refreshes only the open list', async t => {
  const h = hostDom(t), queue = [];
  textarea(h);
  const count = h.count('storage');
  h.win.navigator.locks = { request(name, fn) {
    assert.equal(name, key);
    return new Promise(resolve => queue.push(() => resolve(fn())));
  } };
  const notify = () => h.target.dispatchEvent(event('storage', h.target, { key }));
  seed(h, 'old');
  h.hot();
  assert.equal(h.count('storage'), count + 1);
  seed(h, 'new', 'old');
  notify();
  assert.match(h.modal().querySelector('[data-deck="insert-0"]').textContent, /new/);
  h.command('new');
  const form = h.modal().querySelector('textarea');
  form.value = 'mine';
  h.modal().querySelector('input').value = 'mine';
  notify();
  assert.equal(h.modal().querySelector('textarea'), form);
  h.command('save');
  seed(h, 'external', 'old');
  queue.shift()();
  assert.deepEqual(rows(h).map(r => r.text), ['mine', 'external', 'old']);
  const root = h.doc.getElementById('hu-deck-results');
  root.querySelectorAll('[data-snippet]').forEach((el, i) => {
    el.getBoundingClientRect = () => ({ top: 40 * i, height: 36 });
  });
  const handle = root.querySelector('.hu-drag-handle');
  for (const type of ['down', 'move', 'up']) root.dispatchEvent(event('pointer' + type, handle,
    { pointerId: 1, clientX: 0, clientY: type === 'down' ? 0 : 46 }));
  assert.equal(rows(h)[0].text, 'mine');
  queue.shift()();
  assert.equal(rows(h)[0].text, 'external');
  h.command('delete');
  h.command('delete');
  assert.equal(rows(h).length, 3);
  queue.shift()();
  assert.deepEqual(rows(h).map(r => r.text), ['mine', 'old']);
  h.key('Escape');
  assert.equal(h.count('storage'), count);
  await tick();
});

const fixture = new vm.Script(js
  .replace('function insert(editor, text, previous', 'window.insertFixture = insert; function insert(editor, text, previous')
  .replace('function addAnnotation(quote, note)', 'window.quotes = { addAnnotation, openCard, cqState, syncConversation, clearAnnotations, updateAnnotation, removeAnnotation }; function addAnnotation(quote, note)'));

test('T3-10 verifies sync, deferred, explicitly accepted and silently rejected canceled pastes without duplicates', async t => {
  const h = hostDom(t, {}, undefined, fixture);
  const editor = h.composer.appendChild(h.doc.createElement('div'));
  editor.setAttribute('contenteditable', 'true');
  const selection = { anchorNode: editor, focusNode: editor, anchorOffset: 0 };
  h.win.getSelection = () => selection;
  h.win.DataTransfer = class { setData(_, value) { this.text = value; } };
  h.win.ClipboardEvent = class { constructor(type, opts) { return event(type, editor, opts); } };
  let fallback = 0, mode;
  h.doc.execCommand = () => ++fallback;
  editor.addEventListener('paste', e => {
    e.preventDefault();
    const apply = () => { editor.textContent += e.clipboardData.text; };
    if (mode === 'sync') apply();
    if (mode === 'later') queueMicrotask(apply);
    if (mode === 'move') selection.anchorOffset++;
    if (mode === 'input') queueMicrotask(() => editor.dispatchEvent(event('input', editor)));
  });
  const insert = () => h.win.insertFixture(editor, 'X', { focus: editor });
  mode = 'sync';
  assert.equal(await insert(), true);
  for (mode of ['later', 'reject', 'move', 'input']) {
    const result = insert();
    await tick();
    for (const [id, task] of h.activeTimeouts) if (task.ms === 80) {
      h.win.clearTimeout(id);
      task.fn();
    }
    assert.equal(await result, mode === 'later' || mode === 'input');
  }
  mode = 'reject';
  const controller = new AbortController();
  const pending = h.win.insertFixture(editor, 'X', { focus: editor }, null, controller.signal);
  controller.abort();
  assert.equal(await pending, false);
  assert.equal(editor._listeners.get('input')?.size || 0, 0);
  editor.dataset.huAcceptsCanceledPaste = '1';
  assert.equal(await insert(), true);
  assert.equal(editor.textContent, 'XX');
  assert.equal(fallback, 0);
});

test('Deck range fallback places the caret inside the inserted text node', t => {
  const h = hostDom(t, {}, undefined, fixture);
  const editor = h.composer.appendChild(h.doc.createElement('div'));
  let inserted, caret;
  const range = {
    deleteContents() {}, insertNode(node) { inserted = node; },
    setStart(node, offset) { caret = [node, offset]; }, collapse() {},
  };
  h.doc.createTextNode = data => ({ data });
  h.doc.execCommand = () => false;
  h.win.getSelection = () => ({ anchorNode: editor, focusNode: editor, rangeCount: 1,
    getRangeAt: () => range, removeAllRanges() {}, addRange() {} });
  assert.equal(h.win.insertFixture(editor, 'abc', { focus: editor }, 1), true);
  assert.equal(inserted.data, 'abc');
  assert.deepEqual(caret, [inserted, 1]);
});

function quotes(t, saved) {
  const h = hostDom(t, { featCodexQuote: true }, h => {
    h.win.location.pathname = '/c/00000000-0000-0000-0000-000000000001';
    if (saved) h.win.localStorage.setItem(draftKey, saved);
  }, fixture);
  const q = h.win.quotes;
  const switchTo = id => { h.hub.getConvId = () => id; q.syncConversation(); };
  const stored = () => h.win.localStorage.getItem(draftKey);
  return { ...h, ...q, stored, switchTo };
}

test('Quote reload restores per-conversation edits, removes cleared drafts, limits to 12 and expires in seven days', t => {
  const a = quotes(t);
  a.switchTo('A');
  const item = a.addAnnotation('first');
  a.updateAnnotation(item.id, { note: 'edited' });
  a.switchTo('B');
  a.addAnnotation('second');
  const b = quotes(t, a.stored());
  b.switchTo('A');
  assert.equal(b.cqState.items[0].note, 'edited');
  b.clearAnnotations();
  assert.deepEqual(JSON.parse(b.stored()).map(r => r.id), ['B']);
  b.switchTo('B');
  assert.equal(b.cqState.items[0].quote, 'second');
  b.removeAnnotation(b.cqState.items[0].id);
  assert.deepEqual(JSON.parse(b.stored()), []);
  for (let i = 0; i < 14; i++) {
    b.switchTo('conv-' + i);
    b.addAnnotation('quote');
  }
  assert.equal(JSON.parse(b.stored()).length, 12);
  b.switchTo('conv-0');
  assert.equal(b.cqState.items.length, 0);
  b.setTime(new Date(2026, 0, 10, 12));
  b.switchTo('conv-13');
  assert.equal(b.cqState.items.length, 0);
  assert.deepEqual(JSON.parse(b.stored()), []);
});

test('Quote restores at mount, folds long quotes at three, copies complete multiline review Markdown', async t => {
  const a = quotes(t);
  const long = 'one\ntwo\nthree';
  a.addAnnotation(long, 'note\nmore');
  const h = quotes(t, a.stored());
  assert.equal(h.cqState.items.length, 1);
  h.addAnnotation('B');
  h.openCard();
  const card = h.doc.getElementById('hu-cq-card');
  const toggle = () => card.querySelector('[data-act="fold"]');
  assert.equal(toggle(), null);
  h.addAnnotation('C', 'end');
  assert.ok(card.querySelector('.hu-cq-folded'));
  h.click(toggle(), card);
  assert.equal(toggle().getAttribute('aria-expanded'), 'true');
  h.click(toggle(), card);
  assert.equal(toggle().getAttribute('aria-expanded'), 'false');
  h.click(card.querySelector('[data-cq-act="copy-md"]'), card);
  await tick();
  assert.deepEqual(h.clipboard, ['1. > one\n   > two\n   > three\n   - 批注：note\n     more\n\n2. > B\n   - 批注：\n\n3. > C\n   - 批注：end']);
  assert.equal(h.cqState.items.length, 3);
});

test('Quote clipboard fallback removes its temporary field and keeps the draft', async t => {
  const h = quotes(t);
  h.addAnnotation('test', 'review');
  h.openCard();
  h.win.navigator.clipboard.writeText = async () => { throw Error('denied'); };
  const create = h.doc.createElement;
  let field, copied;
  h.doc.createElement = tag => {
    const node = create(tag);
    if (tag === 'textarea') node.select = () => { field = node; };
    return node;
  };
  h.doc.execCommand = cmd => { copied = [cmd, field.value]; return true; };
  const card = h.doc.getElementById('hu-cq-card');
  h.click(card.querySelector('[data-cq-act="copy-md"]'), card);
  await tick();
  assert.deepEqual(copied, ['copy', '1. > test\n   - 批注：review']);
  assert.equal(field.isConnected, false);
  assert.equal(JSON.parse(h.stored()).length, 1);
});

async function chronicle(t, respond) {
  const timers = new Map(), events = new Map(), posts = [];
  let mod;
  const hub = {
    registerModule(_, value) { mod = value; },
    on(name, fn) { events.set(name, fn); return () => events.delete(name); },
    getSettings: () => ({ chronicleConsent: true }),
    getApiBase: () => 'http://localhost', getApiToken: () => 'test',
  };
  const window = { __HAKIMI_UNIVERSE_HUB__: hub, addEventListener() {}, removeEventListener() {},
    setTimeout(fn, ms) { timers.set(ms, fn); return ms; }, clearTimeout(ms) { timers.delete(ms); } };
  const document = { hidden: true, getElementById() {}, querySelector() {} };
  const emit = () => events.get('chronicle:compaction')();
  vm.runInNewContext(source('chronicle'), { window, document, AbortSignal, AbortController,
    async fetch(_, opts) {
      let status = 200, state = {}, duplicate;
      if (opts.method === 'POST') {
        posts.push({ batch: opts.headers['X-Chronicle-Batch-Id'], rev: opts.headers['If-Match'], body: JSON.parse(opts.body) });
        ({ status, state, duplicate } = respond(posts.length, emit));
      }
      return { status, json: async () => ({ ok: status === 200, duplicate, revision: 'r' + posts.length,
        state: sanitizeChronicleState(state) }) };
    },
  });
  mod.mount();
  t.after(() => mod.unmount());
  await tick();
  const save = async () => {
    const fn = timers.get(1600);
    assert.ok(fn);
    timers.delete(1600);
    fn();
    await tick();
  };
  return { save, emit, timers, posts };
}

test('T3-14 merges on latest revision and only retires events included in the successful POST', async t => {
  const h = await chronicle(t, (n, emit) => {
    if (n === 2) emit();
    return { status: n % 2 ? 409 : 200, state: { compactionsSeen: 10 * n, elementsSeen: ['pixel'] } };
  });
  h.emit();
  for (let i = 0; i < 4; i++) await h.save();
  assert.deepEqual(h.posts.map(p => [p.rev, p.body.compactionsSeen]), [['r0', 1], ['r1', 11], ['r2', 12], ['r3', 31]]);
  assert.deepEqual(h.posts[1].body.elementsSeen, ['pixel']);
  assert.equal(h.timers.size, 0);
});

test('T3-14 honors remote pause without replay or future saves', async t => {
  const h = await chronicle(t, () => ({ status: 409, state: { paused: true } }));
  h.emit();
  await h.save();
  h.emit();
  assert.equal(h.timers.size, 0);
  assert.equal(h.posts.length, 1);
});

test('T3-14 journal retains 64 events and stops automatic saves after three conflicts', async t => {
  const h = await chronicle(t, () => ({ status: 409, state: { compactionsSeen: 100 } }));
  for (let i = 0; i < 70; i++) h.emit();
  for (let i = 0; i < 3; i++) await h.save();
  assert.deepEqual(h.posts.map(p => p.body.compactionsSeen), [70, 164, 164]);
  assert.equal(h.timers.size, 0);
});

test('T3-18 flushes hidden mutations exactly once, including pending throttles, and resets on stop', () => {
  let notify, timer, calls = 0;
  const window = { setTimeout(fn) { timer = fn; return 1; }, clearTimeout() { timer = null; } };
  const document = { body: {}, getElementById() {} };
  vm.runInNewContext(source('shared'), { window, document, createFeatureRegistry, createHostAdapter,
    createConversationState, createEventBus, createOrbitalToast, AGY_ORBITAL_CORE, AGY_ORBITAL_COPY: {}, HU_MODULE_STYLES: {},
    MutationObserver: class { constructor(fn) { notify = fn; } observe() {} disconnect() {} },
  });
  const hub = window.__HAKIMI_UNIVERSE_HUB__, api = window.__HAKIMI_UNIVERSE_FEATURES__;
  hub.registerModule('watch', { key: 'watch', mount() {}, unmount() {}, onDomMutation() { calls++; } });
  api.sync({ watch: true });
  const mutate = () => notify([{ target: document.body }]);
  const show = () => { document.hidden = false; hub.emit('visibility:changed'); };
  document.hidden = true;
  mutate();
  mutate();
  assert.equal(calls, 0);
  show();
  show();
  assert.equal(calls, 1);
  mutate();
  document.hidden = true;
  timer();
  show();
  assert.equal(calls, 2);
  mutate();
  document.hidden = true;
  mutate();
  assert.equal(timer, null);
  api.sync({ watch: false });
  api.sync({ watch: true });
  show();
  assert.equal(calls, 2);
  api.teardown();
});

test('Clipboard cannot cross conversations, routes, editor replacement or a newer command', async t => {
  for (const change of ['conversation', 'route', 'detach', 'overlap']) {
    const h = hostDom(t), editor = textarea(h);
    const before = editor.value;
    const reads = [];
    h.win.navigator.clipboard.readText = () => new Promise(resolve => reads.push(resolve));
    seed(h, '{{clipboard}}');
    h.hot();
    h.command('insert-0');
    if (change === 'conversation') h.hub.getConvId = () => 'another';
    if (change === 'route') h.win.location.href += '?new';
    if (change === 'detach') editor.remove();
    if (change === 'overlap') h.command('insert-0');
    reads[0]('secret');
    await tick();
    assert.equal(editor.value, before, change);
    if (change === 'overlap') {
      reads[1]('latest');
      await tick();
      assert.match(editor.value, /latest/);
    }
  }
});

test('Blank routes isolate drafts by pathname and query without storage or reload persistence', t => {
  const h = quotes(t);
  h.switchTo('');
  h.addAnnotation('private');
  h.win.location.search = '?new';
  h.syncConversation();
  assert.equal(h.cqState.items.length, 0);
  h.addAnnotation('another');
  h.win.location.pathname = '/other';
  h.syncConversation();
  assert.equal(h.cqState.items.length, 0);
  assert.ok(!h.stored());
  const next = quotes(t, h.stored());
  next.switchTo('');
  assert.equal(next.cqState.items.length, 0);
});

test('Quote retries offline edits under a lock using fresh storage without resurrecting stale items', async t => {
  const a = quotes(t);
  a.switchTo('A');
  const first = a.addAnnotation('first');
  const b = quotes(t, a.stored());
  b.switchTo('A');
  const storage = a.win.localStorage;
  b.win.localStorage = storage;
  a.win.localStorage = { getItem() { throw Error('offline'); } };
  a.addAnnotation('offline');
  b.removeAnnotation(b.cqState.items[0].id);
  b.addAnnotation('remote');
  b.switchTo('B');
  b.addAnnotation('other');
  a.win.localStorage = storage;
  let locked = false;
  a.win.navigator.locks = { async request(key, fn) {
    assert.equal(key, draftKey);
    await tick();
    locked = true;
    fn();
  } };
  a.addAnnotation('local');
  await tick();
  assert.ok(locked);
  const [row, other] = JSON.parse(a.stored());
  assert.equal(other.id, 'B');
  assert.deepEqual(row.items.map(i => i.quote).sort(), ['local', 'offline', 'remote']);
  assert.ok(first.uid && row.items.every(i => i.uid !== first.uid));
});

test('Chronicle retries a lost acknowledgement with identical payload and rotates after conflict', async t => {
  const h = await chronicle(t, n => {
    if (n === 1) throw Error('lost acknowledgement');
    return { status: n === 2 ? 409 : 200, state: { compactionsSeen: 5 } };
  });
  h.emit();
  await h.save();
  h.timers.get(5000)();
  await tick();
  await h.save();
  assert.ok(h.posts[0].batch);
  assert.deepEqual(h.posts[0], h.posts[1]);
  assert.notEqual(h.posts[1].batch, h.posts[2].batch);
  assert.equal(h.posts[2].body.compactionsSeen, 6);
});

test('Lost Chronicle acknowledgement followed by new events rebases only the unsent suffix', async t => {
  const h = await chronicle(t, n => {
    if (n === 1) throw Error('timeout');
    return { status: 200, duplicate: n === 2, state: { compactionsSeen: 9 } };
  });
  h.emit();
  await h.save();
  h.emit();
  await h.save();
  await h.save();
  assert.deepEqual(h.posts[0], h.posts[1]);
  assert.notEqual(h.posts[2].batch, h.posts[0].batch);
  assert.equal(h.posts[2].body.compactionsSeen, 10);
});

test('W2-P2-02 Command Deck awaits lazy Diagnostics and Settings opens and distinguishes failure from disabled skin', async t => {
  const h = hostDom(t);
  textarea(h);
  const toasts = [];
  const origToast = h.hub.showToast;
  h.hub.showToast = (msg, ...rest) => { toasts.push(msg); return origToast?.(msg, ...rest); };

  h.api.openDiagnostics = () => Promise.resolve(false);
  h.hot();
  h.command('diagnostics');
  await tick();
  assert.equal(toasts.at(-1), '未能加载诊断面板，请稍后重试。');

  h.api.openDiagnostics = () => Promise.reject(new Error('bridge down'));
  h.hot();
  h.command('diagnostics');
  await tick();
  assert.equal(toasts.at(-1), '未能加载诊断面板，请稍后重试。');

  h.api.openSettings = () => Promise.resolve(false);
  h.hot();
  h.command('settings');
  await tick();
  assert.equal(toasts.at(-1), '未能加载设置面板，请稍后重试。');

  let diagCalled = 0;
  h.api.openDiagnostics = () => { diagCalled++; return true; };
  h.update({ enabled: false });
  h.hot();
  h.command('diagnostics');
  await tick();
  assert.equal(diagCalled, 0);
  assert.equal(toasts.at(-1), '请先开启 Hakimi Orbit 皮肤。');
});

test('Deck restores focus to the second visible composer and refuses ambiguous insertion', t => {
  const h = hostDom(t), first = textarea(h);
  const box = h.body.appendChild(h.doc.createElement('div'));
  box.setAttribute('data-testid', 'agent-input-box');
  const second = textarea({ composer: box, doc: h.doc });
  assert.equal(h.hub.host.findInputBox(), box);
  seed(h, 'chosen');
  h.hot();
  h.command('insert-0');
  assert.equal(second.value, 'alpha chosen gamma');
  assert.equal(first.value, 'alpha beta gamma');
  h.doc.activeElement = h.body;
  h.hot();
  h.command('insert-0');
  assert.match(h.modal().textContent, /多个可用输入框/);
  assert.equal(first.value, 'alpha beta gamma');
  h.key('Escape');
});
