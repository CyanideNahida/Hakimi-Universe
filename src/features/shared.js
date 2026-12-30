// Hakimi Universe — Shared Feature Bus & Isolated Circuit Breaker
(() => {
  if (window.__HAKIMI_UNIVERSE_FEATURES__ && typeof window.__HAKIMI_UNIVERSE_FEATURES__.teardown === 'function') {
    try { window.__HAKIMI_UNIVERSE_FEATURES__.teardown(); } catch {}
  }

  const errorLog = [];
  let sharedObs = null;
  let mutFlushTimer = 0;
  let hiddenDirty = false;
  let toastTimer = 0;
  function report(scope, err) {
    if (errorLog.length >= 30) errorLog.shift();
    errorLog.push({ scope, message: err?.message || String(err || 'unknown'), at: Date.now() });
    if (window.__AGY_ORBITAL_DEBUG__) console.warn('[hakimi-universe:' + scope + ']', err);
  }
  function safeCall(scope, fn) {
    try {
      const result = fn();
      if (result?.then) Promise.resolve(result).catch(err => report(scope, err));
      return true;
    } catch (err) {
      report(scope, err);
      return false;
    }
  }

  const bus = createEventBus(report);
  const host = createHostAdapter({
    win: window, doc: document, bus, selectors: AGY_ORBITAL_COPY.selectors,
  });
  function canAnimate() {
    const a = host.activity();
    return Boolean(a.focused && a.visible);
  }
  function syncActivity() {
    const root = document.documentElement;
    if (canAnimate()) root?.removeAttribute('data-hu-bg');
    else root?.setAttribute('data-hu-bg', '1');
  }
  bus.on('focus:changed', syncActivity);
  bus.on('visibility:changed', syncActivity);
  syncActivity();

  const conversation = createConversationState({
    bus, core: AGY_ORBITAL_CORE, getConvId: host.getConvId,
  });
  const registry = createFeatureRegistry({
    win: window, doc: document, bus, styles: HU_MODULE_STYLES, report,
    onActivityChange() {
      if (registry.needsObserver()) ensureSharedObserver();
      else stopObserver();
    },
  });

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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
      featFileCtx: true,
      featStatsBar: true,
      featChronicle: true,
    };
  }

  function isFeatureEnabled(key) {
    const s = getSettings();
    return s[key] !== false;
  }

  function showToast(msg, durationMs = 1600, context) {
    if (!document.body || !msg) return;
    let el = document.getElementById('hu-toast');
    if (el && el.getAttribute('data-hu-owner') !== (context?.id || null)) {
      el.remove();
      el = null;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'hu-toast';
      el.className = 'notranslate';
      if (context) context.own(el);
      document.body.appendChild(el);
    }
    el.textContent = String(msg);
    el.classList.add('open');
    if (toastTimer) toastTimer();
    const close = () => {
      toastTimer = 0;
      const cur = document.getElementById('hu-toast');
      if (cur === el) cur.remove();
    };
    if (context) {
      const cancel = context.timeout(() => { release(); close(); }, durationMs);
      const release = context.onCleanup(() => {
        cancel();
        if (toastTimer === release) toastTimer = 0;
      });
      toastTimer = release;
    } else {
      const id = window.setTimeout(close, durationMs);
      toastTimer = () => window.clearTimeout(id);
    }
  }

  function isOwnTransientMutationTarget(node) {
    let cur = node && node.nodeType === 1 ? node : node && node.parentElement ? node.parentElement : null;
    while (cur && cur !== document.body) {
      const id = cur.id || '';
      if (
        cur.hasAttribute?.('data-hu-owner') ||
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

  bus.on('visibility:changed', () => {
    if (document.hidden || !hiddenDirty || !registry.needsObserver()) return;
    hiddenDirty = false;
    registry.onDomMutation();
  });

  function ensureSharedObserver() {
    if (sharedObs || !document.body || typeof MutationObserver !== 'function') return;
    sharedObs = new MutationObserver((mutations) => {
      if (mutFlushTimer && !document.hidden) return;
      let relevant = false;
      for (let i = 0; i < mutations.length; i += 1) {
        const m = mutations[i];
        if (!isOwnTransientMutationTarget(m.target)) {
          relevant = true;
          break;
        }
      }
      if (!relevant) return;
      if (document.hidden) {
        hiddenDirty = true;
        if (mutFlushTimer) window.clearTimeout(mutFlushTimer);
        mutFlushTimer = 0;
        return;
      }
      // 240ms trailing throttle cuts streaming DOM mutation scans by >93% vs 60Hz rAF
      mutFlushTimer = window.setTimeout(() => {
        mutFlushTimer = 0;
        if (document.hidden) { hiddenDirty = true; return; }
        registry.onDomMutation();
      }, 240);
    });
    sharedObs.observe(document.body, { childList: true, subtree: true });
  }

  const stack = createOrbitalToast({ win: window, doc: document });
  const featureChunks = typeof createChunkLoader === 'function' ? createChunkLoader() : null;
  function sync(settingsSnapshot) {
    const settings = settingsSnapshot || getSettings();
    if (settings.enabled === false) stack.clear();
    registry.sync(settings);
    bus.emit('settings:changed', settings);
  }

  function stopObserver() {
    hiddenDirty = false;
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
    stack.destroy();
    registry.teardown();
    featureChunks?.teardownChunks?.();
    host.dispose();
    document.documentElement?.removeAttribute('data-hu-bg');
    bus.clear();
    if (toastTimer) {
      toastTimer();
      toastTimer = 0;
    }
    const toast = document.getElementById('hu-toast');
    if (toast && toast.parentNode) toast.parentNode.removeChild(toast);
  }

  window.__HAKIMI_UNIVERSE_HUB__ = {
    on: bus.on, off: bus.off, emit: bus.emit,
    host, conversation, canAnimate,
    escHtml,
    getConvId: host.getConvId,
    getApiBase,
    getApiToken,
    getSettings,
    isFeatureEnabled,
    toast: stack.show, clearToasts: stack.clear,
    showToast,
    safeCall,
    registerModule: registry.registerModule,
    loadChunk: featureChunks ? featureChunks.loadChunk : undefined,
    unloadChunkCss: featureChunks ? featureChunks.unloadChunkCss : undefined,
    setConvStats: conversation.setTelemetry,
    getConvRounds: conversation.getConvRounds,
  };

  window.__HAKIMI_UNIVERSE_FEATURES__ = {
    sync,
    teardown,
    status() {
      return {
        ...registry.status(),
        errorCount: errorLog.length,
        errors: errorLog.slice(),
      };
    },
  };
})();
