import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildUniverseBundleJs, UNIVERSE_VERSION } from '../scripts/build-and-install.mjs';
import {
  bumpSemver,
  suggestBumpFromDiff,
  formatChangelogEntry,
  localTimestamp24h,
  parseTestPassCount,
} from '../scripts/release.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const EXPECTED_HOST_IDS = [
  'agy-orbital-frame-overlay',
  'agy-orbital-brand-card',
  'agy-orbital-sidebar-entry',
  'agy-orbital-hero-stage',
  'agy-orbital-loading-hint',
  'agy-orbital-statusbar',
  'agy-orbital-settings-view',
  'agy-orbital-diag-panel',
  'agy-orbital-crt-layer',
];

function createOrbitalDomHarness() {
  let seq = 1;
  const activeIntervals = new Map();
  const activeTimeouts = new Map();
  const activeRafs = new Map();
  const warnings = [];
  const storage = new Map();
  let nowMs = 10000;

  function matchesSimple(el, part) {
    if (!el || el.nodeType !== 1) return false;
    let s = part.trim();
    if (!s || s === '*') return true;
    const negs = [];
    s = s.replace(/:not\(([^)]+)\)/g, (_m, inner) => {
      negs.push(inner.trim());
      return '';
    });
    const tagMatch = s.match(/^[a-zA-Z][a-zA-Z0-9-]*/);
    if (tagMatch) {
      if (el.tagName.toLowerCase() !== tagMatch[0].toLowerCase()) return false;
      s = s.slice(tagMatch[0].length);
    }
    const idRe = /#([A-Za-z0-9_-]+)/g;
    let im;
    while ((im = idRe.exec(s)) !== null) {
      if (el.id !== im[1]) return false;
    }
    s = s.replace(idRe, '');
    const attrRe = /\[([^\]=^$*]+)(?:([*^$]?)=["']?([^"'\]]*)["']?)?\]/g;
    let am;
    while ((am = attrRe.exec(s)) !== null) {
      const [, name, op, val] = am;
      if (!el.hasAttribute(name)) return false;
      const cur = el.getAttribute(name) || '';
      if (op === undefined) continue;
      if (op === '' && cur !== val) return false;
      if (op === '^' && !cur.startsWith(val)) return false;
      if (op === '$' && !cur.endsWith(val)) return false;
      if (op === '*' && !cur.includes(val)) return false;
    }
    s = s.replace(attrRe, '');
    const clsRe = /\.([A-Za-z0-9_-]+)/g;
    let cm;
    while ((cm = clsRe.exec(s)) !== null) {
      if (!el.classList.contains(cm[1])) return false;
    }
    for (const neg of negs) {
      if (matchesSimple(el, neg)) return false;
    }
    return true;
  }

  function matchesSelector(el, sel) {
    if (!el || el.nodeType !== 1 || !sel) return false;
    return String(sel)
      .split(',')
      .some((branch) => {
        const tokens = branch.trim().split(/\s+/).filter(Boolean);
        if (!tokens.length) return false;
        let cur = el;
        let ti = tokens.length - 1;
        if (!matchesSimple(cur, tokens[ti])) return false;
        ti -= 1;
        while (ti >= 0) {
          if (tokens[ti] === '>') {
            ti -= 1;
            cur = cur.parentNode;
            if (!cur || !matchesSimple(cur, tokens[ti])) return false;
            ti -= 1;
          } else {
            let p = cur.parentNode;
            let hit = false;
            while (p) {
              if (matchesSimple(p, tokens[ti])) { cur = p; hit = true; break; }
              p = p.parentNode;
            }
            if (!hit) return false;
            ti -= 1;
          }
        }
        return true;
      });
  }

  class MiniElement {
    constructor(tagName) {
      this.nodeType = 1;
      this.tagName = String(tagName || 'div').toUpperCase();
      this.parentNode = null;
      this.children = [];
      this.childNodes = this.children;
      this._attrs = new Map();
      this._listeners = new Map();
      this._rect = { left: 0, top: 0, width: 120, height: 40, right: 120, bottom: 40 };
      this._text = '';
      this._innerHTML = '';
      this.style = {
        _props: new Map(),
        setProperty(k, v) { this._props.set(k, String(v)); },
        removeProperty(k) { this._props.delete(k); },
        getPropertyValue(k) { return this._props.get(k) || ''; },
      };
      this.dataset = {};
      const self = this;
      this.classList = {
        _set() { return new Set((self._attrs.get('class') || '').split(/\s+/).filter(Boolean)); },
        _save(set) { self._attrs.set('class', [...set].join(' ')); },
        add(...cs) { const st = this._set(); cs.forEach((c) => c && st.add(c)); this._save(st); },
        remove(...cs) { const st = this._set(); cs.forEach((c) => st.delete(c)); this._save(st); },
        toggle(c, f) { const st = this._set(); const on = f === undefined ? !st.has(c) : Boolean(f); if (on) st.add(c); else st.delete(c); this._save(st); return on; },
        contains(c) { return this._set().has(c); },
      };
    }
    get offsetWidth() { return this._rect.width; }
    get offsetHeight() { return this._rect.height; }
    get offsetLeft() { return this._rect.left; }
    get offsetTop() { return this._rect.top; }
    get isConnected() {
      let cur = this;
      while (cur) {
        if (cur === doc.documentElement) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    get parentElement() { return this.parentNode; }
    get firstChild() { return this.children[0] || null; }
    get firstElementChild() { return this.children[0] || null; }
    get nextElementSibling() { return this.nextSibling; }
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      return idx >= 0 ? this.parentNode.children[idx + 1] || null : null;
    }
    get previousElementSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      return idx > 0 ? this.parentNode.children[idx - 1] || null : null;
    }
    get id() { return this._attrs.get('id') || ''; }
    set id(v) { this.setAttribute('id', String(v || '')); }
    get className() { return this._attrs.get('class') || ''; }
    set className(v) { this.setAttribute('class', String(v || '')); }
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map((c) => c.textContent).join('');
    }
    set textContent(v) { this._text = String(v == null ? '' : v); this.children.length = 0; }
    get innerText() { return this.textContent; }
    set innerText(v) { this.textContent = v; }
    get innerHTML() { return this._innerHTML; }
    set innerHTML(v) {
      this._innerHTML = String(v == null ? '' : v);
      this._text = '';
      this.children.length = 0;
      const stack = [this];
      const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>|([^<]+)/g;
      const voidTags = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'path', 'circle', 'ellipse', 'rect', 'line', 'polygon']);
      let m;
      while ((m = tagRe.exec(this._innerHTML)) !== null) {
        if (m[3]) {
          const cur = stack[stack.length - 1];
          if (cur) cur._text += m[3];
        } else if (m[0].startsWith('</')) {
          if (stack.length > 1) stack.pop();
        } else {
          const tag = m[1];
          const attrsStr = m[2] || '';
          const selfClose = attrsStr.trim().endsWith('/') || voidTags.has(tag.toLowerCase());
          const node = new MiniElement(tag);
          const aRe = /([a-zA-Z0-9_:-]+)(?:="([^"]*)")?/g;
          let am;
          while ((am = aRe.exec(attrsStr)) !== null) {
            if (am[1] !== '/') node.setAttribute(am[1], am[2] !== undefined ? am[2] : '');
          }
          stack[stack.length - 1].appendChild(node);
          if (!selfClose) stack.push(node);
        }
      }
    }
    setAttribute(k, v) { this._attrs.set(String(k), String(v)); }
    getAttribute(k) { return this._attrs.has(String(k)) ? this._attrs.get(String(k)) : null; }
    hasAttribute(k) { return this._attrs.has(String(k)); }
    removeAttribute(k) { this._attrs.delete(String(k)); }
    appendChild(child) {
      if (!child) return child;
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) { this.children.splice(idx, 1); child.parentNode = null; }
      return child;
    }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    insertAdjacentElement(pos, el) {
      if (!this.parentNode || !el) return el;
      if (pos === 'afterend') {
        if (el.parentNode) el.parentNode.removeChild(el);
        const idx = this.parentNode.children.indexOf(this);
        el.parentNode = this.parentNode;
        this.parentNode.children.splice(idx + 1, 0, el);
      } else {
        this.appendChild(el);
      }
      return el;
    }
    contains(other) {
      let cur = other;
      while (cur) { if (cur === this) return true; cur = cur.parentNode; }
      return false;
    }
    closest(sel) {
      let cur = this;
      while (cur) { if (matchesSelector(cur, sel)) return cur; cur = cur.parentNode; }
      return null;
    }
    matches(sel) { return matchesSelector(this, sel); }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (matchesSelector(c, sel)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    getBoundingClientRect() { return { ...this._rect }; }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      const set = this._listeners.get(type);
      if (set) set.delete(fn);
    }
    dispatchEvent(evt) {
      const set = this._listeners.get(evt.type);
      if (set) {
        for (const fn of [...set]) fn.call(this, evt);
      }
      return true;
    }
    focus() {}
    click() { this.dispatchEvent({ type: 'click', target: this, currentTarget: this, stopPropagation() {}, preventDefault() {} }); }
  }

  const html = new MiniElement('html');
  const head = new MiniElement('head');
  const body = new MiniElement('body');
  html.appendChild(head);
  html.appendChild(body);

  // Build canonical Antigravity 2.38 host anchor tree (all 4 Canary anchors present!)
  const titleBar = new MiniElement('div');
  titleBar.setAttribute('data-testid', 'title-menu-bar');
  titleBar._rect = { left: 0, top: 0, width: 1440, height: 36, right: 1440, bottom: 36 };
  body.appendChild(titleBar);

  const sidebar = new MiniElement('div');
  sidebar.setAttribute('role', 'navigation');
  sidebar.setAttribute('aria-label', 'Sidebar');
  sidebar.className = 'bg-sidebar';
  sidebar._rect = { left: 0, top: 36, width: 260, height: 864, right: 260, bottom: 900 };
  body.appendChild(sidebar);

  const rightPane = new MiniElement('div');
  rightPane.className = 'relative z-0';
  rightPane._rect = { left: 260, top: 36, width: 1180, height: 864, right: 1440, bottom: 900 };
  body.appendChild(rightPane);

  const composer = new MiniElement('div');
  composer.className = 'surface-composer-card surface-composer';
  composer.setAttribute('data-testid', 'agent-input-box');
  composer._rect = { left: 360, top: 760, width: 780, height: 96, right: 1140, bottom: 856 };
  rightPane.appendChild(composer);

  const doc = {
    documentElement: html,
    head,
    body,
    hidden: false,
    visibilityState: 'visible',
    readyState: 'complete',
    createElement: (tag) => new MiniElement(tag),
    createElementNS: (_ns, tag) => new MiniElement(tag),
    getElementById: (id) => {
      let found = null;
      const walk = (n) => {
        if (found) return;
        if (n.id === id) { found = n; return; }
        for (const c of n.children) walk(c);
      };
      walk(html);
      return found;
    },
    querySelectorAll: (sel) => html.querySelectorAll(sel),
    querySelector: (sel) => html.querySelector(sel),
    contains: (el) => html.contains(el),
    addEventListener: (t, fn) => body.addEventListener(t, fn),
    removeEventListener: (t, fn) => body.removeEventListener(t, fn),
    dispatchEvent: (e) => body.dispatchEvent(e),
  };

  const observers = [];
  class FakeObserver {
    constructor(cb) { this.cb = cb; this.connected = false; }
    observe(target, options) { this.connected = true; observers.push({ observer: this, target, options }); }
    unobserve(target) {
      const index = observers.findIndex(o => o.observer === this && o.target === target);
      if (index >= 0) observers.splice(index, 1);
    }
    disconnect() { this.connected = false; }
  }

  const win = {
    document: doc,
    innerWidth: 1440,
    innerHeight: 900,
    devicePixelRatio: 1,
    location: { pathname: '/', hash: '', href: 'http://127.0.0.1:4000/' },
    history: { pushState() {}, replaceState() {} },
    navigator: { userAgent: 'Chrome/134' },
    performance: { now: () => nowMs },
    Element: MiniElement,
    HTMLElement: MiniElement,
    Node: { ELEMENT_NODE: 1, TEXT_NODE: 3 },
    MutationObserver: FakeObserver,
    ResizeObserver: FakeObserver,
    Event: class { constructor(type) { this.type = type; } preventDefault() {} stopPropagation() {} },
    CustomEvent: class { constructor(type, opts) { this.type = type; this.detail = opts?.detail; } },
    KeyboardEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts); } preventDefault() {} stopPropagation() {} },
    MouseEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts); } preventDefault() {} stopPropagation() {} },
    PointerEvent: class { constructor(type, opts) { this.type = type; Object.assign(this, opts); } preventDefault() {} stopPropagation() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1', pointerEvents: 'auto', getPropertyValue: () => '' }),
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    setInterval: (fn, ms) => { const id = seq++; activeIntervals.set(id, { fn, ms }); return id; },
    clearInterval: (id) => { activeIntervals.delete(id); },
    setTimeout: (fn, ms) => { const id = seq++; activeTimeouts.set(id, { fn, ms }); return id; },
    clearTimeout: (id) => { activeTimeouts.delete(id); },
    requestAnimationFrame: (fn) => { const id = seq++; activeRafs.set(id, fn); return id; },
    cancelAnimationFrame: (id) => { activeRafs.delete(id); },
    addEventListener: () => {},
    removeEventListener: () => {},
    __AGY_ORBITAL_STANDALONE__: true,
    __AGY_ORBITAL_DISK_STATE__: {
      enabled: true,
      element: 'neon',
      showHero: true,
      guestNetwork: true,
      showStatusBar: true,
      motion: true,
      resumeLastSession: false,
      accessMode: 'auto',
      crtScanlines: false,
      crtEnhanced: false,
      liquidGlass: false,
      featModelPicker: false,
      featCodexQuote: false,
      featMediaModalFix: false,
      featFileCtx: false,
      featStatsBar: false,
      featChronicle: false,
    },
    console: {
      log: () => {},
      info: () => {},
      warn: (...args) => warnings.push(args.join(' ')),
      error: (...args) => warnings.push(args.join(' ')),
    },
  };
  win.window = win;
  win.globalThis = win;
  win.self = win;

  const ctx = vm.createContext(win);

  const flushRafs = () => {
    const entries = [...activeRafs.entries()];
    activeRafs.clear();
    for (const [, fn] of entries) fn(nowMs);
  };
  const tickIntervals = (count = 1) => {
    for (let i = 0; i < count; i += 1) {
      nowMs += 125;
      for (const { fn } of [...activeIntervals.values()]) fn();
      flushRafs();
    }
  };

  return {
    win,
    doc,
    html,
    body,
    sidebar,
    rightPane,
    composer,
    titleBar,
    ctx,
    warnings,
    observers,
    activeIntervals,
    activeTimeouts,
    activeRafs,
    flushRafs,
    tickIntervals,
  };
}

