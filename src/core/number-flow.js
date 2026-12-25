export function tactileMotion(win, doc, settings) {
  const root = doc?.documentElement;
  return settings?.motion !== false && root?.getAttribute('data-agy-motion') !== 'off'
    && root?.getAttribute('data-orb-motion') !== 'off'
    && root?.getAttribute('data-orb-safe-mode') !== '1'
    && !win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

export function diffDigitSlots(prevText, nextText) {
  // Align integer digits by place value and fractional digits by decimal point.
  const parse = text => {
    const slots = new Map();
    const match = /-?[\d,]+(?:\.\d+)?/.exec(text);
    if (!match) return { slots, value: NaN };
    const raw = match[0];
    let place = raw.split('.')[0].replace(/\D/g, '').length;
    for (let i = 0; i < raw.length; i++) {
      if (/\d/.test(raw[i])) slots.set(--place, match.index + i);
    }
    const unit = text[match.index + raw.length]?.toLowerCase();
    return { slots, value: Number(raw.replaceAll(',', '')) * (unit === 'm' ? 1e6 : unit === 'k' ? 1e3 : 1) };
  };
  const prev = parse(String(prevText ?? ''));
  const next = parse(nextText);
  const delta = next.value - prev.value;
  const chars = nextText.split('').map(char => ({ char }));
  for (const [place, index] of next.slots) {
    const before = prevText?.[prev.slots.get(place)];
    const slot = chars[index];
    if (before && before !== slot.char) {
      slot.prev = before;
      slot.roll = (delta || slot.char - before) > 0 ? 'up' : 'down';
    }
  }
  return chars;
}

export function renderNumberFlow(el, value, opts = {}) {
  const text = String(value);
  const prev = el.dataset.huNfVal ?? opts.animateFrom;
  if (el.dataset.huNfVal === text) return;
  const doc = el.ownerDocument || document;
  const animate = opts.animate !== false && prev != null && tactileMotion(doc.defaultView ?? globalThis.window, doc, opts.settings ?? opts);
  const nodes = diffDigitSlots(String(prev ?? ''), text).map(({ char, prev, roll }) => {
    if (!/\d/.test(char)) return char;
    const digit = doc.createElement('span');
    digit.className = 'hu-nf-d';
    digit.textContent = char;
    if (animate && roll) {
      digit.dataset.prev = prev;
      digit.dataset.roll = roll;
      digit.addEventListener?.('animationend', () => {
        delete digit.dataset.roll;
        delete digit.dataset.prev;
      }, { once: true });
    }
    return digit;
  });
  el.replaceChildren(...nodes);
  el.dataset.huNfVal = text;
}
