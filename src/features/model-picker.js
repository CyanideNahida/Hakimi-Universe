// Feature 3: Codex Single-Screen Dual-Tab Model & Effort Selector (featModelPicker)
// Pure model & real reasoning-effort selector — zero prompt injection.
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;

  const POP_ID = 'hu-model-picker';
  const MP_EFFORT_STORE = 'hu-mp-effort-cache:v3';
  const MP_CATALOG_STORE = 'hu-mp-catalog-cache:v3';
  const MP_MEMORY_STORE = 'hu-mp-effort-memory:v2';

  const MODEL_NAME_RX = /\b(Gemini|Claude|GPT|Orchestrator|Opus|Sonnet|Haiku|Flash|Pro|Neon|Carbon|Argon|Hydrogen|Helium)\b/i;
  const EFFORT_TOKEN_PAT = 'Off|None|Minimal|Min|Low|Medium|Med|Mid|High|X-?High|Ex\\s*High|Extra(?:\\s*High)?|Max|Ultra|关闭|關閉|无|無|极低|極低|最低|中等|超高|极高|極高|特高|额外高?|額外高?|最大|极限|極限|低|中|高';
  const EFFORT_PAREN_TAIL_RX = new RegExp(`^(.*?)\\s*[\\(（]\\s*(${EFFORT_TOKEN_PAT})\\s*[\\)）]\\s*$`, 'i');
  const EFFORT_TAIL_RX = new RegExp(`^(.*?)\\s+(${EFFORT_TOKEN_PAT})\\s*$`, 'i');
  const EFFORT_WORD_RX = new RegExp(`^(${EFFORT_TOKEN_PAT})$`, 'i');
  const EFFORT_GLUED_TAIL_RX = new RegExp(`^(.*?[A-Za-z0-9.])(${EFFORT_TOKEN_PAT})$`, 'i');
  const EFFORT_PAREN_ANY_RX = new RegExp(`[\\(（]\\s*(${EFFORT_TOKEN_PAT})\\s*[\\)）]`, 'i');
  const BADGE_TOKEN_RX = /^(New|新|Preview|Beta|Exp|Experimental|Canary|预览|内测|实验|Leaving\s*Soon|即将下线|即将停用|Notice|Hint|提示)$/i;
  const TRAILING_BADGE_RX = /\s+(?:New|新|Preview|Beta|Exp|Experimental|Canary|预览|内测|实验|Leaving\s*Soon|即将下线|即将停用)$/i;

  const DEFAULT_EFFORT_TIERS = [
    { label: 'Low', short: 'Low', isEffort: true },
    { label: 'Medium', short: 'Med', isEffort: true },
    { label: 'High', short: 'High', isEffort: true },
    { label: 'Extra High', short: 'Ex High', isEffort: true },
  ];

  // Canonical Codex / Antigravity effort ladder order
  const EFFORT_ORDER = [
    'off', 'none', 'minimal', 'low', 'medium', 'mid',
    'high', 'xhigh', 'extra', 'extra-high', 'extra high', 'ex high', 'max', 'ultra',
  ];

  // WCAG AA verified per-tier palettes (hue 216.6deg -> 263.9deg)
  const EFFORT_FILL_LIGHT = {
    off: '#8a8a8f',
    minimal: '#4a8ef8',
    low: '#3a83f7',
    medium: '#4a72f2',
    high: '#5f5ce8',
    xhigh: '#7b48e8',
    max: '#914ef6',
  };
  const EFFORT_INK_LIGHT = {
    off: '#707073',
    minimal: '#2b62bd',
    low: '#2f6fd0',
    medium: '#3a55b8',
    high: '#4a3fc0',
    xhigh: '#6a35c8',
    max: '#8b46ee',
  };
  const EFFORT_FILL_DARK = {
    off: '#737378',
    minimal: '#3684ff',
    low: '#448dff',
    medium: '#6e90ff',
    high: '#928fff',
    xhigh: '#b18dff',
    max: '#bd91ff',
  };
  const EFFORT_INK_DARK = {
    off: '#a9a9ae',
    minimal: '#73a9ff',
    low: '#76aafe',
    medium: '#8ba7ff',
    high: '#a4a2ff',
    xhigh: '#bc9cff',
    max: '#c39bff',
  };

  const RAIL_BASE_LIGHT = '#e8e7e8';
  const RAIL_BASE_DARK = '#232324';
  const RAIL_BASE_ORBIT = '#110d24';
  const TRACK_TINT = 0.22;

  const PHI = 0.6180339887498949;
  const SPARKLE_COUNT = 10;
  const BLOOM_COUNT = 10;
  const WARN_HOLD_MS = 1750;

  // Hand-drawn minimal SVG paths
  const ICO = {
    chevron: 'm9 18 6-6-6-6',
    check: 'm20 6-11 11-5-5',
    menu: 'M4 7h16M4 12h16M4 17h16',
    bolt: 'M13 2 3 14h9l-1 8 10-12h-9l1-8z',
    reset: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  };

  // Subtle zero-dependency WebAudio tactile click (respects motion-off / reduced-motion, safe in Node VM)
  let tickAudioCtx = null;
  function playTactileTick(kind) {
    try {
      const html = document.documentElement;
      if (html?.getAttribute('data-agy-motion') === 'off') return;
      if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (typeof AudioCtor !== 'function') return;
      if (!tickAudioCtx) tickAudioCtx = new AudioCtor();
      if (tickAudioCtx.state === 'suspended') {
        try { void tickAudioCtx.resume(); } catch {}
      }
      const now = tickAudioCtx.currentTime;
      const osc = tickAudioCtx.createOscillator();
      const gain = tickAudioCtx.createGain();
      const isPeak = kind === 'peak';
      const isSelect = kind === 'select';
      osc.type = isPeak ? 'sine' : 'triangle';
      const f0 = isPeak ? 1680 : isSelect ? 980 : 1320;
      const f1 = isPeak ? 760 : isSelect ? 360 : 480;
      const peakGain = isPeak ? 0.042 : isSelect ? 0.045 : 0.036;
      const dur = isPeak ? 0.032 : 0.02;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.0025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(tickAudioCtx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.004);
    } catch {}
  }

  function svgIcon(name, cls, opts) {
    const o = opts || {};
    const fill = o.fill || 'none';
    const sw = o.strokeWidth != null ? o.strokeWidth : 1.8;
    return (
      `<svg class="${cls || 'hu-mp-ico'}" viewBox="0 0 24 24" aria-hidden="true" fill="${fill}" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">` +
        `<path d="${ICO[name] || ICO.chevron}"/>` +
      '</svg>'
    );
  }

  function hash01(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function buildSparkles(count) {
    const out = [];
    for (let i = 0; i < count; i += 1) {
      const b = 0.5 + 0.5 * hash01(i * 7 + 3);
      out.push({
        top: `${(10 + 80 * hash01(i * 13 + 5)).toFixed(1)}%`,
        b: b.toFixed(2),
        dur: `${(1.6 + 2.2 * hash01(i * 3 + 11)).toFixed(2)}s`,
        delay: `${(-((i * PHI) % 1) * 3.8).toFixed(2)}s`,
      });
    }
    return out;
  }

  function buildBloom(count) {
    const out = [];
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 === 0 ? 1 : -1;
      const t = hash01(i * 5 + 2);
      const deg = side > 0 ? 108 + 56 * t : 180 + (72 - 56 * t);
      const ang = (deg * Math.PI) / 180;
      const near = 9 + 5 * hash01(i * 11 + 7);
      const far = 0.72 + 0.55 * hash01(i * 17 + 3);
      const rx = 34 + 12 * hash01(i * 23 + 13);
      const ry = 20 + 9 * hash01(i * 29 + 19);
      out.push({
        x0: `${(Math.cos(ang) * near).toFixed(1)}px`,
        y0: `${(Math.sin(ang) * near).toFixed(1)}px`,
        x1: `${(Math.cos(ang) * rx * far).toFixed(1)}px`,
        y1: `${(Math.sin(ang) * ry * far).toFixed(1)}px`,
        sz: `${(3.4 + 2.6 * hash01(i * 31 + 5)).toFixed(1)}px`,
        bmax: (0.7 + 0.3 * hash01(i * 37 + 23)).toFixed(2),
        bd: `${(0.6 + 0.3 * hash01(i * 41 + 11)).toFixed(2)}s`,
        bdel: `${(0.05 * hash01(i * 43 + 17)).toFixed(3)}s`,
      });
    }
    return out;
  }

  const SPARKLES = buildSparkles(SPARKLE_COUNT);
  const BLOOM_MOTES = buildBloom(BLOOM_COUNT);

  function mixHex(a, b, t) {
    const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
    return `#${out.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
  }

  function isOrbitActive() {
    const html = document.documentElement;
    return Boolean(html && html.getAttribute('data-orb-active') === '1');
  }

  function isDarkSurface() {
    if (isOrbitActive()) return true;
    const html = document.documentElement;
    const body = document.body;
    if (html && (html.classList.contains('dark') || html.getAttribute('data-theme') === 'dark')) return true;
    if (body && (body.classList.contains('theme-dark') || body.classList.contains('dark') || body.hasAttribute('data-ds-dark-theme'))) return true;
    return false;
  }

  function effortBucket(raw) {
    const k = normEffortKey(raw);
    if (!k) return 'medium';
    if (k === 'off') return 'off';
    if (k === 'minimal') return 'minimal';
    if (k === 'low') return 'low';
    if (k === 'medium') return 'medium';
    if (k === 'high') return 'high';
    if (k === 'xhigh') return 'xhigh';
    if (k === 'max') return 'max';
    return 'low';
  }

  function effortRank(raw) {
    const k = String(raw || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const idx = EFFORT_ORDER.indexOf(k);
    if (idx >= 0) return idx;
    const normIdx = EFFORT_ORDER.indexOf(normEffortKey(raw));
    return normIdx >= 0 ? normIdx : 50;
  }

  function sortEffortOptions(list) {
    if (!Array.isArray(list)) return [];
    const copy = list.slice();
    if (copy.every((o) => o && o.isEffort)) {
      copy.sort((a, b) => effortRank(a.label) - effortRank(b.label));
    }
    return copy;
  }

  function isPeakEffort(label, idx, total) {
    const b = effortBucket(label);
    if (b === 'max') return true;
    if (b === 'xhigh' && total >= 3 && idx === total - 1) return true;
    return false;
  }

  function paletteFor(label) {
    const b = effortBucket(label);
    const dark = isDarkSurface();
    const orbit = isOrbitActive();
    const fill = (dark ? EFFORT_FILL_DARK : EFFORT_FILL_LIGHT)[b] || (dark ? '#448dff' : '#3a83f7');
    const ink = (dark ? EFFORT_INK_DARK : EFFORT_INK_LIGHT)[b] || (dark ? '#76aafe' : '#2f6fd0');
    const base = orbit ? RAIL_BASE_ORBIT : (dark ? RAIL_BASE_DARK : RAIL_BASE_LIGHT);
    const track = mixHex(base, fill, TRACK_TINT);
    const mote = mixHex(fill, '#ffffff', dark ? 0.3 : 0.42);
    return { bucket: b, dark, orbit, fill, ink, track, mote };
  }

  function cleanBadgeNoise(raw) {
    let s = String(raw || '').replace(/\s+/g, ' ').trim();
    while (TRAILING_BADGE_RX.test(s)) {
      s = s.replace(TRAILING_BADGE_RX, '').trim();
    }
    return s;
  }

  function detectModelFamily(name) {
    const s = String(name || '');
    if (/^Orchestrator\b/i.test(s)) return 'orch';
    if (/\bClaude\b|Opus|Sonnet|Haiku/i.test(s)) return 'claude';
    if (/\bGPT\b|\bo[134]\b/i.test(s)) return 'gpt';
    return 'gemini';
  }

  // A native label (including Medium) or a remembered choice always wins.
  function fallbackEffort(baseName) {
    return /\bHelium\b/i.test(baseName) ? 'High' : 'Medium';
  }

  function shortEffortLabel(raw) {
    const s = displayEffortWord(raw);
    if (/^Medium$/i.test(s)) return 'Med';
    if (/^Extra(?:\s*High)?$|^Ex\s*High$|^X-?High$/i.test(s)) return 'Ex High';
    if (/^Minimal$/i.test(s)) return 'Min';
    return s;
  }

  function displayEffortWord(raw) {
    const s = String(raw || '').trim();
    const k = normEffortKey(s);
    if (k === 'off') return 'Off';
    if (k === 'minimal') return 'Minimal';
    if (k === 'low') return 'Low';
    if (k === 'medium') return 'Medium';
    if (k === 'high') return 'High';
    if (k === 'xhigh') return 'Extra High';
    if (k === 'max') return 'Max';
    return s;
  }

  function splitModelAndEffort(raw) {
    const s = cleanBadgeNoise(raw);
    const pm = s.match(EFFORT_PAREN_TAIL_RX);
    if (pm) return { base: pm[1].trim(), effort: pm[2].trim() };
    const m = s.match(EFFORT_TAIL_RX);
    if (m) return { base: m[1].trim(), effort: m[2].trim() };
    const glued = s.match(EFFORT_GLUED_TAIL_RX);
    if (glued) return { base: glued[1].trim(), effort: glued[2].trim() };
    return { base: s, effort: '' };
  }

  function isValidCachedEntry(key, arr) {
    if (!Array.isArray(arr) || arr.length < 2) return false;
    const isOrchRoot = /^Orchestrator$/i.test(key);
    return arr.every((o) => {
      if (!o || typeof o.label !== 'string') return false;
      const lbl = o.label.trim();
      if (!lbl || /HAKIMI|ANTIGRAVITY/i.test(lbl)) return false;
      if (isOrchRoot) return MODEL_NAME_RX.test(o.base || lbl);
      return EFFORT_WORD_RX.test(lbl) || MODEL_NAME_RX.test(o.base || lbl);
    });
  }

  function loadEffortCache() {
    const out = Object.create(null);
    let pruned = false;
    try {
      const raw = localStorage.getItem(MP_EFFORT_STORE) || localStorage.getItem('hu-mp-effort-cache:v2');
      if (!raw) return out;
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') {
        Object.keys(obj).forEach((k) => {
          if (TRAILING_BADGE_RX.test(k) || !isValidCachedEntry(k, obj[k])) {
            pruned = true;
            return;
          }
          out[k] = sortEffortOptions(obj[k]);
        });
      }
      if (pruned) saveEffortCache(out);
    } catch {}
    return out;
  }

  let dirtyEffort, dirtyCatalog, cacheTimer;
  const lastSaved = new Map();

  function queueCacheFlush() {
    if (!cacheTimer) cacheTimer = window.setTimeout(flushCaches, 120);
  }

  function saveEffortCache(cache) {
    dirtyEffort = cache;
    queueCacheFlush();
  }

  function flushCaches() {
    window.clearTimeout(cacheTimer);
    cacheTimer = 0;
    if (dirtyEffort) writeCache(MP_EFFORT_STORE, dirtyEffort);
    if (dirtyCatalog) writeCache(MP_CATALOG_STORE, { ...dirtyCatalog, items: cleanCatalog(dirtyCatalog.items) });
    dirtyEffort = dirtyCatalog = null;
  }

  function writeCache(key, value) {
    try {
      const json = JSON.stringify(value);
      if (lastSaved.get(key) === json) return;
      localStorage.setItem(key, key === MP_CATALOG_STORE ? JSON.stringify({ ...value, updatedAt: Date.now() }) : json);
      lastSaved.set(key, json);
    } catch {}
  }

  function loadCatalogCache() {
    try {
      const raw = localStorage.getItem(MP_CATALOG_STORE) || localStorage.getItem('hu-mp-catalog-cache:v2');
      if (!raw) return { items: [], hasUsage: false };
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items)) return { items: [], hasUsage: false };
      const items = parsed.items
        .filter((x) => x && typeof x.baseName === 'string' && x.baseName.trim() && !TRAILING_BADGE_RX.test(x.baseName))
        .map((x) => ({
          el: null,
          baseName: x.baseName,
          family: x.family || detectModelFamily(x.baseName),
          effortLabel: x.effortLabel || '',
          subLabel: x.subLabel || '',
          hasSubmenu: Boolean(x.hasSubmenu),
          isNew: Boolean(x.isNew),
          isLeaving: Boolean(x.isLeaving),
          isSelected: Boolean(x.isSelected),
        }));
      return { items, hasUsage: Boolean(parsed.hasUsage) };
    } catch {
      return { items: [], hasUsage: false };
    }
  }

  function cleanCatalog(items) {
    return (items || []).map((x) => ({
      baseName: x.baseName, family: x.family,
      effortLabel: x.effortLabel || '', subLabel: x.subLabel || '',
      hasSubmenu: Boolean(x.hasSubmenu), isNew: Boolean(x.isNew),
      isLeaving: Boolean(x.isLeaving), isSelected: Boolean(x.isSelected),
    }));
  }

  function saveCatalogCache(items, hasUsage) {
    dirtyCatalog = { items, hasUsage: Boolean(hasUsage) };
    queueCacheFlush();
  }

  function normalizeMemoryKey(key) {
    return String(key || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  const MP_MEMORY_TS_STORE = 'hu-mp-effort-memory-ts:v2';
  const pendingMemoryDelta = new Map();
  let offMemoryBridge;

  function memoryKeys(modelKey) {
    const key = normalizeMemoryKey(modelKey);
    const parts = key.split('::');
    const keys = [key];
    if (parts.length > 2) return keys;
    for (let i = 0; i < parts.length; i++) {
      const match = parts[i].match(/^gemini (4 )?(neon|carbon|hydrogen|helium|argon)$/);
      if (!match) continue;
      for (const candidate of [...keys]) {
        const alias = candidate.split('::');
        alias[i] = 'gemini ' + (match[1] ? '' : '4 ') + match[2];
        keys.push(alias.join('::'));
      }
    }
    return keys;
  }

  function mergeMemorySnapshot(incomingMem, incomingTs, { allowEqual = false } = {}) {
    let changed = false;
    for (const [raw, value] of Object.entries(incomingMem || {})) {
      const key = normalizeMemoryKey(raw);
      const val = displayEffortWord(value);
      if (!key || !EFFORT_WORD_RX.test(val)) continue;
      const stamp = Number(incomingTs?.[raw] ?? incomingTs?.[key]);
      const ts = Number.isFinite(stamp) && stamp > 0 ? stamp : 0;
      const prev = state.memoryTimestamps[key] || 0;
      if (ts < prev || (ts === prev && state.effortMemory[key] && (!allowEqual || pendingMemoryDelta.has(key)))) continue;
      state.effortMemory[key] = val;
      state.memoryTimestamps[key] = ts;
      if (ts > prev) pendingMemoryDelta.delete(key);
      changed = true;
    }
    return changed;
  }

  function loadEffortMemory() {
    const disk = window.__AGY_ORBITAL_DISK_SETTINGS__;
    mergeMemorySnapshot(disk?.modelEffortMemory, disk?._memoryTimestamps);
    try {
      const memory = JSON.parse(localStorage.getItem(MP_MEMORY_STORE));
      let times;
      try { times = JSON.parse(localStorage.getItem(MP_MEMORY_TS_STORE)); } catch {}
      mergeMemorySnapshot(memory, times);
    } catch {}
  }

  function onMemoryStorage(event) {
    if (event.key === MP_MEMORY_STORE || event.key === MP_MEMORY_TS_STORE) loadEffortMemory();
  }

  function cacheMemory() {
    loadEffortMemory();
    try {
      localStorage.setItem(MP_MEMORY_STORE, JSON.stringify(state.effortMemory));
      localStorage.setItem(MP_MEMORY_TS_STORE, JSON.stringify(state.memoryTimestamps));
    } catch {}
    try {
      const disk = window.__AGY_ORBITAL_DISK_SETTINGS__;
      if (disk) {
        disk.modelEffortMemory = { ...disk.modelEffortMemory, ...state.effortMemory };
        disk._memoryTimestamps = { ...disk._memoryTimestamps, ...state.memoryTimestamps };
      }
    } catch {}
  }

  function sendMemoryViaBinding(delta, updatedAt) {
    try {
      if (typeof window.__agyOrbitalPersistState === 'function') {
        window.__agyOrbitalPersistState(JSON.stringify({ modelEffortMemory: delta, _updatedAt: updatedAt }));
      }
    } catch {}
  }

  async function persistMemoryToDaemon(key, delta) {
    const { patch, updatedAt } = delta;
    try {
      const base = hub.getApiBase?.() || window.__HAKIMI_UNIVERSE_API_BASE__;
      const token = hub.getApiToken?.() || window.__HAKIMI_UNIVERSE_API_TOKEN__ || window.__HAKIMI_UNIVERSE_TOKEN__;
      if (base && token && typeof fetch === 'function') {
        const res = await fetch(base + '/api/model-memory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Universe-Token': token },
          body: JSON.stringify({ memory: patch, _updatedAt: updatedAt }),
        });
        const data = res.ok && await res.json().catch(() => null);
        if (data?.ok || data?.status === 'stale') {
          if (mergeMemorySnapshot(data.memory, data.timestamps)) {
            cacheMemory();
            if (state.open && !state.sliderDragging) renderAll();
          }
          if (pendingMemoryDelta.get(key) === delta) pendingMemoryDelta.delete(key);
          return;
        }
      }
    } catch {}
    // A binding has no acknowledgement. Keep the original timestamp for replay.
    if (pendingMemoryDelta.get(key) === delta) sendMemoryViaBinding(patch, updatedAt);
  }

  function hydrateEffortMemoryFromDaemon() {
    try {
      const apiBase = hub.getApiBase?.() || window.__HAKIMI_UNIVERSE_API_BASE__;
      if (!apiBase || typeof fetch !== 'function') return;
      const apiToken = hub.getApiToken?.() || window.__HAKIMI_UNIVERSE_API_TOKEN__ || window.__HAKIMI_UNIVERSE_TOKEN__ || '';
      void fetch(`${apiBase}/api/model-memory`, {
        cache: 'no-store',
        headers: apiToken ? { 'X-Universe-Token': apiToken } : {},
      })
        .then((r) => (r && r.ok ? r.json() : null))
        .then((data) => {
          if (!data || !data.ok || !data.memory || typeof data.memory !== 'object') return;
          if (mergeMemorySnapshot(data.memory, data.timestamps)) {
            cacheMemory();
            if (state.open && !state.sliderDragging) renderAll();
          }
        }).catch(() => {});
    } catch {}
  }

  function recoverMemory() {
    hydrateEffortMemoryFromDaemon();
    for (const [key, delta] of pendingMemoryDelta) void persistMemoryToDaemon(key, delta);
  }

  function getRememberedEffort(modelKey) {
    let best = '';
    let newest = -1;
    for (const key of memoryKeys(modelKey)) {
      const ts = state.memoryTimestamps[key] || 0;
      if (state.effortMemory[key] && ts > newest) {
        best = state.effortMemory[key];
        newest = ts;
      }
    }
    return best;
  }

  function rememberModelEffort(modelKey, effortLabel) {
    const keys = memoryKeys(modelKey);
    const k = keys[0];
    const val = displayEffortWord(effortLabel);
    if (!k || !EFFORT_WORD_RX.test(val)) return;
    loadEffortMemory();
    const prevTs = Math.max(...keys.map(key => state.memoryTimestamps[key] || 0));
    const ts = Math.max(Date.now(), prevTs + 1);
    for (const key of keys) {
      if (key !== k && !state.effortMemory[key]) continue;
      state.effortMemory[key] = val;
      state.memoryTimestamps[key] = ts;
      pendingMemoryDelta.delete(key);
    }
    cacheMemory();
    const delta = { patch: { [k]: val }, updatedAt: ts };
    pendingMemoryDelta.set(k, delta);
    void persistMemoryToDaemon(k, delta);
  }

  function seedObservedEffort(modelKey, effortLabel) {
    if (Date.now() >= state.passiveSuppressUntil && !getRememberedEffort(modelKey)) {
      rememberModelEffort(modelKey, effortLabel);
    }
  }

  let mounted = false;
  let lifetime;
  let boundTriggerBtn = null;
  let globalListenersBound = false;
  let themeObs = null;
  let warningTimer = 0;
  let bloomCleanTimer = 0;

  // Active drag state owned by document capture listeners
  let activeDrag = null;

  function tabForItem(it) {
    if (!it) return 'gemini';
    const fam = it.family || detectModelFamily(it.baseName);
    return fam === 'gemini' || fam === 'orch' ? 'gemini' : 'other';
  }

  const state = {
    open: false,
    tab: 'gemini', // 'gemini' | 'other'
    items: [],
    hasUsage: false,
    usageEl: null,
    nativeRoot: null,
    focusedName: '',
    orchSubBase: '',
    orchRefreshedOnce: false,
    rawBypassUntil: 0,
    syntheticTriggerClick: false,
    internalEscape: false,
    activeSliderCtx: null,
    suppressNextTriggerClickUntil: 0,
    busySwitching: false,
    sliderDragging: false,
    userInteractedSinceOpen: false,
    userActionSeq: 0,
    probingModel: '',
    pendingSwitch: null,
    seenSliderIdx: null,
    wasPeak: false,
    warningActive: false,
    bloomSeq: 0,
    effortCache: loadEffortCache(),
    catalogCache: loadCatalogCache(),
    effortMemory: Object.create(null),
    memoryTimestamps: Object.create(null),
    passiveSuppressUntil: 0,
    intent: null,
    reconciling: false,
    lastSubTrigger: null,
    captureTimer: 0,
    captureObs: null,
  };

  function collectLeafTexts(el) {
    const out = [];
    if (!el) return out;
    const walk = (node) => {
      if (!node) return;
      if (node.nodeType === 3) {
        const t = (node.nodeValue || '').replace(/\s+/g, ' ').trim();
        if (t) out.push(t);
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = node.tagName;
      if (tag === 'SVG' || tag === 'STYLE' || tag === 'SCRIPT') return;
      let c = node.firstChild;
      while (c) { walk(c); c = c.nextSibling; }
    };
    walk(el);
    return out;
  }

  function getSpacedText(el) {
    return collectLeafTexts(el).join(' ').replace(/\s+/g, ' ').trim();
  }

  function setCapturing(flag) {
    const html = document.documentElement;
    if (!html) return;
    if (flag) {
      if (html.getAttribute('data-hu-mp-capturing') !== '1') html.setAttribute('data-hu-mp-capturing', '1');
    } else {
      html.removeAttribute('data-hu-mp-capturing');
    }
  }

  function findModelTriggerInComposer(composer) {
    const root = composer || document.querySelector('.surface-composer, [data-testid="agent-input-box"]');
    if (!root) return null;
    const explicit = root.querySelector('[data-testid="model-selector-trigger"]') || root.querySelector('[data-model-label]');
    if (explicit) return explicit;
    const buttons = root.querySelectorAll('button, [role="button"]');
    for (let i = 0; i < buttons.length; i += 1) {
      const b = buttons[i];
      const tid = b.getAttribute('data-testid') || '';
      if (/project|permission|voice|mic/i.test(tid)) continue;
      const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt.length >= 3 && txt.length <= 64 && MODEL_NAME_RX.test(txt)) return b;
    }
    return null;
  }

  function isMainAppShell(el) {
    if (!el || el === document.body || el === document.documentElement) return true;
    if (el.id === 'root' || el.id === 'app') return true;
    if (el.querySelector && el.querySelector('.surface-composer, [data-testid="title-menu-bar"], [data-testid="app-logo-menu-trigger"], [role="navigation"], main')) return true;
    const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    if (r && (r.width > 560 || r.height > Math.max(680, window.innerHeight * 0.88))) return true;
    return false;
  }

  function isOwnPluginElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const id = el.id || '';
    if (id === POP_ID || id.startsWith('hu-') || id.startsWith('agy-orbital-') || id.startsWith('agy-')) return true;
    return Boolean(el.closest(`#${POP_ID}, [id^="hu-"], [id^="agy-orbital-"], [id^="agy-"]`));
  }

  function isMenuClosingOrDetached(el) {
    if (!el || el.nodeType !== 1 || !el.isConnected) return true;
    if (
      el.getAttribute('data-state') === 'closed' ||
      el.hasAttribute('data-ending-style') ||
      el.hasAttribute('data-closed') ||
      el.getAttribute('aria-hidden') === 'true'
    ) {
      return true;
    }
    return Boolean(el.closest('[data-ending-style], [data-state="closed"], [data-closed]'));
  }

  function getModelClickableRows(rootEl) {
    if (!rootEl) return [];
    const ariaItems = Array.from(rootEl.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="option"]')).filter((item) => {
      const ownerMenu = item.closest('[role="menu"], [role="listbox"]');
      return !ownerMenu || ownerMenu === rootEl;
    });
    if (ariaItems.length >= 2) return ariaItems;
    const btns = Array.from(rootEl.querySelectorAll('button')).filter((b) => {
      const t = (b.textContent || '').trim();
      return t.length >= 2 && t.length <= 120;
    });
    if (btns.length >= 2) return btns;

    const allDivs = Array.from(rootEl.querySelectorAll('div, li'));
    if (allDivs.length > 90) return [];
    const rows = [];
    for (let i = 0; i < allDivs.length; i += 1) {
      const d = allDivs[i];
      const t = (d.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t || t.length > 100) continue;
      if (!MODEL_NAME_RX.test(t) && !/查看用量|用量统计|View\s*Usage/i.test(t)) continue;
      const childMatches = Array.from(d.children).filter((c) => MODEL_NAME_RX.test(c.textContent || '')).length;
      if (childMatches >= 2) continue;
      const hasChildDivWithModel = Array.from(d.querySelectorAll('div')).some(
        (sub) => sub !== d && (sub.textContent || '').trim().length >= 6 && MODEL_NAME_RX.test(sub.textContent || '') && sub.getBoundingClientRect().height >= 26,
      );
      if (hasChildDivWithModel) continue;
      const rect = d.getBoundingClientRect();
      if (rect.height >= 24 && rect.height <= 64 && rect.width >= 120) rows.push(d);
    }
    return rows;
  }

  function isModelPopupContainer(el) {
    if (!el || el.nodeType !== 1 || isMenuClosingOrDetached(el)) return false;
    const id = el.id || '';
    if (id.startsWith('agy-orbital-') || id.startsWith('hu-') || id.startsWith('agy-input-')) return false;
    if (el.hasAttribute('data-nested') || isOwnPluginElement(el) || el.closest('.surface-composer, [role="navigation"]')) return false;
    if (isMainAppShell(el)) return false;
    if (el.querySelector('[data-testid="model-selector-effort-group-row"], [data-model-base]')) {
      return true;
    }
    const txt = getSpacedText(el);
    if (txt.length < 18 || txt.length > 3000) return false;
    const rows = getModelClickableRows(el);
    let hits = 0;
    for (let i = 0; i < rows.length; i += 1) {
      if (MODEL_NAME_RX.test(getSpacedText(rows[i]))) hits += 1;
    }
    return hits >= 2;
  }

  function getStealthTargetRoot(el) {
    if (!el) return null;
    const popper = el.closest('[data-radix-popper-content-wrapper], [data-floating-ui-portal], [data-base-ui-portal]');
    if (popper && popper !== document.body && !isMainAppShell(popper)) return popper;
    let cur = el;
    while (cur.parentElement && cur.parentElement !== document.body && !isMainAppShell(cur.parentElement)) {
      cur = cur.parentElement;
    }
    return cur;
  }

  function markStealth(el) {
    if (!el || el.id === POP_ID || isMainAppShell(el)) return;
    el.classList.add('hu-native-model-stealth', 'agy-native-model-stealth');
    const root = getStealthTargetRoot(el);
    if (root && root !== document.body && root.id !== POP_ID && !isMainAppShell(root)) {
      root.classList.add('hu-native-model-stealth', 'agy-native-model-stealth');
    }
  }

  function clearAllStealth() {
    setCapturing(false);
    document.querySelectorAll('.hu-native-model-stealth, .agy-native-model-stealth').forEach((el) => {
      el.classList.remove('hu-native-model-stealth', 'agy-native-model-stealth');
    });
  }

  function findNativeModelRoot() {
    const directMenus = document.querySelectorAll('[role="menu"], [data-radix-menu-content], [role="listbox"], [data-radix-popper-content-wrapper]');
    for (let i = directMenus.length - 1; i >= 0; i -= 1) {
      if (isModelPopupContainer(directMenus[i])) return directMenus[i];
    }
    const floatingPortals = document.querySelectorAll('[data-floating-ui-portal], [data-base-ui-portal]');
    for (let i = floatingPortals.length - 1; i >= 0; i -= 1) {
      if (isModelPopupContainer(floatingPortals[i])) return floatingPortals[i];
    }
    // Check only the tail body children where portals mount (avoid scanning dozens of static overlays)
    const bodyKids = document.body ? document.body.children : [];
    const startIdx = Math.max(0, bodyKids.length - 8);
    for (let i = bodyKids.length - 1; i >= startIdx; i -= 1) {
      const ch = bodyKids[i];
      if (ch && ch.tagName === 'DIV' && isModelPopupContainer(ch)) return ch;
    }
    return null;
  }

  function parseNativeModelMenu(menuEl, triggerText) {
    const rows = getModelClickableRows(menuEl);
    const items = [];
    const seenNames = new Set();
    let usageEl = null;
    const trigClean = cleanBadgeNoise(triggerText || '');
    const trigParsed = splitModelAndEffort(trigClean);
    const trigBaseLower = (trigParsed.base || '').toLowerCase();

    for (let i = 0; i < rows.length; i += 1) {
      const el = rows[i];
      const testId = el.getAttribute('data-testid') || '';
      if (testId === 'model-selector-plan-footer') continue;
      if (testId === 'model-selector-view-usage') {
        usageEl = el;
        continue;
      }

      const parts = collectLeafTexts(el).filter((p) => !/^[✓✔>›ⓘ•·]$/.test(p));
      if (!parts.length) continue;
      const rawSpaced = parts.join(' ');
      if (/查看用量|用量统计|View\s*Usage/i.test(rawSpaced)) {
        usageEl = el;
        continue;
      }
      if (/Upgrade\s*to\s*AI\s*Ultra|升级\s*AI\s*Ultra/i.test(rawSpaced)) continue;

      const attrBase = cleanBadgeNoise(el.getAttribute('data-model-base') || '');
      if (!attrBase && !MODEL_NAME_RX.test(rawSpaced)) continue;

      const isNew = parts.some((p) => /^(New|新)$/i.test(p)) || /\s(?:New|新)(?:\s|$)/i.test(rawSpaced);
      const isLeaving = parts.some((p) => /^(Leaving\s*Soon|即将下线|即将停用)$/i.test(p));
      const coreParts = parts.map((p) => cleanBadgeNoise(p)).filter((p) => p && !BADGE_TOKEN_RX.test(p));
      if (!coreParts.length && !attrBase) continue;

      let baseName = '';
      let effortLabel = '';
      let subLabel = '';
      let hasSubmenu = el.getAttribute('aria-haspopup') === 'menu' || Boolean(el.querySelector('svg.lucide-chevron-right'));

      const probeFam = detectModelFamily(attrBase || coreParts[0] || '');
      if (probeFam === 'orch') {
        baseName = 'Orchestrator';
        const rest = cleanBadgeNoise(coreParts.slice(1).join(' ').trim() || (coreParts[0] || '').replace(/^Orchestrator\s*/i, '').trim());
        const sp = splitModelAndEffort(rest);
        subLabel = sp.effort ? `${sp.base} ${sp.effort}` : rest;
        hasSubmenu = true;
      } else if (attrBase) {
        baseName = attrBase;
        for (let k = coreParts.length - 1; k >= 0; k -= 1) {
          if (EFFORT_WORD_RX.test(coreParts[k])) {
            effortLabel = coreParts[k];
            break;
          }
          if (coreParts[k].toLowerCase() !== attrBase.toLowerCase() && coreParts[k].toLowerCase().startsWith(attrBase.toLowerCase())) {
            const rem = coreParts[k].slice(attrBase.length).trim();
            if (EFFORT_WORD_RX.test(rem)) {
              effortLabel = rem;
              break;
            }
          }
        }
        if (!effortLabel) {
          const sp = splitModelAndEffort(coreParts.join(' '));
          if (sp.effort) effortLabel = sp.effort;
        }
        if (effortLabel) hasSubmenu = true;
      } else if (coreParts.length >= 2 && EFFORT_WORD_RX.test(coreParts[coreParts.length - 1])) {
        effortLabel = coreParts[coreParts.length - 1];
        baseName = cleanBadgeNoise(coreParts.slice(0, -1).join(' '));
        hasSubmenu = true;
      } else {
        const joined = cleanBadgeNoise(coreParts.join(' '));
        const sp = splitModelAndEffort(joined);
        baseName = sp.base;
        if (sp.effort) {
          effortLabel = sp.effort;
          hasSubmenu = true;
        } else {
          const parenM = joined.match(EFFORT_PAREN_ANY_RX);
          if (parenM) effortLabel = parenM[1].trim();
        }
      }

      const fam = detectModelFamily(baseName);
      const dedupeKey = baseName.toLowerCase();
      if (!baseName || seenNames.has(dedupeKey)) continue;
      seenNames.add(dedupeKey);

      const isSelected =
        el.getAttribute('aria-checked') === 'true' ||
        el.getAttribute('data-state') === 'checked' ||
        el.hasAttribute('data-checked') ||
        Boolean(el.querySelector('svg.lucide-check')) ||
        Boolean(trigBaseLower && trigBaseLower === dedupeKey) ||
        Boolean(fam === 'orch' && /^Orchestrator\b/i.test(trigClean));

      items.push({
        el,
        baseName,
        family: fam,
        effortLabel,
        subLabel,
        hasSubmenu,
        isNew,
        isLeaving,
        isSelected,
      });
    }
    return { items, usageEl };
  }

  function dispatchRadixClick(el) {
    if (!el) return;
    try {
      const r = el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 10, top: 10, width: 40, height: 24 };
      const cx = Math.round(r.left + r.width * 0.5);
      const cy = Math.round(r.top + r.height * 0.5);
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: 'mouse', isPrimary: true, clientX: cx, clientY: cy }));
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: cx, clientY: cy }));
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, buttons: 0, pointerType: 'mouse', isPrimary: true, clientX: cx, clientY: cy }));
      el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0, buttons: 0, clientX: cx, clientY: cy }));
      el.click();
    } catch {
      try { el.click(); } catch {}
    }
  }

  const waitMs = ms => new Promise(resolve => {
    const signal = lifetime?.signal;
    const cancel = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', cancel);
      resolve(true);
    }, ms);
    signal?.addEventListener('abort', cancel, { once: true });
  });

  function scheduleTriggerRefresh(ms) {
    const seq = state.userActionSeq;
    const refresh = () => {
      if (mounted && seq === state.userActionSeq) enhanceModelTriggerButton();
    };
    if (lifetime) lifetime.timeout(refresh, ms);
    else window.setTimeout(refresh, ms);
  }

  function findVisibleSubmenuOptions(excludeRoots, mode) {
    const isOrch = mode === 'orch' || mode === true;
    const effortOnly = mode === 'effort';
    const excludes = Array.isArray(excludeRoots) ? excludeRoots.filter(Boolean) : excludeRoots ? [excludeRoots] : [];
    const pools = document.querySelectorAll(
      '[role="menu"], [data-radix-menu-content], [role="listbox"], [data-radix-popper-content-wrapper]',
    );
    const maxW = isOrch ? 480 : 380;
    const maxH = isOrch ? 580 : 460;
    for (let i = pools.length - 1; i >= 0; i -= 1) {
      const p = pools[i];
      if (!p || isMenuClosingOrDetached(p) || isOwnPluginElement(p)) continue;
      if (isMainAppShell(p)) continue;
      if (excludes.some((ex) => p === ex || p.contains(ex))) continue;
      const rc = p.getBoundingClientRect();
      if (rc.width < 50 || rc.width > maxW || rc.height < 36 || rc.height > maxH) continue;
      const rawTxt = getSpacedText(p);
      if (!rawTxt || rawTxt.length > (isOrch ? 1800 : 600)) continue;
      if (/模型选择|查看用量|用量统计|View\s*Usage/i.test(rawTxt)) continue;

      const looksEffort = !isOrch && (
        /Thinking\s*effort|思考强度|推理强度|思考深度/i.test(rawTxt) ||
        (/\bLow\b/i.test(rawTxt) && /\bHigh\b/i.test(rawTxt)) ||
        (/(?:^|\s)低(?:\s|$)/.test(rawTxt) && /(?:^|\s)高(?:\s|$)/.test(rawTxt))
      );
      let candEls = Array.from(p.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="option"], button')).filter((item) => {
        const ownerMenu = item.closest('[role="menu"], [role="listbox"]');
        return !ownerMenu || ownerMenu === p;
      });
      if (candEls.length < 2) {
        candEls = Array.from(p.querySelectorAll('div, li')).filter((d) => {
          if (d.children.length > 4) return false;
          const t = cleanBadgeNoise(getSpacedText(d).replace(/[✓✔ⓘ>›]/g, ''));
          if (!t || t.length > (isOrch ? 80 : 48) || /^Thinking\s*effort$|^思考强度$/i.test(t)) return false;
          const dr = d.getBoundingClientRect();
          return dr.height >= 18 && dr.height <= 64 && (EFFORT_WORD_RX.test(t) || (!effortOnly && MODEL_NAME_RX.test(t)));
        });
      }

      const opts = [];
      const seen = new Set();
      for (let j = 0; j < candEls.length; j += 1) {
        const el = candEls[j];
        const attrBase = cleanBadgeNoise(el.getAttribute('data-model-base') || '');
        const parts = collectLeafTexts(el)
          .filter((pt) => !/^[✓✔>›ⓘ•·]$/.test(pt))
          .map((pt) => cleanBadgeNoise(pt))
          .filter((pt) => pt && !BADGE_TOKEN_RX.test(pt));
        const lbl = cleanBadgeNoise(parts.join(' '));
        if (!lbl || lbl.length > (isOrch ? 80 : 48) || /^Thinking\s*effort$|^思考强度$/i.test(lbl)) continue;
        const isEff = EFFORT_WORD_RX.test(lbl);
        const isMod = Boolean(attrBase) || MODEL_NAME_RX.test(lbl);
        if (effortOnly) { if (!isEff) continue; }
        else if (isOrch) { if (!isMod) continue; }
        else if (!isEff && !isMod) continue;
        const k = lbl.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        const sp = isOrch
          ? (attrBase ? { base: attrBase, effort: splitModelAndEffort(lbl).effort } : splitModelAndEffort(lbl))
          : { base: lbl, effort: '' };
        const normLabel = isOrch && sp.effort ? `${sp.base} ${sp.effort}` : lbl;
        const hasNestedSub = isOrch && (el.getAttribute('aria-haspopup') === 'menu' || Boolean(el.querySelector('svg.lucide-chevron-right')) || Boolean(sp.effort));
        opts.push({ label: normLabel, base: sp.base, effort: sp.effort, hasNestedSub, short: shortEffortLabel(normLabel), el, isEffort: isOrch ? false : isEff });
      }
      if (effortOnly) {
        if (opts.length >= 2 && opts.every((o) => o.isEffort)) { markStealth(p); return { root: p, opts: sortEffortOptions(opts), isEffort: true }; }
      } else if (isOrch) {
        if (opts.length >= 2 && opts.every((o) => MODEL_NAME_RX.test(o.base || o.label))) {
          markStealth(p);
          return { root: p, opts, isEffort: false };
        }
      } else if (opts.length >= 2 && (looksEffort || opts.every((o) => o.isEffort || MODEL_NAME_RX.test(o.label)))) {
        const allEff = opts.every((o) => o.isEffort) || looksEffort;
        markStealth(p);
        return { root: p, opts: allEff ? sortEffortOptions(opts) : opts, isEffort: allEff };
      }
    }
    return null;
  }

  function waitForDomMatch(finder, timeoutMs, retryStepFn) {
    return new Promise((resolve) => {
      const first = finder();
      if (first) { resolve(first); return; }
      const signal = lifetime?.signal;
      const cancel = () => finish(null);
      let done = false;
      let obs = null;
      let timer = 0;
      let retryTimer = 0;
      let step = 0;
      const finish = (val) => {
        if (done) return;
        done = true;
        if (obs) try { obs.disconnect(); } catch {}
        if (timer) window.clearTimeout(timer);
        if (retryTimer) window.clearInterval(retryTimer);
        signal?.removeEventListener('abort', cancel);
        resolve(val || null);
      };
      obs = new MutationObserver((mutations) => {
        let relevant = false;
        for (let i = 0; i < mutations.length; i += 1) {
          const t = mutations[i].target;
          if (!t || !isOwnPluginElement(t)) {
            relevant = true;
            break;
          }
        }
        if (!relevant) return;
        const hit = finder();
        if (hit) finish(hit);
      });
      obs.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-open', 'data-closed', 'data-ending-style', 'data-state'],
      });
      if (retryStepFn) {
        retryTimer = window.setInterval(() => {
          step += 1;
          const hit = finder();
          if (hit) { finish(hit); return; }
          retryStepFn(step);
        }, 36);
      }
      timer = window.setTimeout(() => finish(finder()), timeoutMs);
      signal?.addEventListener('abort', cancel, { once: true });
    });
  }

  function dispatchInternalEscape() {
    state.internalEscape = true;
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true }));
    } catch {} finally { state.internalEscape = false; }
  }

  async function dismissNativeMenuAndWait() {
    state.lastSubTrigger = null;
    const root = findNativeModelRoot();
    if (!root) return;
    dispatchInternalEscape();
    await waitMs(70);
  }

  function captureNativeMenu(root, text = '') {
    try {
      const parsed = root && parseNativeModelMenu(root, text);
      if (parsed?.items.length) {
        markStealth(root);
        return parsed;
      }
    } catch {
      // Host markup can change while the menu is being read.
    }
    clearAllStealth();
    return null;
  }

  async function ensureStealthNativeMenuOpen() {
    if (!mounted) return null;
    const signal = lifetime?.signal;
    let root = findNativeModelRoot();
    if (root && root.isConnected && !isMenuClosingOrDetached(root)) {
      if (!captureNativeMenu(root)) return null;
      state.nativeRoot = root;
      return root;
    }
    state.lastSubTrigger = null;
    const trig = findModelTriggerInComposer();
    if (!trig) return null;
    setCapturing(true);
    state.syntheticTriggerClick = true;
    try { dispatchRadixClick(trig); } finally { state.syntheticTriggerClick = false; }
    root = await waitForDomMatch(() => findNativeModelRoot(), 1400);
    if (signal?.aborted) return null;
    if (!state.busySwitching && !state.probingModel) setCapturing(false);
    if (!captureNativeMenu(root)) return null;
    state.nativeRoot = root;
    return root;
  }

  async function hoverElementForSubmenu(rowEl, excludeRoots, mode) {
    const seq = state.userActionSeq;
    if (!rowEl || !rowEl.isConnected || state.sliderDragging) return null;
    const trigEl =
      rowEl.closest('[role="menuitem"][aria-haspopup="menu"]') ||
      rowEl.closest('[aria-haspopup="menu"]') ||
      rowEl.closest('[role="menuitem"]') ||
      rowEl.querySelector('[aria-haspopup="menu"]') ||
      rowEl;

    const isNested3 = Array.isArray(excludeRoots) && excludeRoots.length >= 2;
    if (isNested3) {
      if (!(await waitMs(18))) return null;
      if (seq !== state.userActionSeq || state.sliderDragging || !document.contains(trigEl)) return null;
    }

    // Exclude any pre-existing submenu left open by a DIFFERENT row so we never click a stale submenu
    const baseExcludes = Array.isArray(excludeRoots) ? excludeRoots.filter(Boolean) : excludeRoots ? [excludeRoots] : [];
    const alreadyOwned =
      state.lastSubTrigger === trigEl ||
      trigEl.getAttribute('aria-expanded') === 'true' ||
      trigEl.hasAttribute('data-popup-open') ||
      trigEl.hasAttribute('data-open');
    const staleExcludes = [];
    if (!alreadyOwned) {
      document
        .querySelectorAll('[role="menu"], [data-radix-menu-content], [role="listbox"], [data-radix-popper-content-wrapper]')
        .forEach((el) => {
          if (!el || isOwnPluginElement(el) || isMainAppShell(el)) return;
          if (baseExcludes.some((ex) => el === ex || el.contains(ex))) return;
          staleExcludes.push(el);
        });
    }
    const effectiveExcludes = staleExcludes.length ? baseExcludes.concat(staleExcludes) : baseExcludes;

    const r = trigEl.getBoundingClientRect();
    const cx = Math.round(r.left + Math.max(12, r.width * 0.65));
    const cy = Math.round(r.top + Math.max(8, r.height * 0.5));
    setCapturing(true);
    const pOpts = { bubbles: true, cancelable: true, pointerType: 'mouse', isPrimary: true, clientX: cx, clientY: cy };
    const mOpts = { bubbles: true, cancelable: true, clientX: cx, clientY: cy };
    const fireHover = (dx) => {
      if (state.sliderDragging || seq !== state.userActionSeq) return;
      trigEl.dispatchEvent(new PointerEvent('pointerover', { ...pOpts, clientX: cx + dx }));
      trigEl.dispatchEvent(new PointerEvent('pointerenter', { ...pOpts, bubbles: false, clientX: cx + dx }));
      trigEl.dispatchEvent(new PointerEvent('pointermove', { ...pOpts, clientX: cx + dx }));
      trigEl.dispatchEvent(new MouseEvent('mouseover', { ...mOpts, clientX: cx + dx }));
      trigEl.dispatchEvent(new MouseEvent('mousemove', { ...mOpts, clientX: cx + dx }));
    };
    let prevActiveEl;
    const restoreFocus = () => {
      if (state.sliderDragging || !prevActiveEl?.isConnected) return;
      const active = document.activeElement;
      if (active === trigEl || active?.closest?.('.hu-native-model-stealth')) {
        try { prevActiveEl.focus({ preventScroll: true }); } catch {}
      }
    };
    const fireRight = () => {
      if (state.sliderDragging || seq !== state.userActionSeq) return;
      prevActiveEl = document.activeElement;
      try { trigEl.focus({ preventScroll: true }); } catch {}
      trigEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, which: 39, bubbles: true, cancelable: true }));
      restoreFocus();
    };

    fireHover(0);
    const cancelled = {};
    const sub = await waitForDomMatch(
      () => {
        if (seq !== state.userActionSeq || !document.contains(trigEl)) return cancelled;
        return state.sliderDragging ? null : findVisibleSubmenuOptions(effectiveExcludes, mode);
      },
      850,
      (step) => {
        if (!document.contains(trigEl)) return;
        if (step === 1 || step === 3 || step === 7) fireHover(step + 1);
        if (step === 2 || step === 5 || step === 8) fireRight();
      },
    );
    if (sub === cancelled || seq !== state.userActionSeq) return null;
    restoreFocus();
    state.lastSubTrigger = sub ? trigEl : null;
    if (!state.busySwitching && !state.probingModel) setCapturing(false);
    return sub;
  }

  async function openSubmenuForModel(mainRoot, modelBaseName) {
    const parsed = captureNativeMenu(mainRoot);
    const row = parsed?.items.find((x) => x.baseName.toLowerCase() === modelBaseName.toLowerCase());
    if (!row || !row.el) return null;
    const isOrch = row.family === 'orch' || /^Orchestrator\b/i.test(modelBaseName);
    return hoverElementForSubmenu(row.el, [mainRoot], isOrch ? 'orch' : 'effort');
  }

  async function probeModelOptionsLive(modelBaseName, forceUserRequest) {
    if (!mounted || state.sliderDragging || !modelBaseName || state.busySwitching || state.probingModel === modelBaseName) return;
    if (state.captureObs && !forceUserRequest) return;
    const item = state.items.find((x) => x.baseName.toLowerCase() === modelBaseName.toLowerCase());
    if (!item || !item.hasSubmenu) return;
    const isOrchModelProbe = /^Orchestrator\b/i.test(modelBaseName);
    const needsOrchRefresh = isOrchModelProbe && !state.orchRefreshedOnce;
    if (state.effortCache[modelBaseName] && state.effortCache[modelBaseName].length >= 2 && !needsOrchRefresh) return;
    const seqAtStart = state.userActionSeq;
    if (forceUserRequest && state.captureObs) {
      // Wait briefly for in-flight native menu mount, then stop capture watch so we can probe cleanly
      await waitForDomMatch(() => findNativeModelRoot(), 260);
      if (state.sliderDragging || state.userActionSeq !== seqAtStart) return;
      stopCaptureWatch();
    }
    state.probingModel = modelBaseName;
    try {
      const mainRoot = await ensureStealthNativeMenuOpen();
      if (state.sliderDragging || !mainRoot || state.userActionSeq !== seqAtStart || state.busySwitching) return;
      const sub = await openSubmenuForModel(mainRoot, modelBaseName);
      if (!sub || sub.opts.length < 2 || state.userActionSeq !== seqAtStart) return;
      const prevCached = state.effortCache[modelBaseName];
      const nextOpts = sortEffortOptions(
        sub.opts.map((o) => ({
          label: o.label,
          base: o.base || o.label,
          effort: o.effort || '',
          hasNestedSub: Boolean(o.hasNestedSub),
          short: o.short,
          isEffort: o.isEffort,
        })),
      );
      state.effortCache[modelBaseName] = nextOpts;
      if (isOrchModelProbe) state.orchRefreshedOnce = true;
      saveEffortCache(state.effortCache);
      if (state.open && !state.sliderDragging) {
        const pop = document.getElementById(POP_ID);
        if (pop) {
          if (!item.effortLabel && !isOrchModelProbe) syncModelRowsInPlace(pop);
          const isOrchModel = /^Orchestrator\b/i.test(modelBaseName);
          const isFocused = (state.focusedName || '').toLowerCase() === modelBaseName.toLowerCase();
          const defaultSame =
            !isOrchModel &&
            !prevCached &&
            nextOpts.length === DEFAULT_EFFORT_TIERS.length &&
            nextOpts.every((o, i) => o.label.toLowerCase() === DEFAULT_EFFORT_TIERS[i].label.toLowerCase());
          if (isFocused && (isOrchModel || !defaultSame)) {
            renderEffortPane(pop);
            positionModelPicker();
          }
        }
      }
    } finally {
      if (state.probingModel === modelBaseName) state.probingModel = '';
      if (!state.busySwitching && !state.captureObs) setCapturing(false);
    }
  }

  async function probeOrchSubEffortLive(orchName, subBase) {
    const cacheKey = `${orchName}::${subBase}`;
    if (!mounted || state.sliderDragging || !subBase || state.busySwitching || state.captureObs || state.probingModel === cacheKey) return;
    if (state.effortCache[cacheKey] && state.effortCache[cacheKey].length >= 2) return;
    const seqAtStart = state.userActionSeq;
    state.probingModel = cacheKey;
    try {
      const mainRoot = await ensureStealthNativeMenuOpen();
      if (state.sliderDragging || !mainRoot || state.userActionSeq !== seqAtStart || state.busySwitching) return;
      const sub2 = await openSubmenuForModel(mainRoot, orchName);
      if (state.sliderDragging || !sub2 || state.userActionSeq !== seqAtStart) return;
      const row2 = sub2.opts.find(
        (o) => (o.base || o.label).toLowerCase() === subBase.toLowerCase() || o.label.toLowerCase() === subBase.toLowerCase(),
      );
      if (!row2 || !row2.el) return;
      const sub3 = await hoverElementForSubmenu(row2.el, [mainRoot, sub2.root], 'effort');
      if (sub3 && sub3.opts.length >= 2 && state.userActionSeq === seqAtStart) {
        state.effortCache[cacheKey] = sortEffortOptions(
          sub3.opts.map((o) => ({ label: o.label, short: o.short, isEffort: true })),
        );
        saveEffortCache(state.effortCache);
        if (state.open && !state.sliderDragging) {
          const pop = document.getElementById(POP_ID);
          if (pop) {
            if ((state.focusedName || '').toLowerCase() === orchName.toLowerCase()) {
              renderEffortPane(pop);
              positionModelPicker();
            }
          }
        }
      }
    } finally {
      if (state.probingModel === cacheKey) state.probingModel = '';
      if (!state.busySwitching && !state.captureObs) setCapturing(false);
    }
  }

  function applyOptimisticSelection(modelBaseName, nextEffortOrSub, isOrchSub, forceSync = false) {
    const selected = state.items.find(it => it.isSelected);
    const unchanged = selected?.baseName.toLowerCase() === modelBaseName.toLowerCase() &&
      (!nextEffortOrSub || (isOrchSub ? selected.subLabel : selected.effortLabel) === nextEffortOrSub);
    if (unchanged && !forceSync) return;
    let found = false;
    for (let i = 0; i < state.items.length; i += 1) {
      const it = state.items[i];
      const match = it.baseName.toLowerCase() === modelBaseName.toLowerCase();
      it.isSelected = match;
      if (match) {
        found = true;
        if (nextEffortOrSub) {
          if (isOrchSub || it.family === 'orch') it.subLabel = nextEffortOrSub;
          else it.effortLabel = nextEffortOrSub;
        }
      }
    }
    if (found) {
      state.catalogCache = { items: state.items.map((x) => ({ ...x, el: null })), hasUsage: state.hasUsage };
      saveCatalogCache(state.items, state.hasUsage);
      const pop = document.getElementById(POP_ID);
      if (pop && state.open) syncModelRowsInPlace(pop);
    }
    enhanceModelTriggerButton(isOrchSub ? splitModelAndEffort(nextEffortOrSub || '').effort : nextEffortOrSub);
  }

  async function executeSwitchAction(action) {
    if (!mounted || !action || action.actionSeq !== state.userActionSeq) return;
    const signal = lifetime?.signal;
    setCapturing(true);
    try {
      const mainRoot = await ensureStealthNativeMenuOpen();
      if (signal?.aborted || action.actionSeq !== state.userActionSeq) return;
      if (!mainRoot) return;
      if (action.type === 'usage') {
        const parsed = captureNativeMenu(mainRoot);
        if (parsed?.usageEl) {
          closeModelPicker(false);
          dispatchRadixClick(parsed.usageEl);
        }
        return;
      }
      if (action.type === 'model') {
        const parsed = captureNativeMenu(mainRoot);
        const live = parsed?.items.find((x) => x.baseName.toLowerCase() === action.modelBaseName.toLowerCase());
        if (live && live.el) {
          dispatchRadixClick(live.el);
          applyOptimisticSelection(live.baseName, live.effortLabel || '', false);
          scheduleTriggerRefresh(50);
          if (state.pendingSwitch) await waitMs(40);
        }
        return;
      }
      if (action.type === 'sub2') {
        let activeRoot = mainRoot;
        let sub = await openSubmenuForModel(activeRoot, action.modelBaseName);
        if (signal?.aborted || action.actionSeq !== state.userActionSeq) return;
        if (!sub) {
          await dismissNativeMenuAndWait();
          if (signal?.aborted || action.actionSeq !== state.userActionSeq) return;
          activeRoot = await ensureStealthNativeMenuOpen();
          if (signal?.aborted || action.actionSeq !== state.userActionSeq) return;
          if (activeRoot) sub = await openSubmenuForModel(activeRoot, action.modelBaseName);
          if (signal?.aborted || action.actionSeq !== state.userActionSeq) return;
        }
        if (sub) {
          state.effortCache[action.modelBaseName] = sortEffortOptions(
            sub.opts.map((o) => ({
              label: o.label,
              base: o.base || o.label,
              effort: o.effort || '',
              hasNestedSub: Boolean(o.hasNestedSub),
              short: o.short,
              isEffort: o.isEffort,
            })),
          );
          saveEffortCache(state.effortCache);
          const targetLower = action.targetLabel.toLowerCase();
          const targetNorm = normEffortKey(action.targetLabel);
          const match = sub.opts.find(
            (o) =>
              o.label.toLowerCase() === targetLower ||
              (sub.isEffort && normEffortKey(o.label) === targetNorm) ||
              (o.base && o.base.toLowerCase() === targetLower),
          );
          if (match && match.el) {
            dispatchRadixClick(match.el);
            state.lastSubTrigger = null;
            const isOrch = /^Orchestrator\b/i.test(action.modelBaseName);
            if (!isOrch && EFFORT_WORD_RX.test(match.label) && getRememberedEffort(action.modelBaseName) !== displayEffortWord(match.label)) {
              rememberModelEffort(action.modelBaseName, match.label);
            }
            applyOptimisticSelection(action.modelBaseName, match.label, isOrch);
            scheduleTriggerRefresh(70);
            if (state.pendingSwitch) await waitMs(90);
            return;
          }
        }
        return;
      }
      if (action.type === 'orch3') {
        let activeRoot = mainRoot;
        let sub2 = await openSubmenuForModel(activeRoot, action.orchName);
        if (signal?.aborted || action.actionSeq !== state.userActionSeq) return;
        if (!sub2) {
          await dismissNativeMenuAndWait();
          if (signal?.aborted || action.actionSeq !== state.userActionSeq) return;
          activeRoot = await ensureStealthNativeMenuOpen();
          if (signal?.aborted || action.actionSeq !== state.userActionSeq) return;
          if (activeRoot) sub2 = await openSubmenuForModel(activeRoot, action.orchName);
          if (signal?.aborted || action.actionSeq !== state.userActionSeq) return;
        }
        if (!sub2) return;
        const row2 = sub2.opts.find(
          (o) => (o.base || o.label).toLowerCase() === action.subBase.toLowerCase() || o.label.toLowerCase() === action.subBase.toLowerCase(),
        );
        if (!row2 || !row2.el) return;
        const sub3 = await hoverElementForSubmenu(row2.el, [activeRoot, sub2.root], 'effort');
        if (signal?.aborted || action.actionSeq !== state.userActionSeq) return;
        if (sub3 && sub3.opts.length > 0) {
          const cacheKey = `${action.orchName}::${action.subBase}`;
          state.effortCache[cacheKey] = sortEffortOptions(
            sub3.opts.map((o) => ({ label: o.label, short: o.short, isEffort: true })),
          );
          saveEffortCache(state.effortCache);
          const wantNorm = normEffortKey(action.targetEffort || '');
          const match3 = action.targetEffort
            ? wantNorm && sub3.opts.find(o => normEffortKey(o.label) === wantNorm)
            : sub3.opts[Math.floor(sub3.opts.length / 2)];
          if (match3 && match3.el) {
            dispatchRadixClick(match3.el);
            state.lastSubTrigger = null;
            if (getRememberedEffort(cacheKey) !== displayEffortWord(match3.label)) rememberModelEffort(cacheKey, match3.label);
            applyOptimisticSelection(action.orchName, `${action.subBase} ${match3.label}`, true);
            scheduleTriggerRefresh(70);
            if (state.pendingSwitch) await waitMs(90);
            return;
          }
        }
      }
    } finally {
      if (!state.pendingSwitch) setCapturing(false);
    }
  }

  // ---------- Native-truth verification: the composer trigger is the source of truth ----------
  function normEffortKey(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^(?:关闭|關閉|无|無)$/.test(s)) return 'off';
    if (/^(?:极低|極低|最低)$/.test(s)) return 'minimal';
    if (/^低$/.test(s)) return 'low';
    if (/^(?:中|中等)$/.test(s)) return 'medium';
    if (/^高$/.test(s)) return 'high';
    if (/^(?:超高|极高|極高|特高|额外高?|額外高?)$/.test(s)) return 'xhigh';
    if (/^(?:最大|极限|極限)$/.test(s)) return 'max';
    const k = s.toLowerCase().replace(/[^a-z]/g, '');
    if (k === 'xhigh' || k === 'extra' || k === 'extrahigh' || k === 'exhigh') return 'xhigh';
    if (k === 'ultra') return 'max';
    if (k === 'med' || k === 'mid') return 'medium';
    if (k === 'min') return 'minimal';
    if (k === 'none') return 'off';
    return k;
  }

  function readTriggerState() {
    const trig = findModelTriggerInComposer();
    if (!trig) return null;
    const txt = cleanBadgeNoise(getSpacedText(trig) || trig.textContent || '');
    if (!txt) return null;
    if (/^Orchestrator\b/i.test(txt)) {
      let rest = cleanBadgeNoise(txt.replace(/^Orchestrator(?:\s*[·•\-:]\s*|\s+)/i, ''));
      if (rest.startsWith('(') && rest.endsWith(')')) rest = rest.slice(1, -1).trim();
      const sp = splitModelAndEffort(rest);
      return { model: 'Orchestrator', sub: sp.base, effort: sp.effort };
    }
    const sp = splitModelAndEffort(txt);
    return { model: sp.base, sub: '', effort: sp.effort };
  }

  function setIntent(model, sub, effort) {
    state.intent = { model: String(model || ''), sub: String(sub || ''), effort: String(effort || '') };
  }

  function intentSatisfied(intent, cur) {
    if (!intent || !cur || !cur.model) return false;
    if (intent.model.toLowerCase() !== cur.model.toLowerCase()) return false;
    if (intent.sub && cur.sub && intent.sub.toLowerCase() !== String(cur.sub).toLowerCase()) return false;
    if (intent.effort && cur.effort && normEffortKey(intent.effort) !== normEffortKey(cur.effort)) return false;
    if (intent.effort && !cur.effort) return false;
    return true;
  }

  async function waitForIntent(intent) {
    const delays = [45, 75, 110, 150];
    for (let i = 0; i < delays.length; i += 1) {
      if (!(await waitMs(delays[i]))) return false;
      if (intent.actionSeq !== state.userActionSeq || state.intent !== intent || state.busySwitching || state.pendingSwitch) return false;
      if (intentSatisfied(intent, readTriggerState())) return true;
    }
    return false;
  }

  // Adopt whatever the native selector really ended up with; never overwrite saved memory on a failed switch
  function settleIntentFromTruth(intent, matched) {
    if (state.intent === intent) state.intent = null;
    if (!matched) state.passiveSuppressUntil = Date.now() + 1500;
    const cur = readTriggerState();
    if (!cur || !cur.model) return;
    const key = cur.sub ? `${cur.model}::${cur.sub}` : cur.model;
    const shouldSave = matched && cur.effort && getRememberedEffort(key) !== displayEffortWord(cur.effort);
    if (cur.sub && cur.effort) {
      if (shouldSave) rememberModelEffort(`${cur.model}::${cur.sub}`, cur.effort);
      applyOptimisticSelection(cur.model, `${cur.sub} ${cur.effort}`, true);
    } else if (cur.effort) {
      if (shouldSave) rememberModelEffort(cur.model, cur.effort);
      applyOptimisticSelection(cur.model, cur.effort, false);
    } else if (cur.model.toLowerCase() === 'orchestrator') {
      if (cur.sub) applyOptimisticSelection(cur.model, cur.sub, true);
      else enhanceModelTriggerButton();
    } else {
      applyOptimisticSelection(cur.model, '', false);
    }
    if (!matched && state.open && !state.sliderDragging) renderAll();
  }

  async function reconcileIntent() {
    const intent = state.intent;
    if (!intent || state.reconciling || !mounted) return;
    if (await waitForIntent(intent)) {
      if (state.intent !== intent || intent.actionSeq !== state.userActionSeq) return;
      settleIntentFromTruth(intent, true);
      return;
    }
    if (intent.actionSeq !== state.userActionSeq || state.intent !== intent || state.busySwitching || state.pendingSwitch) return;

    // Native did not land on the requested state: dismiss stale menu and retry directly on the target path (never click top-level Medium first)
    state.reconciling = true;
    try {
      await dismissNativeMenuAndWait();
      if (!mounted || intent.actionSeq !== state.userActionSeq || state.intent !== intent) return;
      if (intent.sub) {
        await runOrQueueSwitch({
          type: 'orch3',
          orchName: intent.model,
          subBase: intent.sub,
          targetEffort: intent.effort || fallbackEffort(intent.sub),
        });
      } else if (intent.effort) {
        await runOrQueueSwitch({ type: 'sub2', modelBaseName: intent.model, targetLabel: intent.effort });
      } else {
        await runOrQueueSwitch({ type: 'model', modelBaseName: intent.model });
      }
    } finally {
      state.reconciling = false;
      if (state.intent && state.intent !== intent && !state.busySwitching) void reconcileIntent();
    }
    if (state.intent !== intent) return;
    const matched = await waitForIntent(intent);
    if (intent.actionSeq !== state.userActionSeq || state.intent !== intent || state.busySwitching || state.pendingSwitch) return;
    settleIntentFromTruth(intent, matched);
  }

  async function runOrQueueSwitch(action) {
    action.actionSeq = ++state.userActionSeq;
    if (state.intent) state.intent.actionSeq = action.actionSeq;
    state.userInteractedSinceOpen = true;
    if (state.busySwitching) {
      state.pendingSwitch = action;
      return;
    }
    state.busySwitching = true;
    try {
      let cur = action;
      while (cur) {
        await executeSwitchAction(cur);
        cur = state.pendingSwitch;
        state.pendingSwitch = null;
      }
    } finally {
      state.busySwitching = false;
      setCapturing(false);
      if (!state.open && mounted) {
        if (findNativeModelRoot()) dispatchInternalEscape();
        clearAllStealth();
      }
    }
    void reconcileIntent();
  }

  function resolveActiveContext() {
    const focused =
      state.items.find((x) => x.baseName.toLowerCase() === (state.focusedName || '').toLowerCase()) ||
      state.items.find((x) => x.isSelected) ||
      state.items[0] ||
      null;

    if (!focused) {
      const trig = findModelTriggerInComposer();
      const sp = splitModelAndEffort(trig ? trig.textContent : '');
      return {
        item: null,
        displayModel: sp.base || '选择模型',
        isOrch: /^Orchestrator\b/i.test(sp.base || ''),
        subBase: '',
        hasEffort: Boolean(sp.effort),
        tiers: sp.effort ? DEFAULT_EFFORT_TIERS : [],
        currentEffort: sp.effort || '',
        needsProbe: false,
      };
    }

    if (focused.family === 'orch') {
      const orchCached = state.effortCache[focused.baseName];
      const curParsed = splitModelAndEffort(focused.subLabel || '');
      const curSubBase = (
        state.orchSubBase ||
        curParsed.base ||
        (orchCached && orchCached[0] ? splitModelAndEffort(orchCached[0].label).base : '')
      ).trim();
      let curSubEff = curParsed.effort || '';
      if ((!curSubEff || curSubBase.toLowerCase() !== curParsed.base.toLowerCase()) && orchCached) {
        const hit = orchCached.find((o) => splitModelAndEffort(o.label).base.toLowerCase() === curSubBase.toLowerCase());
        curSubEff = (hit && splitModelAndEffort(hit.label).effort) || '';
      }
      const sub3Key = curSubBase ? `${focused.baseName}::${curSubBase}` : '';
      const sub3Mem = sub3Key ? getRememberedEffort(sub3Key) : '';
      const sub3Cached = (sub3Key && state.effortCache[sub3Key]) || (curSubBase && state.effortCache[curSubBase]) || null;
      return {
        item: focused,
        displayModel: curSubBase ? `Orchestrator · ${curSubBase}` : focused.baseName,
        isOrch: true,
        subBase: curSubBase,
        hasEffort: Boolean(curSubBase),
        tiers: sub3Cached && sub3Cached.length >= 2 ? sub3Cached : DEFAULT_EFFORT_TIERS,
        currentEffort: curSubEff || sub3Mem || fallbackEffort(curSubBase),
        needsProbe: !orchCached || orchCached.length < 2 || !state.orchRefreshedOnce || Boolean(curSubBase && !sub3Cached),
      };
    }

    const cached = state.effortCache[focused.baseName];
    const remembered = getRememberedEffort(focused.baseName);
    const hasEffort = Boolean(focused.hasSubmenu || focused.effortLabel || remembered || (cached && cached.length >= 2));
    return {
      item: focused,
      displayModel: focused.baseName,
      isOrch: false,
      subBase: '',
      hasEffort,
      tiers: hasEffort ? (cached && cached.length >= 2 ? cached : DEFAULT_EFFORT_TIERS) : [],
      currentEffort: focused.effortLabel || remembered || fallbackEffort(focused.baseName),
      needsProbe: Boolean(focused.hasSubmenu && (!cached || cached.length < 2)),
    };
  }

  function commitEffortChoice(ctx, targetLabel) {
    if (!ctx || !ctx.item || !targetLabel) return;
    ctx.currentEffort = targetLabel;
    if (ctx.isOrch && ctx.subBase) {
      state.orchSubBase = ctx.subBase;
      rememberModelEffort(`${ctx.item.baseName}::${ctx.subBase}`, targetLabel);
      setIntent(ctx.item.baseName, ctx.subBase, targetLabel);
      applyOptimisticSelection(ctx.item.baseName, `${ctx.subBase} ${targetLabel}`, true);
      const badge = document.getElementById(POP_ID)?.querySelector('.hu-mp-sub-pill.sel .hu-mp-cnt');
      if (badge) {
        badge.hidden = false;
        badge.textContent = displayEffortWord(targetLabel);
      }
      void runOrQueueSwitch({ type: 'orch3', orchName: ctx.item.baseName, subBase: ctx.subBase, targetEffort: targetLabel });
      return;
    }
    rememberModelEffort(ctx.item.baseName, targetLabel);
    setIntent(ctx.item.baseName, '', targetLabel);
    applyOptimisticSelection(ctx.item.baseName, targetLabel, false);
    void runOrQueueSwitch({ type: 'sub2', modelBaseName: ctx.item.baseName, targetLabel });
  }

  function chooseModelFromList(item) {
    if (!item) return;
    playTactileTick('select');
    detachActiveDrag(false);
    state.userInteractedSinceOpen = true;
    state.focusedName = item.baseName;
    if (item.family === 'orch') {
      state.userActionSeq++;
      state.intent = null;
      clearPeakWarning();
      state.seenSliderIdx = null;
      const pop = ensurePickerPop();
      syncModelRowsInPlace(pop);
      renderEffortPane(pop);
      if (!state.effortCache[item.baseName] || state.effortCache[item.baseName].length < 2) {
        void probeModelOptionsLive(item.baseName, true);
      }
      return;
    }
    clearPeakWarning();
    state.seenSliderIdx = null;

    const remembered = getRememberedEffort(item.baseName);
    const desiredEffort = remembered || item.effortLabel || '';
    const hasTiers = Boolean(item.hasSubmenu || desiredEffort || (state.effortCache[item.baseName] && state.effortCache[item.baseName].length >= 2));

    setIntent(item.baseName, '', hasTiers && remembered ? remembered : '');
    applyOptimisticSelection(item.baseName, desiredEffort, false, true);
    const pop = ensurePickerPop();
    renderEffortPane(pop);

    const action =
      hasTiers && remembered
        ? { type: 'sub2', modelBaseName: item.baseName, targetLabel: remembered }
        : { type: 'model', modelBaseName: item.baseName };

    void runOrQueueSwitch(action).then(() => {
      if (action.actionSeq !== state.userActionSeq) return;
      if (
        item.hasSubmenu &&
        (!state.effortCache[item.baseName] || state.effortCache[item.baseName].length < 2) &&
        state.open &&
        state.focusedName.toLowerCase() === item.baseName.toLowerCase()
      ) {
        void probeModelOptionsLive(item.baseName);
      }
    });
  }

  function chooseOrchSubModel(orchItem, rawLabel, subBase) {
    if (!orchItem || !subBase) return;
    playTactileTick('select');
    state.userInteractedSinceOpen = true;
    detachActiveDrag(false);
    state.focusedName = orchItem.baseName;
    state.orchSubBase = subBase;
    clearPeakWarning();
    state.seenSliderIdx = null;

    const sp = splitModelAndEffort(rawLabel);
    const cacheKey = `${orchItem.baseName}::${subBase}`;
    const remembered = getRememberedEffort(cacheKey);
    const targetEffort = remembered || sp.effort || fallbackEffort(subBase);
    const optimisticLabel = `${subBase} ${targetEffort}`;
    setIntent(orchItem.baseName, subBase, targetEffort);
    applyOptimisticSelection(orchItem.baseName, optimisticLabel, true, true);
    const pop = ensurePickerPop();
    renderEffortPane(pop);

    // Orchestrator level-2 sub-model rows are submenu triggers in Base UI; always drill into level-3 leaf effort item
    const action = {
      type: 'orch3',
      orchName: orchItem.baseName,
      subBase,
      targetEffort,
    };

    void runOrQueueSwitch(action).then(() => {
      if (action.actionSeq !== state.userActionSeq) return;
      if (!state.effortCache[cacheKey] && state.open) {
        void probeOrchSubEffortLive(orchItem.baseName, subBase);
      }
    });
  }

  // ---------- Peak Warning & Arrival Bloom ----------
  function clearPeakWarning() {
    if (warningTimer) {
      window.clearTimeout(warningTimer);
      warningTimer = 0;
    }
    state.warningActive = false;
    const pop = document.getElementById(POP_ID);
    if (pop) pop.classList.remove('hu-mp-message');
  }

  function triggerPeakWarning() {
    if (warningTimer) window.clearTimeout(warningTimer);
    state.warningActive = true;
    const pop = document.getElementById(POP_ID);
    if (pop) {
      if (pop.classList.contains('hu-mp-message')) {
        restartAnimations(pop.querySelector('.hu-mp-warn-stack'));
        restartAnimations(pop.querySelector('.hu-mp-warn-text'));
      }
      pop.classList.add('hu-mp-message');
    }
    warningTimer = window.setTimeout(() => {
      warningTimer = 0;
      state.warningActive = false;
      const cur = document.getElementById(POP_ID);
      if (cur) cur.classList.remove('hu-mp-message');
    }, WARN_HOLD_MS);
  }

  function restartAnimations(el) {
    el?.getAnimations?.().forEach(animation => {
      animation.currentTime = 0;
      animation.play();
    });
  }

  function fireArrivalBloom(railEl) {
    const bloom = railEl.querySelector('.hu-mp-bloom');
    state.bloomSeq += 1;
    if (bloomCleanTimer) {
      window.clearTimeout(bloomCleanTimer);
      bloom.querySelectorAll('.hu-mp-halo, .hu-mp-bp').forEach(restartAnimations);
    }
    bloom.hidden = false;
    bloomCleanTimer = window.setTimeout(() => {
      bloomCleanTimer = 0;
      bloom.hidden = true;
    }, 960);
  }

  // ---------- Document-owned Slider Drag Cleanup ----------
  function detachActiveDrag(commit, clientX) {
    if (!activeDrag) return;
    const drag = activeDrag;
    activeDrag = null;
    state.sliderDragging = false;
    document.removeEventListener('pointermove', drag.onMove, true);
    document.removeEventListener('pointerup', drag.onUp, true);
    document.removeEventListener('pointercancel', drag.onCancel, true);
    window.removeEventListener('blur', drag.onBlur);
    if (drag.rafId) window.cancelAnimationFrame(drag.rafId);
    if (drag.rail) drag.rail.classList.remove('dragging');
    if (drag.pointerId != null && drag.rail) {
      try { drag.rail.releasePointerCapture(drag.pointerId); } catch {}
    }
    if (commit) drag.onFinish(clientX);
    else drag.onRollback();
  }

  // ---------- Popover Positioning (Single-Screen Unified Layout) ----------
  function positionModelPicker(anchorBtn) {
    const pop = document.getElementById(POP_ID);
    if (!pop) return;
    const btn = anchorBtn || findModelTriggerInComposer() || boundTriggerBtn;
    if (!btn || !btn.isConnected) return;
    const r = btn.getBoundingClientRect();
    const width = Math.min(316, window.innerWidth - 24);
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    // Use the design cap, never measure the panel during pointer updates.
    const pos = computeFloatingPosition(r, { width, height: 540 }, viewport, { padding: 12 });
    const up = pos.placement === 'top-start';
    const edge = up ? r.top - 8 : (r.bottom ?? r.top + r.height) + 8;
    const room = up ? edge : viewport.height - edge;
    const maxH = Math.max(0, Math.min(540, pos.maxHeight, room - 12));
    pop.style.setProperty('--hu-mp-left', Math.round(pos.left) + 'px');
    pop.style.setProperty('--hu-mp-bottom', up ? Math.round(viewport.height - edge) + 'px' : 'auto');
    pop.style.setProperty('top', up ? 'auto' : Math.round(edge) + 'px');
    pop.style.setProperty('--hu-mp-max-h', Math.floor(maxH) + 'px');
  }

  // ---------- Effort Area Rendering & Live 144Hz Paint ----------
  function applyEffortVisuals(pop, rail, ctx, tiers, idx, continuousPos, playSound, refs, forceDiscrete) {
    const n = tiers.length;
    const safeIdx = Math.max(0, Math.min(n - 1, idx));
    const frac = continuousPos != null ? continuousPos : (n > 1 ? safeIdx / (n - 1) : 1);

    // Hot drag fast-path: update ONLY --hu-pos on the layout-contained rail when discrete stop is unchanged
    const pos = frac.toFixed(4);
    if (rail && rail.style.getPropertyValue('--hu-pos') !== pos) {
      rail.style.setProperty('--hu-pos', pos);
    }
    const stepChanged = state.seenSliderIdx !== null && state.seenSliderIdx !== safeIdx;
    if (!forceDiscrete && state.seenSliderIdx === safeIdx) {
      return;
    }

    const opt = tiers[safeIdx] || { label: ctx.currentEffort || 'Medium' };
    const pal = paletteFor(opt.label);
    const peak = isPeakEffort(opt.label, safeIdx, n);
    const word = displayEffortWord(opt.label);

    pop.classList.toggle('hu-mp-peak', peak);
    for (const el of pop.querySelectorAll('.hu-mp-heading, .hu-mp-mrow.sel .hu-mp-cnt')) {
      el.style.setProperty('--hu-ink', pal.ink);
    }

    const headText = (refs && refs.headText) || pop.querySelector('[data-hu-head-label="1"]');
    if (headText && headText.textContent !== word) headText.textContent = word;

    if (rail) {
      rail.style.setProperty('--hu-fill', pal.fill);
      rail.style.setProperty('--hu-track', pal.track);
      rail.style.setProperty('--hu-mote', pal.mote);
      setAttr(rail, 'aria-valuenow', String(safeIdx));
      setAttr(rail, 'aria-valuetext', word);
      const dots = (refs && refs.dotEls) || rail.querySelectorAll('.hu-mp-dot');
      for (let i = 0; i < dots.length; i += 1) {
        dots[i].classList.toggle('passed', i <= safeIdx);
      }
    }

    if (playSound && stepChanged) {
      playTactileTick(peak ? 'peak' : 'step');
    }

    // Peak warning transition (only on non-peak -> peak)
    if (peak && !state.wasPeak && state.seenSliderIdx !== null) {
      triggerPeakWarning();
    } else if (!peak && state.wasPeak) {
      clearPeakWarning();
    }
    state.wasPeak = peak;

    state.seenSliderIdx = safeIdx;
  }

  function buildEffortPane(pop, pane) {
    const sparklesHtml = SPARKLES.map(
      (s) =>
        `<i class="hu-mp-sp" style="top:${s.top};--b:${s.b};animation-duration:${s.dur};animation-delay:${s.delay}"></i>`,
    ).join('');
    const motes =
      '<i class="hu-mp-halo"></i>' +
      BLOOM_MOTES.map(
        (m) =>
          `<i class="hu-mp-bp" style="--x0:${m.x0};--y0:${m.y0};--x1:${m.x1};--y1:${m.y1};--sz:${m.sz};--bmax:${m.bmax};--bd:${m.bd};--bdel:${m.bdel}"></i>`,
      ).join('');
    const railHtml =
      '<div class="hu-mp-rail" data-hu-rail="1" role="slider" tabindex="0" aria-label="推理强度" aria-valuemin="0">' +
        '<div class="hu-mp-fill-clip"><div class="hu-mp-fill"></div>' +
          `<div class="hu-mp-sparks">${sparklesHtml}</div></div>` +
        '<div class="hu-mp-dots"></div>' +
        `<div class="hu-mp-bloom" hidden aria-hidden="true">${motes}</div>` +
        '<div class="hu-mp-knob-track"><div class="hu-mp-knob-pos"><div class="hu-mp-knob"></div></div></div>' +
      '</div><div class="hu-mp-noeffort">此模型未提供推理强度</div>';
    pane.innerHTML =
      '<div class="hu-mp-orch-wrap" hidden>' +
        '<div class="hu-mp-orch-head">Orchestrator 子模型</div>' +
        '<div class="hu-mp-orch-list" role="radiogroup" aria-label="Orchestrator 子模型"></div>' +
      '</div>' +
      '<div class="hu-mp-eff-stage">' +
        '<div class="hu-mp-eff-top">' +
          `<button type="button" class="hu-mp-icon-btn" data-hu-fast="1" title="一键切至最低档">` +
            svgIcon('bolt', 'hu-mp-ico-sm', { strokeWidth: 1.9 }) +
          '</button>' +
          '<div class="hu-mp-eff-center">' +
            '<span class="hu-mp-heading" data-hu-head-label="1"></span>' +
            '<span class="hu-mp-model-name"></span>' +
          '</div>' +
          `<button type="button" class="hu-mp-icon-btn" data-hu-reset="1" title="重置为均衡档 (Medium)">` +
            svgIcon('reset', 'hu-mp-ico-sm', { strokeWidth: 1.9 }) +
          '</button>' +
        '</div>' +
        '<div class="hu-mp-warning" aria-hidden="true">' +
          '<span class="hu-mp-warn-stack">' +
            '<span class="hu-mp-warn-glow" aria-hidden="true">更快消耗使用额度</span>' +
            '<span class="hu-mp-warn-text">更快消耗使用额度</span>' +
          '</span>' +
        '</div>' +
        railHtml +
      '</div>';

    pane.querySelector('.hu-mp-orch-list').addEventListener('click', (e) => {
      const btn = e.target.closest('.hu-mp-sub-pill');
      if (!btn) return;
      e.stopPropagation();
      chooseOrchSubModel(state.activeSliderCtx.ctx.item, btn.getAttribute('data-sub-lbl'), btn.getAttribute('data-sub-base'));
    });
    const rail = pane.querySelector('.hu-mp-rail');
    const snapAndCommit = (targetIdx, playClickSound) => {
      const { ctx, tiers, n, visualRefs, committedIdx } = state.activeSliderCtx;
      if (n < 2) return;
      const clamped = Math.max(0, Math.min(n - 1, targetIdx));
      state.activeSliderCtx.committedIdx = clamped;
      const opt = tiers[clamped];
      if (playClickSound) {
        playTactileTick(opt && isPeakEffort(opt.label, clamped, n) ? 'peak' : 'select');
      }
      applyEffortVisuals(pop, rail, ctx, tiers, clamped, clamped / (n - 1), false, visualRefs, true);
      if (clamped !== committedIdx && isPeakEffort(opt.label, clamped, n)) fireArrivalBloom(rail);
      commitEffortChoice(ctx, opt.label);
    };

    const fastBtn = pane.querySelector('[data-hu-fast="1"]');
    if (fastBtn) {
      fastBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        snapAndCommit(0, true);
      });
    }
    const resetBtn = pane.querySelector('[data-hu-reset="1"]');
    if (resetBtn) {
      resetBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const { tiers, n } = state.activeSliderCtx;
        const medIdx = tiers.findIndex((o) => /^Medium$/i.test(o.label));
        snapAndCommit(medIdx >= 0 ? medIdx : Math.floor(n / 2), true);
      });
    }

    const fracFromX = (clientX, rect) => {
      const box = rect || rail.getBoundingClientRect();
      if (!box || box.width <= 30) return 0;
      return Math.max(0, Math.min(1, (clientX - box.left - 15) / (box.width - 30)));
    };

    let lastHoveredIdx = -1;
    const clearHoveredTick = () => {
      const { dotEls } = state.activeSliderCtx.visualRefs;
      if (lastHoveredIdx < 0) return;
      if (dotEls[lastHoveredIdx]) dotEls[lastHoveredIdx].classList.remove('hovered');
      lastHoveredIdx = -1;
    };

    let hoverBox = null;
    rail.addEventListener('pointerenter', () => {
      hoverBox = rail.getBoundingClientRect();
    });

    rail.addEventListener('pointermove', (e) => {
      const { n, committedIdx, visualRefs: { dotEls } } = state.activeSliderCtx;
      if (activeDrag || n < 2) return;
      const box = hoverBox || rail.getBoundingClientRect();
      if (!box || box.width <= 30) return;
      const i = Math.round(fracFromX(e.clientX, box) * (n - 1));
      const tickX = box.left + 15 + (i / (n - 1)) * (box.width - 30);
      const nextHover = Math.abs(e.clientX - tickX) < 10 && i !== committedIdx ? i : -1;
      if (nextHover === lastHoveredIdx) return;
      if (lastHoveredIdx >= 0 && dotEls[lastHoveredIdx]) dotEls[lastHoveredIdx].classList.remove('hovered');
      if (nextHover >= 0 && dotEls[nextHover]) dotEls[nextHover].classList.add('hovered');
      lastHoveredIdx = nextHover;
    });

    rail.addEventListener('pointerleave', () => {
      hoverBox = null;
      clearHoveredTick();
    });

    rail.addEventListener('pointerdown', (e) => {
      const { ctx, tiers, n, visualRefs, committedIdx } = state.activeSliderCtx;
      if (n < 2) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();
      detachActiveDrag(false);
      clearHoveredTick();
      try { rail.focus({ preventScroll: true }); } catch {}

      const cachedBox = rail.getBoundingClientRect();
      state.sliderDragging = true;
      state.userInteractedSinceOpen = true;
      rail.classList.add('dragging');
      try { rail.setPointerCapture(e.pointerId); } catch {}

      let previewIdx = Math.round(fracFromX(e.clientX, cachedBox) * (n - 1));
      let pendingFrac = fracFromX(e.clientX, cachedBox);

      applyEffortVisuals(pop, rail, ctx, tiers, previewIdx, pendingFrac, true, visualRefs, true);

      const drag = {
        rail,
        pointerId: e.pointerId,
        rafId: 0,
        onMove(ev) {
          if (drag.pointerId != null && ev.pointerId !== drag.pointerId) return;
          pendingFrac = fracFromX(ev.clientX, cachedBox);
          previewIdx = Math.round(pendingFrac * (n - 1));
          if (!drag.rafId) {
            drag.rafId = window.requestAnimationFrame(() => {
              drag.rafId = 0;
              if (!activeDrag) return;
              applyEffortVisuals(pop, rail, ctx, tiers, previewIdx, pendingFrac, true, visualRefs, false);
            });
          }
        },
        onUp(ev) {
          if (drag.pointerId != null && ev.pointerId !== drag.pointerId) return;
          detachActiveDrag(true, ev.clientX);
        },
        onCancel(ev) {
          if (drag.pointerId != null && ev.pointerId !== drag.pointerId) return;
          detachActiveDrag(false);
        },
        onBlur() {
          detachActiveDrag(true, NaN);
        },
        onFinish(releaseX) {
          const finalIdx = Number.isFinite(releaseX)
            ? Math.round(fracFromX(releaseX, cachedBox) * (n - 1))
            : previewIdx;
          const clamped = Math.max(0, Math.min(n - 1, finalIdx));
          const snapFrac = clamped / (n - 1);
          state.activeSliderCtx.committedIdx = clamped;
          if (clamped !== committedIdx && isPeakEffort(tiers[clamped].label, clamped, n)) fireArrivalBloom(rail);
          applyEffortVisuals(pop, rail, ctx, tiers, clamped, snapFrac, true, visualRefs, true);
          if (tiers[clamped]) commitEffortChoice(ctx, tiers[clamped].label);
        },
        onRollback() {
          const snapFrac = committedIdx / (n - 1);
          applyEffortVisuals(pop, rail, ctx, tiers, committedIdx, snapFrac, false, visualRefs, true);
        },
      };

      activeDrag = drag;
      document.addEventListener('pointermove', drag.onMove, true);
      document.addEventListener('pointerup', drag.onUp, true);
      document.addEventListener('pointercancel', drag.onCancel, true);
      window.addEventListener('blur', drag.onBlur);
    });

    rail.addEventListener('keydown', (e) => {
      const { n, committedIdx } = state.activeSliderCtx;
      let next = committedIdx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next += 1;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next -= 1;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = n - 1;
      else return;
      e.preventDefault();
      e.stopPropagation();
      snapAndCommit(next, true);
    });
    return rail;
  }

  function syncOrchPills(pane, ctx) {
    pane.querySelector('.hu-mp-orch-wrap').hidden = !ctx.isOrch;
    if (!ctx.isOrch || !ctx.item) return;
    const list = pane.querySelector('.hu-mp-orch-list');
    const subs = sortModelsByDisplayOrder(state.effortCache[ctx.item.baseName] || [], o => splitModelAndEffort(o.label).base);
    const models = subs.map(o => splitModelAndEffort(o.label));
    const signature = JSON.stringify(models.map(m => m.base));
    if (list._huSignature !== signature) {
      list._huSignature = signature;
      list.innerHTML = models.length ? models.map(({ base }) =>
        `<button type="button" class="hu-mp-mrow hu-mp-sub-pill" role="menuitemradio" data-sub-base="${hub.escHtml(base)}">` +
          `<span class="hu-mp-mrow-l"><span class="hu-mp-mname">${hub.escHtml(base)}</span></span>` +
          '<span class="hu-mp-mrow-r"><span class="hu-mp-cnt"></span>' +
          svgIcon('check', 'hu-mp-ck', { strokeWidth: 2.2 }) + '</span></button>',
      ).join('') : '<div class="hu-mp-empty">正在同步子模型…</div>';
    }
    list.querySelectorAll('.hu-mp-sub-pill').forEach((btn, i) => {
      const { base, effort } = models[i];
      const selected = base.toLowerCase() === ctx.subBase.toLowerCase();
      const value = selected ? ctx.currentEffort : getRememberedEffort(`${ctx.item.baseName}::${base}`) || effort;
      const badge = btn.querySelector('.hu-mp-cnt');
      const word = value ? displayEffortWord(value) : '';
      if (badge.textContent !== word) badge.textContent = word;
      badge.hidden = !word;
      btn.classList.toggle('sel', selected);
      setAttr(btn, 'aria-checked', String(selected));
      setAttr(btn, 'data-sub-lbl', subs[i].label);
    });
  }

  function setAttr(el, key, value) {
    if (el.getAttribute(key) !== value) el.setAttribute(key, value);
  }

  function renderEffortPane(pop) {
    const pane = pop.querySelector('.hu-mp-effort-pane');
    if (!pane) return;

    const ctx = resolveActiveContext();
    const tiers = ctx.tiers;
    const n = tiers.length;
    const curKey = normEffortKey(ctx.currentEffort);
    let curIdx = tiers.findIndex((o) => normEffortKey(o.label) === curKey);
    if (curIdx < 0 && n > 0) curIdx = Math.min(n - 1, Math.max(0, Math.floor(n / 2)));
    const rail = pane.querySelector('.hu-mp-rail') || buildEffortPane(pop, pane);
    syncOrchPills(pane, ctx);
    const name = pane.querySelector('.hu-mp-model-name');
    if (name.textContent !== ctx.displayModel) name.textContent = ctx.displayModel;
    setAttr(name, 'title', ctx.displayModel);
    rail.hidden = n < 2;
    pane.querySelector('.hu-mp-noeffort').hidden = n >= 2;
    pane.querySelector('[data-hu-fast="1"]').disabled = n < 2;
    pane.querySelector('[data-hu-reset="1"]').disabled = n < 2;
    const signature = JSON.stringify(tiers.map(o => o.label));
    if (rail._huSignature !== signature) {
      rail._huSignature = signature;
      setAttr(rail, 'aria-valuemax', String(Math.max(0, n - 1)));
      rail.querySelector('.hu-mp-dots').innerHTML = tiers.map((o, i) =>
        `<i class="hu-mp-dot" data-tick-idx="${i}" style="--hu-tick:${(i / Math.max(1, n - 1)).toFixed(4)}"></i>`,
      ).join('');
    }
    const headText = pane.querySelector('[data-hu-head-label="1"]');
    const visualRefs = { headText, dotEls: rail.querySelectorAll('.hu-mp-dot') };
    state.activeSliderCtx = { ctx, tiers, n, committedIdx: curIdx, visualRefs };
    state.seenSliderIdx = null;
    if (n >= 2) {
      applyEffortVisuals(pop, rail, ctx, tiers, curIdx, null, false, visualRefs, true);
    } else {
      headText.style.setProperty('--hu-ink', paletteFor('').ink);
      headText.textContent = '默认';
      state.wasPeak = false;
      pop.classList.remove('hu-mp-peak');
    }

    if (ctx.needsProbe && ctx.item) {
      if (ctx.isOrch) {
        if (!state.effortCache[ctx.item.baseName] || !state.orchRefreshedOnce) void probeModelOptionsLive(ctx.item.baseName);
        else if (ctx.subBase) void probeOrchSubEffortLive(ctx.item.baseName, ctx.subBase);
      } else {
        void probeModelOptionsLive(ctx.item.baseName);
      }
    }
  }

  // ---------- Dual-Tab Categorized Model List (Zero Search Clutter, Zero Page Jump) ----------
  function modelPriceOrderRank(name) {
    const s = String(name || '');
    if (/\bHydrogen\b/i.test(s)) return 10;
    if (/\bHelium\b/i.test(s)) return 15;
    if (/\bNeon\b/i.test(s)) return 20;
    if (/\bCarbon\b/i.test(s)) return 30;
    if (/\bArgon\b/i.test(s)) return 9999;
    return 1000;
  }

  function shouldShowNewBadge(it) {
    if (!it || !it.isNew) return false;
    if (it.family === 'orch' || /\b(Neon|Orchestrator)\b/i.test(String(it.baseName || ''))) return false;
    return true;
  }

  function sortModelsByDisplayOrder(list, getName) {
    if (!Array.isArray(list) || list.length < 2) return list;
    return list
      .map((item, idx) => ({ item, idx, rank: modelPriceOrderRank(getName(item)) }))
      .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx))
      .map((entry) => entry.item);
  }

  function computeRowBadge(it) {
    const isSel = Boolean(it.isSelected);
    const cachedTiers = state.effortCache[it.baseName];
    if (it.family === 'orch') {
      const osp = splitModelAndEffort(it.subLabel || '');
      const oSub = osp.base || '';
      const oEff = isSel ? osp.effort : (oSub ? (getRememberedEffort(`${it.baseName}::${oSub}`) || osp.effort) : '');
      return { text: oSub ? (oEff ? `${oSub} · ${displayEffortWord(oEff)}` : oSub) : '子模型', isNa: false };
    }
    const eff = isSel
      ? (it.effortLabel || getRememberedEffort(it.baseName))
      : (getRememberedEffort(it.baseName) || it.effortLabel);
    if (eff) return { text: displayEffortWord(eff), isNa: false };
    if (it.hasSubmenu && /\bHelium\b/i.test(it.baseName)) return { text: fallbackEffort(it.baseName), isNa: false };
    if (cachedTiers && cachedTiers.length >= 2) return { text: `${cachedTiers.length} 档`, isNa: false };
    if (!it.hasSubmenu) return { text: '无档位', isNa: true };
    return { text: '', isNa: false };
  }

  // Fast in-place row badge & selection sync without tearing down the DOM mid-interaction
  function syncModelRowsInPlace(pop) {
    if (!pop) return;
    const focusedLower = (state.focusedName || '').toLowerCase();
    pop.querySelectorAll('.hu-mp-mlist .hu-mp-mrow').forEach((row) => {
      const m = (row.getAttribute('data-model') || '').toLowerCase();
      const it = state.items.find((x) => x.baseName.toLowerCase() === m);
      if (!it) return;
      const isSel = Boolean(it.isSelected);
      const isFocused = m === focusedLower;
      row.classList.toggle('sel', isSel);
      row.classList.toggle('focused', isFocused);
      setAttr(row, 'aria-checked', String(isSel));
      const badge = computeRowBadge(it);
      const cnt = row.querySelector('.hu-mp-cnt');
      if (cnt && cnt.textContent !== badge.text) cnt.textContent = badge.text;
    });
  }

  function buildTabSections(tabName) {
    const shown = state.items.filter((x) => tabForItem(x) === tabName);
    const sections = [];
    if (tabName === 'gemini') {
      const mainGem = sortModelsByDisplayOrder(shown.filter((x) => x.family === 'gemini' && !x.isLeaving), (x) => x.baseName);
      const orch = shown.filter((x) => x.family === 'orch');
      const leaving = shown.filter((x) => x.family === 'gemini' && x.isLeaving);
      if (mainGem.length) sections.push(mainGem);
      if (orch.length) sections.push(orch);
      if (leaving.length) sections.push(leaving);
    } else {
      const claudes = shown.filter((x) => x.family === 'claude');
      const others = shown.filter((x) => x.family !== 'claude');
      if (claudes.length) sections.push(claudes);
      if (others.length) sections.push(others);
    }
    return sections;
  }

  function renderModelsList(pop) {
    const tabsEl = pop.querySelector('.hu-mp-tabs');
    if (tabsEl) tabsEl.setAttribute('data-tab', state.tab);
    pop.querySelectorAll('.hu-mp-tab').forEach((tb) => {
      const active = tb.getAttribute('data-hu-tab') === state.tab;
      tb.classList.toggle('active', active);
      tb.setAttribute('aria-selected', String(active));
    });

    const list = pop.querySelector('.hu-mp-mlist');
    if (!list) return;

    const sections = buildTabSections(state.tab);
    if (!sections.length) {
      list.innerHTML = `<div class="hu-mp-empty">${state.items.length ? '该分类暂无模型' : '正在同步模型列表…'}</div>`;
      return;
    }

    const focusedLower = (state.focusedName || '').toLowerCase();
    const html = sections
      .map((rows) =>
        rows
          .map((it) => {
            const isSel = Boolean(it.isSelected);
            const isFocused = it.baseName.toLowerCase() === focusedLower;
            const badge = computeRowBadge(it);
            const rightIcon =
              it.family === 'orch'
                ? svgIcon('chevron', 'hu-mp-row-chev', { strokeWidth: 2 })
                : svgIcon('check', 'hu-mp-ck', { strokeWidth: 2.2 });
            return (
              `<button type="button" class="hu-mp-mrow${isSel ? ' sel' : ''}${isFocused ? ' focused' : ''}${badge.isNa ? ' na' : ''}${it.isLeaving ? ' leaving' : ''}" role="menuitemradio" aria-checked="${isSel}" data-model="${hub.escHtml(it.baseName)}">` +
                '<span class="hu-mp-mrow-l">' +
                  `<span class="hu-mp-mname">${hub.escHtml(it.baseName)}</span>` +
                  (shouldShowNewBadge(it) ? '<span class="hu-mp-badge-new">新</span>' : '') +
                '</span>' +
                '<span class="hu-mp-mrow-r">' +
                  `<span class="hu-mp-cnt">${hub.escHtml(badge.text)}</span>` +
                  rightIcon +
                '</span>' +
              '</button>'
            );
          })
          .join(''),
      )
      .join('<div class="hu-mp-hairline"></div>');

    list.innerHTML = html;
  }

  // ---------- Popover Shell & Unified Single-Screen Render ----------
  function ensurePickerPop() {
    let pop = document.getElementById(POP_ID);
    if (pop) return pop;
    pop = document.createElement('section');
    lifetime?.own(pop);
    pop.id = POP_ID;
    pop.className = 'notranslate';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', '推理强度与模型选择器');
    pop.setAttribute('aria-hidden', 'true');
    pop.setAttribute('inert', '');
    pop.innerHTML =
      '<div class="hu-mp-head">' +
        '<div class="hu-mp-tabs" role="tablist" data-tab="gemini">' +
          '<div class="hu-mp-tab-glider" aria-hidden="true"></div>' +
          '<button type="button" class="hu-mp-tab active" role="tab" aria-selected="true" data-hu-tab="gemini">Gemini</button>' +
          '<button type="button" class="hu-mp-tab" role="tab" aria-selected="false" data-hu-tab="other">其他模型</button>' +
        '</div>' +
        '<div class="hu-mp-head-tools">' +
          '<button type="button" class="hu-mp-util-btn hu-mp-util-ico" data-hu-raw="1" title="临时切回原生菜单">' +
            svgIcon('menu', 'hu-mp-ico-sm', { strokeWidth: 2 }) +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="hu-mp-mlist" role="radiogroup" aria-label="模型列表"></div>' +
      '<div class="hu-mp-effort-pane"></div>';
    document.body.appendChild(pop);

    pop.addEventListener('pointerdown', (e) => e.stopPropagation());
    pop.addEventListener('mousedown', (e) => e.stopPropagation());

    const mlist = pop.querySelector('.hu-mp-mlist');
    if (mlist) {
      mlist.addEventListener('click', (e) => {
        const btn = e.target instanceof Element ? e.target.closest('.hu-mp-mrow') : null;
        if (!btn) return;
        e.stopPropagation();
        const name = btn.getAttribute('data-model');
        const target = state.items.find((x) => x.baseName === name);
        if (target) chooseModelFromList(target);
      });
    }

    pop.querySelectorAll('.hu-mp-tab').forEach((tb) => {
      tb.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = tb.getAttribute('data-hu-tab');
        if (next && next !== state.tab) {
          playTactileTick('select');
          state.tab = next;
          renderModelsList(pop);
        }
      });
    });

    const rawBtn = pop.querySelector('[data-hu-raw="1"]');
    if (rawBtn) {
      rawBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.rawBypassUntil = Date.now() + 2200;
        const hadNative = Boolean(findNativeModelRoot());
        closeModelPicker(false);
        if (!hadNative) {
          const trig = findModelTriggerInComposer();
          if (trig) dispatchRadixClick(trig);
        }
      });
    }

    return pop;
  }

  function renderAll(anchorBtn, shouldReposition) {
    const pop = ensurePickerPop();
    if (shouldReposition !== false) positionModelPicker(anchorBtn);
    renderModelsList(pop);
    renderEffortPane(pop);
  }

  function stopCaptureWatch() {
    if (state.captureObs) { state.captureObs.disconnect(); state.captureObs = null; }
    if (state.captureTimer) { window.clearTimeout(state.captureTimer); state.captureTimer = 0; }
    if (!state.busySwitching && !state.probingModel) setCapturing(false);
  }

  function closeModelPicker(dismissNative) {
    detachActiveDrag(false);
    stopCaptureWatch();
    clearPeakWarning();
    state.open = false;
    state.originTrigger = null;
    state.seenSliderIdx = null;
    state.wasPeak = false;
    state.lastSubTrigger = null;

    const pop = document.getElementById(POP_ID);
    if (pop) {
      pop.classList.remove('open');
      pop.setAttribute('aria-hidden', 'true');
      pop.setAttribute('inert', '');
    }
    if (boundTriggerBtn) boundTriggerBtn.setAttribute('aria-expanded', 'false');
    if (dismissNative && !state.busySwitching && findNativeModelRoot()) dispatchInternalEscape();
    if (!state.busySwitching) clearAllStealth();
  }

  function openOptimisticFromCache(anchorBtn) {
    if (!mounted) return false;
    const trigText = cleanBadgeNoise(anchorBtn ? anchorBtn.textContent : '');
    const trigParsed = splitModelAndEffort(trigText);
    const trigBaseLower = (trigParsed.base || '').toLowerCase();
    const isOrchActive = /^Orchestrator\b/i.test(trigText);

    if (state.catalogCache.items && state.catalogCache.items.length > 0) {
      const cloned = state.catalogCache.items.map((it) => {
        const match = isOrchActive ? it.family === 'orch' : Boolean(trigBaseLower && it.baseName.toLowerCase() === trigBaseLower);
        let effLabel = it.effortLabel;
        if (match && !isOrchActive && trigParsed.effort) {
          effLabel = trigParsed.effort;
        }
        return {
          ...it,
          el: null,
          isSelected: match,
          effortLabel: effLabel,
        };
      });
      state.items = cloned;
      state.hasUsage = state.catalogCache.hasUsage;
      const sel = cloned.find((x) => x.isSelected) || cloned[0];
      state.focusedName = sel.baseName;
      state.tab = tabForItem(sel);
    } else if (trigParsed.base) {
      const fam = detectModelFamily(trigParsed.base);
      state.items = [{
        el: null,
        baseName: trigParsed.base,
        family: fam,
        effortLabel: trigParsed.effort || '',
        subLabel: '',
        hasSubmenu: Boolean(trigParsed.effort),
        isNew: false,
        isLeaving: false,
        isSelected: true,
      }];
      state.focusedName = trigParsed.base;
      state.tab = tabForItem(state.items[0]);
    } else {
      return false;
    }

    state.userInteractedSinceOpen = false;
    state.seenSliderIdx = null;
    state.originTrigger = anchorBtn;
    state.open = true;

    const pop = ensurePickerPop();
    renderAll(anchorBtn);
    pop.classList.add('open');
    pop.removeAttribute('aria-hidden');
    pop.removeAttribute('inert');
    if (anchorBtn) anchorBtn.setAttribute('aria-expanded', 'true');
    return true;
  }

  function attachPickerFromRoot(menuRoot, anchorBtn) {
    if (!mounted || !menuRoot) return false;
    const parsed = captureNativeMenu(menuRoot, anchorBtn?.textContent || '');
    if (!parsed) return false;
    stopCaptureWatch();
    state.nativeRoot = menuRoot;
    state.usageEl = parsed.usageEl;
    state.hasUsage = Boolean(parsed.usageEl);

    // Seed only missing preferences from the active native row.
    for (let i = 0; i < parsed.items.length; i += 1) {
      const it = parsed.items[i];
      // Native rows are the source of truth. Only the selected row's real effort is recorded;
      // inactive rows show native defaults and must never be written into memory or overridden.
      if (!it.isSelected || state.busySwitching || state.intent) continue;
      if (it.family === 'orch') {
        const sp = splitModelAndEffort(it.subLabel || '');
        if (sp.base && sp.effort) seedObservedEffort(`${it.baseName}::${sp.base}`, sp.effort);
      } else if (it.effortLabel) {
        seedObservedEffort(it.baseName, it.effortLabel);
      }
    }

    state.catalogCache = { items: parsed.items.map((x) => ({ ...x, el: null })), hasUsage: state.hasUsage };
    saveCatalogCache(parsed.items, state.hasUsage);

    const wasOpen = state.open;
    if (wasOpen && (state.userInteractedSinceOpen || state.busySwitching || state.intent)) {
      // User already interacted during stealth mount: keep their optimistic selection, only refresh DOM refs
      parsed.items.forEach((fresh) => {
        const existing = state.items.find((x) => x.baseName.toLowerCase() === fresh.baseName.toLowerCase());
        if (existing) {
          existing.el = fresh.el;
          existing.hasSubmenu = fresh.hasSubmenu;
          existing.isNew = fresh.isNew;
          existing.isLeaving = fresh.isLeaving;
        } else {
          state.items.push(fresh);
        }
      });
      if (state.focusedName && (!state.effortCache[state.focusedName] || state.effortCache[state.focusedName].length < 2)) {
        void probeModelOptionsLive(state.focusedName, false);
      }
      return true;
    }

    const renderSignature = items => JSON.stringify(items.map(x => [
      x.baseName, !!x.isSelected, x.effortLabel || '', x.subLabel || '',
      !!x.isNew, !!x.isLeaving, !!x.hasSubmenu,
    ]));
    const prevSig = wasOpen ? renderSignature(state.items) : '';
    const nextSig = renderSignature(parsed.items);

    state.items = parsed.items;

    if (!wasOpen) {
      state.userInteractedSinceOpen = false;
      const sel = parsed.items.find((x) => x.isSelected) || parsed.items[0];
      state.focusedName = sel.baseName;
      state.tab = tabForItem(sel);
      state.seenSliderIdx = null;
      state.originTrigger = anchorBtn;
      state.open = true;

      const pop = ensurePickerPop();
      renderAll(anchorBtn);
      pop.classList.add('open');
      pop.removeAttribute('aria-hidden');
      pop.removeAttribute('inert');
      if (anchorBtn) anchorBtn.setAttribute('aria-expanded', 'true');
      if (!state.effortCache[sel.baseName] || state.effortCache[sel.baseName].length < 2) {
        void probeModelOptionsLive(sel.baseName);
      }
      return true;
    }

    if (!state.userInteractedSinceOpen) {
      const sel = parsed.items.find((x) => x.isSelected) || parsed.items[0];
      state.focusedName = sel.baseName;
      state.tab = tabForItem(sel);
    }
    // Skip redundant full innerHTML rebuild when optimistic cache already matches live native menu
    if (!state.sliderDragging && prevSig !== nextSig) {
      renderAll(anchorBtn);
    }
    const focusName = state.focusedName || (parsed.items[0] && parsed.items[0].baseName) || '';
    if (focusName && (!state.effortCache[focusName] || state.effortCache[focusName].length < 2)) {
      void probeModelOptionsLive(focusName);
    }
    return true;
  }

  function armZeroFrameCapture(anchorBtn) {
    if (!mounted || state.syntheticTriggerClick || Date.now() < state.rawBypassUntil) return;
    stopCaptureWatch();
    setCapturing(true);
    const obs = new MutationObserver((mutations) => {
      let relevant = false;
      for (let i = 0; i < mutations.length; i += 1) {
        const t = mutations[i].target;
        if (!t || !isOwnPluginElement(t)) {
          relevant = true;
          break;
        }
      }
      if (!relevant) return;
      const root = findNativeModelRoot();
      if (root) attachPickerFromRoot(root, anchorBtn);
    });
    obs.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-open', 'data-closed', 'data-ending-style', 'data-state'],
    });
    state.captureObs = obs;
    state.captureTimer = window.setTimeout(() => {
      const root = findNativeModelRoot();
      if (!root || !attachPickerFromRoot(root, anchorBtn)) {
        stopCaptureWatch();
        clearAllStealth();
      }
    }, 1600);
  }

  const onTriggerPointerDown = (e) => {
    if (!mounted || e.button !== 0 || state.syntheticTriggerClick || Date.now() < state.rawBypassUntil) return;
    if (state.open) {
      state.suppressNextTriggerClickUntil = Date.now() + 450;
      e.preventDefault();
      e.stopPropagation();
      closeModelPicker(true);
      return;
    }
    armZeroFrameCapture(e.currentTarget);
    openOptimisticFromCache(e.currentTarget);
  };

  const onTriggerClick = (e) => {
    if (!mounted || state.syntheticTriggerClick || Date.now() < state.rawBypassUntil) return;
    if (Date.now() < state.suppressNextTriggerClickUntil) {
      state.suppressNextTriggerClickUntil = 0;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (state.open && state.nativeRoot && state.nativeRoot.isConnected && !state.captureObs) return;
    const root = findNativeModelRoot();
    if (root) attachPickerFromRoot(root, e.currentTarget);
  };

  function detachTriggerBtn() {
    if (!boundTriggerBtn) return;
    boundTriggerBtn.removeEventListener('pointerdown', onTriggerPointerDown, true);
    boundTriggerBtn.removeEventListener('click', onTriggerClick, true);
    boundTriggerBtn.classList.remove('hu-model-trigger');
    boundTriggerBtn.removeAttribute('data-hu-mfamily');
    boundTriggerBtn.removeAttribute('data-hu-effort');
    boundTriggerBtn.removeAttribute('aria-expanded');
    boundTriggerBtn.style.removeProperty('--hu-mp-trigger-ink');
    boundTriggerBtn = null;
  }

  function enhanceModelTriggerButton(effortOverride) {
    if (!mounted) return null;
    const btn = findModelTriggerInComposer();
    if (!btn) return null;
    if (boundTriggerBtn && boundTriggerBtn !== btn) detachTriggerBtn();
    if (!btn.classList.contains('hu-model-trigger')) btn.classList.add('hu-model-trigger');

    const rawTxt = btn.textContent || '';
    const sp = splitModelAndEffort(rawTxt);
    const fam = detectModelFamily(sp.base || rawTxt);
    if (btn.getAttribute('data-hu-mfamily') !== fam) btn.setAttribute('data-hu-mfamily', fam);

    const eff = effortOverride || sp.effort || '';
    if (!effortOverride && !state.busySwitching && !state.sliderDragging && !state.intent && sp.base && sp.effort && !/^Orchestrator\b/i.test(sp.base)) {
      seedObservedEffort(sp.base, sp.effort);
    }
    if (eff) {
      const pal = paletteFor(eff);
      if (btn.getAttribute('data-hu-effort') !== pal.bucket) btn.setAttribute('data-hu-effort', pal.bucket);
      if (btn.style.getPropertyValue('--hu-mp-trigger-ink') !== pal.ink) {
        btn.style.setProperty('--hu-mp-trigger-ink', pal.ink);
      }
    } else {
      if (btn.hasAttribute('data-hu-effort')) btn.removeAttribute('data-hu-effort');
      if (btn.style.getPropertyValue('--hu-mp-trigger-ink')) btn.style.removeProperty('--hu-mp-trigger-ink');
    }

    if (boundTriggerBtn !== btn) {
      boundTriggerBtn = btn;
      btn.addEventListener('pointerdown', onTriggerPointerDown, true);
      btn.addEventListener('click', onTriggerClick, true);
    }
    boundTriggerBtn._huLastTxt = rawTxt;
    return btn;
  }

  const onDocPointerDown = (e) => {
    if (!state.open || !e.isTrusted) return;
    if (e.target instanceof Element && e.target.closest(`#${POP_ID}, .hu-model-trigger`)) return;
    closeModelPicker(true);
  };

  const onDocKeyDown = (e) => {
    if (state.internalEscape || !state.open || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    const trigger = state.originTrigger;
    closeModelPicker(true);
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  };

  const onWindowRelayout = () => {
    if (!state.open) return;
    positionModelPicker(null);
  };

  function startThemeObserver() {
    if (themeObs || typeof MutationObserver !== 'function') return;
    const onThemeFlip = () => {
      if (!mounted) return;
      enhanceModelTriggerButton();
      if (state.open && !state.sliderDragging) renderAll();
    };
    themeObs = new MutationObserver(onThemeFlip);
    if (document.documentElement) {
      themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-orb-active', 'data-theme'] });
    }
    if (document.body) {
      themeObs.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-ds-dark-theme'] });
    }
  }

  function stopThemeObserver() {
    if (themeObs) {
      try { themeObs.disconnect(); } catch {}
      themeObs = null;
    }
  }

  hub.registerModule('modelPicker', {
    key: 'featModelPicker',
    mount(context) {
      if (mounted) return;
      lifetime = context;
      mounted = true;
      if (!globalListenersBound) {
        globalListenersBound = true;
        document.addEventListener('pointerdown', onDocPointerDown, true);
        document.addEventListener('keydown', onDocKeyDown, true);
        window.addEventListener('pagehide', flushCaches);
        window.addEventListener('resize', onWindowRelayout);
      }
      startThemeObserver();
      loadEffortMemory();
      window.addEventListener('storage', onMemoryStorage);
      offMemoryBridge = hub.on?.('bridge:updated', recoverMemory);
      recoverMemory();
      enhanceModelTriggerButton();
    },
    onDomMutation() {
      // O(1) fast-path: skip full composer button scan when current trigger is still live and unchanged
      if (
        boundTriggerBtn &&
        boundTriggerBtn.isConnected &&
        boundTriggerBtn.classList.contains('hu-model-trigger') &&
        (boundTriggerBtn.textContent || '') === boundTriggerBtn._huLastTxt
      ) {
        return;
      }
      enhanceModelTriggerButton();
    },
    unmount() {
      flushCaches();
      mounted = false;
      window.removeEventListener('storage', onMemoryStorage);
      offMemoryBridge?.();
      offMemoryBridge = null;
      state.userActionSeq++;
      state.probingModel = '';
      state.pendingSwitch = state.intent = null;
      state.busySwitching = state.reconciling = false;
      if (bloomCleanTimer) window.clearTimeout(bloomCleanTimer);
      bloomCleanTimer = 0;
      tickAudioCtx?.close?.()?.catch(() => {});
      tickAudioCtx = null;
      closeModelPicker(false);
      state.activeSliderCtx = null;
      lifetime = null;
      detachTriggerBtn();
      stopThemeObserver();
      if (globalListenersBound) {
        globalListenersBound = false;
        document.removeEventListener('pointerdown', onDocPointerDown, true);
        document.removeEventListener('keydown', onDocKeyDown, true);
        window.removeEventListener('pagehide', flushCaches);
        window.removeEventListener('resize', onWindowRelayout);
      }
      const pop = document.getElementById(POP_ID);
      if (pop && pop.parentNode) pop.parentNode.removeChild(pop);
    },
  });
})();
