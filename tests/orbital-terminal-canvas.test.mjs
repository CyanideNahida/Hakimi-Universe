import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildUniverseBundleJs } from '../scripts/build-and-install.mjs';
import { createOrbitalDomHarness } from './orbital-dom.mjs';
import { saveDiskStateDetailed, loadDiskState, sanitizeDiskSettings } from '../daemon/main.mjs';
import { normalizeStageSettings } from '../src/skin-orbit/orbital-core.mjs';
import {
  TERMINAL_PALETTES,
  LEAP_ATLAS_SPEC,
  leapAtlasFrameIndex,
  resolveTerminalPalette,
  computeLayoutTier,
  selectHandoffMode,
  quantizeTerminal,
  computeOrbitalSceneModel as model,
  createOrbitalTerminalCanvasRenderer as create,
} from '../src/skin-orbit/orbital-terminal-canvas.mjs';

test('terminal phosphors preserve both print modes and tint only the color highlight', () => {
  assert.equal(Object.keys(TERMINAL_PALETTES).length, 7);
  const helium = resolveTerminalPalette('helium');
  assert.equal(helium.bg, '#180D15');
  assert.deepEqual(helium.primary[2], [255, 158, 194]);
  assert.deepEqual(helium.accent[2], [255, 216, 155]);
  for (const key of Object.keys(TERMINAL_PALETTES)) {
    const element = key === 'blueprint' ? 'pixel' : key;
    const p = resolveTerminalPalette(element, key);
    const turbo = resolveTerminalPalette(element, key, { turboClassic: true });
    for (const ramp of [p.primary, p.accent]) {
      assert.equal(ramp.length, 4);
      for (const rgb of ramp) assert.ok(rgb.length === 3 && rgb.every((x) => x >= 0 && x <= 255));
    }
    assert.deepEqual(turbo.accent, p.accent);
    if (element === 'pixel') {
      assert.equal(turbo, p);
      assert.equal(p.bg, key === 'blueprint' ? '#091D38' : '#000000');
      assert.deepEqual(p.accent[3], [255, 255, 255]);
      assert.notDeepEqual(p.accent[0], [255, 255, 255]);
    } else assert.notDeepEqual(turbo.primary[3], p.primary[3]);
  }
});

test('Bayer thresholds distribute half intensity evenly in a repeating 4×4 tile', () => {
  for (const mono of [true, false]) {
    const tile = Array.from({ length: 16 }, (_, i) => quantizeTerminal(0.5, i % 4, i >> 2, mono));
    assert.equal(tile.filter((v) => v === (mono ? 3 : 2)).length, 8);
    assert.equal(quantizeTerminal(0, 0, 0, mono), 0);
    assert.equal(quantizeTerminal(1, 3, 0, mono), 3);
    assert.equal(quantizeTerminal(0.5, 4, 4, mono), tile[0]);
  }
});

test('all seven scenes are deterministic and compute live numerical values', () => {
  const scenes = Array.from({ length: 7 }, (_, i) => model(i, 4200, 42));
  assert.deepEqual(
    scenes,
    scenes.map((_, i) => model(i, 4200, 42)),
  );
  const [eyes, paw, warp, leap, attn, mem, beam] = scenes;
  assert.ok(eyes.leftOpen >= 0 && eyes.leftOpen <= 1 && eyes.rightOpen >= 0 && eyes.rightOpen <= 1);
  assert.notEqual(eyes.glance, model(0, 0, 42).glance);
  assert.ok(paw.swat >= 0 && paw.swat <= 1);
  assert.ok(warp.warpSpeed > 0 && Number.isFinite(warp.planetX));
  assert.ok(leap.frameIndex >= 0 && leap.frameIndex < LEAP_ATLAS_SPEC.frames);
  assert.ok(leapAtlasFrameIndex(0) === 0 && leapAtlasFrameIndex(4600) > leapAtlasFrameIndex(1200));
  assert.ok(fs.existsSync(path.resolve('assets/terminal/hakimi-leap-atlas.webp')));
  const normalized = (a) => assert.ok(Math.abs(a.reduce((s, v) => s + v, 0) - 1) < 1e-10);
  assert.deepEqual(
    mem.active.map((i) => mem.scores[i]),
    [...mem.scores].sort((a, b) => b - a).slice(0, 3),
  );
  assert.equal(mem.scores.length, 8);
  attn.weights.forEach((row, i) => {
    assert.equal(row.length, i + 1);
    normalized(row);
  });
  assert.deepEqual(attn.context[0], attn.V[0]);
  normalized(beam.levels[3].map(Math.exp));
  assert.equal(beam.levels[3][beam.path[3]], Math.max(...beam.levels[3]));
});