const { js: RAW_BUNDLE_JS } = buildUniverseBundleJs();
const BUNDLE_JS = `(() => {\n${RAW_BUNDLE_JS}\n})();`;

test('Red-Line #1: mount() creates all 9 Orbital host nodes and reports unified package version', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.win.__AGY_ORBITAL__.openSettings();
  h.win.__AGY_ORBITAL__.openDiagnostics();
  h.flushRafs();

  const status = h.win.__AGY_ORBITAL__.status();
  assert.equal(status.version, UNIVERSE_VERSION, 'Runtime version must match package.json single source of truth');
  assert.equal(status.stageMounted, true);

  for (const id of EXPECTED_HOST_IDS) {
    const el = h.doc.getElementById(id);
    assert.ok(el && el.isConnected, `Expected mounted host node #${id}`);
  }
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Red-Line #2: teardown() leaves ZERO [id^="agy-orbital"] residue and cleans html/body attrs', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.win.__AGY_ORBITAL__.openSettings();
  h.win.__AGY_ORBITAL__.openDiagnostics();

  h.win.__AGY_ORBITAL__.teardownStandalone();
  const leftover = h.doc.querySelectorAll('[id^="agy-orbital"]');
  assert.equal(leftover.length, 0, `Unexpected leftover nodes: ${leftover.map((e) => e.id).join(', ')}`);
  assert.equal(h.body.getAttribute('data-agy-orbital'), null);
  assert.equal(h.body.getAttribute('data-orbital-element'), null);
  assert.equal(h.html.getAttribute('data-hu-liquid'), null);
});

