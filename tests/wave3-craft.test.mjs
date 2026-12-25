import { FAUCET_DEFAULTS, sanitizeFaucets } from '../daemon/faucet-settings.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { buildUniverseBundleJs, BYTE_BUDGETS } from '../scripts/build-and-install.mjs';
import { sanitizeDiskSettings } from '../daemon/main.mjs';
import { pairedElement, isChristmasEggActive } from '../src/skin-orbit/orbital-craft.js';
import { createOrbitalDomHarness } from './orbital-dom.mjs';

const { js, lazyStyles } = buildUniverseBundleJs();
const script = new vm.Script(js);
const tick = () => new Promise(resolve => setImmediate(resolve));
const file = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const owned = id => '[data-hu-owner="' + id + '"]';
const snippetsKey = 'hu-prompt-snippets:v1';

function event(type, target, props = {}) {
  return {
    type, target, preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { this.stopped = true; }, stopImmediatePropagation() { this.stopped = true; }, ...props,
  };
}

function hostDom(t, settings = {}, prepare = () => {}) {
  const h = createOrbitalDomHarness();
  const { doc, win } = h;
  const target = doc.createElement('div');
  const created = doc.createElement;
  win.Element.prototype.insertBefore = function (node, before) {
    return before ? before.insertAdjacentElement('beforebegin', node) : this.appendChild(node);
  };
  const storageWrites = [], clipboard = [];
  let time = new Date(2026, 0, 2, 12).getTime();
  win.Date = class extends Date {
    constructor(...args) { super(...(args.length ? args : [time])); }
    static now() { return time; }
  };
  win.AbortSignal = AbortSignal;
  win.addEventListener = target.addEventListener.bind(target);
  win.removeEventListener = target.removeEventListener.bind(target);
  win.navigator.clipboard = { async writeText(text) { clipboard.push(text); } };
  const setItem = win.localStorage.setItem;
  win.localStorage.setItem = (key, value) => { storageWrites.push([key, value]); setItem(key, value); };
  doc.createElement = tag => {
    const node = created(tag);
    node.focus = () => { doc.activeElement = node; };
    if (tag === 'dialog') {
      node.showModal = () => { node.setAttribute('open', ''); node.focus(); };
      node.close = () => node.removeAttribute('open');
    }
    if (tag === 'input' || tag === 'textarea') {
      node.value = '';
      node.setSelectionRange = (start, end, direction) => Object.assign(node, {
        selectionStart: start, selectionEnd: end, selectionDirection: direction,
      });
    }
    return node;
  };
  doc.activeElement = h.body;
  const key = (name, props = {}) => {
    const e = event('keydown', doc.activeElement, { key: name, ...props });
    target.dispatchEvent(e);
    return e;
  };
  const hot = () => key('k', { altKey: true });
  const click = (element, root = doc) => {
    assert.ok(element, 'Expected a clickable control');
    root.dispatchEvent(event('click', element));
  };
  const count = (name, root = target) => root._listeners.get(name)?.size || 0;
  const setTime = next => { time = next.getTime(); };
  const modal = () => doc.getElementById('hu-command-deck');
  const command = name => click(modal().querySelector('[data-deck="' + name + '"]'), modal());
  const change = (node, value) => {
    node.value = value;
    modal().dispatchEvent(event('input', node));
  };
  Object.assign(h, { key, hot, click, count, setTime, modal, command, change, target, storageWrites, clipboard });
  win.__AGY_ORBITAL_DISK_SETTINGS__ = {
    ...win.__AGY_ORBITAL_DISK_STATE__, bootIntro: false, motion: false, pixelSky: false, heroStageMode: 'persona',
    featCommandDeck: true, ...settings,
  };
  prepare(h);
  script.runInContext(h.ctx);
  h.flushRafs();
  h.api = win.__AGY_ORBITAL__;
  h.hub = win.__HAKIMI_UNIVERSE_HUB__;
  h.features = win.__HAKIMI_UNIVERSE_FEATURES__;
  h.update = patch => h.api.updateSettings(patch);
  t.after(() => {
    const errors = h.features.status().errors;
    const diagnostics = h.api.getDiagnostics().diagErrors.filter(e => /dayNight|orbitSettings|density|toneTemp/i.test(e.scope));
    h.api.teardownStandalone();
    assert.deepEqual([...errors, ...diagnostics], []);
    assert.equal(doc.querySelectorAll('[data-hu-owner]').length, 0);
    assert.equal(h.activeIntervals.size + h.activeTimeouts.size + h.activeRafs.size, 0);
    assert.equal(count('keydown') + count('compositionstart') + count('compositionend'), 0);
  });
  return h;
}

