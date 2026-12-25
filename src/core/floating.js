export function computeFloatingPosition(anchor, size, viewport, opts = {}) {
  const { placement = 'top-start', offset = 8, padding = 8, flip = true, shift = true } = opts;
  const [side, align] = placement.split('-');
  const right = anchor.right ?? anchor.left + anchor.width;
  const bottom = anchor.bottom ?? anchor.top + anchor.height;
  const above = anchor.top - padding - offset;
  const below = viewport.height - bottom - padding - offset;
  let up = side === 'top';
  const room = up ? above : below;
  if (flip && room < size.height && (up ? below : above) > room) up = !up;
  const clamp = (v, limit) => shift ? Math.max(padding, Math.min(v, limit - padding)) : v;
  const left = align === 'start' ? anchor.left : align === 'end' ? right - size.width
    : anchor.left + (anchor.width - size.width) / 2;
  return {
    left: clamp(left, viewport.width - size.width),
    top: clamp(up ? anchor.top - offset - size.height : bottom + offset, viewport.height - size.height),
    placement: (up ? 'top' : 'bottom') + (align ? '-' + align : ''),
    maxHeight: Math.max(80, Math.floor(viewport.height - padding * 2)),
  };
}
