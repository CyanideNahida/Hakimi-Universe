import test from 'node:test';
import assert from 'node:assert/strict';
import { hostDom, event } from './tactile-dom.mjs';

function makeHighlightEnv(win, doc) {
  const highlights = new Map();
  win.CSS = { highlights };
  win.Highlight = class Highlight {
    constructor(...ranges) { this.ranges = ranges; }
    get size() { return this.ranges.length; }
  };
  doc.createRange = () => ({
    startContainer: null,
    startOffset: 0,
    endContainer: null,
    endOffset: 0,
    setStart(n, o) { this.startContainer = n; this.startOffset = o; },
    setEnd(n, o) { this.endContainer = n; this.endOffset = o; },
  });
  return highlights;
}

function runTimer(h, ms) {
  const entry = [...h.activeTimeouts].find(([, v]) => v.ms === ms);
  assert.ok(entry, 'missing timer ' + ms);
  h.activeTimeouts.delete(entry[0]);
  entry[1].fn();
}

test('Orbital Feel Engine A: CSS.highlights 5-step velvet ink batches deltas, skips code/tables, caps at 48 ranges and goes 0-timer idle', t => {
  let highlights, resp, paragraph, code;
  const h = hostDom(t, { featOrbitalFeel: true }, ({ win, doc, html, rightPane }) => {
    html.removeAttribute('data-agy-motion');
    highlights = makeHighlightEnv(win, doc);
    const cv = rightPane.appendChild(doc.createElement('div'));
    cv.setAttribute('data-testid', 'conversation-view');
    resp = cv.appendChild(doc.createElement('div'));
    resp.setAttribute('data-testid', 'agent-response');
    paragraph = resp.appendChild(doc.createElement('p'));
    code = resp.appendChild(doc.createElement('pre'));
  });

  const respObs = h.observers.find(o => o.target === resp && o.options.characterData);
  assert.ok(respObs, 'Response MutationObserver should attach to latest agent-response');

  const textNode = h.doc.createTextNode('hello');
  paragraph.appendChild(textNode);

  const codeText = h.doc.createTextNode('const x = 1;');
  code.appendChild(codeText);

  respObs.observer.cb([
    { type: 'childList', target: paragraph, addedNodes: [textNode] },
    { type: 'childList', target: code, addedNodes: [codeText] },
  ]);

  // 52ms batch flush populates hu-ink-0 with only the paragraph text (code skipped)
  runTimer(h, 52);
  assert.equal(highlights.get('hu-ink-0')?.size, 1);
  assert.equal(highlights.get('hu-ink-0').ranges[0].startContainer, textNode);

  // Advance 5 steps (60ms each) through hu-ink-1..4 until drained and 0 timers remain
  for (let step = 1; step <= 4; step++) {
    runTimer(h, 60);
    assert.equal(highlights.get('hu-ink-' + step)?.size, 1);
    assert.equal(highlights.has('hu-ink-' + (step - 1)), false);
  }
  runTimer(h, 60);
  assert.equal(highlights.size, 0);
  assert.equal([...h.activeTimeouts.values()].filter(v => v.ms === 52 || v.ms === 60).length, 0);

  // Cap at 48 ranges when flooded with 60 characterData deltas
  const flood = [];
  for (let i = 0; i < 60; i++) {
    const tn = h.doc.createTextNode('tok' + i);
    paragraph.appendChild(tn);
    flood.push({ type: 'characterData', target: tn, oldValue: '' });
  }
  respObs.observer.cb(flood);
  runTimer(h, 52);
  assert.ok(highlights.get('hu-ink-0').size <= 48);

  // Disable faucet removes all CSS.highlights keys and unloads lazy CSS
  h.update({ featOrbitalFeel: false });
  assert.equal(highlights.size, 0);
  assert.equal(h.doc.head.querySelector('style[data-hu-chunk="orbital-feel"]'), null);
});

