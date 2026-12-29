import test from 'node:test';
import assert from 'node:assert/strict';
import { diffDigitSlots, renderNumberFlow } from '../src/core/number-flow.js';
import { createOrbitalToast } from '../src/core/toast.js';
import { computeFloatingPosition as place } from '../src/core/floating.js';
import { createOrbitalDomHarness } from './orbital-dom.mjs';
import { FAUCET_DEFAULTS } from '../daemon/faucet-settings.mjs';
import { buildOrbitSkinCss } from '../scripts/build-and-install.mjs';

for (const [from, to, direction, count] of [
  ['99', '100', 'up', 2], ['36%', '18%', 'down', 2], ['48.3', '51.2', 'up', 3],
  ['-1,234.5 k', '-1,234.6 k', 'down', 1], ['999k', '1M', 'up', 1],
]) {
  test('Number flow preserves exact text from ' + from + ' to ' + to, () => {
    const { doc } = createOrbitalDomHarness();
    const el = doc.createElement('span');
    el.ownerDocument = doc;
    renderNumberFlow(el, from);
    assert.equal(el.textContent, from);
    assert.ok(el.children.every(node => !node.dataset.prev));
    renderNumberFlow(el, to);
    assert.equal(el.textContent, to);
    const changed = el.children.filter(node => node.dataset.roll);
    assert.equal(changed.length, count);
    assert.ok(changed.every(node => node.dataset.roll === direction && /^\d$/.test(node.dataset.prev)));
    assert.equal(diffDigitSlots(from, to).filter(slot => slot.roll).length, count);
    el.replaceChildren = () => assert.fail('repeated value rewrote nodes');
    el.dataset = Object.freeze(el.dataset);
    renderNumberFlow(el, to);
  });
}

test('Explicit initial value and all motion overrides', () => {
  for (const mode of ['on', 'data-agy-motion', 'media']) {
    const { doc } = createOrbitalDomHarness();
    if (mode === 'data-agy-motion') doc.documentElement.setAttribute(mode, 'off');
    doc.defaultView = { matchMedia: query => ({ matches: mode === 'media' && query === '(prefers-reduced-motion: reduce)' }) };
    const el = doc.createElement('span');
    el.ownerDocument = doc;
    renderNumberFlow(el, '42 天', { animateFrom: '00 天' });
    assert.equal(el.textContent, '42 天');
    assert.equal(Boolean(el.children[0].dataset.prev), mode === 'on');
  }
});

function fixture() {
  const { doc } = createOrbitalDomHarness();
  let time = 0, id = 0;
  const timers = new Map();
  const win = {
    performance: { now: () => time },
    setTimeout(fn, ms) { timers.set(++id, { fn, at: time + ms }); return id; },
    clearTimeout(key) { timers.delete(key); },
  };
  doc.documentElement.setAttribute('data-agy-motion', 'off');
  const stack = createOrbitalToast({ win, doc });
  return { doc, stack, timers, root: () => doc.getElementById('agy-orbital-toast-stack'),
    advance(ms) {
      time += ms;
      for (const timer of timers.values()) if (timer.at <= time) timer.fn();
    } };
}

test('Toast eviction, click removal, safe mode, destruction and stale callbacks', () => {
  const { doc, root, timers, stack } = fixture();
  assert.equal(root(), null);
  for (const msg of ['A', 'B', 'C', 'D']) stack.show(msg);
  assert.equal(root().textContent, 'BCD');
  assert.deepEqual(root().children.map(el => el.getAttribute('data-index')), ['2', '1', '0']);
  assert.equal(root().getAttribute('data-motion'), 'off');
  assert.equal(timers.size, 3);
  root().children[1].click();
  assert.equal(root().textContent, 'BD');
  stack.clear();
  assert.equal(timers.size, 0);
  doc.documentElement.setAttribute('data-orb-safe-mode', '1');
  stack.show('blocked');
  assert.equal(root(), null);
  doc.documentElement.removeAttribute('data-orb-safe-mode');
  stack.show('again');
  stack.destroy();
  stack.show('stale');
  assert.equal(root(), null);
  assert.equal(timers.size, 0);
});