function textarea(h) {
  const node = h.composer.appendChild(h.doc.createElement('textarea'));
  node.value = 'alpha beta gamma';
  node.focus();
  node.setSelectionRange(6, 10, 'backward');
  return node;
}

test('Command Deck honors only the configured chord, skips IME and visible native approvals and restores a backwards selection', t => {
  const h = hostDom(t);
  const editor = textarea(h);
  for (const extra of [{ ctrlKey: true }, { altKey: true, isComposing: true }, { altKey: true, keyCode: 229 }]) {
    assert.ok(!h.key('k', extra).defaultPrevented);
  }
  h.target.dispatchEvent(event('compositionstart', editor));
  assert.ok(!h.hot().defaultPrevented);
  h.target.dispatchEvent(event('compositionend', editor));
  for (const [attr, value] of [['data-testid', 'approval-card'], ['role', 'dialog'], ['aria-modal', 'true']]) {
    const dialog = h.body.appendChild(h.doc.createElement('div'));
    dialog.setAttribute(attr, value);
    assert.ok(!h.hot().defaultPrevented && !h.modal());
    dialog.remove();
  }
  assert.ok(h.hot().defaultPrevented);
  assert.equal(h.doc.activeElement, h.modal().querySelector('input'));
  assert.equal(h.modal().querySelector('.hu-deck-action').getAttribute('data-deck'), 'save-selection');
  editor.setSelectionRange(1, 1, 'forward');
  h.key('Escape');
  assert.equal(h.doc.activeElement, editor);
  assert.deepEqual([editor.selectionStart, editor.selectionEnd, editor.selectionDirection], [6, 10, 'backward']);
  h.update({ commandDeckHotkey: 'Ctrl+Shift+K' });
  assert.ok(!h.hot().defaultPrevented);
  h.key('K', { ctrlKey: true, shiftKey: true });
  h.key('ArrowDown');
  h.key('Enter');
  assert.deepEqual(h.clipboard, ['beta']);
  h.update({ commandDeckHotkey: 'Alt+P' });
  assert.ok(h.key('p', { altKey: true }).defaultPrevented);
  const modal = h.modal();
  assert.ok(modal.querySelectorAll('*').every(node => node.getAttribute('data-hu-owner') === 'commandDeck'));
  h.update({ featCommandDeck: false });
  assert.equal(h.doc.activeElement, editor);
  assert.equal(h.doc.querySelectorAll(owned('commandDeck')).length, 0);
  assert.equal(h.count('keydown') + h.count('compositionstart') + h.count('compositionend'), 0);
  assert.ok(!h.key('p', { altKey: true }).defaultPrevented);
  for (const invalid of ['Ctrl+K', 'Meta+K', 'Alt+X', 'Alt+Alt+K', 'Alt+Shift+K']) {
    assert.equal(sanitizeDiskSettings({ commandDeckHotkey: invalid }).commandDeckHotkey, 'Alt+K');
  }
});

test('Deck merges additions and confirmed deletes with the latest persisted IDs', t => {
  const h = hostDom(t, { enabled: false });
  textarea(h);
  const read = () => JSON.parse(h.win.localStorage.getItem(snippetsKey));
  const write = rows => h.win.localStorage.setItem(snippetsKey, JSON.stringify(rows));
  write([{ title: 'legacy', text: 'one' }, { id: 'removed', title: 'old', text: 'two' }]);
  h.hot();
  h.command('save-selection');
  const [legacy] = read();
  assert.ok(legacy.id);
  const other = { id: 'other', title: 'new', text: 'three' };
  write([other, legacy]);
  h.modal().querySelector('input').value = 'mine';
  h.command('save');
  const [mine] = read();
  assert.ok(mine.id && mine.id !== legacy.id);
  assert.deepEqual(read(), [mine, other, legacy]);
  h.command('delete');
  const changed = { ...other, text: 'updated' };
  write([changed, mine]);
  h.command('delete');
  assert.deepEqual(read(), [changed]);
});