test('Orbital Feel cancels both ink timers on visible blur and resumes with fresh text only', t => {
  let highlights, resp;
  const h = hostDom(t, { featOrbitalFeel: true }, ({ win, doc, html, rightPane }) => {
    html.removeAttribute('data-agy-motion');
    highlights = makeHighlightEnv(win, doc);
    const cv = rightPane.appendChild(doc.createElement('div'));
    cv.setAttribute('data-testid', 'conversation-view');
    resp = cv.appendChild(doc.createElement('div'));
    resp.setAttribute('data-testid', 'agent-response');
  });
  const inkObserver = () => h.observers.find(o =>
    o.target === resp && o.options.characterDataOldValue && o.observer.connected)?.observer;
  const inkTimers = () => [...h.activeTimeouts.values()].map(v => v.ms).filter(ms => ms === 52 || ms === 60);
  const append = (observer, text) => {
    const node = resp.appendChild(h.doc.createTextNode(text));
    observer.cb([{ type: 'childList', target: resp, addedNodes: [node] }]);
    return node;
  };
  const initial = inkObserver();
  append(initial, 'first');
  runTimer(h, 52);
  append(initial, 'pending');
  assert.equal(highlights.get('hu-ink-0').size, 1);
  assert.deepEqual(inkTimers().sort(), [52, 60]);

  h.target.dispatchEvent(event('blur', h.target));
  assert.equal(h.doc.hidden, false);
  assert.equal(highlights.size, 0);
  assert.deepEqual(inkTimers(), []);
  append(initial, 'late mutation');
  assert.deepEqual(inkTimers(), []);

  h.target.dispatchEvent(event('focus', h.target));
  assert.deepEqual(inkTimers(), []);
  const fresh = append(inkObserver(), 'fresh');
  runTimer(h, 52);
  assert.equal(highlights.get('hu-ink-0').size, 1);
  assert.equal(highlights.get('hu-ink-0').ranges[0].startContainer, fresh);
});

test('Orbital Feel Engine B: FastDOM smooth caret glides on focus/typing, yields on IME/selection/blur/reduced-motion and cleans up', t => {
  let editor, caretRect, isCollapsed;
  const h = hostDom(t, { featOrbitalFeel: true }, ({ win, doc, html, composer }) => {
    html.removeAttribute('data-agy-motion');
    editor = composer.appendChild(doc.createElement('div'));
    editor.setAttribute('contenteditable', 'true');
    editor._rect = { left: 400, top: 680, width: 600, height: 48, right: 1000, bottom: 728 };
    editor.focus = () => { doc.activeElement = editor; };
    caretRect = { left: 420, top: 688, width: 0, height: 20 };
    isCollapsed = true;
    win.getSelection = () => ({
      rangeCount: 1,
      isCollapsed,
      anchorNode: editor,
      getRangeAt: () => ({
        cloneRange: () => ({
          collapse() {},
          getClientRects: () => [caretRect],
          getBoundingClientRect: () => caretRect,
        }),
      }),
    });
  });

  editor.focus();
  h.doc.dispatchEvent(event('focusin', editor));
  h.flushRafs();

  const caret = h.doc.getElementById('hu-smooth-caret');
  assert.ok(caret, 'Smooth caret overlay created on focus');
  assert.equal(caret.getAttribute('data-vis'), '1');
  assert.equal(caret.getAttribute('data-jump'), '1');
  assert.equal(caret.style.transform, 'translate3d(420px, 688px, 0)');
  assert.equal(caret.style.height, '20px');
  assert.equal(editor.getAttribute('data-hu-smooth-caret'), '1');

  // Typing glides without jump attribute
  caretRect = { left: 432, top: 688, width: 0, height: 20 };
  h.doc.dispatchEvent(event('input', editor));
  h.flushRafs();
  assert.equal(caret.getAttribute('data-jump'), null);
  assert.equal(caret.style.transform, 'translate3d(432px, 688px, 0)');
  assert.equal(caret.getAttribute('data-typing'), '1');

  // IME composition immediately restores native caret and hides overlay
  h.doc.dispatchEvent(event('compositionstart', editor));
  assert.equal(caret.getAttribute('data-vis'), null);
  assert.equal(editor.getAttribute('data-hu-smooth-caret'), null);

  const external = h.body.appendChild(h.doc.createElement('section'));
  const observer = h.observers.find(o => o.target === h.body && o.observer.connected &&
    String(o.observer.cb).includes('registry.onDomMutation'));
  observer.observer.cb([{ target: external, addedNodes: [], removedNodes: [] }]);
  runTimer(h, 240);
  h.flushRafs();
  assert.equal(caret.getAttribute('data-vis'), null);
  assert.equal(editor.getAttribute('data-hu-smooth-caret'), null);

  // Composition end resumes smooth caret
  h.doc.dispatchEvent(event('compositionend', editor));
  h.flushRafs();
  assert.equal(caret.getAttribute('data-vis'), '1');
  assert.equal(editor.getAttribute('data-hu-smooth-caret'), '1');

  // Non-collapsed selection hides overlay and restores native selection caret
  isCollapsed = false;
  h.doc.dispatchEvent(event('selectionchange', h.doc));
  h.flushRafs();
  assert.equal(caret.getAttribute('data-vis'), null);
  assert.equal(editor.getAttribute('data-hu-smooth-caret'), null);

  // Collapse again, then reduced-motion disables smoothly
  isCollapsed = true;
  h.doc.dispatchEvent(event('selectionchange', h.doc));
  h.flushRafs();
  assert.equal(caret.getAttribute('data-vis'), '1');

  h.html.setAttribute('data-agy-motion', 'off');
  h.hub.emit('settings:changed', h.api.getSettings());
  assert.equal(caret.getAttribute('data-vis'), null);
  assert.equal(editor.getAttribute('data-hu-smooth-caret'), null);

  // Re-enable motion and blur cleanly removes state
  h.html.removeAttribute('data-agy-motion');
  h.hub.emit('settings:changed', h.api.getSettings());
  h.flushRafs();
  assert.equal(caret.getAttribute('data-vis'), '1');
  h.doc.dispatchEvent(event('focusout', editor));
  assert.equal(caret.getAttribute('data-vis'), null);
  assert.equal(editor.getAttribute('data-hu-smooth-caret'), null);

  // Disabling feature removes overlay node and chunk CSS cleanly
  h.update({ featOrbitalFeel: false });
  assert.equal(h.doc.getElementById('hu-smooth-caret'), null);
  assert.equal(h.doc.head.querySelector('style[data-hu-chunk="orbital-feel"]'), null);
});

