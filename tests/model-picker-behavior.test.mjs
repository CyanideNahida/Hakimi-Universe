import { computeFloatingPosition } from '../src/core/floating.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MODEL_PICKER_PATH = path.resolve(__dirname, '..', 'src', 'features', 'model-picker.js');

// Minimal DOM + Antigravity Base UI 3-level native menu simulator
function createMockEnvironment(options = {}) {
  const storage = new Map(options.storage);
  const observers = [];
  let notifyScheduled = false;
  let pendingRecords = [];

  function notifyObservers(kind, target, attrName) {
    pendingRecords.push({ kind, target, attrName });
    if (notifyScheduled) return;
    notifyScheduled = true;
    queueMicrotask(() => {
      const batch = pendingRecords;
      pendingRecords = [];
      notifyScheduled = false;
      observers.slice().forEach((obs) => {
        if (!obs.active) return;
        const matched = batch.some((rec) => {
          if (obs.target && rec.target) {
            if (obs.opts && obs.opts.subtree) {
              if (obs.target !== rec.target && !obs.target.contains(rec.target)) return false;
            } else if (obs.target !== rec.target) {
              return false;
            }
          }
          if (rec.kind === 'child' && obs.opts && !obs.opts.childList) return false;
          if (rec.kind === 'attr' && obs.opts && !obs.opts.attributes) return false;
          if (rec.kind === 'attr' && obs.opts && obs.opts.attributeFilter && !obs.opts.attributeFilter.includes(rec.attrName)) return false;
          return true;
        });
        if (matched) {
          try { obs.cb(batch); } catch {}
        }
      });
    });
  }

  class MockClassList {
    constructor(el) {
      this.el = el;
      this.set = new Set();
    }
    syncFromAttr(val) {
      this.set = new Set(String(val || '').trim().split(/\s+/).filter(Boolean));
    }
    syncToAttr() {
      this.el.attrs.set('class', Array.from(this.set).join(' '));
    }
    add(...names) { names.forEach((n) => n && this.set.add(n)); this.syncToAttr(); }
    remove(...names) { names.forEach((n) => this.set.delete(n)); this.syncToAttr(); }
    toggle(name, force) {
      if (force === undefined) {
        if (this.set.has(name)) { this.set.delete(name); this.syncToAttr(); return false; }
        this.set.add(name); this.syncToAttr(); return true;
      }
      if (force) this.set.add(name); else this.set.delete(name);
      this.syncToAttr();
      return Boolean(force);
    }
    contains(name) { return this.set.has(name); }
  }

  class MockStyle {
    constructor() { this.map = new Map(); }
    setProperty(k, v) { this.map.set(k, String(v)); this[k] = String(v); }
    getPropertyValue(k) { return this.map.get(k) || ''; }
    removeProperty(k) { this.map.delete(k); delete this[k]; }
  }

  class MockNode {
    constructor(nodeType, nodeValue = '') {
      this.nodeType = nodeType;
      this.nodeValue = nodeValue;
      this.parentNode = null;
      this.childNodes = [];
    }
    get firstChild() { return this.childNodes[0] || null; }
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.childNodes.indexOf(this);
      return idx >= 0 ? (this.parentNode.childNodes[idx + 1] || null) : null;
    }
    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
    get isConnected() {
      let cur = this;
      while (cur) {
        if (cur === doc.documentElement) return true;
        cur = cur.parentNode;
      }
      return false;
    }
  }

  function matchSingleSelector(el, sel) {
    if (!el || el.nodeType !== 1) return false;
    const s = sel.trim();
    if (!s || s === '*') return true;
    const tagM = s.match(/^([a-zA-Z0-9_-]+)/);
    if (tagM && el.tagName !== tagM[1].toUpperCase()) return false;
    const idM = s.match(/#([a-zA-Z0-9_-]+)/g);
    if (idM) {
      for (const m of idM) {
        if (el.id !== m.slice(1)) return false;
      }
    }
    const clsM = s.match(/\.([a-zA-Z0-9_-]+)/g);
    if (clsM) {
      for (const m of clsM) {
        if (!el.classList.contains(m.slice(1))) return false;
      }
    }
    const attrRx = /\[([a-zA-Z0-9_-]+)(?:(\^=|=)"([^"]*)")?\]/g;
    let am;
    while ((am = attrRx.exec(s)) !== null) {
      const [, name, op, val] = am;
      if (!op) {
        if (!el.hasAttribute(name)) return false;
      } else if (op === '=') {
        if (el.getAttribute(name) !== val) return false;
      } else if (op === '^=') {
        if (!String(el.getAttribute(name) || '').startsWith(val)) return false;
      }
    }
    return true;
  }

  function matchesSelector(el, selector) {
    return selector.split(',').some((part) => {
      const tokens = part.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) return false;
      if (!matchSingleSelector(el, tokens[tokens.length - 1])) return false;
      if (tokens.length === 1) return true;
      let cur = el.parentElement;
      for (let i = tokens.length - 2; i >= 0; i -= 1) {
        if (tokens[i] === '>') {
          i -= 1;
          if (!cur || !matchSingleSelector(cur, tokens[i])) return false;
          cur = cur.parentElement;
        } else {
          while (cur && !matchSingleSelector(cur, tokens[i])) cur = cur.parentElement;
          if (!cur) return false;
          cur = cur.parentElement;
        }
      }
      return true;
    });
  }

  function parseHtmlToNodes(html) {
    const out = [];
    const stack = [{ childNodes: out }];
    const tokenRx = /(<\/?[a-zA-Z0-9_-]+(?:\s+[^<>]*?)?\s*\/?>|[^<]+)/g;
    let m;
    while ((m = tokenRx.exec(html)) !== null) {
      const tok = m[1];
      if (!tok) continue;
      if (tok.startsWith('</')) {
        if (stack.length > 1) stack.pop();
        continue;
      }
      if (tok.startsWith('<')) {
        const selfClose = tok.endsWith('/>') || /^<(input|br|hr|img)\b/i.test(tok);
        const tagM = tok.match(/^<([a-zA-Z0-9_-]+)/);
        const el = new MockElement(tagM[1]);
        const attrRx = /([a-zA-Z0-9_:-]+)(?:\s*=\s*"([^"]*)")?/g;
        const attrStr = tok.slice(tagM[0].length, tok.length - (selfClose && tok.endsWith('/>') ? 2 : 1));
        let am;
        while ((am = attrRx.exec(attrStr)) !== null) {
          el.setAttribute(am[1], am[2] != null ? am[2] : '');
        }
        const parent = stack[stack.length - 1];
        if (parent instanceof MockElement) parent.appendChild(el);
        else parent.childNodes.push(el);
        if (!selfClose) stack.push(el);
      } else {
        const txt = new MockNode(3, tok.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"));
        const parent = stack[stack.length - 1];
        if (parent instanceof MockElement) parent.appendChild(txt);
        else parent.childNodes.push(txt);
      }
    }
    return out;
  }

  class MockElement extends MockNode {
    constructor(tag) {
      super(1);
      this.tagName = String(tag).toUpperCase();
      this.attrs = new Map();
      this.classList = new MockClassList(this);
      this.style = new MockStyle();
      this.listeners = new Map();
      this.scrollTop = 0;
      this.offsetHeight = 104;
      this.value = '';
      this.disabled = false;
      this._rect = { left: 20, top: 520, right: 200, bottom: 548, width: 180, height: 28 };
    }
    get id() { return this.attrs.get('id') || ''; }
    set id(v) { this.attrs.set('id', String(v)); }
    get className() { return this.attrs.get('class') || ''; }
    set className(v) { this.classList.syncFromAttr(v); this.classList.syncToAttr(); }
    get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
    get textContent() {
      return this.childNodes.map((c) => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('');
    }
    set textContent(v) {
      this.childNodes = [];
      if (v != null && v !== '') {
        const t = new MockNode(3, String(v));
        t.parentNode = this;
        this.childNodes.push(t);
      }
      notifyObservers('child', this);
    }
    get innerText() { return this.textContent; }
    get offsetWidth() { metrics.layoutReads++; return this._rect.width; }
    set innerHTML(html) {
      metrics.rebuilds++;
      this.childNodes = [];
      const nodes = parseHtmlToNodes(String(html || ''));
      nodes.forEach((n) => this.appendChild(n));
    }
    setAttribute(k, v) {
      const prev = this.attrs.get(k);
      this.attrs.set(k, String(v));
      if (k === 'class') this.classList.syncFromAttr(v);
      if (k === 'disabled') this.disabled = true;
      if (prev !== String(v)) notifyObservers('attr', this, k);
    }
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
    hasAttribute(k) { return this.attrs.has(k); }
    removeAttribute(k) {
      if (!this.attrs.has(k)) return;
      this.attrs.delete(k);
      if (k === 'disabled') this.disabled = false;
      notifyObservers('attr', this, k);
    }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.childNodes.push(child);
      notifyObservers('child', this);
      return child;
    }
    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) {
        this.childNodes.splice(idx, 1);
        child.parentNode = null;
        notifyObservers('child', this);
      }
      return child;
    }
    contains(node) {
      let cur = node;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    closest(sel) {
      let cur = this;
      while (cur && cur.nodeType === 1) {
        if (matchesSelector(cur, sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    querySelectorAll(sel) {
      const res = [];
      const walk = (node) => {
        for (const c of node.childNodes) {
          if (c.nodeType === 1) {
            if (matchesSelector(c, sel)) res.push(c);
            walk(c);
          }
        }
      };
      walk(this);
      return res;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    addEventListener(type, fn, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      if (!this.listeners.has(key)) this.listeners.set(key, []);
      this.listeners.get(key).push(fn);
    }
    removeEventListener(type, fn, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      const arr = this.listeners.get(key);
      if (!arr) return;
      const idx = arr.indexOf(fn);
      if (idx >= 0) arr.splice(idx, 1);
    }
    dispatchEvent(ev) {
      ev.target = ev.target || this;
      const chain = [];
      let cur = this;
      while (cur) { chain.push(cur); cur = cur.parentNode; }
      chain.push(doc);
      // Capture phase
      for (let i = chain.length - 1; i >= 0; i -= 1) {
        const node = chain[i];
        ev.currentTarget = node;
        const arr = (node.listeners && node.listeners.get(`${ev.type}:true`)) || [];
        for (const fn of arr.slice()) fn(ev);
        if (ev._stopped) return !ev.defaultPrevented;
      }
      // Bubble phase
      for (let i = 0; i < chain.length; i += 1) {
        const node = chain[i];
        ev.currentTarget = node;
        const arr = (node.listeners && node.listeners.get(`${ev.type}:false`)) || [];
        for (const fn of arr.slice()) fn(ev);
        if (ev._stopped || !ev.bubbles) break;
      }
      return !ev.defaultPrevented;
    }
    click() {
      this.dispatchEvent(new MockEvent('click', { bubbles: true, cancelable: true }));
    }
    focus() { doc.activeElement = this; }
    setPointerCapture() {}
    releasePointerCapture() {}
    getBoundingClientRect() { return { ...this._rect }; }
  }

  class MockEvent {
    constructor(type, opts = {}) {
      this.type = type;
      this.bubbles = Boolean(opts.bubbles);
      this.cancelable = Boolean(opts.cancelable);
      this.button = opts.button ?? 0;
      this.pointerId = opts.pointerId ?? 1;
      this.pointerType = opts.pointerType || 'mouse';
      this.clientX = opts.clientX ?? 0;
      this.clientY = opts.clientY ?? 0;
      this.key = opts.key || '';
      this.isTrusted = opts.isTrusted === true;
      this.defaultPrevented = false;
      this._stopped = false;
    }
    preventDefault() { this.defaultPrevented = true; }
    stopPropagation() { this._stopped = true; }
  }

  const doc = {
    documentElement: new MockElement('html'),
    body: new MockElement('body'),
    listeners: new Map(),
    createElement: (tag) => new MockElement(tag),
    getElementById: (id) => doc.documentElement.querySelector(`#${id}`),
    querySelector: (sel) => doc.documentElement.querySelector(sel),
    querySelectorAll: (sel) => doc.documentElement.querySelectorAll(sel),
    contains: (node) => doc.documentElement.contains(node),
    addEventListener(type, fn, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      if (!this.listeners.has(key)) this.listeners.set(key, []);
      this.listeners.get(key).push(fn);
    },
    removeEventListener(type, fn, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      const arr = this.listeners.get(key);
      if (!arr) return;
      const idx = arr.indexOf(fn);
      if (idx >= 0) arr.splice(idx, 1);
    },
    dispatchEvent(ev) {
      ev.target = ev.target || doc;
      for (const cap of [true, false]) {
        const arr = this.listeners.get(`${ev.type}:${cap}`) || [];
        for (const fn of arr.slice()) fn(ev);
      }
      return !ev.defaultPrevented;
    },
  };
  doc.documentElement.appendChild(doc.body);
  doc.documentElement.setAttribute('data-orb-active', '1');

  // Simulated Antigravity native model selector (resets non-active models to Medium, parenthesized trigger, 3-level Orchestrator)
  const metrics = { rebuilds: 0, layoutReads: 0, syncs: 0, rights: 0 };
  const nativeState = {
    activeModel: 'Gemini 4 Neon',
    activeEffort: options.effort || 'High',
    orchSub: 'Gemini 4 Neon',
    orchEffort: 'High',
    models: [
      { name: 'Gemini 4 Neon', defaultEffort: 'Medium', tiers: ['Low', 'Medium', 'High', 'Extra High'], isNew: true },
      { name: 'Gemini 4 Carbon', defaultEffort: 'Medium', tiers: ['Low', 'Medium', 'High', 'Extra High'], isNew: true },
      { name: 'Gemini Helium', defaultEffort: 'Medium', tiers: ['Low', 'Medium', 'High', 'Extra High'], isNew: true, badges: 'Preview Beta Exp Experimental Canary 预览 内测 实验' },
      { name: 'Gemini 4 Hydrogen', defaultEffort: 'Medium', tiers: ['Low', 'Medium', 'High', 'Extra High'], isNew: true },
      { name: 'Orchestrator', isOrch: true, isNew: true },
      { name: 'Claude Opus 5.5', defaultEffort: 'Medium', tiers: ['Low', 'Medium', 'High', 'Extra High'], isNew: true },
      { name: 'Claude Sonnet 5.5', defaultEffort: 'Medium', tiers: ['Low', 'Medium', 'High', 'Extra High'], isNew: true },
    ],
    orchSubModels: ['Gemini 4 Neon', 'Gemini 4 Hydrogen', 'Claude Opus 5.5', 'Claude Sonnet 5.5'],
    menuEl: null,
    sub2El: null,
    sub3El: null,
    switchLog: [],
  };

  const composer = doc.createElement('div');
  composer.className = 'surface-composer';
  const triggerBtn = doc.createElement('button');
  triggerBtn.setAttribute('data-testid', 'model-selector-trigger');
  composer.appendChild(triggerBtn);
  doc.body.appendChild(composer);

  function syncTriggerText() {
    if (nativeState.activeModel === 'Orchestrator') {
      triggerBtn.textContent = `Orchestrator ${nativeState.orchSub} (${nativeState.orchEffort})`;
    } else {
      triggerBtn.textContent = `${nativeState.activeModel} (${nativeState.activeEffort})`;
    }
  }
  syncTriggerText();

  function closeNativeMenu() {
    if (nativeState.sub3El && nativeState.sub3El.parentNode) nativeState.sub3El.parentNode.removeChild(nativeState.sub3El);
    if (nativeState.sub2El && nativeState.sub2El.parentNode) nativeState.sub2El.parentNode.removeChild(nativeState.sub2El);
    if (nativeState.menuEl && nativeState.menuEl.parentNode) nativeState.menuEl.parentNode.removeChild(nativeState.menuEl);
    nativeState.sub3El = null;
    nativeState.sub2El = null;
    nativeState.menuEl = null;
  }

  function openNativeEffortSubmenu(parentMenu, modelDef, isOrchSub, subName) {
    if (nativeState.sub3El && nativeState.sub3El.parentNode) nativeState.sub3El.parentNode.removeChild(nativeState.sub3El);
    if (!isOrchSub && nativeState.sub2El && nativeState.sub2El.parentNode) nativeState.sub2El.parentNode.removeChild(nativeState.sub2El);

    const sub = doc.createElement('div');
    sub.setAttribute('role', 'menu');
    sub.setAttribute('data-nested', '');
    sub._rect = { left: 260, top: 300, right: 420, bottom: 460, width: 160, height: 160 };
    const tiers = modelDef.tiers || ['Low', 'Medium', 'High', 'Extra High'];
    tiers.forEach((tier) => {
      const opt = doc.createElement('button');
      opt.setAttribute('role', 'menuitemradio');
      opt._rect = { left: 264, top: 310, right: 416, bottom: 342, width: 152, height: 32 };
      opt.textContent = tier;
      opt.addEventListener('click', () => {
        if (options.rejectEffort) {
          nativeState.switchLog.push('rejected:' + tier);
          closeNativeMenu();
          return;
        }
        if (isOrchSub) {
          nativeState.activeModel = 'Orchestrator';
          nativeState.orchSub = subName;
          nativeState.orchEffort = tier;
          nativeState.switchLog.push(`orch3:${subName}:${tier}`);
        } else {
          nativeState.activeModel = modelDef.name;
          nativeState.activeEffort = tier;
          nativeState.switchLog.push(`sub2:${modelDef.name}:${tier}`);
        }
        syncTriggerText();
        closeNativeMenu();
      });
      sub.appendChild(opt);
    });
    parentMenu.appendChild(sub);
    if (isOrchSub) nativeState.sub3El = sub;
    else nativeState.sub2El = sub;
  }

  function openNativeOrchSubmenu(parentMenu) {
    if (nativeState.sub2El && nativeState.sub2El.parentNode) nativeState.sub2El.parentNode.removeChild(nativeState.sub2El);
    const sub2 = doc.createElement('div');
    sub2.setAttribute('role', 'menu');
    sub2.setAttribute('data-nested', '');
    sub2._rect = { left: 250, top: 260, right: 460, bottom: 440, width: 210, height: 180 };

    nativeState.orchSubModels.forEach((subName) => {
      const row2 = doc.createElement('div');
      row2.setAttribute('role', 'menuitem');
      row2.setAttribute('aria-haspopup', 'menu');
      row2.setAttribute('data-model-base', subName);
      row2._rect = { left: 254, top: 270, right: 454, bottom: 302, width: 200, height: 32 };
      const shownEff = nativeState.orchSub === subName ? nativeState.orchEffort : 'Medium';
      row2.textContent = `${subName} ${shownEff}`;
      // Base UI behavior: clicking a level-2 submenu trigger does NOT switch model; hovering/ArrowRight opens level-3!
      const openL3 = () => {
        const def = nativeState.models.find((m) => m.name === subName) || { name: subName, tiers: ['Low', 'Medium', 'High', 'Extra High'] };
        openNativeEffortSubmenu(sub2, def, true, subName);
      };
      row2.addEventListener('pointerover', openL3);
      row2.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') openL3(); });
      sub2.appendChild(row2);
    });

    parentMenu.appendChild(sub2);
    nativeState.sub2El = sub2;
  }

  function openNativeMenu() {
    closeNativeMenu();
    const menu = doc.createElement('div');
    menu.setAttribute('role', 'menu');
    menu._rect = { left: 20, top: 200, right: 300, bottom: 510, width: 280, height: 310 };

    nativeState.models.forEach((m) => {
      const row = doc.createElement('div');
      row.setAttribute('role', 'menuitem');
      row.setAttribute('aria-haspopup', 'menu');
      row.setAttribute('data-model-base', m.name);
      row._rect = { left: 24, top: 220, right: 296, bottom: 254, width: 272, height: 34 };
      const isSel = nativeState.activeModel === m.name;
      if (isSel) row.setAttribute('aria-checked', 'true');

      if (m.isOrch) {
        row.textContent = `Orchestrator ${nativeState.orchSub} ${nativeState.orchEffort} 新`;
        const openSub = () => openNativeOrchSubmenu(menu);
        row.addEventListener('pointerover', openSub);
        row.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') openSub(); });
      } else {
        // Inactive rows reflect this host’s default, independent of saved preferences.
        const eff = isSel ? nativeState.activeEffort : m.defaultEffort;
        row.textContent = `${m.name} ${eff}${m.isNew ? ' 新' : ''}${m.badges ? ' ' + m.badges : ''}`;
        let subTimer = 0;
        const openSub = () => {
          const delay = Number(options.submenuDelayMs) || 0;
          if (delay > 0) {
            if (subTimer) return;
            subTimer = setTimeout(() => {
              subTimer = 0;
              if (menu.isConnected) openNativeEffortSubmenu(menu, m, false, '');
            }, delay);
          } else {
            openNativeEffortSubmenu(menu, m, false, '');
          }
        };
        if (!options.keyboardOnly) row.addEventListener('pointerover', openSub);
        row.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight') {
            metrics.rights++;
            openSub();
          }
          if (e.key === 'Enter') {
            // Base UI Enter on a top-level row selects the native default.
            nativeState.activeModel = m.name;
            nativeState.activeEffort = m.defaultEffort;
            nativeState.switchLog.push(`enter-model:${m.name}`);
            syncTriggerText();
            closeNativeMenu();
          }
        });
        row.addEventListener('click', () => {
          nativeState.activeModel = m.name;
          nativeState.activeEffort = m.defaultEffort;
          nativeState.switchLog.push(`model:${m.name}`);
          syncTriggerText();
          closeNativeMenu();
        });
      }
      menu.appendChild(row);
    });

    doc.body.appendChild(menu);
    nativeState.menuEl = menu;
  }

  triggerBtn.addEventListener('click', () => {
    setTimeout(() => openNativeMenu(), 25);
  });

  const events = new Map();
  let registeredMod = null;
  const win = {
    fetch: options.fetch,
    document: doc,
    innerWidth: 1280,
    innerHeight: 800,
    Element: MockElement,
    PointerEvent: MockEvent,
    MouseEvent: MockEvent,
    KeyboardEvent: MockEvent,
    MutationObserver: class {
      constructor(cb) { this.cb = cb; this.active = false; this.target = null; this.opts = null; }
      observe(target, opts) { this.active = true; this.target = target; this.opts = opts || {}; observers.push(this); }
      disconnect() { this.active = false; }
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    requestAnimationFrame: (fn) => setTimeout(fn, 10),
    cancelAnimationFrame: (id) => clearTimeout(id),
    addEventListener(name, fn) { events.set(name, fn); },
    removeEventListener(name) { events.delete(name); },
    __AGY_ORBITAL_DISK_SETTINGS__: options.diskSettings ? JSON.parse(JSON.stringify(options.diskSettings)) : null,
    __HAKIMI_UNIVERSE_HUB__: {
      escHtml: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
      on(name, fn) { events.set(name, fn); return () => events.delete(name); },
      getApiBase: () => '',
      getApiToken: () => '',
      registerModule: (_name, mod) => { registeredMod = mod; },
    },
  };
  win.window = win;

  const src = fs.readFileSync(MODEL_PICKER_PATH, 'utf8');
  // Expose closure state in the VM only, to observe reconciliation and simulate failed intents.
  win.metrics = metrics;
  metrics.renders = 0;
  const instrumented = src.replace('function renderAll(anchorBtn, shouldReposition) {',
    'function renderAll(anchorBtn, shouldReposition) { window.metrics.renders++;').replace('function syncModelRowsInPlace(pop) {', 'function syncModelRowsInPlace(pop) { window.metrics.syncs++;').replace('hub.registerModule(',
    'window.picker = { state, intentSatisfied, executeSwitchAction, armZeroFrameCapture, attachPickerFromRoot, saveCatalogCache, saveEffortCache, dismissNativeMenuAndWait, ensureStealthNativeMenuOpen, rememberModelEffort, getRememberedEffort, settleIntentFromTruth }; hub.registerModule(');
  win.computeFloatingPosition = computeFloatingPosition;
  vm.runInNewContext(instrumented, win, { filename: 'model-picker.js' });
  registeredMod.mount();

  return { win, doc, triggerBtn, metrics, closeNativeMenu, nativeState, storage, registeredMod, events, picker: win.picker, syncTriggerText };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('Optimistic picker reconciles each badge and submenu flag without rebuilding identical rows', async () => {
  const { picker, triggerBtn, metrics, registeredMod } = createMockEnvironment();
  triggerBtn.dispatchEvent({ type: 'pointerdown', button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
  triggerBtn.click();
  await sleep(120);
  const attach = () => picker.attachPickerFromRoot(picker.state.nativeRoot, triggerBtn);
  assert.ok(metrics.renders);
  for (const key of ['isNew', 'isLeaving', 'hasSubmenu']) {
    const previous = metrics.renders;
    assert.ok(attach());
    assert.equal(metrics.renders, previous);
    const item = picker.state.items[0];
    item[key] = !item[key];
    assert.ok(attach());
    assert.equal(metrics.renders, previous + 1, key);
  }
  registeredMod.unmount();
});

test('E2E 1: Single-screen dual-tab UI persists per-model effort memory, supports Bolt/Reset, and orders Gemini models', async () => {
  const { doc, triggerBtn, nativeState } = createMockEnvironment();

  // 1. Open picker on initial Gemini 4 Neon (High) — single-screen with both list & effort slider visible
  const pd = { type: 'pointerdown', bubbles: true, cancelable: true, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} };
  triggerBtn.dispatchEvent(pd);
  triggerBtn.click();
  await sleep(120);

  const pop = doc.getElementById('hu-model-picker');
  assert.ok(pop && pop.classList.contains('open'), 'Popover opened');
  assert.equal(pop.querySelector('.hu-mp-tabs').getAttribute('data-tab'), 'gemini', 'Opens directly on Gemini tab');
  assert.equal(pop.querySelector('.hu-mp-search-input'), null, 'No search box clutter');
  assert.equal(pop.style.height || '', '', 'Auto-height driven by content');
  assert.equal(pop.querySelector('[data-hu-head-label="1"]').textContent, 'High', 'Shows Neon initial High immediately');

  // 2. Check visible model list & badges directly (zero page jump!)
  const getRowBadge = (modelName) => {
    const row = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find((r) => r.getAttribute('data-model') === modelName);
    return row ? row.querySelector('.hu-mp-cnt').textContent : null;
  };
  assert.equal(getRowBadge('Gemini 4 Neon'), 'High', 'Neon shows High');
  assert.equal(getRowBadge('Gemini 4 Hydrogen'), 'Medium', 'Untouched Hydrogen shows Medium');
  assert.equal(getRowBadge('Gemini 4 Carbon'), 'Medium', 'Untouched Carbon shows Medium');
  assert.equal(getRowBadge('Gemini Helium'), 'Medium', 'Respect the native desktop row even if it differs from the advertised High default');
  const geminiOrder = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow'))
    .map((r) => r.getAttribute('data-model'))
    .filter((name) => /^Gemini /i.test(name));
  assert.deepEqual(geminiOrder, ['Gemini 4 Hydrogen', 'Gemini Helium', 'Gemini 4 Neon', 'Gemini 4 Carbon'], 'Orders Gemini models after stripping release badges');
  const hasNewBadge = (modelName) => {
    const row = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find((r) => r.getAttribute('data-model') === modelName);
    return Boolean(row && row.querySelector('.hu-mp-badge-new'));
  };
  assert.equal(hasNewBadge('Gemini Helium'), true, 'Helium keeps the New badge');
  assert.equal(hasNewBadge('Gemini 4 Neon'), false, 'Neon suppresses stale New badge');
  assert.equal(hasNewBadge('Orchestrator'), false, 'Orchestrator suppresses stale New badge');

  // 3. Click Gemini 4 Hydrogen directly in single-screen list
  const hydroRow = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find((r) => r.getAttribute('data-model') === 'Gemini 4 Hydrogen');
  hydroRow.click();
  assert.equal(pop.style.height || '', '', 'Popover keeps auto height with zero flicker');
  await sleep(250);
  assert.equal(nativeState.activeModel, 'Gemini 4 Hydrogen', 'Native switched to Hydrogen');

  // 4. Move Hydrogen slider up to High via keyboard ArrowRight
  const rail = pop.querySelector('[data-hu-rail="1"]');
  rail.dispatchEvent({ type: 'keydown', key: 'ArrowRight', bubbles: true, cancelable: true, preventDefault() {}, stopPropagation() {} });
  await sleep(320);
  assert.equal(nativeState.activeModel, 'Gemini 4 Hydrogen');
  assert.equal(nativeState.activeEffort, 'High', 'Native Hydrogen is now High');

  // 5. Verify in-place row badges updated immediately without switching views
  assert.equal(getRowBadge('Gemini 4 Neon'), 'High', 'Neon STILL displays remembered High');
  assert.equal(getRowBadge('Gemini 4 Hydrogen'), 'High', 'Hydrogen displays active High');
  assert.equal(getRowBadge('Gemini 4 Carbon'), 'Medium', 'Untouched Carbon STILL displays Medium');

  // 6. Test quick Bolt (max -> Extra High) and Reset (one below max -> High), plus dynamic titles
  const fastBtn = pop.querySelector('[data-hu-fast="1"]');
  const resetBtn = pop.querySelector('[data-hu-reset="1"]');
  assert.equal(fastBtn.getAttribute('title'), '一键切至最高档 (Extra High)');
  assert.equal(resetBtn.getAttribute('title'), '重置为次高档 (High)');
  fastBtn.click();
  await sleep(320);
  assert.equal(nativeState.activeModel, 'Gemini 4 Hydrogen');
  assert.equal(nativeState.activeEffort, 'Extra High', 'Bolt button switched Hydrogen to highest tier (Extra High)');

  resetBtn.click();
  await sleep(320);
  assert.equal(nativeState.activeEffort, 'High', 'Reset button stepped Hydrogen down one tier from Bolt (High)');

  // Hydrogen stays at High so we can verify cross-model memory persistence

  const heliumRow = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find(r => r.getAttribute('data-model') === 'Gemini Helium');
  heliumRow.click();
  await sleep(360);
  assert.equal(nativeState.activeModel, 'Gemini Helium');
  assert.equal(nativeState.activeEffort, 'Medium');
  pop.querySelector('[data-hu-rail="1"]').dispatchEvent({ type: 'keydown', key: 'ArrowLeft', bubbles: true, cancelable: true, preventDefault() {}, stopPropagation() {} });
  await sleep(320);
  assert.equal(nativeState.activeEffort, 'Low');

  // 7. Click Neon -> native switches directly to Neon High (never reset to Medium!)
  nativeState.switchLog.length = 0;
  const neonRow = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find((r) => r.getAttribute('data-model') === 'Gemini 4 Neon');
  neonRow.click();
  assert.equal(pop.querySelector('[data-hu-head-label="1"]').textContent, 'High', 'Immediately displays remembered High');
  await sleep(360);
  assert.equal(nativeState.activeModel, 'Gemini 4 Neon');
  assert.equal(nativeState.activeEffort, 'High', 'Native actually landed on Neon High!');
  assert.deepEqual(nativeState.switchLog, ['sub2:Gemini 4 Neon:High'], 'Single atomic sub2 switch with zero false retries');
  assert.equal(getRowBadge('Gemini Helium'), 'Low');
  assert.equal(getRowBadge('Gemini 4 Hydrogen'), 'High', 'Hydrogen STILL displays remembered High after switching back to Neon');
});

test('Helium honors the host default, switches all four tiers and normalizes Extra aliases', async () => {
  const { doc, triggerBtn, nativeState } = createMockEnvironment();
  const helium = nativeState.models.find((m) => m.name === 'Gemini Helium');
  helium.defaultEffort = 'High';
  helium.tiers = ['Low', 'Medium', 'High', 'Extra'];
  helium.badges = 'New';
  triggerBtn.dispatchEvent({ type: 'pointerdown', bubbles: true, cancelable: true, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
  triggerBtn.click();
  await sleep(120);
  const pop = doc.getElementById('hu-model-picker');
  const row = () => Array.from(pop.querySelectorAll('.hu-mp-mrow')).find((r) => r.getAttribute('data-model') === helium.name);
  assert.equal(row().querySelector('.hu-mp-cnt').textContent, 'High');
  row().click();
  await sleep(360);
  assert.equal(nativeState.activeEffort, 'High');
  const rail = () => pop.querySelector('[data-hu-rail="1"]');
  for (const [key, expected] of [['ArrowRight', 'Extra'], ['ArrowLeft', 'High'], ['ArrowLeft', 'Medium'], ['ArrowLeft', 'Low']]) {
    rail().dispatchEvent({ type: 'keydown', key, bubbles: true, cancelable: true, preventDefault() {}, stopPropagation() {} });
    await sleep(350);
    assert.equal(nativeState.activeEffort, expected);
    assert.equal(row().querySelector('.hu-mp-cnt').textContent, expected === 'Extra' ? 'Extra High' : expected);
  }
});

test('Official Chinese host effort labels (低/中/高/超高) parse, sort, switch and reconcile cleanly', async () => {
  const { doc, triggerBtn, nativeState } = createMockEnvironment();
  const neon = nativeState.models.find((m) => m.name === 'Gemini 4 Neon');
  neon.name = 'Gemini Neon';
  neon.defaultEffort = '高';
  neon.tiers = ['高', '低', '超高', '中'];
  nativeState.activeModel = 'Gemini Neon';
  nativeState.activeEffort = '高';
  triggerBtn.textContent = 'Gemini Neon 高';
  triggerBtn.setAttribute('aria-label', '选择模型，当前：Gemini Neon 高');

  triggerBtn.dispatchEvent({ type: 'pointerdown', bubbles: true, cancelable: true, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
  triggerBtn.click();
  await sleep(160);
  const pop = doc.getElementById('hu-model-picker');
  const row = () => Array.from(pop.querySelectorAll('.hu-mp-mrow')).find((r) => r.getAttribute('data-model') === 'Gemini Neon');
  assert.equal(row().querySelector('.hu-mp-cnt').textContent, 'High', 'Chinese 高 normalizes to High badge');
  assert.equal(pop.querySelector('[data-hu-head-label="1"]').textContent, 'High', 'Slider heading reflects High');

  const rail = () => pop.querySelector('[data-hu-rail="1"]');
  for (const [key, expectedNative, expectedDisplay] of [
    ['ArrowRight', '超高', 'Extra High'],
    ['ArrowLeft', '高', 'High'],
    ['ArrowLeft', '中', 'Medium'],
    ['ArrowLeft', '低', 'Low'],
  ]) {
    rail().dispatchEvent({ type: 'keydown', key, bubbles: true, cancelable: true, preventDefault() {}, stopPropagation() {} });
    await sleep(360);
    assert.equal(nativeState.activeEffort, expectedNative, `Native Chinese leaf ${expectedNative} should be clicked`);
    assert.equal(row().querySelector('.hu-mp-cnt').textContent, expectedDisplay, `Picker badge displays ${expectedDisplay}`);
  }
});

test('Helium uses High only when native effort and memory are both absent', async () => {
  const { doc, triggerBtn, nativeState } = createMockEnvironment();
  nativeState.models.find((m) => m.name === 'Gemini Helium').defaultEffort = '';
  triggerBtn.dispatchEvent({ type: 'pointerdown', bubbles: true, cancelable: true, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
  triggerBtn.click();
  await sleep(120);
  const pop = doc.getElementById('hu-model-picker');
  const row = Array.from(pop.querySelectorAll('.hu-mp-mrow')).find((r) => r.getAttribute('data-model') === 'Gemini Helium');
  assert.equal(row.querySelector('.hu-mp-cnt').textContent, 'High');
  row.click();
  await sleep(360);
  assert.equal(pop.querySelector('[data-hu-head-label="1"]').textContent, 'High');
});

test('E2E 2: Inline Orchestrator sub-model pills switch 3-level native menu & remember per-submodel effort', async () => {
  const { doc, triggerBtn, nativeState } = createMockEnvironment();

  triggerBtn.dispatchEvent({ type: 'pointerdown', bubbles: true, cancelable: true, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
  triggerBtn.click();
  await sleep(120);

  const pop = doc.getElementById('hu-model-picker');

  // Click Orchestrator directly in the visible list -> expands inline sub-model pills in bottom effort area
  const orchRow = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find((r) => r.getAttribute('data-model') === 'Orchestrator');
  orchRow.click();
  await sleep(180);

  const subBtns = Array.from(pop.querySelectorAll('.hu-mp-orch-list .hu-mp-mrow'));
  assert.ok(subBtns.length >= 2, 'Inline Orchestrator sub-model list populated');

  // Click Claude Opus 5.5 -> drills into level-3 effort menu (orch3) so native actually switches!
  const opusBtn = subBtns.find((b) => b.getAttribute('data-sub-base') === 'Claude Opus 5.5');
  assert.ok(opusBtn, 'Found Claude Opus 5.5 in Orchestrator sub-list');
  const orchRail = pop.querySelector('.hu-mp-rail');
  opusBtn.click();
  assert.ok(pop.querySelector('.hu-mp-rail') === orchRail);
  await sleep(380);
  assert.ok(pop.querySelectorAll('.hu-mp-sub-pill').includes(opusBtn));
  assert.ok(pop.querySelector('.hu-mp-rail') === orchRail);

  assert.equal(nativeState.activeModel, 'Orchestrator', 'Native switched to Orchestrator');
  assert.equal(nativeState.orchSub, 'Claude Opus 5.5', 'Native Orchestrator sub-model actually changed to Claude Opus 5.5!');
  assert.equal(nativeState.orchEffort, 'Medium', 'Native Orchestrator landed on Medium');

  // Bump Orchestrator · Claude Opus 5.5 to High via slider directly below inline pills
  const rail = pop.querySelector('[data-hu-rail="1"]');
  rail.dispatchEvent({ type: 'keydown', key: 'ArrowRight', bubbles: true, cancelable: true, preventDefault() {}, stopPropagation() {} });
  await sleep(380);
  assert.equal(nativeState.orchSub, 'Claude Opus 5.5');
  assert.equal(nativeState.orchEffort, 'High', 'Native Orchestrator effort updated to High');

  // Switch away to Gemini 4 Neon, then click Orchestrator again -> Claude Opus 5.5 still shows High!
  const neonRow = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find((r) => r.getAttribute('data-model') === 'Gemini 4 Neon');
  neonRow.click();
  await sleep(350);
  assert.equal(nativeState.activeModel, 'Gemini 4 Neon');

  const orchRow2 = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find((r) => r.getAttribute('data-model') === 'Orchestrator');
  orchRow2.click();
  await sleep(100);
  const opusBtn2 = Array.from(pop.querySelectorAll('.hu-mp-orch-list .hu-mp-mrow')).find((b) => b.getAttribute('data-sub-base') === 'Claude Opus 5.5');
  assert.equal(opusBtn2.querySelector('.hu-mp-cnt').textContent, 'High', 'Orchestrator sub-model remembers High');

  opusBtn2.click();
  await sleep(380);
  assert.equal(nativeState.activeModel, 'Orchestrator');
  assert.equal(nativeState.orchSub, 'Claude Opus 5.5');
  assert.equal(nativeState.orchEffort, 'High', 'Restored Orchestrator Claude Opus 5.5 at High!');
});

test('E2E 3: Restart simulation (empty localStorage) restores effort memory across both Gemini & Other tabs', async () => {
  const { doc, triggerBtn, nativeState, storage } = createMockEnvironment({
    diskSettings: {
      modelEffortMemory: {
        'gemini 4 neon': 'High',
        'gemini helium': 'Low',
        'gemini 4 hydrogen': 'Extra High',
        'claude opus 5.5': 'High',
      },
    },
  });
  assert.equal(storage.size, 0, 'Fresh random-port origin starts with empty localStorage');

  triggerBtn.dispatchEvent({ type: 'pointerdown', bubbles: true, cancelable: true, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
  triggerBtn.click();
  await sleep(120);

  const pop = doc.getElementById('hu-model-picker');
  const getRowBadge = (modelName) => {
    const row = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find((r) => r.getAttribute('data-model') === modelName);
    return row ? row.querySelector('.hu-mp-cnt').textContent : null;
  };
  assert.equal(getRowBadge('Gemini 4 Neon'), 'High');
  assert.equal(getRowBadge('Gemini Helium'), 'Low', 'Helium restores effort under its unversioned name');
  assert.equal(getRowBadge('Gemini 4 Hydrogen'), 'Extra High', 'Hydrogen Extra High restored from disk despite empty localStorage');
  assert.equal(getRowBadge('Gemini 4 Carbon'), 'Medium', 'Untouched Carbon stays Medium');

  // Switch to Other Models tab -> Claude Opus 5.5 restored from disk
  pop.querySelector('[data-hu-tab="other"]').click();
  assert.equal(pop.querySelector('.hu-mp-tabs').getAttribute('data-tab'), 'other', 'Switched to Other Models tab');
  assert.equal(getRowBadge('Claude Opus 5.5'), 'High', 'Opus High restored from disk despite empty localStorage');

  // Switch back to Gemini tab and click Hydrogen -> lands directly on Extra High
  pop.querySelector('[data-hu-tab="gemini"]').click();
  const hydroRow = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find((r) => r.getAttribute('data-model') === 'Gemini 4 Hydrogen');
  hydroRow.click();
  await sleep(320);
  assert.equal(nativeState.activeModel, 'Gemini 4 Hydrogen');
  assert.equal(nativeState.activeEffort, 'Extra High', 'Native switched directly to disk-remembered Extra High after restart');
});

async function waitUntil(pred, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs;
  while (!pred()) {
    assert.ok(Date.now() < deadline, 'Timed out waiting for ' + pred);
    await sleep(10);
  }
}

test('E2E 4: Slow Base UI submenu (260ms) + stale submenu from previous model never resets to Medium or corrupts memory', async () => {
  const { doc, triggerBtn, nativeState, picker } = createMockEnvironment({
    submenuDelayMs: 260,
    diskSettings: {
      modelEffortMemory: {
        'gemini 4 neon': 'High',
        'gemini 4 hydrogen': 'High',
      },
    },
  });

  // Open picker on Gemini 4 Neon (High) — triggers background probe that opens Neon's submenu after 260ms
  triggerBtn.dispatchEvent({ type: 'pointerdown', bubbles: true, cancelable: true, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
  triggerBtn.click();
  await waitUntil(() => nativeState.sub2El?.isConnected && doc.getElementById('hu-model-picker'));

  const pop = doc.getElementById('hu-model-picker');
  // Neon's stale submenu is still sitting open in the native menu!
  assert.ok(nativeState.sub2El && nativeState.sub2El.isConnected, 'Stale Neon submenu is open before switching');

  nativeState.switchLog.length = 0;

  // Switch to Gemini 4 Hydrogen (remembered High) directly while Neon's stale submenu is open AND Hydrogen's submenu takes 260ms
  const hydroRow = Array.from(pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow')).find((r) => r.getAttribute('data-model') === 'Gemini 4 Hydrogen');
  hydroRow.click();
  await waitUntil(() => nativeState.switchLog.length && !picker.state.intent &&
    !picker.state.busySwitching && !picker.state.reconciling);
  assert.equal(picker.getRememberedEffort('Gemini 4 Neon'), 'High');
  assert.equal(picker.getRememberedEffort('Gemini 4 Hydrogen'), 'High');

  assert.equal(nativeState.activeModel, 'Gemini 4 Hydrogen', 'Switched to Hydrogen instead of clicking stale Neon submenu');
  assert.equal(nativeState.activeEffort, 'High', 'Landed directly on remembered High despite 260ms delay (no Enter -> Medium!)');
  assert.deepEqual(nativeState.switchLog, ['sub2:Gemini 4 Hydrogen:High'], 'Zero fallback-to-model or Enter-to-Medium clicks');
});

const memoryStore = 'hu-mp-effort-memory:v2';
const timeStore = 'hu-mp-effort-memory-ts:v2';

test('Passive Medium on mount, conversation change, menu and failed intent preserves High until Reset', async () => {
  const { picker, nativeState, syncTriggerText, registeredMod, triggerBtn, doc, storage } = createMockEnvironment({
    effort: 'Medium',
    diskSettings: { modelEffortMemory: { 'gemini 4 neon': 'High', 'gemini 4 hydrogen': 'High' } },
  });
  assert.equal(picker.getRememberedEffort('Gemini 4 Neon'), 'High');
  nativeState.activeModel = 'Gemini 4 Hydrogen';
  syncTriggerText();
  registeredMod.onDomMutation();
  const key = 'gemini 4 hydrogen';
  assert.equal(picker.getRememberedEffort(key), 'High');
  triggerBtn.dispatchEvent({ type: 'pointerdown', bubbles: true, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
  triggerBtn.click();
  const fast = () => doc.getElementById('hu-model-picker')?.querySelector('[data-hu-fast="1"]');
  const reset = () => doc.getElementById('hu-model-picker')?.querySelector('[data-hu-reset="1"]');
  await waitUntil(reset);
  assert.equal(picker.getRememberedEffort(key), 'High');
  picker.settleIntentFromTruth({ model: nativeState.activeModel, effort: 'High' }, false);
  triggerBtn.textContent += ' ';
  registeredMod.onDomMutation();
  assert.equal(picker.getRememberedEffort(key), 'High');
  fast().click();
  await waitUntil(() => picker.getRememberedEffort(key) === 'Extra High');
  assert.equal(JSON.parse(storage.get(memoryStore))[key], 'Extra High');
  reset().click();
  await waitUntil(() => picker.getRememberedEffort(key) === 'High');
  assert.equal(JSON.parse(storage.get(memoryStore))[key], 'High');
});

test('Disk freshness, confirmed aliases, nested aliases and exact ties', () => {
  const key = 'gemini 4 neon';
  const nested = 'orchestrator::gemini helium';
  const { picker, storage } = createMockEnvironment({
    storage: [[memoryStore, JSON.stringify({ [key]: 'Low', other: 'High', newer: 'Mid' })],
      [timeStore, JSON.stringify({ [key]: 10, newer: 50 })]],
    diskSettings: {
      modelEffortMemory: { [key]: 'High', 'gemini neon': 'Extra', [nested]: 'Min',
        'orchestrator::gemini 4 helium': 'High', 'claude 5.5': 'High', other: 'None', newer: 'Low' },
      _memoryTimestamps: { [key]: 20, 'gemini neon': 30, [nested]: 40, 'orchestrator::gemini 4 helium': 30, newer: 20 },
    },
  });
  const get = picker.getRememberedEffort;
  assert.equal(picker.state.effortMemory[key], 'High');
  assert.equal(get(key), 'Extra High');
  assert.equal(get('orchestrator::gemini 4 helium'), 'Minimal');
  assert.equal(get('claude'), '');
  assert.equal(get('other'), 'Off');
  assert.equal(get('newer'), 'Medium');
  picker.state.memoryTimestamps[key] = 30;
  assert.equal(get(key), 'High');
  picker.rememberModelEffort(key, 'Med');
  assert.equal(get('gemini neon'), 'Medium');
  const ts = JSON.parse(storage.get(timeStore));
  assert.equal(ts[key], ts['gemini neon']);
});

test('Bridge recovery replays original timestamps and reordered POST snapshots cannot roll back either model', async () => {
  const posts = [];
  const { win, events, picker, registeredMod } = createMockEnvironment({
    fetch: (_, opts) => opts.method === 'POST'
      ? new Promise(resolve => posts.push({ ...JSON.parse(opts.body), resolve }))
      : Promise.resolve(Response.json({ ok: true, memory: { other: 'Extra' }, timestamps: { other: 100 } })),
  });
  const key = 'gemini 4 neon';
  picker.rememberModelEffort(key, 'Low');
  const first = picker.state.memoryTimestamps[key];
  win.__HAKIMI_UNIVERSE_API_BASE__ = 'mock';
  win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'mock';
  events.get('bridge:updated')();
  await waitUntil(() => picker.getRememberedEffort('other') === 'Extra High');
  assert.equal(posts[0]._updatedAt, first);
  picker.rememberModelEffort(key, 'High');
  assert.ok(posts[1]._updatedAt > first);
  posts[1].resolve(Response.json({ ok: true, memory: { [key]: 'High', other: 'Max' },
    timestamps: { [key]: posts[1]._updatedAt, other: 200 } }));
  await waitUntil(() => picker.getRememberedEffort('other') === 'Max');
  posts[0].resolve(Response.json({ ok: true, memory: { [key]: 'Low', other: 'Low', marker: 'High' },
    timestamps: { [key]: first, other: 150 } }));
  await waitUntil(() => picker.getRememberedEffort('marker'));
  assert.equal(picker.getRememberedEffort(key), 'High');
  assert.equal(picker.getRememberedEffort('other'), 'Max');
  registeredMod.unmount();
  assert.equal(events.has('bridge:updated'), false);
});

test('Orbit settings keep memory in-window and omit it from the settings bridge', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../src/skin-orbit/orbital-runtime.js'), 'utf8');
  const snapshot = { modelEffortMemory: { neon: 'High' }, _memoryTimestamps: { neon: 123 } };
  let sent;
  const window = { __AGY_ORBITAL_DISK_SETTINGS__: { ...snapshot } };
  const start = source.indexOf('const persistSettings =');
  const end = source.indexOf('\n    };', start);
  vm.runInNewContext(source.slice(start, end) + '}; persistSettings();', {
    window, settings: { enabled: false }, lastSession: null, safeSetStorage() {},
    ORB_SETTINGS_STORE: '', ORB_ELEMENT_STORE: '', ORB_CRT_STORE: '', ORB_ACCESS_STORE: '',
    syncSettingsToDiskBridge(payload) { sent = payload; },
  });
  for (const key of Object.keys(snapshot)) {
    assert.deepEqual(window.__AGY_ORBITAL_DISK_SETTINGS__[key], snapshot[key]);
    assert.equal(key in sent, false);
  }
  assert.equal(sent.enabled, false);
});

test('Failed POST falls back to binding and retries with the original monotonic timestamp', async () => {
  const key = 'gemini helium';
  const future = Date.now() + 10000;
  const { win, picker, events, storage } = createMockEnvironment({
    diskSettings: { modelEffortMemory: { [key]: 'High', 'gemini 4 neon': 'High' }, _memoryTimestamps: { [key]: future } },
    fetch: async () => { throw new Error('offline'); },
  });
  const bindings = [];
  win.__agyOrbitalPersistState = raw => bindings.push(JSON.parse(raw));
  win.__HAKIMI_UNIVERSE_API_BASE__ = 'mock';
  win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'mock';
  picker.rememberModelEffort(key, 'Ex High');
  await waitUntil(() => bindings.length);
  assert.deepEqual(bindings[0], { modelEffortMemory: { [key]: 'Extra High' }, _updatedAt: future + 1 });
  assert.equal(JSON.parse(storage.get(timeStore))[key], future + 1);
  const posts = [];
  win.fetch = async (_, opts) => {
    if (opts.body) posts.push(JSON.parse(opts.body));
    return Response.json({ ok: true, memory: {}, timestamps: {} });
  };
  events.get('bridge:updated')();
  await waitUntil(() => posts.length);
  assert.deepEqual(posts, [{ memory: { [key]: 'Extra High' }, _updatedAt: future + 1 }]);
});

async function openTestPicker(options) {
  const env = createMockEnvironment(options);
  const press = () => env.triggerBtn.dispatchEvent(new env.win.PointerEvent('pointerdown', { isTrusted: true, bubbles: true }));
  press();
  env.triggerBtn.click();
  await sleep(120);
  return { ...env, press, pop: env.doc.getElementById('hu-model-picker') };
}

test('Equal tiers reuse the rail and dots with one row sync through confirmation', async () => {
  const { pop, metrics, registeredMod } = await openTestPicker();
  const rail = pop.querySelector('.hu-mp-rail');
  const dot = rail.querySelector('.hu-mp-dot');
  const before = { ...metrics };
  pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow').find(row => row.getAttribute('data-model') === 'Gemini 4 Carbon').click();
  await sleep(230);
  assert.ok(rail === pop.querySelector('.hu-mp-rail'));
  assert.ok(dot === rail.querySelector('.hu-mp-dot'));
  assert.equal(metrics.rebuilds, before.rebuilds);
  assert.equal(metrics.syncs - before.syncs, 1);
  assert.equal(metrics.rights, 0);
  registeredMod.unmount();
});

test('Internal Escape keeps picker open and stealth opening leaves the next real press available', async () => {
  const { picker, pop, doc, closeNativeMenu, press, registeredMod } = await openTestPicker();
  let escapes = 0;
  doc.addEventListener('keydown', e => {
    if (e.key === 'Escape') { escapes++; closeNativeMenu(); }
  });
  await picker.dismissNativeMenuAndWait();
  assert.equal(escapes, 1);
  assert.ok(pop.classList.contains('open'));
  await picker.ensureStealthNativeMenuOpen();
  assert.ok(pop.classList.contains('open'));
  press();
  assert.equal(pop.classList.contains('open'), false);
  registeredMod.unmount();
});

test('Trusted outside press closes immediately while the committed switch finishes', async () => {
  const { win, doc, pop, picker, nativeState, registeredMod } = await openTestPicker();
  pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow').find(row => row.getAttribute('data-model') === 'Gemini 4 Carbon').click();
  assert.ok(picker.state.busySwitching);
  doc.body.dispatchEvent(new win.PointerEvent('pointerdown', { isTrusted: true, bubbles: true }));
  assert.equal(pop.classList.contains('open'), false);
  await sleep(180);
  assert.equal(nativeState.activeModel, 'Gemini 4 Carbon');
  assert.equal(pop.classList.contains('open'), false);
  registeredMod.unmount();
});

test('Peak sweep avoids rebuilding and forced width reads, blooming once on release', async () => {
  const { win, doc, pop, picker, metrics, registeredMod } = await openTestPicker();
  const rail = pop.querySelector('.hu-mp-rail');
  const bloom = rail.querySelector('.hu-mp-bloom');
  const before = { ...metrics };
  const pointer = (type, clientX) => new win.PointerEvent(type, { clientX, bubbles: true, isTrusted: true });
  rail.dispatchEvent(pointer('pointerdown', 35));
  for (const x of [85, 135, 185, 135, 185]) {
    doc.dispatchEvent(pointer('pointermove', x));
    await sleep(20);
    assert.equal(picker.state.bloomSeq, 0);
  }
  assert.ok(pop.classList.contains('hu-mp-peak'));
  doc.dispatchEvent(pointer('pointerup', 185));
  assert.equal(picker.state.bloomSeq, 1);
  assert.ok(rail.querySelector('.hu-mp-bloom') === bloom);
  assert.equal(metrics.rebuilds, before.rebuilds);
  assert.equal(metrics.layoutReads, before.layoutReads);
  assert.ok(doc.activeElement === rail);
  registeredMod.unmount();
});

test('Keyboard retry returns focus to the rail when hover cannot open the native submenu', async () => {
  const { win, doc, pop, metrics, picker, closeNativeMenu, registeredMod } = await openTestPicker({ keyboardOnly: true });
  await waitUntil(() => !picker.state.probingModel);
  closeNativeMenu();
  const rail = pop.querySelector('.hu-mp-rail');
  rail.focus();
  const before = metrics.rights;
  rail.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
  await waitUntil(() => metrics.rights > before && !picker.state.busySwitching);
  assert.ok(doc.activeElement === rail);
  registeredMod.unmount();
});

test('A newer model selection supersedes an in-flight native open before the stale click', async () => {
  const { pop, closeNativeMenu, nativeState, registeredMod } = await openTestPicker();
  closeNativeMenu();
  const choose = name => pop.querySelectorAll('.hu-mp-mrow').find(row => row.getAttribute('data-model') === name).click();
  choose('Gemini 4 Hydrogen');
  choose('Gemini 4 Carbon');
  await sleep(240);
  assert.deepEqual(nativeState.switchLog, ['model:Gemini 4 Carbon']);
  registeredMod.unmount();
});

test('Catalog and tier writes coalesce, ignore identical snapshots and flush on unmount', async () => {
  const { win, picker, registeredMod } = createMockEnvironment();
  const writes = [];
  win.localStorage.setItem = (key, value) => writes.push([key, JSON.parse(value)]);
  const queue = () => {
    picker.saveCatalogCache([{ baseName: 'Gemini 4 Neon' }], false);
    picker.saveEffortCache({ model: [{ label: 'Low' }] });
  };
  queue();
  queue();
  assert.equal(writes.length, 0);
  await sleep(160);
  assert.equal(writes.length, 2);
  queue();
  await sleep(160);
  assert.equal(writes.length, 2);
  picker.saveEffortCache({ model: [{ label: 'High' }] });
  registeredMod.unmount();
  assert.equal(writes.length, 3);
  assert.equal(writes[2][1].model[0].label, 'High');
});

test('Offline effort writes merge sibling keys and storage events refresh newer values', () => {
  const h = createMockEnvironment();
  h.storage.set(memoryStore, JSON.stringify({ sibling: 'Low' }));
  h.storage.set(timeStore, JSON.stringify({ sibling: 42 }));
  h.picker.rememberModelEffort('other', 'High');
  assert.equal(JSON.parse(h.storage.get(memoryStore)).sibling, 'Low');
  assert.equal(JSON.parse(h.storage.get(timeStore)).sibling, 42);
  h.storage.set(memoryStore, JSON.stringify({ sibling: 'High' }));
  h.storage.set(timeStore, JSON.stringify({ sibling: 43 }));
  h.events.get('storage')({ key: timeStore });
  assert.equal(h.picker.getRememberedEffort('sibling'), 'High');
  h.registeredMod.unmount();
  assert.ok(!h.events.has('storage'));
});

test('Missing Orchestrator tier neither clicks a fallback nor confirms a tierless trigger', async () => {
  const h = await openTestPicker();
  const p = h.picker, model = 'Orchestrator', sub = 'Claude Opus 5.5';
  const key = model + '::' + sub;
  p.rememberModelEffort(key, 'Low');
  await p.executeSwitchAction({ type: 'orch3', orchName: model, subBase: sub,
    targetEffort: 'Max', actionSeq: p.state.userActionSeq });
  assert.ok(h.nativeState.sub3El);
  assert.deepEqual(h.nativeState.switchLog, []);
  assert.equal(p.getRememberedEffort(key), 'Low');
  assert.equal(p.intentSatisfied({ model, sub, effort: 'High' }, { model, sub }), false);
  h.registeredMod.unmount();
});

test('Malformed menus and capture timeout release stealth, Escape focuses the original trigger', async () => {
  const h = await openTestPicker();
  const bad = h.doc.body.appendChild(h.doc.createElement('div'));
  const stealth = 'hu-native-model-stealth';
  bad.classList.add(stealth);
  assert.equal(h.picker.attachPickerFromRoot(bad, h.triggerBtn), false);
  assert.ok(!bad.classList.contains(stealth));
  h.doc.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(h.doc.activeElement, h.triggerBtn);
  h.closeNativeMenu();
  let timeout;
  const original = h.win.setTimeout;
  h.win.setTimeout = (fn, ms) => ms === 1600 ? (timeout = fn, 1) : original(fn, ms);
  h.picker.armZeroFrameCapture(h.triggerBtn);
  bad.classList.add(stealth);
  timeout();
  assert.ok(!bad.classList.contains(stealth));
  h.registeredMod.unmount();
});

test('Rejected native effort leaves persisted memory untouched and capture isolates unrelated menus', async () => {
  const { picker, triggerBtn, doc, nativeState, storage } = createMockEnvironment({ rejectEffort: true });
  const css = fs.readFileSync(MODEL_PICKER_PATH.replace(/\.js$/, '.css'), 'utf8');
  assert.doesNotMatch(css, /data-hu-mp-capturing/);
  assert.match(css, /\[data-hu-mp-stealth="1"\]\s*\{\s*opacity: 0/);
  const others = ['menu', 'listbox'].map(role => {
    const node = doc.createElement('div');
    node.setAttribute('role', role);
    doc.body.appendChild(node);
    return node;
  });
  const key = 'gemini 4 neon';
  picker.rememberModelEffort(key, 'High');
  const before = storage.get(memoryStore);
  triggerBtn.dispatchEvent({ type: 'pointerdown', bubbles: true, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
  triggerBtn.click();
  await waitUntil(() => doc.getElementById('hu-model-picker')?.querySelector('[data-hu-fast="1"]'));
  for (const el of others) assert.equal(el.closest('[data-hu-mp-stealth="1"]'), null);
  doc.getElementById('hu-model-picker').querySelector('[data-hu-fast="1"]').click();
  assert.equal(storage.get(memoryStore), before);
  await waitUntil(() => nativeState.switchLog.includes('rejected:Extra High') && !picker.state.intent, 6000);
  assert.equal(nativeState.activeEffort, 'High');
  assert.equal(storage.get(memoryStore), before);
  assert.equal(picker.getRememberedEffort(key), 'High');
  assert.equal(doc.querySelector('[data-hu-mp-stealth="1"]'), null);
});

test('Bolt hits max tier and Reset steps one tier below max on 3-tier models too', async () => {
  const { doc, triggerBtn, nativeState } = createMockEnvironment({ effort: 'Low' });
  const neon = nativeState.models.find((m) => m.name === 'Gemini 4 Neon');
  neon.tiers = ['Low', 'Medium', 'High'];
  triggerBtn.dispatchEvent({ type: 'pointerdown', bubbles: true, cancelable: true, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
  triggerBtn.click();
  await waitUntil(() => doc.getElementById('hu-model-picker')?.querySelector('[data-hu-rail="1"]')?.getAttribute('aria-valuemax') === '2');
  const pop = doc.getElementById('hu-model-picker');
  const fastBtn = pop.querySelector('[data-hu-fast="1"]');
  const resetBtn = pop.querySelector('[data-hu-reset="1"]');
  assert.equal(fastBtn.getAttribute('title'), '一键切至最高档 (High)');
  assert.equal(resetBtn.getAttribute('title'), '重置为次高档 (Medium)');
  fastBtn.click();
  await waitUntil(() => nativeState.activeEffort === 'High');
  resetBtn.click();
  await waitUntil(() => nativeState.activeEffort === 'Medium');
});