test('Snippet creation, search, insertion and confirmed deletion stay local and never submit the draft', t => {
  const h = hostDom(t, { enabled: false });
  const editor = textarea(h);
  editor.setAttribute('data-file-path', 'src/index.js');
  h.composer.setAttribute('data-cwd', '/workspace');
  const send = h.composer.appendChild(h.doc.createElement('button'));
  send.setAttribute('data-testid', 'input-send-button');
  let sent = 0, inputs = 0;
  send.addEventListener('click', () => sent++);
  editor.addEventListener('keydown', () => sent++);
  editor.addEventListener('input', () => inputs++);
  h.hot();
  h.command('save-selection');
  assert.equal(h.modal().querySelector('textarea').value, 'beta');
  assert.equal(h.win.localStorage.getItem(snippetsKey), null);
  h.modal().querySelector('input').value = '检查 <script>';
  h.modal().querySelector('textarea').value = '{{selection}} | {{file}} | {{cwd}} | {{selection}}';
  h.command('save');
  assert.equal(h.doc.querySelector('#agy-orbital-toast-stack [data-index="0"]').textContent, '已保存星图片段');
  assert.equal(JSON.parse(h.win.localStorage.getItem(snippetsKey)).length, 1);
  assert.equal(h.modal().querySelector('script'), null);
  h.key('Escape');
  h.hot();
  h.change(h.modal().querySelector('input'), '检查');
  h.key('ArrowUp');
  h.key('Enter');
  assert.equal(editor.value, 'alpha beta | src/index.js | /workspace | beta gamma');
  assert.equal(h.doc.activeElement, editor);
  assert.deepEqual([inputs, sent], [1, 0]);
  assert.ok(!h.modal());
  h.hot();
  h.command('delete');
  assert.equal(h.modal().querySelector('[data-deck="delete"]').textContent, '确认删除');
  h.command('delete');
  assert.equal(h.doc.querySelector('#agy-orbital-toast-stack [data-index="0"]').textContent, '已删除星图片段');
  assert.deepEqual(JSON.parse(h.win.localStorage.getItem(snippetsKey)), []);
  assert.equal(h.hub.conversation.snapshot().submitted, false);
});

test('Command Deck restores a DOM range, protects a password and avoids replacing an unrelated editor selection', t => {
  const h = hostDom(t);
  const anchor = h.rightPane.appendChild(h.doc.createElement('code'));
  anchor.focus();
  let restored;
  h.win.getSelection = () => ({
    anchorNode: anchor, focusNode: anchor, anchorOffset: 7, focusOffset: 1, rangeCount: 1,
    getRangeAt() { return { cloneRange() { return {}; } }; },
    setBaseAndExtent(...args) { restored = args; },
    toString: () => 'select',
  });
  h.hot();
  h.key('Escape');
  assert.deepEqual(restored, [anchor, 7, anchor, 1]);
  const password = h.doc.createElement('input');
  password.type = 'password';
  password.value = 'private';
  password.setSelectionRange(0, 7, 'forward');
  h.body.appendChild(password);
  password.focus();
  h.hot();
  assert.equal(h.modal().querySelector('[data-deck="save-selection"]'), null);
  assert.equal(h.modal().querySelector('[data-deck="copy-selection"]'), null);
});

test('Orbit density only changes spacing and reading width, follows live settings and tears down on standby', t => {
  const h = hostDom(t);
  assert.equal(h.html.getAttribute('data-orb-density'), 'standard');
  const css = lazyStyles.layoutDensity;
  for (const [density, row, gap, width] of [
    ['compact', 28, 8, 720], ['standard', 32, 12, 840], ['spacious', 38, 20, 960],
  ]) {
    h.doc.querySelector('[data-setting="layoutDensity"][data-val="' + density + '"]').click();
    assert.equal(h.html.getAttribute('data-orb-density'), density);
    const rule = css.split('[data-orb-density="' + density + '"]')[1].split('}')[0];
    assert.ok(rule.includes('--orb-row-height: ' + row + 'px'));
    assert.ok(rule.includes('--orb-turn-gap: ' + gap + 'px'));
    assert.ok(rule.includes('--orb-reading-width: ' + width + 'px'));
  }
  assert.doesNotMatch(css, /font|zoom|transform|scale|navigator-turn|opacity/);
  assert.equal(h.body.style.getPropertyValue('font-size'), '');
  assert.equal(h.doc.querySelectorAll('style' + owned('layoutDensity')).length, 1);
  h.api.setEnabled(false);
  assert.ok(!h.html.hasAttribute('data-orb-density'));
  assert.equal(h.doc.querySelectorAll(owned('layoutDensity')).length, 0);
  h.api.setEnabled(true);
  assert.equal(h.html.getAttribute('data-orb-density'), 'spacious');
});