test('Orbital Feel caret never blinks or bleeds through on other pages, blur, occlusion, or route changes', t => {
  let editor, hitNode;
  const h = hostDom(t, { featOrbitalFeel: true }, ({ win, doc, html, composer }) => {
    html.removeAttribute('data-agy-motion');
    editor = composer.appendChild(doc.createElement('div'));
    editor.setAttribute('contenteditable', 'true');
    editor._rect = { left: 400, top: 680, width: 600, height: 48, right: 1000, bottom: 728 };
    editor.focus = () => { doc.activeElement = editor; };
    hitNode = editor;
    doc.elementFromPoint = () => hitNode;
    win.getSelection = () => ({
      rangeCount: 1,
      isCollapsed: true,
      anchorNode: editor,
      getRangeAt: () => ({
        cloneRange: () => ({
          collapse() {},
          getClientRects: () => [{ left: 420, top: 688, width: 0, height: 20 }],
          getBoundingClientRect: () => ({ left: 420, top: 688, width: 0, height: 20 }),
        }),
      }),
    });
  });

  editor.focus();
  h.doc.dispatchEvent(event('focusin', editor));
  h.flushRafs();
  const caret = h.doc.getElementById('hu-smooth-caret');
  assert.equal(caret.getAttribute('data-vis'), '1');

  // CSS guard: base #hu-smooth-caret must stay display:none without unconditional blink animation
  const styleText = h.doc.head.querySelector('style[data-hu-chunk="orbital-feel"]')?.textContent || '';
  const baseRule = styleText.match(/#hu-smooth-caret\{[^}]+\}/)?.[0] || '';
  assert.ok(baseRule.includes('display:none'), 'hidden caret must be display:none');
  assert.ok(!baseRule.includes('animation:'), 'hidden caret must not animate opacity when inactive');

  // Occluded by another page/panel (Powertools, Plugins, Monitor, Settings) -> immediately hidden
  const otherPage = h.body.appendChild(h.doc.createElement('div'));
  hitNode = otherPage;
  h.hub.emit('settings:changed', h.api.getSettings());
  h.flushRafs();
  assert.equal(caret.getAttribute('data-vis'), null);
  assert.equal(editor.getAttribute('data-hu-smooth-caret'), null);

  // Restore visibility, then route change hides immediately
  hitNode = editor;
  h.doc.dispatchEvent(event('focusin', editor));
  h.flushRafs();
  assert.equal(caret.getAttribute('data-vis'), '1');
  h.hub.emit('route:changed', { convId: 'other-page' });
  assert.equal(caret.getAttribute('data-vis'), null);
  assert.equal(editor.getAttribute('data-hu-smooth-caret'), null);

  // Window blur hides immediately
  h.doc.dispatchEvent(event('focusin', editor));
  h.flushRafs();
  assert.equal(caret.getAttribute('data-vis'), '1');
  h.target.dispatchEvent(event('blur', h.target));
  assert.equal(caret.getAttribute('data-vis'), null);
  h.doc.dispatchEvent(event('selectionchange', h.doc));
  h.flushRafs();
  assert.equal(caret.getAttribute('data-vis'), null);
  h.target.dispatchEvent(event('focus', h.target));
  h.flushRafs();
  assert.equal(caret.getAttribute('data-vis'), '1');
  assert.equal(caret.getAttribute('data-jump'), '1');
});
