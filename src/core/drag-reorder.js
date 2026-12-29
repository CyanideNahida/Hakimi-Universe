export function reorderArray(list, from, to) {
  const next = list.slice();
  if ([from, to].every(i => Number.isInteger(i) && i >= 0 && i < list.length)) {
    next.splice(to, 0, ...next.splice(from, 1));
  }
  return next;
}

export function tactileEnabled(settings, doc) {
  return settings?.enabled !== false &&
    doc?.documentElement?.getAttribute('data-orb-safe-mode') !== '1';
}

export function attachFlipDragReorder(container, {
  itemSelector, handleSelector = itemSelector, enabled = true, reducedMotion = false, onReorder,
}) {
  const value = option => typeof option === 'function' ? option() : option;
  const doc = container.ownerDocument || container;
  let drag;
  function down(e) {
    if (drag || e.button > 0 || !value(enabled)) return;
    const row = e.target.closest(handleSelector)?.closest(itemSelector);
    if (!row) return;
    const rows = [...container.querySelectorAll(itemSelector)];
    const from = rows.indexOf(row);
    if (from < 0 || rows.length < 2) return;
    e.preventDefault();
    drag = { rows, row, from, to: from, y: e.clientY, id: e.pointerId };
    container.setPointerCapture?.(e.pointerId);
    doc.addEventListener('keydown', escape, true);
  }
  function resolveTarget(drag, clientY) {
    const { rects, rows, from } = drag;
    const dy = clientY - drag.y;
    const center = i => rects[i].top + rects[i].height / 2;
    let to = from;
    while (to + 1 < rows.length && center(from) + dy >= center(to + 1)) to++;
    while (to > 0 && center(from) + dy <= center(to - 1)) to--;
    return to;
  }
  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (doc.defaultView?.__HAKIMI_UNIVERSE_HUB__?.chatBusy?.()) return cancel();
    const { rows, row, from } = drag;
    const dy = e.clientY - drag.y;
    if (!drag.rects) {
      if (Math.abs(dy) < 6) return;
      drag.rects = rows.map(item => item.getBoundingClientRect());
      drag.reduce = value(reducedMotion);
      row.setAttribute('data-hu-dragging', '1');
      for (const item of rows) item.style.transition = item === row || drag.reduce
        ? 'none' : 'transform 180ms cubic-bezier(0.22,1,0.36,1)';
    }
    const rects = drag.rects;
    const to = resolveTarget(drag, e.clientY);
    row.style.transform = 'translate3d(0,' + dy + 'px,0)' + (drag.reduce ? '' : ' scale(1.02)');
    if (to === drag.to) return;
    drag.to = to;
    const step = from + 1 < rows.length ? rects[from + 1].top - rects[from].top
      : rects[from].top - rects[from - 1].top - rects[from - 1].height + rects[from].height;
    rows.forEach((item, i) => {
      if (i === from) return;
      const shift = i > from && i <= to ? -step : i < from && i >= to ? step : 0;
      item.style.transform = shift ? 'translate3d(0,' + shift + 'px,0)' : '';
    });
  }
  function cancel() {
    if (!drag) return false;
    const { rows, row, id, rects } = drag;
    drag = null;
    doc.removeEventListener('keydown', escape, true);
    if (container.hasPointerCapture?.(id)) container.releasePointerCapture(id);
    if (rects) {
      row.removeAttribute('data-hu-dragging');
      for (const item of rows) item.style.transform = item.style.transition = '';
    }
    return true;
  }
  function escape(e) {
    if (e.key === 'Escape' && cancel()) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  function finish(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const { from, rows } = drag;
    const to = e.type === 'pointerup' && drag.rects && Number.isFinite(e.clientY)
      ? resolveTarget(drag, e.clientY) : drag.to;
    cancel();
    if (e.type !== 'pointerup' || from === to || !value(enabled) || !container.isConnected) return;
    const current = container.querySelectorAll(itemSelector);
    if (current.length !== rows.length || rows.some((row, i) => !row.isConnected || row !== current[i])) return;
    onReorder(from, to);
  }
  const handlers = { pointerdown: down, pointermove: move, pointerup: finish, pointercancel: finish, lostpointercapture: finish };
  for (const [type, fn] of Object.entries(handlers)) container.addEventListener(type, fn);
  function detach() {
    cancel();
    for (const [type, fn] of Object.entries(handlers)) container.removeEventListener(type, fn);
  }
  detach.cancel = cancel;
  return detach;
}