test('Hover preserves remaining timeout and pauses incoming toasts', () => {
  const { stack, root, timers, advance } = fixture();
  stack.toast('first');
  advance(3000);
  root().dispatchEvent({ type: 'mouseenter' });
  stack.show('second', { durationMs: 400 });
  assert.equal(timers.size, 0);
  advance(5000);
  root().dispatchEvent({ type: 'mouseleave' });
  advance(200);
  assert.equal(root().textContent, 'second');
  advance(200);
  assert.equal(root(), null);
  assert.equal(timers.size, 0);
});

const rect = { left: 90, right: 110, width: 20, top: 90, bottom: 110, height: 20 };
const size = { width: 60, height: 30 };
const viewport = { width: 200, height: 200 };
test('Floating resolves all six placements and flips each vertical side', () => {
  for (const side of ['top', 'bottom']) {
    for (const [suffix, left] of [['-start', 90], ['-end', 50], ['', 70]]) {
      const placement = side + suffix;
      assert.deepEqual(place(rect, size, viewport, { placement }), {
        placement, left, top: side === 'top' ? 52 : 118, maxHeight: 184,
      });
      const top = side === 'top' ? 0 : 180;
      assert.equal(place({ ...rect, top, bottom: top + 20 }, size, viewport, { placement }).placement,
        (top ? 'top' : 'bottom') + suffix);
    }
  }
});

test('Floating clamps oversized panels, keeps ties and respects disabled options', () => {
  assert.deepEqual(place(rect, { width: 300, height: 300 }, viewport),
    { left: 8, top: 8, placement: 'top-start', maxHeight: 184 });
  assert.equal(place(rect, size, { width: 40, height: 40 }).maxHeight, 80);
  assert.equal(place(rect, size, { width: 100, height: 120 }).left, 32);
  assert.equal(place({ ...rect, top: 2 }, size, viewport, { shift: false, flip: false }).top, -36);
});

test('Tactile UI preserves the skin byte baseline and ten faucet keys', () => {
  const normalized = buildOrbitSkinCss().replace(/v\d+\.\d+\.\d+(?:\.\d+)?(?:-[a-z0-9.]+)?/i, 'v0.0.0');
  assert.ok(Buffer.byteLength(normalized) <= 226370);
  assert.equal(Object.keys(FAUCET_DEFAULTS).length, 10);
});

test('Anti-flicker CSS removes full-width mask-image offscreen passes and border transitions', () => {
  const css = buildOrbitSkinCss();
  assert.doesNotMatch(css, /#agy-orbital-pixel-sky\{[^}]*mask-image/i);
  assert.doesNotMatch(css, /\.orb-frame-box\{[^}]*transition:\s*border-color/i);
});

test('Archived conversations daemon helpers list, sort, and unarchive safely', async () => {
  const { listArchivedConversations, unarchiveConversation } = await import('../daemon/telemetry.mjs');
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    if (url.endsWith('/ListConversations')) {
      return {
        ok: true,
        async json() {
          return {
            conversations: [
              { id: '11111111-1111-1111-1111-111111111111', annotations: { title: 'Active chat', archived: false }, state: { updateTime: '2026-12-25T10:00:00Z' } },
              { id: '22222222-2222-2222-2222-222222222222', annotations: { title: 'Older archived', archived: true }, metadata: { projectId: 'proj-1' }, state: { updateTime: '2026-12-20T08:00:00Z' } },
              { id: '33333333-3333-3333-3333-333333333333', annotations: { archived: true }, state: { summary: 'Newer archived', updateTime: '2026-12-24T12:00:00Z' } },
            ],
          };
        },
      };
    }
    return { ok: true, async json() { return { conversation: { id: '22222222-2222-2222-2222-222222222222' } }; } };
  };
  const listed = await listArchivedConversations({ fetchImpl: fakeFetch, lsAddress: '127.0.0.1:9999', lsCsrf: 'tok' });
  assert.equal(listed.ok, true);
  assert.deepEqual(listed.items.map(i => [i.id, i.title]), [
    ['33333333-3333-3333-3333-333333333333', 'Newer archived'],
    ['22222222-2222-2222-2222-222222222222', 'Older archived'],
  ]);
  const bad = await unarchiveConversation('../escape', { fetchImpl: fakeFetch, lsAddress: '127.0.0.1:9999', lsCsrf: 'tok' });
  assert.equal(bad.ok, false);
  const ok = await unarchiveConversation('22222222-2222-2222-2222-222222222222', { fetchImpl: fakeFetch, lsAddress: '127.0.0.1:9999', lsCsrf: 'tok' });
  assert.equal(ok.ok, true);
  assert.equal(calls.length, 2);
});
