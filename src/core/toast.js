import { tactileMotion } from './number-flow.js';

export function createOrbitalToast({ win, doc, getSettings }) {
  let root, paused = false, destroyed = false;
  const cards = [];
  const now = () => win.performance?.now() ?? Date.now();

  function stop(card) {
    win.clearTimeout(card.timer);
    card.remaining = Math.max(0, card.deadline - now());
  }
  function start(card) {
    card.deadline = now() + card.remaining;
    card.timer = win.setTimeout(card.dismiss, card.remaining);
  }
  function enter() {
    if (paused) return;
    paused = true;
    cards.forEach(stop);
  }
  function leave() {
    if (!paused) return;
    paused = false;
    cards.forEach(start);
  }
  function layout() {
    cards.forEach(({ node }, i) => node.setAttribute('data-index', i));
    if (cards.length || !root) return;
    root.removeEventListener('mouseenter', enter);
    root.removeEventListener('mouseleave', leave);
    root.remove();
    root = null;
    paused = false;
  }
  function show(message, { tone = 'info', durationMs = 3200 } = {}) {
    if (destroyed || !message || !doc.body || doc.documentElement?.getAttribute('data-orb-safe-mode') === '1') return;
    if (!root) {
      root = doc.createElement('div');
      root.id = 'agy-orbital-toast-stack';
      root.setAttribute('role', 'region');
      root.setAttribute('aria-live', 'polite');
      root.addEventListener('mouseenter', enter);
      root.addEventListener('mouseleave', leave);
      doc.body.appendChild(root);
    }
    root.setAttribute('data-motion', tactileMotion(win, doc, getSettings?.()) ? 'on' : 'off');
    const node = doc.createElement('button');
    node.type = 'button';
    node.textContent = String(message);
    node.setAttribute('data-tone', tone);
    const card = { node, remaining: durationMs, dismiss() {
      const index = cards.indexOf(card);
      if (index < 0) return;
      cards.splice(index, 1);
      win.clearTimeout(card.timer);
      node.removeEventListener('click', card.dismiss);
      node.remove();
      layout();
    } };
    if (cards.length === 3) cards[2].dismiss();
    cards.unshift(card);
    node.addEventListener('click', card.dismiss);
    root.appendChild(node);
    layout();
    if (!paused) start(card);
  }
  function clear() { while (cards.length) cards[0].dismiss(); }
  function destroy() { destroyed = true; clear(); }
  return { show, toast: show, clear, destroy, teardown: destroy };
}