test('Day/night selection is local and only triggered on entry to a blank home, never by a timer or a mid-chat update', async t => {
  const config = { dayNightEnabled: true, dayElement: 'hydrogen', nightElement: 'neon' };
  assert.deepEqual([0, 5, 6, 18, 19, 23].map(hour => pairedElement(config, hour)),
    ['neon', 'neon', 'hydrogen', 'hydrogen', 'neon', 'neon']);
  const h = hostDom(t, config);
  await tick();
  assert.equal(h.api.getElement(), 'hydrogen');
  h.setTime(new Date(2026, 0, 2, 19));
  h.api.relayout();
  await tick();
  assert.equal(h.api.getElement(), 'hydrogen', 'No timed change while reading');
  const message = h.rightPane.appendChild(h.doc.createElement('div'));
  message.setAttribute('data-quotable', 'true');
  h.win.location.pathname = '/c/abcd';
  h.api.relayout();
  h.update({ nightElement: 'carbon' });
  await tick();
  assert.equal(h.api.getElement(), 'hydrogen');
  message.remove();
  h.api.relayout();
  await tick();
  assert.equal(h.api.getElement(), 'hydrogen', 'Transient history hydration is not a new session');
  h.win.location.pathname = '/';
  const greeting = h.rightPane.appendChild(h.doc.createElement('div'));
  greeting.setAttribute('data-testid', 'home-greeting');
  h.api.relayout();
  await tick();
  assert.equal(h.api.getElement(), 'carbon');
  h.update({ dayNightEnabled: false, nightElement: 'neon' });
  h.api.relayout();
  await tick();
  assert.equal(h.api.getElement(), 'carbon');
});

test('Day/night respects drafts and stops an outstanding home transition when disabled', async t => {
  const h = hostDom(t, { dayNightEnabled: true, element: 'helium' });
  h.update({ dayNightEnabled: false });
  await tick();
  assert.equal(h.api.getElement(), 'helium');
  textarea(h);
  h.update({ dayNightEnabled: true });
  await tick();
  assert.equal(h.api.getElement(), 'helium');
});

test('Tone switches welcome lines and live terminal captions, leaving controls and errors objective', t => {
  const h = hostDom(t, { guestNetwork: false, toneTemp: 'minimal' });
  const read = selector => h.doc.querySelector(selector)?.textContent;
  const control = () => h.doc.querySelectorAll('#agy-orbital-settings-view button').map(node => node.textContent);
  const original = control();
  assert.equal(read('.orb-hero-title'), '工作区已就绪');
  h.update({ toneTemp: 'familiar' });
  const warm = read('.orb-hero-title');
  assert.ok(warm && warm !== '工作区已就绪');
  h.update({ toneTemp: 'intimate' });
  assert.notEqual(read('.orb-hero-title'), warm);
  h.update({ heroStageMode: 'terminal', terminalRenderer: 'ascii' });
  h.tickIntervals();
  const captions = [];
  for (const toneTemp of ['minimal', 'familiar', 'intimate']) {
    h.update({ toneTemp });
    h.tickIntervals();
    captions.push(read('.orb-root-caption'));
    assert.deepEqual(control(), original);
  }
  assert.equal(new Set(captions).size, 3);
  assert.equal(captions[0], '终端就绪。');
  assert.match(captions[1], /星轨|深空/);
  assert.match(captions[2], /只认你的信号/);
  h.update({ heroStageMode: 'persona' });
  h.api.setMood('error');
  h.tickIntervals();
  const error = read('.orb-hero-title');
  assert.match(error, /错误|未能完成/);
  h.update({ toneTemp: 'minimal' });
  assert.equal(read('.orb-hero-title'), error);
});

