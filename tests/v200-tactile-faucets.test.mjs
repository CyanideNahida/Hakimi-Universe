import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { hostDom, event, textarea, js, lazyStyles } from './tactile-dom.mjs';
import { createOrbitalDomHarness } from './orbital-dom.mjs';
import { sanitizeDiskSettings } from '../daemon/main.mjs';
import { FAUCET_DEFAULTS } from '../daemon/faucet-settings.mjs';
import { buildOrbitSkinCss, buildFeaturesCss } from '../scripts/build-and-install.mjs';
import { reorderArray, attachFlipDragReorder } from '../src/core/drag-reorder.js';

// Seed private model data in the VM only. Exercise production DOM handlers and settings events.
const bundle = new vm.Script(js
  .replace('function addAnnotation(quote, note)', 'window.quoteFixture = { addAnnotation, openCard, cqState }; function addAnnotation(quote, note)')
  .replace('let welcomeEntry = null;', `let welcomeEntry = null;
    window.seedGuest = () => {
      const guest = Object.values(GUEST_CATALOG).find(g => g.scripts?.length > 1 && resolveGuestAsset(g.scripts[1][7]));
      welcomeEntry = guest.scripts[0];
      return guest.scripts[1][8];
    };`)
  .replace('let welcomeIndex = 0;', 'let welcomeIndex = 0; window.welcomeSnap = () => ({ index: welcomeIndex, len: welcomeOrder.length, entry: welcomeEntry, order: welcomeOrder.slice() });'));
const pointer = (root, type, target, clientX = 0, clientY = 0, timeStamp = 200) =>
  root.dispatchEvent(event('pointer' + type, target, { clientX, clientY, timeStamp, pointerId: 1, button: 0 }));
const swipe = (node, dx, ms = 200) => {
  pointer(node, 'down', node, 0, 0, 0);
  pointer(node, 'move', node, dx);
  pointer(node, 'up', node, dx, 0, ms);
};

test('Native tactile features ship without trial faucet switches and compact windows suppress titleMenuBar drift', t => {
  const h = hostDom(t);
  h.api.openSettings();
  const view = h.doc.getElementById('agy-orbital-settings-view');
  assert.equal(FAUCET_DEFAULTS.length, 12);
  assert.equal(Object.keys(FAUCET_DEFAULTS).length, 12);
  assert.equal(view.querySelectorAll('[data-hu-pane="features"] [role="switch"]').length, 12);
  assert.doesNotMatch(view.innerHTML, /水龙头|data-orb-craft|expHeroCarousel|expDragReorder|expChronicleCalendar|expToastSwipe/);
  for (const key of ['expHeroCarousel', 'expDragReorder', 'expChronicleCalendar', 'expToastSwipe']) {
    assert.equal(Object.hasOwn(h.api.getSettings(), key), false);
    assert.equal(sanitizeDiskSettings({ [key]: false }), null);
  }
  assert.equal(view.querySelectorAll('.orb-adv-lab .orb-setting-row').length, 4);
  assert.equal(view.querySelector('.orb-sv-assets-grid'), null);
  assert.equal(view.querySelector('.orb-sv-assets-note'), null);
  const sysSec = view.querySelectorAll('[data-hu-pane="skin"] .orb-sv-section')[4];
  assert.ok(sysSec?.querySelector('.orb-setting-row [data-settings-archived-toggle="1"]'));
  // Compact frameless Antigravity windows intentionally omit title-menu-bar
  h.titleBar.remove();
  h.html.setAttribute('data-agy-compact', '');
  for (let i = 0; i < 4; i++) {
    h.api.relayout();
    h.flushRafs();
  }
  const canary = h.api.getDiagnostics().canary;
  assert.equal(canary.driftVisible, false);
  assert.equal(canary.missing.includes('titleMenuBar'), false);
});