test('Red-Line #3: teardown() leaves ZERO active intervals, timers, or rAF handles leaked', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(2);

  h.win.__AGY_ORBITAL__.teardownStandalone();
  assert.equal(h.activeIntervals.size, 0, `Leaked intervals after teardown: ${h.activeIntervals.size}`);
  assert.equal(h.activeRafs.size, 0, `Leaked rAF handles after teardown: ${h.activeRafs.size}`);
});

test('Red-Line #4: 10 rapid skin enabled/disabled toggles keep exact single-copy nodes (zero duplicates)', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  for (let i = 0; i < 10; i += 1) {
    h.win.__AGY_ORBITAL__.setEnabled(false);
    h.win.__AGY_ORBITAL__.setEnabled(true);
    h.flushRafs();
  }
  for (const id of ['agy-orbital-frame-overlay', 'agy-orbital-brand-card', 'agy-orbital-sidebar-entry', 'agy-orbital-hero-stage', 'agy-orbital-statusbar', 'agy-orbital-crt-layer']) {
    const matches = h.doc.querySelectorAll(`#${id}`);
    assert.equal(matches.length, 1, `Node #${id} duplicated after rapid toggles: count=${matches.length}`);
  }
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Red-Line #5: second hot-reload executes cleanly with zero orphan nodes and active runtime', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();

  const status = h.win.__AGY_ORBITAL__.status();
  assert.equal(status.stageMounted, true);
  assert.equal(status.version, UNIVERSE_VERSION);
  for (const id of ['agy-orbital-frame-overlay', 'agy-orbital-brand-card', 'agy-orbital-sidebar-entry', 'agy-orbital-statusbar']) {
    assert.equal(h.doc.querySelectorAll(`#${id}`).length, 1, `Duplicate #${id} after hot-reload`);
  }
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Red-Line #6 (BUG-001): data-agy-browser-hole="1" hides Hero, Brand Card, and Sidebar Entry and restores on exit', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(2);

  // Confirm Brand Card is genuinely visible BEFORE browser-hole activates (non-vacuous A -> B -> A guard)
  assert.equal(h.win.__AGY_ORBITAL__.status().brandCardVisible, true, 'Brand card should be visible before browser-hole');
  assert.notEqual(h.doc.getElementById('agy-orbital-brand-card').getAttribute('data-hidden'), '1');

  h.html.setAttribute('data-agy-browser-hole', '1');
  h.win.__AGY_ORBITAL__.relayout();
  h.tickIntervals(2);

  for (const id of ['agy-orbital-hero-stage', 'agy-orbital-brand-card', 'agy-orbital-sidebar-entry']) {
    const el = h.doc.getElementById(id);
    assert.ok(el, `Expected #${id} to exist`);
    assert.equal(el.getAttribute('data-hidden'), '1', `BUG-001 violation: #${id} must be hidden when data-agy-browser-hole="1"`);
  }
  assert.equal(h.win.__AGY_ORBITAL__.status().brandCardVisible, false);
  assert.equal(h.win.__AGY_ORBITAL__.status().heroVisible, false);

  // Clearing the browser hole restores Brand Card cleanly
  h.html.removeAttribute('data-agy-browser-hole');
  h.win.__AGY_ORBITAL__.relayout();
  h.tickIntervals(2);
  const brand = h.doc.getElementById('agy-orbital-brand-card');
  assert.notEqual(brand.getAttribute('data-hidden'), '1', 'Brand card should restore after browser-hole closes');
  assert.equal(h.win.__AGY_ORBITAL__.status().brandCardVisible, true);
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Perf Baseline: zero getBoundingClientRect() reflows during steady-state idle ticks', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(4);

  const before = h.win.__AGY_ORBITAL__.status().perf;
  assert.ok(before && typeof before.rectReadCount === 'number', 'status().perf.rectReadCount must be exposed');

  h.tickIntervals(8);
  const after = h.win.__AGY_ORBITAL__.status().perf;
  assert.equal(
    after.rectReadCount,
    before.rectReadCount,
    `Idle ticks must not trigger extra rect reads (before=${before.rectReadCount}, after=${after.rectReadCount})`,
  );
  assert.ok(after.pollSkipCount > before.pollSkipCount, 'Steady-state idle pollSkipCount should increment');
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Canary Selector Probe: detects all 4 host anchors and warns cleanly when an anchor disappears', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(1);

  const canaryOk = h.win.__AGY_ORBITAL__.status().canary;
  assert.equal(canaryOk.checked, true);
  assert.deepEqual([...canaryOk.missing], []);
  assert.equal(canaryOk.present.length, 4);

  // Remove titleMenuBar anchor and confirm canary warns cleanly
  h.titleBar.remove();
  h.win.__AGY_ORBITAL__.relayout();
  h.tickIntervals(1);
  const canaryMissing = h.win.__AGY_ORBITAL__.status().canary;
  assert.ok([...canaryMissing.missing].includes('titleMenuBar'), 'Canary must report missing titleMenuBar');
  assert.ok(h.warnings.some((w) => w.includes('anchor missing: titleMenuBar')), 'Canary must emit console.warn for missing anchor');
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('License, NOTICE, and Version single-source consistency across repository metadata', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'plugin.json'), 'utf8'));
  const licenseTxt = fs.readFileSync(path.join(REPO_ROOT, 'LICENSE'), 'utf8');
  const noticeTxt = fs.readFileSync(path.join(REPO_ROOT, 'NOTICE.md'), 'utf8');
  const runtimeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'orbital-runtime.js'), 'utf8');
  const stageSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'orbital-stage.js'), 'utf8');
  const daemonSrc = fs.readFileSync(path.join(REPO_ROOT, 'daemon', 'main.mjs'), 'utf8');

  // Unified PolyForm Noncommercial 1.0.0 license + root NOTICE
  assert.match(licenseTxt, /PolyForm Noncommercial License 1\.0\.0/);
  assert.equal(pkg.license, 'PolyForm-Noncommercial-1.0.0');
  assert.equal(manifest.license, 'PolyForm-Noncommercial-1.0.0');
  assert.match(noticeTxt, /PolyForm Noncommercial License 1\.0\.0/);
  assert.match(noticeTxt, /dsh-skin-deepsea-tui/);

  // Single unified version across package.json, plugin.json, and build pipeline (zero stale 0.23.0)
  assert.equal(pkg.version, UNIVERSE_VERSION);
  assert.equal(manifest.version, UNIVERSE_VERSION);
  assert.ok(!runtimeSrc.includes('0.23.0'), 'orbital-runtime.js must not contain stale 0.23.0 version');
  assert.ok(!stageSrc.includes('0.23.0'), 'orbital-stage.js must not contain stale 0.23.0 version');

  // Constant-time token verification in daemon
  assert.ok(daemonSrc.includes('crypto.timingSafeEqual'), 'daemon/main.mjs must compare API tokens with crypto.timingSafeEqual');
});