test('Settings groups only seven Boost modules, preserves legacy FX, persists each faucet and keeps Boost alive in standby', t => {
  const h = hostDom(t, {
    featModelPicker: true, featCodexQuote: true, featMediaModalFix: true,
    featFileCtx: true, featStatsBar: true, featChronicle: true,
  });
  const view = h.doc.getElementById('agy-orbital-settings-view');
  assert.equal(view.querySelectorAll('[role="tab"]').length, 2);
  assert.equal(view.querySelector('[data-hu-feat-count]').textContent, '7/7');
  assert.equal(view.querySelectorAll('[data-hu-pane="features"] [role="switch"]').length, 7);
  const advanced = view.querySelector('details.orb-adv-lab');
  assert.match(advanced.textContent, /进阶实验舱/);
  for (const key of ['crtScanlines', 'crtEnhanced', 'liquidGlass', 'bootIntro', 'bootIntroStyle']) {
    assert.ok(advanced.querySelector('[data-setting="' + key + '"]'));
  }
  assert.doesNotMatch(view.innerHTML, /水龙头|data-orb-craft/);
  const skinPane = view.querySelector('[data-hu-pane="skin"]');
  const boostPane = view.querySelector('[data-hu-pane="features"]');
  for (const key of ['layoutDensity', 'dayNightEnabled', 'dayElement', 'nightElement', 'toneTemp']) {
    assert.ok(skinPane.querySelector('[data-setting="' + key + '"]'));
  }
  for (const key of ['featCommandDeck', 'commandDeckHotkey']) {
    assert.ok(boostPane.querySelector('[data-setting="' + key + '"]'));
  }
  assert.equal(view.querySelector('[data-day-night-pair="1"]').getAttribute('data-hidden'), '1');
  const removed = /stopCore|radarStopCore|codeCompare|featCodeCompare|customWallpaper|customWallpaperEnabled|chronicleSeal|palette-xx|turn-navigator|memory-anchors|mission-radar|catch-up|telemetryV2|fileCtxV2|featTurnNav|featMemoryAnchors|featMissionRadar|featCatchUp|featTelemetryV2|featFileCtxV2/i;
  assert.doesNotMatch(view.innerHTML, removed);
  assert.doesNotMatch(JSON.stringify(h.features.status().modules), removed);
  assert.doesNotMatch(JSON.stringify(Object.keys(lazyStyles)), removed);
  const set = key => view.querySelector('[data-setting="' + key + '"]');
  set('dayNightEnabled').click();
  assert.equal(view.querySelector('[data-day-night-pair="1"]').getAttribute('data-hidden'), '0');
  const select = set('dayElement');
  select.value = 'argon';
  select.dispatchEvent(event('change', select));
  set('featCommandDeck').click();
  assert.equal(view.querySelector('[data-hu-feat-count]').textContent, '6/7');
  set('featCommandDeck').click();
  set('enabled').click();
  assert.equal(h.api.getEnabled(), false);
  assert.ok(h.features.status().modules.commandDeck.active);
  h.hot();
  for (const id of ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon']) {
    assert.ok(h.modal().querySelector('[data-deck="palette-' + id + '"]'));
  }
  assert.equal(h.modal().querySelector('[data-deck="palette-xx"]'), null);
  h.command('density-compact');
  h.hot();
  h.command('palette-helium');
  h.hot();
  h.command('toggle-featCommandDeck');
  assert.equal(h.doc.querySelectorAll(owned('commandDeck')).length, 0);
  const stored = JSON.parse(h.win.localStorage.getItem('agy-orbital-settings:v1'));
  assert.equal(stored.dayElement, 'argon');
  assert.equal(stored.element, 'helium');
  assert.equal(stored.layoutDensity, 'compact');
  assert.equal(stored.featCommandDeck, false);
  assert.equal(h.html.getAttribute('data-hu-media-fix'), '1');
});

