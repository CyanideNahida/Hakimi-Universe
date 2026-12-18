import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/skin-orbit/tokens.css', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');
const palettes = new Map();
for (const [, selector, declarations] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  // Ignore contextual overrides such as the classic tint's :not(pixel).
  const positive = selector.replace(/:not\([^)]*\)/g, '');
  const polarity = positive.match(/\[data-orb-px-polarity\s*=\s*["']?([\w-]+)/)?.[1];
  const name = polarity || positive.match(/\[data-orbital-element\s*=\s*["']?([\w-]+)/)?.[1];
  if (!name || positive.includes('data-agy-crt')) continue;
  const tokens = palettes.get(name) || {};
  for (const [, key, value] of declarations.matchAll(/--orb-([\w-]+)\s*:\s*([^;]+)/g)) {
    tokens[key] = value.trim();
  }
  palettes.set(name, tokens);
}

function color(value, background) {
  if (/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) {
    const hex = value.length === 4 ? value.slice(1).replace(/./g, '$&$&') : value.slice(1);
    return hex.match(/../g).map(pair => parseInt(pair, 16));
  }
  const match = value?.match(/^rgba\(([^)]+)\)$/i);
  assert.ok(match, 'Missing or unsupported color ' + value);
  const parts = match[1].split(',').map(Number);
  const alpha = parts.pop();
  assert.ok(parts.length === 3 && parts.every(c => c >= 0 && c <= 255) && alpha >= 0 && alpha <= 1);
  return parts.map((c, i) => alpha === 1 ? c : c * alpha + background[i] * (1 - alpha));
}

function luminance(rgb) {
  const [r, g, b] = rgb.map(v => v / 255).map(c =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const required = ['neon', 'helium', 'hydrogen', 'argon', 'carbon', 'pixel', 'blueprint'];
for (const name of new Set([...required, ...palettes.keys()])) {
  test('WCAG contrast matrix / ' + name, () => {
    const own = palettes.get(name);
    const isPolarity = name === 'blueprint';
    assert.ok(own?.['bg-base'], 'Missing palette ' + name);
    const tokens = { ...palettes.get('neon'), ...(isPolarity && palettes.get('pixel')), ...own };
    const base = color(tokens['bg-base']);
    function check(fg, bg, min) {
      const surface = color(tokens[bg], base);
      const a = luminance(color(tokens[fg], surface));
      const b = luminance(surface);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(ratio >= min, name + ' --orb-' + fg + ' on --orb-' + bg + ' = ' + ratio.toFixed(3) + ' < ' + min);
    }
    for (const bg of ['bg-base', 'bg-sidebar', 'bg-layer-1', 'bg-popup']) check('text-primary', bg, 7);
    for (const bg of ['bg-base', 'bg-layer-1']) check('text-secondary', bg, 4.5);
    for (const bg of ['bg-bubble', 'bg-input']) check('text-primary', bg, 7);
    check('text-secondary', 'bg-bubble', 4.5);
    check('text-dimmed', 'bg-input', 4.5);
    for (const bg of ['bg-base', 'bg-bubble']) check('cyan', bg, 4.5);
    for (const fg of ['text-tertiary', 'purple', 'neon-gold', 'danger']) check(fg, 'bg-base', 4.5);
  });
}

test('Translucent foreground uses its actual surface', () => {
  assert.deepEqual(color('rgba(255, 0, 0, .5)', color('#00f')), [127.5, 0, 127.5]);
});