test('Catch Observability & Heartbeat Contract: status() exposes zero-error catchCounts and 125ms heartbeat', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(2);

  const st = h.win.__AGY_ORBITAL__.status();
  assert.ok(st.catchCounts && typeof st.catchCounts === 'object', 'status().catchCounts must be exposed for F8 diagnostics');
  const totalCatches = Object.values(st.catchCounts).reduce((acc, v) => acc + (Number(v) || 0), 0);
  assert.equal(totalCatches, 0, `Expected 0 catch counts during clean boot, got ${JSON.stringify(st.catchCounts)}`);

  const stageSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'orbital-stage.js'), 'utf8');
  assert.match(stageSrc, /const HEARTBEAT_MS = 125;/, 'HEARTBEAT_MS must stay throttled to 125ms');
  const intervals = [...h.activeIntervals.values()].map((x) => x.ms);
  assert.ok(intervals.every((ms) => ms >= 125), `No sub-125ms hot polling interval allowed, got [${intervals.join(', ')}]`);
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Topbar Dropdown Stacking Contract: [data-testid="title-menu-bar"] must not trap z-[8000] menus', () => {
  const frameCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'frame.css'), 'utf8');
  const m = frameCss.match(/\[data-testid="title-menu-bar"\]\s*\{([^}]*)\}/);
  assert.ok(m, 'title-menu-bar rule must exist in src/skin-orbit/frame.css');
  const zMatch = m[1].match(/z-index\s*:\s*([^;]+);/i);
  if (zMatch) {
    const val = zMatch[1].replace(/!important/i, '').trim();
    assert.ok(
      val === 'auto' || Number(val) >= 8000,
      `title-menu-bar z-index must be auto or >= 8000 so native z-[8000] dropdowns clear z-50/z-65 overlays, got: ${zMatch[1]}`,
    );
  }
  // Ensure no isolation:isolate or transform on title-menu-bar creates a trapping stacking context
  assert.ok(!/isolation\s*:\s*isolate/i.test(m[1]), 'title-menu-bar must not set isolation: isolate');
  assert.ok(!/transform\s*:\s*(?!none)/i.test(m[1]), 'title-menu-bar must not set transform (would trap fixed/z-8000 menus)');
});

