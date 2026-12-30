import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hostDom, event, lazyStyles } from './tactile-dom.mjs';

const CHUNK = 'orbital-pulse';
const STYLE_SEL = 'style[data-hu-chunk="orbital-pulse"]';

function add(doc, parent, tag, attrs = {}) {
  const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent.appendChild(el);
  return el;
}

function makeFixture(t, settings = {}) {
  const h = hostDom(t, { featOrbitalPulse: true, ...settings }, ({ doc, body, composer }) => {
    doc.title = 'Hakimi Universe - Antigravity';
    composer.className = 'surface-composer-card';
    add(doc, body, 'main', { 'data-testid': 'conversation-view' });
  });
  const addRow = (id, { selected = false, spinner = false, task = false, waiting = false } = {}) => {
    const row = add(h.doc, h.body, 'div', {
      'data-testid': 'conversation-row-sidebar',
      'data-cascade-id': id,
      'data-selected': selected ? 'true' : 'false',
    });
    if (spinner) add(h.doc, row, 'span', { 'data-testid': 'status-loading-spinner' });
    if (task) add(h.doc, row, 'span', { 'data-testid': 'status-task-running' });
    if (waiting) add(h.doc, row, 'span', { 'data-testid': 'status-waiting' });
    return row;
  };
  const sync = () => h.hub.emit('settings:changed', h.api.getSettings());
  return { ...h, addRow, sync };
}

test('Orbital Pulse stub & CSS stay compact, theme-aware, pixel-ready and reduced-motion safe', () => {
  assert.ok(fs.statSync('src/features/orbital-pulse.js').size <= 1536);
  const css = lazyStyles[CHUNK + '.css'];
  assert.ok(css && Buffer.byteLength(css, 'utf8') <= 2600);
  for (const marker of ['data-hu-pulse="running"', 'data-hu-pulse="waiting"', 'data-hu-pulse="done"', '#hu-pulse-beam', 'data-orbital-element="pixel"', 'data-agy-motion="off"', 'prefers-reduced-motion']) {
    assert.ok(css.includes(marker), 'missing CSS marker: ' + marker);
  }
});