function display(w = 510, h = 180) {
  const calls = [],
    labels = [];
  const doc = { defaultView: { devicePixelRatio: 3 }, createElement: () => display().canvas };
  const ctx = {
    createImageData: (x, y) => ({ data: new Uint8ClampedArray(x * y * 4) }),
    putImageData(data) {
      this.pixels = data.data.slice();
    },
    drawImage(...args) {
      calls.push(args);
    },
    fillRect() {},
    clearRect() {
      calls.push(['off']);
    },
    measureText(text) {
      return { width: text.length * parseInt(this.font.split(' ')[1]) * 0.6 };
    },
    fillText(text, x, y) {
      labels.push([text, x, y]);
    },
  };
  const canvas = { ownerDocument: doc, clientWidth: w, clientHeight: h, getContext: () => ctx };
  return { canvas, calls, ctx, labels };
}

test('all tiers render coarse geometry with native labels at capped DPR', () => {
  for (const [w, h, tier] of [
    [510, 180, 'full'],
    [360, 110, 'full'],
    [359, 110, 'narrow'],
    [240, 110, 'narrow'],
    [239, 110, 'micro'],
    [480, 109, 'micro'],
  ]) {
    assert.equal(computeLayoutTier(w, h), tier);
    const { canvas, calls, labels, ctx } = display(w, h);
    const renderer = create(canvas);
    for (let i = 0; i < 7; i++) {
      renderer.render({ sceneIndex: i, reduced: true });
      const picture = calls.at(-1)[0];
      assert.ok(picture.width <= w / 2);
      assert.ok(new Set(new Uint32Array(picture.getContext().pixels.buffer)).size > 2);
      assert.equal(canvas.width, w * 2);
      assert.equal(ctx.imageSmoothingEnabled, false);
      assert.ok(labels.some(([s]) => s === model(i).name));
      assert.ok(labels.every(([, x, y]) => x >= 0 && y >= 0 && x <= w * 2 && y <= h * 2));
      labels.length = 0;
    }
    assert.equal(calls.length, 7);
  }
});

test('device-space handoffs snapshot once, expire and cancel on faults, reset and disposal', () => {
  for (const [seed, mode] of ['shift', 'scan', 'decode'].entries()) {
    assert.equal(selectHandoffMode(seed, 1), mode);
    const { canvas, calls } = display();
    const renderer = create(canvas);
    renderer.render({ seed });
    renderer.render({ seed, sceneIndex: 1, elapsed: 100 });
    assert.equal(calls.length, 2 + { shift: 64, scan: 20, decode: 560 }[mode]);
    assert.ok(calls.slice(2).every((c) => c.slice(1).every(Number.isInteger)));
    calls.length = 0;
    renderer.render({ sceneIndex: 1, elapsed: 951 });
    assert.equal(calls.length, 1);
    renderer.render({ sceneIndex: 2, elapsed: 1000 });
    calls.length = 0;
    renderer.render({ sceneIndex: 2, elapsed: 1125, fault: 'broken' });
    renderer.render({ sceneIndex: 3, elapsed: 1250 });
    renderer.render({ power: 'off' });
    renderer.reset();
    renderer.render({ sceneIndex: 5 });
    renderer.dispose();
    renderer.render({ sceneIndex: 6 });
    assert.equal(calls.length, 4);
  }
  assert.equal(create({}), null);
});

test('renderer settings round-trip through daemon and sanitize to canvas', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orb-terminal-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'state.json');
  assert.equal(normalizeStageSettings().terminalRenderer, 'canvas');
  for (const terminalRenderer of ['ascii', 'canvas', 'bad']) {
    const value = normalizeStageSettings({ terminalRenderer }).terminalRenderer;
    assert.equal(value, terminalRenderer === 'ascii' ? 'ascii' : 'canvas');
    assert.equal(sanitizeDiskSettings({ terminalRenderer }).terminalRenderer, value);
    saveDiskStateDetailed({ terminalRenderer }, file);
    assert.equal(loadDiskState(file).terminalRenderer, value);
  }
});