test('Release Automation Policy: SemVer bump, diff classifier & test-gate counter follow AGENTS.md rules', () => {
  assert.equal(bumpSemver('1.0.1', 'patch'), '1.0.2');
  assert.equal(bumpSemver('1.0.1', 'minor'), '1.1.0');
  assert.equal(bumpSemver('1.0.1', 'major'), '2.0.0');

  assert.equal(
    suggestBumpFromDiff({ files: ['README.md', 'AGENTS.md', 'scripts/release.mjs', 'tests/orbital-redlines.test.mjs'] }).recommended,
    'none',
  );
  assert.equal(
    suggestBumpFromDiff({ files: ['src/skin-orbit/frame.css'], commits: ['fix: topbar menu overlap'] }).recommended,
    'patch',
  );
  assert.equal(
    suggestBumpFromDiff({ files: ['src/features/new-module.js'], addedFiles: ['src/features/new-module.js'] }).recommended,
    'minor',
  );
  assert.equal(
    suggestBumpFromDiff({ files: ['daemon/main.mjs'], commits: ['feat!: state schema v2'] }).recommended,
    'major',
  );

  assert.equal(parseTestPassCount('ℹ tests 28\nℹ pass 28\nℹ fail 0'), 28, 'parseTestPassCount parses spec reporter summary');
  assert.equal(parseTestPassCount('# tests 28\n# pass 28\n# fail 0'), 28, 'parseTestPassCount parses TAP reporter summary');

  const ts = localTimestamp24h(new Date(2026, 11, 9, 22, 18));
  assert.equal(ts, '2026-12-09 22:18', 'Release timestamp must use 24-hour YYYY-MM-DD HH:mm format');
  const note = formatChangelogEntry({
    version: '1.0.2',
    title: 'Sample Patch',
    date: ts,
    fixed: ['Fixed sample layout bug'],
  });
  assert.match(note, /^## v1\.0\.2 — Sample Patch \(2026-12-09 22:18\)/);
  assert.match(note, /### Fixed \/ 问题修复/);
  assert.ok(fs.existsSync(path.join(REPO_ROOT, 'AGENTS.md')), 'Root AGENTS.md release handbook must exist');
});

test('Scroll & Streaming Reflow Guard: zero forced-sync rect reads during scroll bursts & isolated GPU layer', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(4);

  const before = h.win.__AGY_ORBITAL__.status().perf;
  // Simulate rapid scroll + heartbeat ticks while conversation is steady
  for (let i = 0; i < 6; i += 1) {
    h.doc.dispatchEvent(new h.win.Event('scroll'));
    h.tickIntervals(1);
    h.flushRafs();
  }
  const after = h.win.__AGY_ORBITAL__.status().perf;
  assert.equal(
    after.rectReadCount - before.rectReadCount,
    0,
    `Scroll ticks must add 0 extra getBoundingClientRect() reads (before=${before.rectReadCount}, after=${after.rectReadCount})`,
  );

  const frameCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'frame.css'), 'utf8');
  assert.match(frameCss, /#agy-orbital-frame-overlay\s*\{[^}]*translateZ\(0\)/, 'frame overlay must stay isolated on its own GPU compositor layer');
  assert.ok(!/main:not\(\[data-agy-has-hole="1"\]\)\s*\{\s*box-shadow:\s*var\(--orb-crt-box-glow\)/.test(frameCss), 'CRT glow box-shadow must not be applied directly onto scrolling <main>');
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Flat sidebar excludes footer controls before the navigation wrapper hydrates', () => {
  const h = createOrbitalDomHarness();
  const link = h.doc.createElement('a');
  link.setAttribute('data-testid', 'new-conversation-button');
  link._rect = { left: 8, right: 252, width: 244, top: 160, height: 32, bottom: 192 };
  h.sidebar.appendChild(link);
  const footer = h.doc.createElement('div');
  h.sidebar.appendChild(footer);
  for (const id of ['agy-account-switcher-trigger', 'settings-button', 'footer-action']) {
    const button = h.doc.createElement('button');
    button.setAttribute('data-testid', id);
    button._rect = { ...link._rect, top: 830, height: 49, bottom: 879 };
    footer.appendChild(button);
  }
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  const entry = h.doc.getElementById('agy-orbital-sidebar-entry');
  assert.equal(parseFloat(entry.style.top || entry.style.getPropertyValue('top')), 198);
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Sidebar hydration keeps the entry below the last visible plugin despite transient header positions', () => {
  const h = createOrbitalDomHarness();
  const add = (parent, id, top, height = 32, tag = 'div') => {
    const el = h.doc.createElement(tag);
    if (id) el.setAttribute('data-testid', id);
    el._rect = { left: 8, right: 252, width: 244, top, height, bottom: top + height };
    parent.appendChild(el);
    return el;
  };
  add(h.sidebar, null, 0, 46);
  const nav = add(h.sidebar, null, 160);
  add(nav, 'new-conversation-button', 160, 32, 'a');
  const divider = add(h.sidebar, null, 204, 1);
  const scroll = add(h.sidebar, null, 205, 600);
  const list = add(scroll, 'conversation-list-sidebar', 205, 600);
  add(h.sidebar, null, 820, 1);
  const footer = add(h.sidebar, null, 830, 70);
  add(footer, 'agy-account-switcher-trigger', 830, 49, 'button');
  add(footer, 'settings-button', 840, 32, 'button');

  vm.runInContext(BUNDLE_JS, h.ctx);
  const check = (expected) => {
    h.flushRafs();
    const entry = h.doc.getElementById('agy-orbital-sidebar-entry');
    assert.equal(parseFloat(entry.style.top || entry.style.getPropertyValue('top')), expected);
    assert.equal(entry.hasAttribute('data-hidden'), false);
    assert.equal(divider.getAttribute('data-orb-entry-spacer'), '1');
  };
  check(198);
  const resize = h.observers.find(o => o.target === nav && !o.options).observer;
  const mutation = h.observers.find(o => o.target === nav && o.options?.attributes);
  const appendRow = (id) => {
    const row = add(nav, id, nav._rect.bottom + 4, 32, 'button');
    nav._rect.bottom = row._rect.bottom;
    nav._rect.height += 36;
    resize.cb([{ target: nav }]);
    return row;
  };
  appendRow('automations-button');
  check(234);
  appendRow('plugins-button');
  check(268);
  const header = add(list, null, 190);
  header.className = 'group/section-header';
  appendRow('agy-management-trigger');
  check(304);
  const monitor = appendRow('plugin-sidebar-mcp-app-item');
  check(340);
  for (const top of [420, 155, 390, 180]) {
    Object.assign(header._rect, { top, bottom: top + 32 });
    resize.cb([{ target: h.sidebar }]);
    check(340);
  }
  assert.ok(mutation.options.attributeFilter.includes('hidden'));
  monitor.setAttribute('hidden', '');
  mutation.observer.cb([{ type: 'attributes', target: monitor, attributeName: 'hidden' }]);
  check(304);
  monitor.removeAttribute('hidden');
  h.doc.dispatchEvent({ type: 'transitionend', target: nav });
  check(340);
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Compact/Frameless Topbar Guard: Brand Card dynamically clears 46px compact & 74px full toolbars without overlapping New Conversation', () => {
  const h = createOrbitalDomHarness();
  const sidebar = h.doc.querySelector('[role="navigation"][aria-label="Sidebar"]');
  const newConvWrap = h.doc.createElement('div');
  newConvWrap._rect = { left: 8, top: 52, width: 244, height: 36, right: 252, bottom: 88 };
  const newConvLink = h.doc.createElement('a');
  newConvLink.setAttribute('data-testid', 'new-conversation-button');
  newConvLink._rect = { left: 8, top: 52, width: 244, height: 36, right: 252, bottom: 88 };
  newConvWrap.appendChild(newConvLink);
  sidebar.appendChild(newConvWrap);

  // Case 1: Compact/frameless 46px toolbar (title-menu-bar collapsed, compact toolbar bottom = 46px)
  const titleBar = h.doc.querySelector('[data-testid="title-menu-bar"]');
  titleBar._rect = { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
  const ctxMeter = h.doc.createElement('div');
  ctxMeter.id = 'ag-context-meter';
  ctxMeter._rect = { left: 80, top: 10, width: 260, height: 36, right: 340, bottom: 46 };
  h.body.appendChild(ctxMeter);

  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(2);

  const brandCard = h.doc.getElementById('agy-orbital-brand-card');
  const compactTop = parseFloat(brandCard.style.top || brandCard.style.getPropertyValue('top')) || 0;
  const compactGap = parseFloat(h.html.style.getPropertyValue('--orb-brand-gap')) || 0;
  assert.ok(compactTop >= 46, `Compact mode Brand Card top (${compactTop}px) must clear 46px toolbar`);
  assert.ok(
    newConvWrap._rect.top + compactGap >= compactTop + 68,
    `Compact mode New Conversation top (${newConvWrap._rect.top} + gap ${compactGap}) must clear Brand Card bottom (${compactTop} + 68)`,
  );

  // Case 2: Standard 74px titlebar + toolbar
  titleBar._rect = { left: 0, top: 0, width: 1440, height: 74, right: 1440, bottom: 74 };
  sidebar._rect = { left: 0, top: 74, width: 260, height: 826, right: 260, bottom: 900 };
  newConvWrap._rect = { left: 8, top: 82, width: 244, height: 36, right: 252, bottom: 118 };
  h.win.__AGY_ORBITAL__.relayout();
  h.flushRafs();
  h.tickIntervals(2);

  const fullTop = parseFloat(brandCard.style.top || brandCard.style.getPropertyValue('top')) || 0;
  const fullGap = parseFloat(h.html.style.getPropertyValue('--orb-brand-gap')) || 0;
  assert.ok(fullTop >= 74, `Full mode Brand Card top (${fullTop}px) must clear 74px titlebar`);
  assert.ok(
    newConvWrap._rect.top + fullGap >= fullTop + 68,
    `Full mode New Conversation top (${newConvWrap._rect.top} + gap ${fullGap}) must clear Brand Card bottom (${fullTop} + 68)`,
  );
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Boot Ignition Intro (5-Act Ceremonial Edition): plays cleanly, supports preview & leaves zero residue on teardown', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();

  assert.equal(h.win.__AGY_ORBITAL__.playBootIntro(true), true);
  const intro = h.doc.getElementById('agy-orbital-boot-intro');
  assert.ok(intro && intro.isConnected, 'playBootIntro(true) must mount #agy-orbital-boot-intro');
  assert.match(intro.innerHTML, /HAKIMI UNIVERSE/);
  assert.match(intro.innerHTML, /orb-boot-prelude/);
  assert.match(intro.innerHTML, /orb-boot-beam/);
  assert.match(intro.innerHTML, /orb-boot-exit-ring/);
  assert.match(intro.innerHTML, /ORBITAL READY \/\/ ALL SYSTEMS NOMINAL/);

  h.win.__AGY_ORBITAL__.teardownStandalone();
  assert.equal(h.doc.getElementById('agy-orbital-boot-intro'), null, 'teardown must destroy #agy-orbital-boot-intro with zero residue');
});

test('Secondary Page & CSS Contract Guard: Hero yields to host modals, Settings marks open attr & CSS stays perf-safe', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(2);

  // Behavioral check 1: opening Settings sets html[data-orb-settings-open="1"] so quote popovers yield cleanly
  h.win.__AGY_ORBITAL__.openSettings();
  h.flushRafs();
  assert.equal(h.html.getAttribute('data-orb-settings-open'), '1', 'Opening Settings must stamp html[data-orb-settings-open="1"]');
  h.win.__AGY_ORBITAL__.closeSettings();
  h.flushRafs();
  assert.notEqual(h.html.getAttribute('data-orb-settings-open'), '1', 'Closing Settings must clear html[data-orb-settings-open="1"]');

  // Behavioral check 2: Hero stage yields immediately when a blocking host modal [aria-modal="true"] appears
  const modal = h.doc.createElement('div');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal._rect = { left: 260, top: 120, width: 620, height: 440, right: 880, bottom: 560 };
  h.body.appendChild(modal);
  h.win.__AGY_ORBITAL__.relayout();
  h.flushRafs();
  h.tickIntervals(2);
  assert.equal(h.win.__AGY_ORBITAL__.status().heroVisible, false, 'Hero must hide when a blocking host dialog is open');
  h.body.removeChild(modal);
  h.win.__AGY_ORBITAL__.teardownStandalone();

  // Pure CSS Contracts (explicitly scoped to CSS invariants not measurable in Node VM)
  const frameCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'frame.css'), 'utf8');
  assert.ok(
    !/div\.bg-background:not\(\[role="dialog"\]\)\s*\{\s*background-color:\s*transparent/i.test(frameCss),
    'frame.css must never force generic div.bg-background transparent',
  );
  assert.match(frameCss, /div\.agy-shell\.bg-background/, 'Only outer .agy-shell wrapper should be made transparent');
  assert.match(frameCss, /\.agy-inset-shell/, 'frame.css must bind Antigravity 2.37+ adaptive .agy-inset-shell tokens');

  const featCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'features', 'universe-features.css'), 'utf8');
  assert.ok(!/body:has\(/i.test(featCss), 'universe-features.css must never use document-wide body:has() selectors (perf redline)');
  assert.ok(!/#hu-model-picker\s*\{[^}]*backdrop-filter\s*:/i.test(featCss), '#hu-model-picker base shell must stay free of heavy backdrop-filter blur');
});