test('Nominal 512K hosts keep their 512K / 1M chip functional across Wave 3 and skin toggles', async t => {
  const id = '12345678-1234-1234-1234-123456789abc';
  const conv = { id, rounds: 99, steps: 203, tokPerSec: 48.3, totalTokens: 2100, cacheHitPct: 36,
    contextMaxTokens: 524288, contextTokens: 131072 };
  const h = hostDom(t, { featStatsBar: true, motion: true }, h => {
    h.win.location.pathname = '/c/' + id;
    h.win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:4012';
    h.win.fetch = async url => url.includes('/stats?')
      ? { ok: true, json: async () => ({ conv }) }
      : { ok: false };
  });
  await tick();
  const bar = h.doc.getElementById('agy-input-stats-bar');
  const readouts = () => bar.querySelectorAll('[data-hu-number]');
  const before = readouts();
  assert.deepEqual(before.map(el => el.textContent), ['99', '203', '48.3 tok/s', '2.1k tok', '缓存命中 36%', '25%']);
  Object.assign(conv, { rounds: 100, tokPerSec: 51.2, cacheHitPct: 18 });
  h.hub.emit('visibility:changed');
  await tick();
  const after = readouts();
  assert.deepEqual(after.map(el => el.textContent), ['100', '203', '51.2 tok/s', '2.1k tok', '缓存命中 18%', '25%']);
  assert.equal(after[1], before[1]);
  assert.equal(after[0].children[1].dataset.roll, 'up');
  assert.equal(after[4].querySelector('.hu-nf-d').dataset.roll, 'down');
  const chip = () => bar.querySelector('[data-isb-cap-toggle]');
  assert.equal(chip().textContent, '512K');
  h.click(chip(), bar);
  assert.equal(chip().textContent, '1M');
  const pct = bar.querySelectorAll('[data-hu-number]').at(-1);
  assert.equal(pct.textContent, '13%');
  assert.equal(pct.children[0].dataset.roll, 'down');
  h.update({ enabled: false, featCommandDeck: false });
  assert.equal(chip().textContent, '1M');
  h.click(chip(), bar);
  assert.equal(chip().textContent, '512K');
  assert.equal(h.api.getSettings().statsCapMode, 'compact');
  assert.ok(file('src/features/stats-bar.js').includes('resolveContextMetrics'));
  assert.deepEqual(BYTE_BUDGETS, {
    skinCss: 230000, featCss: 45000, js: 1200000, lazyCss: 130000, cssTotal: 380000, serializedCdp: 1600000,
  });
});

test('Retired settings never enter defaults, disk snapshots or any reset', t => {
  const retired = [
    'featTurnNav', 'featMemoryAnchors', 'featMissionRadar', 'radarSidebarPulse', 'radarStopCore',
    'radarNotify', 'radarSound', 'featCatchUp', 'featTelemetryV2', 'featFileCtxV2',
    'featCodeCompare', 'customWallpaperEnabled', 'chronicleSeal',
  ];
  const legacy = Object.fromEntries(retired.map(key => [key, true]));
  assert.equal(sanitizeDiskSettings(legacy), null);
  const { win } = hostDom(t, legacy);
  const api = win.__AGY_ORBITAL_INTERNAL__;
  assert.equal(Object.keys(FAUCET_DEFAULTS).length, 7);
  for (const snapshot of [FAUCET_DEFAULTS, sanitizeFaucets(legacy), sanitizeDiskSettings({ enabled: true, ...legacy }),
    api.resetSkinSettings(), api.resetFeatureSettings(), api.resetSettings()]) {
    for (const key of retired) assert.equal(Object.hasOwn(snapshot, key), false, key);
  }
});

test('Noel follows the local calendar and accepts only the three skin modes', t => {
  for (let day = 23; day <= 27; day++) {
    assert.equal(isChristmasEggActive('auto', new Date(2026, 11, day)), day >= 24 && day <= 26);
  }
  assert.equal(isChristmasEggActive('auto', new Date(2026, 10, 25)), false);
  assert.equal(isChristmasEggActive('on', new Date(2026, 0, 1)), true);
  assert.equal(isChristmasEggActive('off', new Date(2026, 11, 25)), false);
  for (const christmasEgg of ['on', 'off', 'auto']) {
    assert.equal(sanitizeDiskSettings({ christmasEgg }).christmasEgg, christmasEgg);
  }
  assert.equal(sanitizeDiskSettings({ christmasEgg: true })?.christmasEgg, undefined);
  assert.equal(Object.keys(FAUCET_DEFAULTS).length, 7);
  const h = hostDom(t);
  assert.equal(h.api.getSettings().christmasEgg, 'auto');
  h.doc.querySelector('[data-setting="christmasEgg"][data-val="on"]').click();
  assert.equal(h.api.getSettings().christmasEgg, 'on');
  assert.ok(h.storageWrites.some(([, value]) => value.includes('"christmasEgg":"on"')));
  h.api.resetSettings();
  assert.equal(h.api.getSettings().christmasEgg, 'auto');
});

