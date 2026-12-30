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
  h.hub.emit('visibility:changed', { visible: false, focused: false });
  assert.equal(h.doc.getElementById('hu-pulse-beam'), null);
  assert.equal(h.composer.getAttribute('data-hu-beam'), null);

  // Visible again restores beam; removing stop button removes beam
  h.doc.hidden = false;
  h.hub.emit('visibility:changed', { visible: true, focused: true });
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