test('1-Bit Pixel Dither Suite (A+B+C): [Px] palette, live-workspace 2px Pixel Sky, clean Hero, Settings Live Preview Stage & Pixel Boot leave zero leaks', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();

  const frameOv = h.doc.getElementById('agy-orbital-frame-overlay');
  assert.ok(frameOv && frameOv.isConnected, 'Frame overlay must mount');
  const skyEl = h.doc.getElementById('agy-orbital-pixel-sky');
  assert.ok(skyEl && skyEl.isConnected, 'Body-level #agy-orbital-pixel-sky must mount below Hero (never trapped inside z:65 frame overlay)');
  assert.ok(!/orb-pixel-sky/.test(frameOv.innerHTML), 'Frame overlay (z:65) must not wrap .orb-pixel-sky above Hero stage');

  // Split-pane overlap guard: when conversation-view occupies only left half (e.g. Powertools split right), Hero & Pixel Sky must stay clamped inside chat pane
  const convView = h.doc.createElement('div');
  convView.setAttribute('data-testid', 'conversation-view');
  convView._rect = { left: 260, top: 46, width: 520, height: 780, right: 780, bottom: 826 };
  h.rightPane.appendChild(convView);
  h.win.__AGY_ORBITAL__.relayout();
  h.flushRafs();
  h.tickIntervals(2);
  const hero = h.doc.getElementById('agy-orbital-hero-stage');
  assert.ok(hero && hero.isConnected, 'Hero stage must mount');
  const heroLeft = parseFloat(hero.style.left || hero.style.getPropertyValue('left')) || 0;
  const heroW = parseFloat(hero.style.width || hero.style.getPropertyValue('width')) || 0;
  const skyLeft = parseFloat(skyEl.style.left || skyEl.style.getPropertyValue('left')) || 0;
  const skyW = parseFloat(skyEl.style.width || skyEl.style.getPropertyValue('width')) || 0;
  assert.ok(heroLeft + heroW <= 780, `Hero Stage (${heroLeft}+${heroW}=${heroLeft + heroW}) must stay inside split chat pane (right=780)`);
  assert.ok(skyLeft + skyW <= 780, `Pixel Sky (${skyLeft}+${skyW}=${skyLeft + skyW}) must stay inside split chat pane (right=780)`);
  assert.ok(!/orb-hero-now-dock/.test(hero.innerHTML), 'Hero stage must stay decluttered without cramped floating NOW dock');

  // Open Settings and verify zero-exit Interactive Live Preview Stage + 3D Dot-Matrix Planet
  assert.equal(h.win.__AGY_ORBITAL__.openSettings(), true);
  const sv = h.doc.getElementById('agy-orbital-settings-view');
  assert.ok(sv && sv.isConnected, 'Settings view must mount');
  assert.match(sv.innerHTML, /orb-sv-live-stage/, 'Settings view must include live interactive preview stage');
  assert.match(sv.innerHTML, /orb-sv-live-globe/, 'Settings view must include interactive 3D Dot-Matrix Planet canvas');
  assert.match(sv.innerHTML, /data-setting="pixelSkyCombined"/, 'Settings view must expose unified single-row 2px Pixel Sky selector');

  // Verify Argon is archived at the very end with 官方已下架 badge while remaining manually selectable
  const elCards = sv.querySelectorAll('.orb-element-card[data-el]');
  assert.equal(elCards.length, 5, 'Settings view must display all 5 palette cards');
  assert.equal(elCards[elCards.length - 1].getAttribute('data-el'), 'argon', 'Argon must be archived as the last palette card');
  assert.equal(elCards[elCards.length - 1].getAttribute('data-archived'), '1', 'Argon card must carry data-archived="1"');
  assert.match(sv.innerHTML, /data-el="argon"[^>]*data-archived="1"[\s\S]*?官方已下架/, 'Argon card must display 官方已下架 badge');
  const archivedPick = h.win.__AGY_ORBITAL__.updateSettings({ element: 'argon' });
  assert.equal(archivedPick.element, 'argon', 'Archived Argon palette must remain manually selectable');

  // Switch to [Px] 1-Bit Pixel palette and preview 3D Dot-Matrix Pixel Boot Intro live inside Settings
  const updated = h.win.__AGY_ORBITAL__.updateSettings({ element: 'pixel', bootIntroStyle: 'pixel-globe', pixelSky: true, pixelSkyMode: 'rain' });
  assert.equal(updated.element, 'pixel');
  assert.equal(updated.bootIntroStyle, 'pixel-globe');
  assert.equal(updated.pixelSkyMode, 'rain');
  assert.equal(h.doc.documentElement.getAttribute('data-orbital-element'), 'pixel');

  assert.equal(h.win.__AGY_ORBITAL__.playBootIntro(true), true);
  const intro = h.doc.getElementById('agy-orbital-boot-intro');
  assert.ok(intro && intro.isConnected, 'Pixel boot intro must mount');
  assert.equal(intro.getAttribute('data-boot-style'), 'pixel-globe');
  assert.match(intro.innerHTML, /orb-px-boot-globe/);
  assert.match(intro.innerHTML, /2PX BAYER DITHER ENGINE/);

  // Toggling motion while Settings is open must never re-trigger entrance animation
  sv.removeAttribute('data-entering');
  h.win.__AGY_ORBITAL__.updateSettings({ motion: false });
  h.win.__AGY_ORBITAL__.updateSettings({ motion: true });
  assert.equal(sv.getAttribute('data-entering'), null, 'Toggling motion must never re-trigger settings entrance flash');

  assert.equal(h.win.__AGY_ORBITAL__.closeSettings(), true);
  h.win.__AGY_ORBITAL__.teardownStandalone();
  assert.equal(h.doc.getElementById('agy-orbital-boot-intro'), null, 'teardown must destroy pixel boot intro cleanly');
  assert.equal(h.activeIntervals.size, 0, 'teardown must leave zero active intervals');
  assert.equal(h.activeRafs.size, 0, 'teardown must leave zero active rAF handles');
  assert.equal(h.doc.documentElement.getAttribute('data-orbital-element'), null, 'teardown must clean data-orbital-element on html');
});