function rows(root, selector) {
  const items = root.querySelectorAll(selector);
  let reads = 0;
  items.forEach((item, i) => { item.getBoundingClientRect = () => { reads++; return { top: 40 * i, height: 36 }; }; });
  return () => reads;
}
function drop(root, selector) {
  rows(root, selector);
  const handle = root.querySelector('.hu-drag-handle');
  pointer(root, 'down', handle);
  pointer(root, 'move', handle, 0, 46);
  pointer(root, 'up', handle, 0, 46);
}
test('FLIP measures once, cancels without mutation, commits once and detaches mid-flight', () => {
  const a = [1, 2, 3];
  assert.deepEqual(reorderArray(a, 2, 0), [3, 1, 2]);
  assert.deepEqual(reorderArray(a, -1, 0), a);
  assert.deepEqual(a, [1, 2, 3]);
  const { doc } = createOrbitalDomHarness();
  const root = doc.createElement('div');
  doc.body.appendChild(root);
  root.innerHTML = '<p></p><p></p><p></p>';
  const count = rows(root, 'p'), calls = [];
  const [first, second] = root.children;
  const detach = attachFlipDragReorder(root, { itemSelector: 'p', onReorder: (...args) => calls.push(args) });
  pointer(root, 'down', first);
  pointer(root, 'move', first, 0, 5);
  pointer(root, 'up', first, 0, 85);
  assert.deepEqual(calls, [], 'release alone cannot activate a drag');
  for (const action of ['cancel', 'escape', 'up', 'detach']) {
    const before = count();
    pointer(root, 'down', first);
    pointer(root, 'move', first, 0, 5);
    assert.equal(count(), before);
    for (const dy of [8, 40, 48]) pointer(root, 'move', first, 0, dy);
    assert.equal(count(), before + 3);
    assert.match(first.style.transform, /scale/);
    assert.match(second.style.transform, /-40px/);
    if (action === 'escape') (root.ownerDocument || root).dispatchEvent(event('keydown', root, { key: 'Escape' }));
    else if (action === 'detach') detach();
    else pointer(root, action, first, 0, 85);
    assert.equal(second.style.transform, '');
  }
  assert.deepEqual(calls, [[0, 2]]);
  assert.equal(root._listeners.get('pointerdown').size, 0);
});

test('Deck filters handles, re-reads IDs and preserves concurrent inserts', t => {
  const h = hostDom(t);
  textarea(h);
  const key = 'hu-prompt-snippets:v1';
  const save = ids => h.win.localStorage.setItem(key, JSON.stringify(ids.map(id => ({ id, title: id, text: id }))));
  save(['alpha', 'beta']);
  h.hot();
  const root = h.doc.getElementById('hu-deck-results');
  const handles = () => root.querySelectorAll('.hu-drag-handle').length;
  assert.equal(handles(), 2);
  h.change(h.modal().querySelector('input'), 'alpha');
  assert.equal(handles(), 0);
  h.change(h.modal().querySelector('input'), '');
  save(['new', 'alpha', 'beta']);
  drop(root, '[data-snippet]');
  assert.deepEqual(JSON.parse(h.win.localStorage.getItem(key)).map(v => v.id), ['new', 'beta', 'alpha']);
  h.update({ enabled: false });
  assert.equal(handles(), 0);
  h.update({ enabled: true });
  assert.equal(handles(), 3);
});

test('Expanded Codex card reorders the send model and cleans up in standby', t => {
  const h = hostDom(t, { featCodexQuote: true }, undefined, bundle);
  const { addAnnotation, openCard, cqState } = h.win.quoteFixture;
  addAnnotation('first');
  openCard();
  const list = h.doc.getElementById('hu-cq-list');
  assert.equal(list.querySelectorAll('.hu-drag-handle').length, 0);
  addAnnotation('second');
  assert.equal(list.querySelectorAll('.hu-drag-handle').length, 2);
  drop(list, '.hu-cq-item');
  assert.equal(cqState.items[0].quote, 'second');
  h.update({ enabled: false });
  assert.equal(list.querySelectorAll('.hu-drag-handle').length, 0);
});