test('Pulse slides a clipped strip and disables row and beam animation layers in the background', () => {
  const css = lazyStyles[CHUNK + '.css'];
  assert.match(css, /\[data-hu-pulse="running"\]::after\{[^}]*left:0;width:45%/);
  assert.match(css, /@keyframes hu-pulse-row\{0%\{transform:translate3d\(-110%,0,0\)\}100%\{transform:translate3d\(240%,0,0\)\}\}/);
  assert.doesNotMatch(css, /background-position|:is\([^)]*::/);
  assert.match(css, /html\[data-agy-motion="off"\],html\[data-hu-bg="1"\]\{[^{}]*::before,[^{}]*::after,[^{}]*\.hu-pulse-sweep\{animation:none !important;will-change:auto !important/);
});

test('Sidebar multi-session lightband stays idle at cold boot, tracks running, waiting, background completion and title prefix cleanly', t => {
  const h = makeFixture(t);
  assert.equal(h.doc.head.querySelector(STYLE_SEL), null);
  assert.equal(h.doc.getElementById('hu-pulse-beam'), null);
  assert.equal(h.html.getAttribute('data-hu-unread'), null);

  const r1 = h.addRow('conv-a', { selected: true });
  const r2 = h.addRow('conv-b', { selected: false, spinner: true });
  const r3 = h.addRow('conv-c', { selected: false, waiting: true });
  h.sync();
  assert.ok(h.doc.head.querySelector(STYLE_SEL));

  assert.equal(r1.getAttribute('data-hu-pulse'), null);
  assert.equal(r2.getAttribute('data-hu-pulse'), 'running');
  assert.equal(r3.getAttribute('data-hu-pulse'), 'waiting');
  assert.equal(h.html.getAttribute('data-hu-active-sessions'), '2');
  assert.equal(h.doc.title, 'Hakimi Universe - Antigravity');

  // Background r2 finishes -> marked done + [1] title prefix
  r2.querySelector('[data-testid="status-loading-spinner"]').remove();
  h.sync();
  assert.equal(r2.getAttribute('data-hu-pulse'), 'done');
  assert.equal(h.html.getAttribute('data-hu-unread'), '1');
  assert.equal(h.doc.title, '[1] Hakimi Universe - Antigravity');

  // Clicking r2 clears done badge and restores title
  h.doc.dispatchEvent(event('click', r2));
  assert.equal(r2.getAttribute('data-hu-pulse'), null);
  assert.equal(h.html.getAttribute('data-hu-unread'), null);
  assert.equal(h.doc.title, 'Hakimi Universe - Antigravity');

  // Native (N) title prefix is respected without double-prefixing
  h.doc.title = '(2) Hakimi Universe - Antigravity';
  add(h.doc, r2, 'span', { 'data-testid': 'status-task-running' });
  h.sync();
  r2.querySelector('[data-testid="status-task-running"]').remove();
  h.sync();
  assert.equal(h.html.getAttribute('data-hu-unread'), '1');
  assert.equal(h.doc.title, '(2) Hakimi Universe - Antigravity');
});

test('Visible blur removes the beam but keeps sidebar completion and unread title tracking live', t => {
  const h = makeFixture(t);
  const beam = () => h.doc.getElementById('hu-pulse-beam');
  const title = h.doc.title;
  add(h.doc, h.composer, 'button', { 'data-testid': 'input-stop-button' });
  const first = h.addRow('first', { spinner: true });
  const second = h.addRow('second', { waiting: true });
  h.sync();
  assert.equal(h.doc.hasFocus, undefined);
  assert.equal(h.hub.canAnimate(), true);
  assert.ok(beam());

  h.target.dispatchEvent(event('blur', h.target));
  assert.equal(h.doc.hidden, false);
  assert.equal(h.hub.canAnimate(), false);
  assert.equal(h.html.getAttribute('data-hu-bg'), '1');
  assert.equal(beam(), null);
  assert.equal(h.composer.getAttribute('data-hu-beam'), null);

  // Exercise the shared mutation path without relying on a settings or focus change.
  const { observer } = h.observers.find(o => o.target === h.body && o.observer.connected &&
    o.options.childList && o.options.subtree && !o.options.attributes);
  function finish(row) {
    const status = row.querySelector('span');
    status.remove();
    observer.cb([{ target: row, addedNodes: [], removedNodes: [status] }]);
    const [id, { fn }] = [...h.activeTimeouts].find(([, timer]) => timer.ms === 240);
    h.activeTimeouts.delete(id);
    fn();
  }
  finish(first);
  assert.equal(first.getAttribute('data-hu-pulse'), 'done');
  assert.equal(h.html.getAttribute('data-hu-active-sessions'), '1');
  assert.equal(h.doc.title, '[1] ' + title);
  finish(second);
  assert.equal(second.getAttribute('data-hu-pulse'), 'done');
  assert.equal(h.html.getAttribute('data-hu-active-sessions'), null);
  assert.equal(h.html.getAttribute('data-hu-unread'), '2');
  assert.equal(h.doc.title, '[2] ' + title);
  assert.equal(beam(), null);

  h.target.dispatchEvent(event('focus', h.target));
  assert.equal(h.html.getAttribute('data-hu-bg'), null);
  assert.ok(beam());
  assert.equal(h.doc.title, '[2] ' + title);
  h.target.dispatchEvent(event('blur', h.target));
  h.features.teardown();
  assert.equal(h.html.getAttribute('data-hu-bg'), null);
  assert.equal(h.doc.title, title);
});

test('1px composer work beam mounts only while main chat generates, ignores side panel and hidden tabs, and tears down cleanly', t => {
  const h = makeFixture(t);
  assert.equal(h.composer.getAttribute('data-hu-beam'), null);
  assert.equal(h.doc.getElementById('hu-pulse-beam'), null);

  // Side-panel stop button must NOT trigger main composer beam
  const side = add(h.doc, h.body, 'div', { 'data-testid': 'side-question-panel' });
  add(h.doc, side, 'button', { 'data-testid': 'input-stop-button' });
  h.sync();
  assert.equal(h.doc.getElementById('hu-pulse-beam'), null);

  // Main composer cancel button triggers crisp 1px beam
  const stopBtn = add(h.doc, h.composer, 'button', { 'data-testid': 'input-cancel-button' });
  h.sync();
  const beam = h.doc.getElementById('hu-pulse-beam');
  assert.ok(beam);
  assert.equal(beam.tagName, 'SPAN');
  assert.equal(beam.parentElement, h.composer);
  assert.equal(beam.getAttribute('data-hu-owner'), 'orbitalPulse');
  assert.equal(h.composer.getAttribute('data-hu-beam'), 'active');

  // Hidden tab immediately tears down beam (0 idle GPU layers)
  h.doc.hidden = true;
  h.doc.dispatchEvent(event('visibilitychange', h.doc));
  assert.equal(h.html.getAttribute('data-hu-bg'), '1');
  assert.equal(h.doc.getElementById('hu-pulse-beam'), null);
  assert.equal(h.composer.getAttribute('data-hu-beam'), null);

  // Focus alone must not wake a still-hidden tab.
  h.target.dispatchEvent(event('blur', h.target));
  h.target.dispatchEvent(event('focus', h.target));
  assert.equal(h.html.getAttribute('data-hu-bg'), '1');
  assert.equal(h.doc.getElementById('hu-pulse-beam'), null);

  // Visible again restores beam; removing stop button removes beam
  h.doc.hidden = false;
  h.doc.dispatchEvent(event('visibilitychange', h.doc));
  assert.equal(h.html.getAttribute('data-hu-bg'), null);
  assert.ok(h.doc.getElementById('hu-pulse-beam'));
  stopBtn.remove();
  h.sync();
  assert.equal(h.doc.getElementById('hu-pulse-beam'), null);
  assert.equal(h.composer.getAttribute('data-hu-beam'), null);

  // Selected row loading-spinner triggers beam, whereas task-running alone does not
  const selected = h.addRow('conv-main', { selected: true, task: true });
  h.sync();
  assert.equal(h.doc.getElementById('hu-pulse-beam'), null);
  const spin = add(h.doc, selected, 'span', { 'data-testid': 'status-loading-spinner' });
  h.sync();
  assert.ok(h.doc.getElementById('hu-pulse-beam'));

  // Disable feature restores everything and unloads chunk CSS
  h.update({ featOrbitalPulse: false });
  assert.equal(h.doc.getElementById('hu-pulse-beam'), null);
  assert.equal(selected.getAttribute('data-hu-pulse'), null);
  assert.equal(h.doc.head.querySelector(STYLE_SEL), null);
  assert.equal(h.html.getAttribute('data-hu-unread'), null);
  assert.equal(h.html.getAttribute('data-hu-active-sessions'), null);
  spin.remove();
});

test('Cold Chinese approval loads Pulse without taking ownership of a foreign title counter', t => {
  const h = makeFixture(t);
  h.doc.title = '[2] Title';
  const row = h.addRow('pending');
  add(h.doc, row, 'span', { 'aria-label': '审批' });
  h.sync();
  assert.ok(h.doc.head.querySelector(STYLE_SEL));
  assert.equal(row.getAttribute('data-hu-pulse'), 'waiting');
  assert.equal(h.doc.title, '[2] Title');
  h.update({ featOrbitalPulse: false });
  assert.equal(h.doc.title, '[2] Title');
});