test('bundled settings switch live and preserve ASCII when 2D context is unavailable', (t) => {
  const h = createOrbitalDomHarness();
  h.win.__AGY_ORBITAL_DISK_SETTINGS__ = {
    enabled: true,
    heroStageMode: 'terminal',
    terminalRenderer: 'ascii',
  };
  vm.runInContext('(()=>{' + buildUniverseBundleJs().js + '\n})();', h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  t.after(() => api.teardownStandalone());
  h.flushRafs();
  const root = h.doc.querySelector('.orb-root-terminal');
  assert.equal(api.getSettings().terminalRenderer, 'ascii');
  assert.equal(root.querySelectorAll('.orb-art-plane').length, 5);
  api.updateSettings({ terminalRenderer: 'canvas' });
  assert.equal(h.win.__AGY_ORBITAL_DISK_SETTINGS__.terminalRenderer, 'canvas');
  assert.equal(root.getAttribute('data-renderer'), 'ascii');
  api.updateSettings({ terminalRenderer: 'ascii' });
  const mock = display();
  Object.assign(root.querySelector('.orb-terminal-canvas'), mock.canvas);
  api.updateSettings({ terminalRenderer: 'canvas' });
  assert.equal(root.getAttribute('data-renderer'), 'canvas');
  for (const patch of [{ element: 'pixel' }, { pixelPolarity: 'blueprint' }, { fullAccessTint: 'classic' }]) {
    const n = mock.calls.length;
    api.updateSettings(patch);
    assert.ok(mock.calls.length > n);
  }
  api.updateSettings({ terminalRenderer: 'ascii' });
  assert.equal(root.getAttribute('data-renderer'), 'ascii');
});

test('Leap atlas invalidates decode errors and wrong dimensions before retry', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { canvas } = display();
  const doc = canvas.ownerDocument;
  let img;
  doc.defaultView.Image = class { constructor() { img = this; } };
  doc.createElement = () => {
    const tile = display();
    tile.ctx.getImageData = () => {};
    return tile.canvas;
  };
  let failed = 0;
  const renderer = create(canvas, {
    loadAtlas: () => 'blob:atlas-' + failed,
    onAtlasFailed: () => failed++,
  });
  for (const event of ['onerror', 'onload']) {
    renderer.render({ sceneIndex: 3, reduced: true });
    await Promise.resolve();
    assert.equal(img.src, 'blob:atlas-' + failed);
    img[event]();
    now += 15500;
  }
  assert.equal(failed, 2);
  renderer.dispose();
});

test('Noel pixels and sharp stamp respect tier, motion, power and faults', () => {
  for (const width of [510, 280, 210]) {
    const { canvas, calls, labels } = display(width, 180);
    const renderer = create(canvas);
    function render(options) {
      labels.length = 0;
      renderer.reset();
      renderer.render(options);
      return Buffer.from(calls.at(-1)[0].getContext().pixels);
    }
    for (const element of ['neon', 'helium', 'hydrogen', 'carbon', 'argon', 'pixel', 'blueprint', 'classic']) {
      const base = { element: element === 'blueprint' ? 'pixel' : element, pixelPolarity: element, turboClassic: element === 'classic' };
      const festive = { ...base, christmas: true };
      for (const reduced of [true, false]) {
        const normal = render({ ...base, reduced });
        const snow = render({ ...festive, reduced });
        assert.ok(!normal.equals(snow));
        assert.ok(labels.some(([label]) => label === 'NOEL.ORBIT'));
        assert.equal(snow.equals(render({ ...festive, reduced, elapsed: 3000 })), reduced);
      }
      for (const state of [{ power: 'starting' }, { fault: 'broken' }]) {
        assert.ok(render({ ...base, ...state }).equals(render({ ...festive, ...state })));
        assert.ok(!labels.some(([label]) => label === 'NOEL.ORBIT'));
      }
    }
    renderer.dispose();
  }
});