test('Chronicle obeys persisted false and removes all UI after toggle', () => {
  const h = createOrbitalDomHarness();
  h.win.__AGY_ORBITAL_DISK_SETTINGS__ = { ...h.win.__AGY_ORBITAL_DISK_STATE__, featChronicle: false, statsCapMode: 'physical', _updatedAt: Date.now() };
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  const api = h.win.__AGY_ORBITAL__;
  assert.equal(api.getSettings().featChronicle, false);
  assert.equal(api.getSettings().statsCapMode, 'physical');
  api.updateSettings({ statsCapMode: 'invalid' });
  assert.equal(h.win.__AGY_ORBITAL_DISK_SETTINGS__.statsCapMode, 'compact');
  assert.equal(h.win.__HAKIMI_UNIVERSE_FEATURES__.status().modules.chronicle.active, false);
  api.updateSettings({ featChronicle: true });
  assert.equal(h.win.__HAKIMI_UNIVERSE_FEATURES__.status().modules.chronicle.active, true);
  api.updateSettings({ featChronicle: false });
  h.win.__HAKIMI_UNIVERSE_HUB__.emit('chronicle:open');
  for (const id of ['hu-chronicle-fab','hu-chronicle-modal']) assert.ok(!h.doc.getElementById(id));
  api.teardownStandalone();
});