test('Noel crosses midnight and unmounts on standby, safe mode and opt-out', t => {
  const h = hostDom(t);
  assert.match(lazyStyles.christmas, /data-orb-active="1"/);
  assert.match(lazyStyles.christmas, /data-agy-theme="orbital"/);
  const check = active => {
    assert.equal(h.html.getAttribute('data-orb-christmas'), active ? '1' : null);
    assert.equal(h.doc.querySelectorAll('style' + owned('christmas')).length, Number(active));
    assert.equal(h.doc.querySelectorAll('.orb-sb-noel').length, Number(active));
  };
  check(false);
  for (const day of [24, 27]) {
    h.setTime(new Date(2026, 11, day));
    h.tickIntervals();
    check(day === 24);
  }
  h.update({ christmasEgg: 'on' });
  check(true);
  h.update({ enabled: false });
  check(false);
  h.update({ enabled: true });
  check(true);
  const parent = h.rightPane.parentNode;
  h.rightPane.remove();
  for (let i = 0; i < 3; i++) { h.api.relayout(); h.flushRafs(); }
  assert.equal(h.html.getAttribute('data-orb-safe-mode'), '1');
  check(false);
  parent.appendChild(h.rightPane);
  h.api.relayout();
  h.flushRafs();
  check(true);
  h.update({ christmasEgg: 'off' });
  check(false);
});

test('Noel respects objective copy, both warm tones and host errors', t => {
  const h = hostDom(t, { christmasEgg: 'on', toneTemp: 'minimal', guestNetwork: false });
  const read = selector => h.doc.querySelector(selector).textContent;
  for (const [toneTemp, title, caption] of [
    ['minimal', '工作区已就绪', '终端就绪。'],
    ['familiar', '圣诞快乐，星轨的暖灯替你留着。', '雪落进点阵星轨里了，今晚慢慢来就好。'],
    ['intimate', '圣诞快乐——今晚不想干活也没关系，来副驾歇会儿吧。', '雪花绕着轨道飘了一圈，最后还是落回你这边。'],
  ]) {
    h.update({ heroStageMode: 'persona', toneTemp });
    h.tickIntervals();
    assert.equal(read('.orb-hero-title'), title);
    h.update({ heroStageMode: 'terminal', terminalRenderer: 'ascii' });
    h.tickIntervals();
    assert.equal(read('.orb-root-caption'), caption);
  }
  h.update({ heroStageMode: 'persona' });
  h.api.setMood('error');
  h.tickIntervals();
  assert.match(read('.orb-hero-title'), /错误|未能完成/);
});

test('Noel bell is gesture-only, deduplicates bursts and clears whispers and sound', t => {
  const notes = [];
  let closed = 0;
  const h = hostDom(t, { christmasEgg: 'on', motion: true }, ({ win }) => {
    win.AudioContext = class {
      currentTime = 0;
      createGain() { return { connect() {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } }; }
      createOscillator() { return { frequency: {}, connect() {}, start(at) { notes.push([this.frequency.value, at, this.type]); }, stop() {} }; }
      close() { closed++; }
    };
  });
  const click = () => h.doc.querySelector('[data-orb-christmas-bell="1"]').click();
  const burst = '#agy-orbital-christmas-burst';
  assert.equal(notes.length, 0);
  click();
  assert.deepEqual(notes.map(n => n[0]), [1046.5,1046.5,1318.5,1318.5,1568,1568,1975.5,1975.5]);
  assert.equal(h.doc.querySelectorAll(burst + ' i').length, 18);
  assert.match(h.doc.querySelector('.orb-noel-whisper').textContent, /圣诞快乐/);
  click();
  assert.equal(h.doc.querySelectorAll(burst).length, 1);
  assert.match(h.doc.querySelector('.orb-noel-whisper').textContent, /轨道顶端/);
  h.update({ motion: false });
  click();
  assert.equal(h.doc.querySelector(burst), null);
  for (const [id, timer] of h.activeTimeouts) {
    if ([5500, 750].includes(timer.ms)) { h.activeTimeouts.delete(id); timer.fn(); }
  }
  assert.equal(closed, 3);
  assert.equal(h.doc.querySelector('.orb-noel-whisper'), null);
  h.update({ motion: true });
  click();
  h.update({ christmasEgg: 'off' });
  assert.equal(h.doc.querySelector(burst), null);
  assert.equal(h.doc.querySelector('.orb-noel-whisper'), null);
  assert.equal(closed, 4);
});
