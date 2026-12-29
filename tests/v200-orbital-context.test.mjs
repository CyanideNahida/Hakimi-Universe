import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compactCss } from '../scripts/styles.mjs';
import { hostDom, event, js, lazyStyles } from './tactile-dom.mjs';

const name = 'orbital-context';
const style = 'style[data-hu-chunk="orbital-context"]';

function fixture(t, settings = {}) {
  const h = hostDom(t, { featOrbitalContext: true, ...settings });
  const { doc, win, hub, body, composer } = h;
  function add(parent, tag, attrs = {}) {
    const node = parent.appendChild(doc.createElement(tag));
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }
  const view = add(body, 'main', { 'data-testid': 'conversation-view' });
  const ed = add(composer, 'textarea');
  const notices = [];
  hub.toast = (...args) => notices.push(args);
  let loads = 0;
  const resolve = win.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__;
  win.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__ = key => {
    if (key === name) loads++;
    return resolve(key);
  };
  doc.execCommand = (cmd, _, value) => {
    if (cmd !== 'insertText') return false;
    doc.activeElement.value += value;
    return true;
  };
  function right(target = view, props = {}) {
    const e = event('contextmenu', target, { clientX: 120, clientY: 150, ...props });
    doc.dispatchEvent(e);
    return e;
  }
  function select(text, anchorNode = view) {
    win.getSelection = () => ({ anchorNode, isCollapsed: !text, toString: () => text });
  }
  const menu = () => doc.getElementById('hu-orbital-ctx-menu');
  const action = key => menu().querySelector('[data-ctx-action="' + key + '"]');
  function tick(ms = 40) {
    for (const [id, timer] of [...h.activeTimeouts]) {
      if (timer.ms !== ms) continue;
      h.activeTimeouts.delete(id);
      timer.fn();
    }
  }
  return { ...h, view, ed, right, select, menu, action, tick, notices, add, loads: () => loads };
}

test('CSS compaction retains strings, escaped punctuation, descendants, calc and empty custom values', () => {
  assert.equal(compactCss(' .a .b, .c { width: calc(100% - 8px); --x: ; color: red; } '),
    '.a .b,.c{width:calc(100% - 8px);--x: ;color:red}');
  assert.equal(compactCss(String.raw`.a\, .b { content: " ; } , :   "; --x: ; }`),
    String.raw`.a\, .b{content:" ; } , :   ";--x: }`);
  assert.equal(compactCss(String.raw`.\31  .b { --x: foo\; }`), String.raw`.\31  .b{--x:foo\;}`);
  assert.ok(fs.statSync('src/features/orbital-context.js').size <= 1536);
  const css = lazyStyles[name + '.css'];
  assert.ok(Buffer.byteLength(css) <= 2600);
  for (const marker of ['prefers-reduced-motion', 'data-agy-motion="off"', 'data-orbital-element="pixel"'])
    assert.ok(css.includes(marker));
  assert.ok(js.indexOf("registerModule('fileCtx'") < js.indexOf("registerModule('orbitalContext'"));
});

test('ineligible and prehandled clicks cost no chunk, style or menu', t => {
  const h = fixture(t);
  const { view, right, add } = h;
  for (const tag of ['input', 'button', 'textarea', 'select', 'aside', 'img', 'video', 'audio', 'canvas', 'iframe'])
    assert.ok(!right(add(view, tag)).defaultPrevented);
  for (const attrs of [{ href: 'file:///sample' }, { contenteditable: 'true' }, { class: 'monaco-editor' },
    { class: 'cm-editor' }, { 'data-hu-owner': 'test' }, { 'data-side-panel-focus-scope': 'true' },
    ...['textbox', 'button', 'dialog', 'menu'].map(role => ({ role })),
    ...['conversation-row-sidebar', 'side-question-panel', 'agent-input-box'].map(id => ({ 'data-testid': id })),
    ...['hu-file-ctx-menu', 'hu-orbital-ctx-menu', 'agy-orbital-settings-view', 'hu-model-picker', 'hu-orbital-palette', 'hu-wb-panel'].map(id => ({ id }))]) {
    const parent = add(view, attrs.href ? 'a' : 'div', attrs);
    assert.ok(!right(add(parent, 'span')).defaultPrevented, JSON.stringify(attrs));
    parent.remove();
  }
  assert.ok(!right(h.body).defaultPrevented);
  assert.ok(!right(view, { shiftKey: true }).defaultPrevented);
  assert.ok(!right(view, { defaultPrevented: true }).stopped);
  assert.equal(h.loads(), 0);
  assert.equal(h.menu(), null);
  assert.equal(h.doc.querySelector(style), null);
});