test('Hero swipe has no chrome or toggle, uses natural-wait weighted progression and cleans up in standby', t => {
  const h = hostDom(t, {}, undefined, bundle);
  const view = h.doc.querySelector('.orb-hero-viewport');
  const bar = h.doc.getElementById('agy-orbital-statusbar');
  // No progress dots, arrows, numeric counter, or statusbar trial faucet switch
  assert.equal(h.doc.querySelector('.orb-hero-carousel-nav'), null);
  assert.equal(bar.querySelector('[data-sb-btn="tactile-lab"]'), null);
  assert.equal(view.getAttribute('data-carousel'), '1');

  // Host reduced motion keeps the gesture functional without moving the portrait.
  assert.equal(h.html.getAttribute('data-agy-motion'), 'off');
  pointer(view, 'down', view, 0, 0, 0);
  pointer(view, 'move', view, 15);
  assert.ok(!view.style.transform);
  pointer(view, 'up', view, 15, 0, 200);

  // Short drag snaps back without advancing
  const start = h.win.welcomeSnap();
  swipe(view, 15);
  assert.equal(h.win.welcomeSnap().index, start.index);
  assert.equal(view.style.transform, '');

  // Left swipe advances through the natural weighted welcome sequence
  swipe(view, -60);
  const afterLeft = h.win.welcomeSnap();
  assert.equal(afterLeft.index, 1);
  assert.ok(afterLeft.entry);

  // Right swipe also advances via the exact same natural weighted engine (not a fixed reverse deck)
  swipe(view, 60);
  const afterRight = h.win.welcomeSnap();
  assert.ok(afterRight.index === 2 || (afterLeft.entry[7]?.startsWith('guest:') && afterRight.index === 1));

  // Force one same-index guest follow-up, then advance normally through wrap.
  const expectedGuest = h.win.seedGuest();
  const guest = h.win.welcomeSnap();
  vm.runInContext('Math.random = () => 0', h.ctx);
  swipe(view, -17, 20);
  const followup = h.win.welcomeSnap();
  assert.equal(followup.index, guest.index);
  assert.notEqual(followup.entry[8], guest.entry[8]);
  assert.equal(followup.entry[8], expectedGuest);

  vm.runInContext('Math.random = () => 0.8', h.ctx);
  let wrapped = false;
  for (let i = 0; i < start.len; i++) {
    const before = h.win.welcomeSnap();
    swipe(view, -17, 20);
    const after = h.win.welcomeSnap();
    assert.equal(after.index, (before.index + 1) % before.len);
    assert.notEqual(after.entry, before.entry);
    if (after.index === 0) { wrapped = true; break; }
  }
  assert.equal(wrapped, true);
  assert.equal(h.doc.querySelector('.orb-hero-carousel-nav'), null);

  // Standby detaches swipe listeners cleanly and re-enable restores them
  pointer(view, 'down', view);
  pointer(view, 'move', view, 60);
  h.update({ enabled: false });
  assert.equal(view._listeners.get('pointermove').size, 0);
  assert.equal(view.getAttribute('data-carousel'), null);
  const frozen = h.win.welcomeSnap().index;
  swipe(view, -60);
  assert.equal(h.win.welcomeSnap().index, frozen);
  h.update({ enabled: true });
  assert.equal(h.doc.querySelector('.orb-hero-viewport').getAttribute('data-carousel'), '1');
});

test('Skin stays at baseline and tactile CSS avoids costly filters', () => {
  assert.ok(Buffer.byteLength(buildOrbitSkinCss()) <= 225852);
  for (const css of [buildFeaturesCss(), lazyStyles.chronicle, lazyStyles.commandDeck, lazyStyles.codexQuote]) {
    assert.doesNotMatch(css, /mask-image|backdrop-filter/);
  }
});

test('FLIP cancels when rows move or the container detaches before drop', () => {
  for (const detachRoot of [false, true]) {
    const { doc } = createOrbitalDomHarness();
    const root = doc.body.appendChild(doc.createElement('div'));
    root.innerHTML = '<p></p><p></p>';
    rows(root, 'p');
    const [a, b] = root.children;
    const detach = attachFlipDragReorder(root, { itemSelector: 'p', onReorder: () => assert.fail('stale order') });
    pointer(root, 'down', a);
    pointer(root, 'move', a, 0, 46);
    if (detachRoot) root.remove();
    else { a.remove(); root.appendChild(a); }
    pointer(root, 'up', a);
    assert.equal(a.style.transform, '');
    assert.equal(b.style.transform, '');
    detach();
  }
});
