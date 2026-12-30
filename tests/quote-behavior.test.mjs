import { tactileEnabled, attachFlipDragReorder, reorderArray } from '../src/core/drag-reorder.js';
import { tactileMotion } from '../src/core/number-flow.js';
import { computeFloatingPosition } from '../src/core/floating.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/features/codex-quote.js', import.meta.url), 'utf8');

function harness(localStorage) {
  const ids = new Map(), handlers = {}, timers = new Map(), history = [];
  const counts = { queries: 0, reads: 0, bindings: 0 };
  let mod, notify, conv = 'A', now = 0, seq = 0;
  class Element {
    isConnected = true;
    nodeType = 1;
    style = {};
    events = {};
    children = [];
    value = '';
    textContent = '';
    classList = { add() {}, remove() {}, contains: () => false };
    set innerHTML(html) {
      for (const [, id] of html.matchAll(/ id="([^"]+)"/g)) ids.set(id, new Element());
    }
    appendChild(el) { if (el.id) ids.set(el.id, el); }
    insertBefore(el, ref) { this.appendChild(el); el.parentElement = this; el.nextElementSibling = ref; }
    querySelector(sel) { return ids.get(sel.slice(1)); }
    closest() { return null; }
    addEventListener(type, fn) {
      if (this.className === 'hu-cq-sent-pill') counts.bindings++;
      this.events[type] = fn;
    }
    focus() {}
    getAttribute(name) { return this[name]; }
    setAttribute(name, value) { this[name] = value; }
  }
  function pane() {
    const composer = new Element(), editor = new Element(), button = new Element();
    composer.parentElement = new Element();
    composer.querySelector = sel => sel.startsWith('button') ? button : editor;
    composer.contains = el => el === button || el === editor;
    button.closest = sel => sel.includes(' button') ? button : composer;
    editor.closest = sel => sel.includes('lexical') ? editor : composer;
    button.clicks = 0;
    button.click = () => button.clicks++;
    editor.dispatchEvent = event => {
      if (event.type === 'paste' && !editor.ignorePaste) editor.textContent += event.clipboardData.text;
    };
    return { editor, button };
  }
  const first = pane(), second = pane();
  const document = {
    body: new Element(), createElement: () => new Element(),
    getElementById: id => ids.get(id),
    querySelector: () => first.editor.closest('.surface-composer'),
    querySelectorAll(sel) {
      assert.match(sel, /user-message-bubble/);
      counts.queries++;
      return history;
    },
    addEventListener(type, fn) { handlers[type] = fn; }, removeEventListener() {},
  };
  const anchor = new Element();
  anchor.closest = sel => sel.includes('data-quotable') ? anchor : null;
  const window = {
    localStorage,
    __HAKIMI_UNIVERSE_HUB__: { getConvId: () => conv, registerModule(_, m) { mod = m; } },
    getSelection: () => ({ anchorNode: anchor, focusNode: anchor, rangeCount: 1, toString: () => '原文 ' + conv,
      getRangeAt: () => ({ getBoundingClientRect: () => ({ left: 30, top: 120, width: 60, height: 20 }) }) }),
    addEventListener() {}, removeEventListener() {},
    setTimeout(fn, delay) { timers.set(++seq, { fn, at: now + delay }); return seq; },
    clearTimeout(id) { timers.delete(id); },
  };
  function advance(ms) {
    const until = now + ms;
    while (timers.size) {
      const [id, task] = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (task.at > until) break;
      timers.delete(id);
      now = task.at;
      task.fn();
    }
    now = until;
  }
  function annotate() {
    handlers.mouseup({ target: anchor });
    advance(16);
    ids.get('hu-cq-sel-pop').events.click({ target: { closest: () => ({ getAttribute: () => 'quote' }) } });
    advance(0);
    ids.get('hu-cq-note-input').value = '批注 ' + conv;
    ids.get('hu-cq-note-ok').events.click();
  }
  function bubble(raw, prepend = false) {
    const el = new Element();
    el.matches = sel => sel.includes('user-message-bubble');
    Object.defineProperty(el, 'textContent', { get() { counts.reads++; return raw; } });
    if (prepend) history.unshift(el);
    else history.push(el);
    return el;
  }
  vm.runInNewContext(source, { tactileEnabled, attachFlipDragReorder, reorderArray, tactileMotion, computeFloatingPosition, document, window, Element, Date: { now: () => now },
    MutationObserver: class { constructor(fn) { notify = fn; } observe() {} disconnect() {} },
    DataTransfer: class { setData(_, text) { this.text = text; } },
    KeyboardEvent: class { constructor(type, opts) { Object.assign(this, { type }, opts); } },
    ClipboardEvent: class { constructor(type, opts) { Object.assign(this, { type }, opts); } },
  });
  function submit(target, type = 'keydown') {
    let blocked = false;
    handlers[type]({ target, key: 'Enter', preventDefault() { blocked = true; }, stopImmediatePropagation() {} });
    return blocked;
  }
  return { mod, handlers, first, second, advance, annotate, timers, submit, bubble, counts,
    append: el => notify([{ target: document.body, addedNodes: [el] }]),
    switchTo(id) { conv = id; mod.onDomMutation(); },
    label: () => ids.get('hu-cq-pill-txt').textContent };
}