test('repeat right-click yields to native menu, cached opens and dismissals release resources', t => {
  const h = fixture(t);
  const { doc, menu, right, view } = h;
  const e = right(view, { clientX: 1439, clientY: 1000 });
  assert.ok(e.defaultPrevented && e.stopped);
  assert.equal(menu().style.transformOrigin, 'right bottom');
  assert.equal(menu().getAttribute('data-hu-owner'), 'orbitalContext');
  assert.equal(menu().querySelectorAll('[role="menuitem"]').length, 4);
  assert.ok(doc.querySelector(style));
  for (const type of ['pointerdown', 'mousedown']) doc.dispatchEvent(event(type, view, { button: 2 }));
  assert.ok(!right().defaultPrevented);
  assert.equal(menu(), null);
  for (const type of ['pointerdown', 'mousedown', 'scroll', 'blur', 'resize', 'route:changed', 'Escape']) {
    right();
    assert.ok(menu());
    if (type === 'Escape') h.key(type);
    else if (type === 'route:changed') h.hub.emit(type);
    else (type.endsWith('down') ? doc : h.target).dispatchEvent(event(type, view));
    assert.equal(menu(), null, type);
    assert.equal(doc.querySelector(style), null);
  }
  assert.equal(h.loads(), 1);
  right();
  h.update({ featOrbitalContext: false });
  assert.equal(menu(), null);
  assert.ok(!right().defaultPrevented);
});

test('selection snapshot, keyboard copy, editable exclusion and Codex Quote bridge', async t => {
  const h = fixture(t, { featCodexQuote: true });
  const text = h.view.appendChild(h.doc.createTextNode('quote'));
  h.select('a   b' + 'x'.repeat(8100), text);
  h.right(text);
  assert.equal(h.menu().querySelector('[data-ctx-quote]').textContent, 'a b' + 'x'.repeat(41) + '…');
  assert.equal(h.menu().querySelectorAll('[role="menuitem"]').length, 7);
  h.select('changed');
  for (const key of ['End', 'ArrowDown', 'ArrowUp', 'Home', 'Enter']) assert.ok(h.key(key).defaultPrevented);
  await Promise.resolve();
  assert.equal(h.clipboard[0].length, 8000);
  h.right();
  h.action('quote').click();
  assert.equal(h.doc.getElementById('hu-cq-note-preview').textContent, 'changed');
  h.select('draft', h.ed);
  h.right();
  assert.equal(h.action('copy'), null);
});

test('pending opens ignore superseded snapshots and disabled mounts', async t => {
  const h = fixture(t);
  const pending = [];
  const opened = [];
  h.hub.loadChunk = () => new Promise(resolve => pending.push(() => resolve({
    isOpen: () => false, openAt: x => opened.push(x), destroy() {},
  })));
  h.right();
  h.right(h.view, { clientX: 42 });
  pending[1]();
  pending[0]();
  await Promise.resolve();
  assert.deepEqual(opened, [42]);
  h.right();
  h.update({ featOrbitalContext: false });
  pending[2]();
  await Promise.resolve();
  assert.deepEqual(opened, [42]);
});

test('native side question uses Fiber store and sidebar ID, preserves draft and retries focus', t => {
  const h = fixture(t);
  const calls = [];
  h.ed.value = 'unsent';
  h.hub.getConvId = () => '';
  h.add(h.body, 'div', { 'data-testid': 'conversation-row-sidebar', 'data-selected': 'true', 'data-cascade-id': 'test' });
  const store = { dispatch: a => calls.push(a), getState() {} };
  h.view.__reactFiber$sample = { return: { child: { sibling: { pendingProps: { value: { store } } } } } };
  h.select('sample');
  h.right();
  h.action('btw').click();
  assert.deepEqual(calls.map(a => a.type), ['sidePanelV2/setContent', 'sidePanel/setContent', 'sidePanel/setSidePanelOpen',
    'sideQuestion/enqueueDraftSideQuestionQuote']);
  assert.equal(calls[0].payload.tabId, 'side_question__draft');
  assert.equal(calls[0].payload.content.type, 'sideQuestionView');
  assert.equal(calls[3].payload.parentCascadeId, 'test');
  assert.equal(calls[3].payload.text, 'sample');
  h.tick();
  const panel = h.add(h.body, 'div', { 'data-testid': 'side-question-panel' });
  const input = h.add(panel, 'div', { contenteditable: 'true' });
  h.tick(80);
  assert.equal(h.doc.activeElement, input);
  assert.equal(h.ed.value, 'unsent');
});

test('selection button precedes draft-only fallback, missing and occupied inputs are protected', t => {
  const h = fixture(t);
  let clicks = 0;
  const button = h.add(h.view, 'button', { 'data-testid': 'selection-btw-button' });
  button.addEventListener('click', () => clicks++);
  h.select('q'.repeat(1300));
  const run = () => { h.right(); h.action('btw').click(); };
  run();
  assert.equal(clicks, 1);
  assert.equal(h.ed.value, '');
  button.remove();
  run();
  assert.equal(h.ed.value, '/btw ' + 'q'.repeat(1200));
  run();
  assert.equal(h.notices.pop()[0], '主输入框有草稿，请先发送或清空');
  h.composer.setAttribute('data-side-panel-focus-scope', 'true');
  run();
  assert.equal(h.notices.pop()[0], '未找到主输入框');
});

