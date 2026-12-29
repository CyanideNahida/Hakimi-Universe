import assert from 'node:assert/strict';
import vm from 'node:vm';
import { buildUniverseBundleJs } from '../scripts/build-and-install.mjs';
import { createOrbitalDomHarness, resolveChunk } from './orbital-dom.mjs';

export const { js, lazyStyles } = buildUniverseBundleJs();
const script = new vm.Script(js);

function event(type, target, props = {}) {
  return {
    type, target, preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { this.stopped = true; }, stopImmediatePropagation() { this.stopped = true; }, ...props,
  };
}

function hostDom(t, settings = {}, prepare = () => {}, bundle = script) {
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
  win.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__ = resolveChunk;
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
    ...win.__AGY_ORBITAL_DISK_STATE__, bootIntro: false, pixelSky: false, heroStageMode: 'persona',
    featCommandDeck: true, ...settings,
  };
  doc.documentElement.setAttribute('data-agy-motion', 'off');
  prepare(h);
  bundle.runInContext(h.ctx);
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

export { hostDom, event, textarea };