test('Steady batches skip history and bind only newly added quote pills', () => {
  const h = harness();
  for (let i = 0; i < 300; i++) h.bubble('ordinary');
  const raw = '[引用注释]\n1. 引用：“内容”';
  h.bubble(raw);
  h.mod.mount();
  for (let i = 0; i < 100; i++) h.mod.onDomMutation();
  assert.deepEqual(h.counts, { queries: 1, reads: 301, bindings: 1 });
  h.append(h.bubble(raw));
  h.mod.onDomMutation();
  assert.deepEqual(h.counts, { queries: 1, reads: 302, bindings: 2 });
});

test('Switching conversations cancels pending sends and restores separate drafts', () => {
  const h = harness();
  h.mod.mount();
  h.annotate();
  h.submit(h.first.editor);
  h.switchTo('B');
  assert.equal(h.label(), '0 条注释');
  assert.equal(h.submit(h.first.editor), false);
  h.advance(600);
  assert.equal(h.first.editor.textContent, '');
  assert.equal(h.first.button.clicks, 0);
  h.annotate();
  h.submit(h.first.editor);
  h.advance(600);
  assert.match(h.first.editor.textContent, /批注 B/);
  assert.doesNotMatch(h.first.editor.textContent, /批注 A/);
  h.switchTo('A');
  assert.equal(h.label(), '1 条注释');
});

test('Ignored paste times out without sending or losing the draft', () => {
  const h = harness();
  h.mod.mount();
  h.annotate();
  h.first.editor.ignorePaste = true;
  h.submit(h.first.editor);
  h.advance(600);
  assert.equal(h.first.button.clicks, 0);
  assert.equal(h.label(), '1 条注释');
  assert.equal(h.timers.size, 0);
});

test('Unmount after paste cancels delayed send and preserves the draft', () => {
  const h = harness();
  h.mod.mount();
  h.annotate();
  h.submit(h.first.editor);
  h.advance(20);
  assert.match(h.first.editor.textContent, /原文 A/);
  h.mod.unmount();
  assert.equal(h.timers.size, 0);
  h.advance(600);
  assert.equal(h.first.button.clicks, 0);
  h.mod.mount();
  assert.equal(h.label(), '1 条注释');
});

for (const type of ['click', 'keydown']) test(type + ' submits only the originating composer', () => {
  const store = new Map();
  const h = harness({ getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) });
  h.mod.mount();
  h.annotate();
  const drafts = () => JSON.parse(store.get('hu-cq-drafts:v1'));
  assert.equal(drafts()[0].id, 'A');
  h.second.editor.textContent = '正文';
  const target = type === 'click' ? h.second.button : h.second.editor;
  assert.ok(h.submit(target, type));
  h.advance(20);
  assert.equal(h.label(), '1 条注释');
  assert.ok(h.submit(target, type));
  h.advance(100);
  assert.equal(h.label(), '1 条注释');
  h.bubble(h.second.editor.textContent);
  h.advance(500);
  assert.match(h.second.editor.textContent, /^正文\n\n\[引用注释\].*批注 A/s);
  assert.equal(h.first.editor.textContent, '');
  assert.equal(h.first.button.clicks, 0);
  assert.equal(h.second.button.clicks, 1);
  assert.deepEqual(drafts(), []);
  assert.equal(h.label(), '0 条注释');
});

test('A reused editor cannot replay an unconfirmed block in another conversation', () => {
  const h = harness();
  h.mod.mount();
  h.annotate();
  h.submit(h.first.editor);
  h.advance(20);
  h.switchTo('B');
  h.advance(600);
  assert.ok(h.submit(h.first.button, 'click'));
  assert.equal(h.first.button.clicks, 0);
  h.switchTo('A');
  h.submit(h.first.editor);
  h.advance(100);
  h.bubble(h.first.editor.textContent);
  h.advance(500);
  assert.equal(h.first.button.clicks, 1);
  assert.equal(h.first.editor.textContent.match(/原文 A/g).length, 1);
  assert.equal(h.label(), '0 条注释');
});

