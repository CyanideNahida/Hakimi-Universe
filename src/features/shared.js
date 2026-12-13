// Hakimi Universe — Shared Feature Bus & Isolated Circuit Breaker
(() => {
  if (window.__HAKIMI_UNIVERSE_FEATURES__ && typeof window.__HAKIMI_UNIVERSE_FEATURES__.teardown === 'function') {
    try { window.__HAKIMI_UNIVERSE_FEATURES__.teardown(); } catch {}
  }

  const modules = new Map();
  const activeState = new Map();
  const errorLog = [];
  let sharedObs = null;
  let mutFlushTimer = 0;
  let toastTimer = 0;
  let convStatsCache = { convId: '', rounds: null, steps: null, updatedAt: 0 };

  function setConvStats(convId, conv) {
    const id = typeof convId === 'string' ? convId : '';
    if (!id || !conv || typeof conv !== 'object') {
      convStatsCache = { convId: id, rounds: null, steps: null, updatedAt: Date.now() };
      return;
    }
    const rounds = Number(conv.rounds);
    const steps = Number(conv.steps);
    convStatsCache = {
      convId: id,
      rounds: Number.isFinite(rounds) && rounds >= 0 ? Math.floor(rounds) : null,
      steps: Number.isFinite(steps) && steps >= 0 ? Math.floor(steps) : null,
      updatedAt: Date.now(),
    };
  }

  function getConvRounds(expectedConvId) {
    const id = typeof expectedConvId === 'string' && expectedConvId ? expectedConvId : getConvId();
    if (!id || convStatsCache.convId !== id) return null;
    return typeof convStatsCache.rounds === 'number' && Number.isFinite(convStatsCache.rounds)
      ? convStatsCache.rounds
      : null;
  }

  function safeCall(scope, fn) {
    try {
      fn();
      return true;
    } catch (err) {
      const entry = {
        scope,
        message: err && err.message ? err.message : String(err || 'unknown'),
        at: Date.now(),
      };
      if (errorLog.length >= 30) errorLog.shift();
      errorLog.push(entry);
      if (window.__AGY_ORBITAL_DEBUG__ && typeof console !== 'undefined' && console.warn) {
        console.warn(`[hakimi-universe:${scope}]`, err);
      }
      return false;
    }
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getConvId() {
    const pathname = window.location.pathname || '';
    const pm = pathname.match(/\/(?:c|conversation|conversations)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    if (pm) return pm[1];
    const hash = window.location.hash || '';
    const hm = hash.match(/\/(?:c|conversation|conversations)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    return hm ? hm[1] : '';
  }

  function getApiBase() {
    return typeof window.__HAKIMI_UNIVERSE_API_BASE__ === 'string' ? window.__HAKIMI_UNIVERSE_API_BASE__ : '';
  }

  function getApiToken() {
    return typeof window.__HAKIMI_UNIVERSE_API_TOKEN__ === 'string' ? window.__HAKIMI_UNIVERSE_API_TOKEN__ : '';
  }

  function getSettings() {
    const bridge = window.__AGY_ORBITAL_INTERNAL__;
    if (bridge && typeof bridge.getSettings === 'function') {
      return bridge.getSettings();
    }
    return {
      featModelPicker: true,
      featCodexQuote: true,
      featMediaModalFix: true,
      featFileCtx: true,
      featStatsBar: true,
      featChronicle: true,
    };
  }

  function isFeatureEnabled(key) {
    const s = getSettings();
    return s[key] !== false;
  }

  function showToast(msg, durationMs = 1600) {
    if (!document.body || !msg) return;
    let el = document.getElementById('hu-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'hu-toast';
      el.className = 'notranslate';
      document.body.appendChild(el);
    }
    el.textContent = String(msg);
    el.classList.add('open');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastTimer = 0;
      const cur = document.getElementById('hu-toast');
      if (cur) cur.classList.remove('open');
    }, durationMs);
  }

  function isOwnTransientMutationTarget(node) {
    let cur = node && node.nodeType === 1 ? node : node && node.parentElement ? node.parentElement : null;
    while (cur && cur !== document.body) {
      const id = cur.id || '';
      if (
        id.startsWith('agy-orbital-') ||
        id.startsWith('hu-') ||
        id === 'agy-input-stats-bar' ||
        id === 'agy-input-stats-popover'
      ) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  const listeners = new Map();
  function on(event, fn) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(fn);
    return () => off(event, fn);
  }

  function off(event, fn) {
    const set = listeners.get(event);
    if (set && set.delete(fn) && !set.size) listeners.delete(event);
  }

  function emit(event, payload) {
    for (const fn of [...(listeners.get(event) || [])]) safeCall(event, () => fn(payload));
  }

  function ensureSharedObserver() {
    if (sharedObs || !document.body || typeof MutationObserver !== 'function') return;
    sharedObs = new MutationObserver((mutations) => {
      if (mutFlushTimer) return;
      let relevant = false;
      for (let i = 0; i < mutations.length; i += 1) {
        const m = mutations[i];
        if (!isOwnTransientMutationTarget(m.target)) {
          relevant = true;
          break;
        }
      }
      if (!relevant) return;
      // 240ms trailing throttle cuts streaming DOM mutation scans by >93% vs 60Hz rAF
      mutFlushTimer = window.setTimeout(() => {
        mutFlushTimer = 0;
        if (document.hidden) return;
        for (const [name, mod] of modules.entries()) {
          if (activeState.get(name) && typeof mod.onDomMutation === 'function') {
            safeCall(`${name}.onDomMutation`, () => mod.onDomMutation());
          }
        }
      }, 240);
    });
    sharedObs.observe(document.body, { childList: true, subtree: true });
  }

  function sync(settingsSnapshot) {
    const s = settingsSnapshot || getSettings();
    let anyActive = false;
    for (const [name, mod] of modules.entries()) {
      const want = mod.defaultOff ? s[mod.key] === true : s[mod.key] !== false;
      const cur = Boolean(activeState.get(name));
      if (want && !cur) {
        const ok = safeCall(name + '.mount', () => mod.mount());
        activeState.set(name, ok);
        if (!ok) safeCall(name + '.rollback', () => mod.unmount());
      } else if (!want && cur) {
        safeCall(`${name}.unmount`, () => mod.unmount());
        activeState.set(name, false);
      }
      if (activeState.get(name) && typeof mod.onDomMutation === 'function') anyActive = true;
    }
    if (anyActive) ensureSharedObserver();
    else stopObserver();
  }

  function stopObserver() {
    if (sharedObs) {
      try { sharedObs.disconnect(); } catch {}
      sharedObs = null;
    }
    if (mutFlushTimer) {
      window.clearTimeout(mutFlushTimer);
      mutFlushTimer = 0;
    }
  }

  function teardown() {
    stopObserver();
    listeners.clear();
    if (toastTimer) {
      window.clearTimeout(toastTimer);
      toastTimer = 0;
    }
    const toast = document.getElementById('hu-toast');
    if (toast && toast.parentNode) toast.parentNode.removeChild(toast);
    convStatsCache = { convId: '', rounds: null, steps: null, updatedAt: 0 };

    for (const [name, mod] of modules.entries()) {
      if (activeState.get(name)) {
        safeCall(`${name}.unmount`, () => mod.unmount());
        activeState.set(name, false);
      }
    }
  }

  function registerModule(name, def) {
    if (!name || !def || !def.key) return;
    modules.set(name, def);
    activeState.set(name, false);
  }

  window.__HAKIMI_UNIVERSE_HUB__ = {
    on, off, emit,
    escHtml,
    getConvId,
    getApiBase,
    getApiToken,
    getSettings,
    isFeatureEnabled,
    showToast,
    safeCall,
    registerModule,
    setConvStats,
    getConvRounds,
  };

  window.__HAKIMI_UNIVERSE_FEATURES__ = {
    sync,
    teardown,
    status() {
      const mods = {};
      for (const [name, mod] of modules.entries()) {
        mods[name] = { key: mod.key, active: Boolean(activeState.get(name)) };
      }
      return {
        modules: mods,
        errorCount: errorLog.length,
        errors: errorLog.slice(),
      };
    },
  };
})();
