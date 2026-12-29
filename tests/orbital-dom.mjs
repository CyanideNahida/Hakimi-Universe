import { buildUniverseBundleJs } from '../scripts/build-and-install.mjs';
const { chunks } = buildUniverseBundleJs();
export const resolveChunk = name => ({ js: chunks[name + '.js'], css: chunks[name + '.css'] });
import vm from 'node:vm';

export function createOrbitalDomHarness() {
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
    get lastChild() { return this.children[this.children.length - 1] || null; }
    get lastElementChild() { return this.children[this.children.length - 1] || null; }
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
    replaceChildren(...nodes) {
      this.textContent = '';
      for (const node of nodes) {
        this.appendChild(typeof node === 'string' ? Object.assign(new MiniElement('text'), { textContent: node }) : node);
      }
    }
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
      if (pos === 'afterend' || pos === 'beforebegin') {
        if (el.parentNode) el.parentNode.removeChild(el);
        const idx = this.parentNode.children.indexOf(this);
        el.parentNode = this.parentNode;
        this.parentNode.children.splice(idx + (pos === 'afterend' ? 1 : 0), 0, el);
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
    createTextNode: data => Object.assign(new MiniElement('text'), { nodeType: 3, data }),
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
    AbortController, queueMicrotask, URL,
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
  win.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__ = resolveChunk;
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