test('Cold-Start Empty Aux-Pane Guard: auto-collapses empty launcher once on restart without touching real tabs or manual opens', () => {
  const attachSessionStore = (h) => {
    const store = new Map();
    h.win.sessionStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    };
    return store;
  };
  const mountAuxPane = (h, { expanded = 'true', activeTabId = 'newTab__empty', withTab = false, withIframe = false, withInput = true } = {}) => {
    let clicks = 0;
    const toggleBtn = h.doc.createElement('button');
    toggleBtn.setAttribute('data-testid', 'toggle-aux-sidebar');
    toggleBtn.setAttribute('aria-expanded', expanded);
    toggleBtn.click = () => {
      clicks += 1;
      toggleBtn.setAttribute('aria-expanded', toggleBtn.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
    };
    h.titleBar.appendChild(toggleBtn);

    const wrap = h.doc.createElement('div');
    const strip = h.doc.createElement('div');
    strip.setAttribute('data-side-panel-strip', 'true');
    if (activeTabId) strip.setAttribute('data-active-tab-id', activeTabId);
    const scroller = h.doc.createElement('div');
    scroller.setAttribute('data-testid', 'side-panel-tab-strip-scroller');
    if (withTab) {
      const tab = h.doc.createElement('div');
      tab.setAttribute('role', 'tab');
      tab.textContent = 'Monitor';
      scroller.appendChild(tab);
    }
    strip.appendChild(scroller);
    wrap.appendChild(strip);

    const sideBody = h.doc.createElement('div');
    sideBody.setAttribute('data-side-panel-body', 'true');
    sideBody._rect = { left: 780, top: 46, width: 650, height: 770, right: 1430, bottom: 816 };
    if (withInput) {
      const inp = h.doc.createElement('input');
      inp.setAttribute('placeholder', '搜索或输入网址');
      sideBody.appendChild(inp);
    }
    if (withIframe) {
      const iframe = h.doc.createElement('iframe');
      sideBody.appendChild(iframe);
    }
    wrap.appendChild(sideBody);
    h.body.appendChild(wrap);
    return { toggleBtn, strip, sideBody, getClicks: () => clicks };
  };

  // Case 1: Empty aux-pane launcher open on cold start -> auto-collapsed exactly once and persisted to sessionStorage
  const h1 = createOrbitalDomHarness();
  const s1 = attachSessionStore(h1);
  const p1 = mountAuxPane(h1, { expanded: 'true', activeTabId: 'newTab__empty', withInput: true });
  vm.runInContext(BUNDLE_JS, h1.ctx);
  h1.flushRafs();
  assert.equal(p1.getClicks(), 1, 'Empty aux-pane launcher must be auto-collapsed once on cold start');
  assert.equal(p1.toggleBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(s1.get('agy-orbital-cold-aux-collapse-done:v1'), '1');
  h1.win.__AGY_ORBITAL__.teardownStandalone();
  assert.equal(h1.activeIntervals.size, 0);

  // Case 2: Active tab / iframe in aux-pane -> MUST NOT collapse
  const h2 = createOrbitalDomHarness();
  attachSessionStore(h2);
  const p2 = mountAuxPane(h2, { expanded: 'true', activeTabId: 'sidecar__monitor', withTab: true, withIframe: true, withInput: false });
  vm.runInContext(BUNDLE_JS, h2.ctx);
  h2.flushRafs();
  assert.equal(p2.getClicks(), 0, 'Active side-panel tab with iframe must never be auto-collapsed');
  assert.equal(p2.toggleBtn.getAttribute('aria-expanded'), 'true');
  h2.win.__AGY_ORBITAL__.teardownStandalone();

  // Case 3: Manual user pointerdown on toggle button cancels pending cold-start collapse immediately
  const h3 = createOrbitalDomHarness();
  const s3 = attachSessionStore(h3);
  const p3 = mountAuxPane(h3, { expanded: 'false', activeTabId: 'newTab__empty', withInput: true });
  vm.runInContext(BUNDLE_JS, h3.ctx);
  h3.flushRafs();
  // User manually opens the side pane via pointerdown + click
  h3.doc.dispatchEvent({ type: 'pointerdown', target: p3.toggleBtn });
  p3.toggleBtn.setAttribute('aria-expanded', 'true');
  assert.equal(s3.get('agy-orbital-cold-aux-collapse-done:v1'), '1', 'Manual pointerdown must cancel cold-start collapse guard');
  for (const [, entry] of [...h3.activeTimeouts.entries()]) {
    try { entry.fn(); } catch {}
  }
  assert.equal(p3.getClicks(), 0, 'Guard must never collapse a pane opened manually by the user');
  h3.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Head Observer Zero-Flash Guard: dynamic <head> additions never detach/re-append #agy-orbital-css while competing skins stay disabled in place', () => {
  const h = createOrbitalDomHarness();
  const head = h.doc.head;
  const orbCss = h.doc.createElement('style');
  orbCss.id = 'agy-orbital-css';
  head.appendChild(orbCss);

  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();

  let orbCssReappends = 0;
  const origAppend = head.appendChild.bind(head);
  head.appendChild = (node) => {
    if (node === orbCss) orbCssReappends += 1;
    return origAppend(node);
  };

  const headObsEntry = h.observers.find((o) => o.target === head);
  assert.ok(headObsEntry, 'Head priority MutationObserver must be attached');

  // 1. Benign host/plugin additions (styles & scripts) must never re-append #agy-orbital-css
  const hostStyle = h.doc.createElement('style');
  hostStyle.textContent = '.shiki { color: inherit; }';
  const featStyle = h.doc.createElement('style');
  featStyle.id = 'hakimi-universe-features-css';
  const dynScript = h.doc.createElement('script');
  origAppend(hostStyle);
  origAppend(featStyle);
  origAppend(dynScript);
  headObsEntry.observer.cb([{ type: 'childList', addedNodes: [hostStyle, featStyle, dynScript] }]);
  assert.equal(orbCssReappends, 0, 'Benign <head> additions must never detach/re-append #agy-orbital-css');
  assert.notEqual(hostStyle.disabled, true);
  assert.notEqual(featStyle.disabled, true);

  // 2. Competing third-party skin must be disabled in place without moving #agy-orbital-css
  const rivalSkin = h.doc.createElement('style');
  rivalSkin.id = 'theme-canvas-override';
  origAppend(rivalSkin);
  headObsEntry.observer.cb([{ type: 'childList', addedNodes: [rivalSkin] }]);
  assert.equal(rivalSkin.disabled, true, 'Competing third-party skin must be disabled in place');
  assert.equal(orbCssReappends, 0, 'Suppressing a competing skin must not detach/re-append #agy-orbital-css');

  h.win.__AGY_ORBITAL__.teardownStandalone();
});