for (const cmd of ['plan', 'compact', 'learn', 'grill-me']) {
  test('slash option and main send for /' + cmd, t => {
    const h = fixture(t, { featCodexQuote: false });
    const clicks = [];
    const list = h.add(h.body, 'div', { role: 'listbox' });
    for (const [label, attrs] of [[cmd + '-more', {}], [cmd, { 'aria-disabled': 'true' }],
      [cmd, { 'data-testid': 'menu-category-row' }], ['/' + cmd, {}]]) {
      const option = h.add(list, 'div', { role: 'option', ...attrs });
      option.textContent = label;
      option.addEventListener('click', () => clicks.push(label));
    }
    const panel = h.add(h.view, 'div', { 'data-testid': 'side-question-panel' });
    for (const parent of [panel, h.composer]) {
      h.add(parent, 'button', { 'data-testid': 'send-button' })
        .addEventListener('click', () => clicks.push(parent === panel ? 'side' : 'send'));
    }
    h.select('x'.repeat(1400));
    h.right();
    assert.equal(h.action('quote'), null);
    h.action(cmd).click();
    h.tick();
    assert.deepEqual(clicks, ['/' + cmd, 'send']);
    assert.equal(h.ed.value, '/' + cmd + (cmd === 'compact' ? '' : '\n' + 'x'.repeat(1200)));
  });
}

for (const reason of ['route', 'disconnect', 'typing', 'disable', 'timeout']) {
  test('slash polling respects ' + reason, t => {
    const h = fixture(t);
    let enters = 0;
    h.ed.addEventListener('keydown', e => { if (e.key === 'Enter') enters++; });
    h.right();
    h.action('learn').click();
    if (reason === 'route') h.hub.getConvId = () => 'next';
    if (reason === 'disconnect') h.ed.remove();
    if (reason === 'typing') h.ed.value += ' new draft';
    if (reason === 'disable') h.update({ featOrbitalContext: false });
    for (let i = 0; i < 9; i++) h.tick();
    assert.equal(enters, 0);
    h.tick();
    assert.equal(enters, Number(reason === 'timeout'));
  });
}

test('clipboard fallback selects a temporary read-only field and restores focus', async t => {
  const h = fixture(t);
  let copied;
  h.win.navigator.clipboard.writeText = async () => { throw Error('unavailable'); };
  const create = h.doc.createElement;
  h.doc.createElement = tag => {
    const el = create(tag);
    if (tag === 'textarea') el.select = () => el.focus();
    return el;
  };
  h.ed.focus();
  h.doc.execCommand = cmd => {
    assert.equal(cmd, 'copy');
    copied = h.doc.activeElement;
    return true;
  };
  h.select('plain text');
  h.right();
  h.key('Home');
  h.key(' ');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(copied.value, 'plain text');
  assert.ok(copied.readOnly && !copied.isConnected);
  assert.equal(h.doc.activeElement, h.ed);
  assert.equal(h.notices[0][0], '已复制选区');
});

test('fallback input event inserts a draft without sending and respects slash re-entry across opens', t => {
  const h = fixture(t);
  h.doc.execCommand = () => false;
  h.win.InputEvent = h.win.KeyboardEvent;
  const input = [];
  h.ed.addEventListener('input', e => input.push(e.data));
  h.right();
  h.action('btw').click();
  assert.equal(h.ed.value, '/btw ');
  h.right();
  h.action('learn').click();
  assert.equal(h.notices[0][0], '主输入框有草稿，请先发送或清空');
  h.ed.value = '';
  h.right();
  h.action('compact').click();
  h.right();
  h.action('learn').click();
  assert.deepEqual(input, ['/btw ', '/compact']);
  assert.equal(h.notices.length, 1);
  h.hub.emit('route:changed');
  h.tick();
  h.ed.value = '';
  h.right();
  h.action('learn').click();
  assert.equal(h.ed.value, '/learn');
});

test('Lexical zero-width-space composer, v2.34 menu-option-label and __reactContainer$ root work cleanly', t => {
  const h = fixture(t);
  h.ed.remove();
  const lex = h.add(h.composer, 'div', { contenteditable: 'true', 'data-lexical-editor': 'true' });
  lex.textContent = '\u200B  ';
  h.doc.execCommand = (cmd, _, value) => {
    if (cmd !== 'insertText') return false;
    lex.textContent = (lex.textContent || '') + value;
    return true;
  };
  let picked = 0;
  const opt = h.add(h.body, 'div', { id: 'typeahead-item-0', role: 'option' });
  const lbl = h.add(opt, 'span', { 'data-testid': 'menu-option-label' });
  lbl.textContent = 'compact';
  h.add(opt, 'span').textContent = '压缩当前上下文';
  opt.addEventListener('click', () => { picked++; });
  h.right();
  h.action('compact').click();
  h.tick();
  assert.equal(picked, 1);

  const dispatches = [];
  const store = { dispatch: a => dispatches.push(a), getState() { return {}; } };
  h.body.__reactContainer$root = { current: { memoizedProps: { value: { store } } } };
  h.hub.getConvId = () => 'conv-container-test';
  h.right();
  h.action('btw').click();
  assert.ok(dispatches.some(a => a.type === 'sidePanelV2/setContent'));
});