test('Ignored Send preserves annotations and retry waits for editor clear without duplicating', () => {
  const h = harness();
  h.mod.mount();
  h.annotate();
  const { editor, button } = h.first;
  h.submit(editor);
  h.advance(700);
  assert.equal(button.clicks, 1);
  assert.equal(h.label(), '1 条注释');
  const draft = editor.textContent;
  h.submit(button, 'click');
  h.advance(100);
  assert.equal(editor.textContent, draft);
  assert.equal(button.clicks, 2);
  editor.textContent = '';
  h.advance(100);
  assert.equal(h.label(), '0 条注释');
});

test('Whitespace edits and IME on click or during paste confirmation prevent Send', () => {
  const h = harness();
  h.mod.mount();
  h.annotate();
  const { editor, button } = h.first;
  editor.textContent = 'a  b';
  h.handlers.compositionstart({ target: editor });
  assert.ok(h.submit(button, 'click'));
  h.advance(100);
  assert.equal(editor.textContent, 'a  b');
  h.handlers.compositionend();
  h.submit(editor);
  h.advance(20);
  editor.textContent = editor.textContent.replace('a  b', 'a b');
  h.advance(100);
  assert.equal(button.clicks, 0);
  h.submit(editor);
  h.handlers.compositionstart({ target: editor });
  h.advance(100);
  assert.equal(button.clicks, 0);
  assert.equal(h.label(), '1 条注释');
});

test('Synthetic Enter waits for acceptance and retries the same block with CRLF intact', () => {
  const h = harness();
  h.mod.mount();
  h.annotate();
  const { editor } = h.first;
  const composer = editor.closest('.surface-composer');
  composer.querySelector = sel => sel.includes('lexical') ? editor : null;
  composer.querySelectorAll = () => [];
  let enters = 0;
  const paste = editor.dispatchEvent;
  editor.dispatchEvent = event => {
    if (event.key === 'Enter') {
      if (++enters === 2) editor.textContent = '';
    } else {
      paste(event);
      editor.textContent = editor.textContent.replaceAll('\n', '\r\n');
    }
  };
  h.submit(editor);
  h.advance(700);
  assert.equal(enters, 1);
  assert.equal(h.label(), '1 条注释');
  h.submit(editor);
  h.advance(100);
  assert.equal(enters, 2);
  assert.equal(h.label(), '0 条注释');
});

test('A confirmed quote retires only submitted IDs while another window adds an annotation', () => {
  const store = new Map();
  const storage = { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) };
  const a = harness(storage), b = harness(storage);
  a.mod.mount();
  a.annotate();
  b.mod.mount();
  a.submit(a.first.editor);
  a.advance(100);
  b.annotate();
  const items = () => JSON.parse(store.get('hu-cq-drafts:v1'))[0].items;
  const ids = items().map(item => item.uid);
  assert.equal(new Set(ids).size, 2);
  a.bubble(a.first.editor.textContent);
  a.advance(500);
  assert.deepEqual(items().map(item => item.uid), [ids[1]]);
});

test('Local annotations added while awaiting acceptance survive the submitted snapshot', () => {
  const store = new Map();
  const h = harness({ getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) });
  h.mod.mount();
  h.annotate();
  h.submit(h.first.editor);
  h.advance(100);
  assert.equal(h.first.button.clicks, 1);
  h.annotate();
  const items = () => JSON.parse(store.get('hu-cq-drafts:v1'))[0].items;
  const added = items()[1].uid;
  h.bubble(h.first.editor.textContent);
  h.advance(500);
  assert.deepEqual(items().map(i => i.uid), [added]);
  assert.equal(h.label(), '1 条注释');
});

test('Unrelated bubbles, history backfill and replaced composers preserve pending quotes', () => {
  const h = harness();
  h.mod.mount();
  h.annotate();
  h.bubble('existing');
  h.submit(h.first.editor);
  h.advance(100);
  h.bubble(h.first.editor.textContent, true);
  h.advance(60);
  assert.equal(h.label(), '1 条注释');
  h.bubble('unrelated');
  h.advance(100);
  assert.equal(h.label(), '1 条注释');
  h.first.editor.closest('.surface-composer').isConnected = false;
  h.bubble(h.first.editor.textContent);
  h.advance(500);
  assert.equal(h.label(), '1 条注释');
});
