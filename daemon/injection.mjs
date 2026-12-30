// Keep the wire representation shared with the build gate, including both JSON encodings.
export function serializeEvaluation(expression, id) {
  return JSON.stringify({
    id,
    method: 'Runtime.evaluate',
    params: { expression, awaitPromise: true, returnByValue: true },
  });
}

export const HOST_CHECK = `Boolean(window.__AGY_ORBITAL__ || /Antigravity/i.test(document.title || '') ||
  document.querySelector?.('[data-testid="conversation-view"], [data-testid="agent-input-box"], [data-testid="conversation-row-sidebar"], [data-testid="new-conversation-button"], .surface-composer-card, div[role="navigation"].bg-sidebar'))`;

export const CLEAR_BRIDGE = `
      delete window.__HAKIMI_UNIVERSE_API_BASE__;
      delete window.__HAKIMI_UNIVERSE_API_TOKEN__;
      delete window.__AGY_ORBITAL_SYNC_URL__;
      delete window.__AGY_ORBITAL_SYNC_TOKEN__;
      delete window.__AGY_ORBITAL_DISK_SETTINGS__;`;

export const PROBE_EXPRESSION = `(() => {
      if (!document.head || !document.body) return { ready: false };
      const isHostPage = ${HOST_CHECK};
      if (!isHostPage) return { ready: true, isHostPage };
      const st = document.getElementById('agy-orbital-css');
      const fst = document.getElementById('hakimi-universe-features-css');
      const api = window.__AGY_ORBITAL__;
      const hasSidebarEntry = Boolean(document.getElementById('agy-orbital-sidebar-entry'));
      return {
        ready: true, isHostPage,
        skinCssHash: st ? st.getAttribute('data-orb-css-hash') : null,
        featCssHash: fst ? fst.getAttribute('data-hu-css-hash') : null,
        jsHash: window.__HAKIMI_UNIVERSE_JS_HASH__ || null,
        standalone: Boolean(window.__AGY_ORBITAL_STANDALONE__),
        version: window.__HAKIMI_UNIVERSE_VERSION__ || null,
        hasSidebarEntry,
        runtimeReady: typeof api?.repairSidebarEntry === 'function' &&
          typeof api?.status === 'function' &&
          Boolean(api.status()?.stageMounted),
        statsConflict: Boolean(window.__AGY_INPUT_STATS_BAR__),
        settings: api && typeof api.getSettings === 'function' ? api.getSettings() : null,
        lastSession: api && typeof api.getLastSession === 'function' ? api.getLastSession() : undefined,
        settingsRev: Number(window.__AGY_ORBITAL_SETTINGS_REV__ || 0),
        _consentTimestamps: window.__AGY_ORBITAL_DISK_SETTINGS__?._consentTimestamps,
        settingsUpdatedAt: Number(window.__AGY_ORBITAL_SETTINGS_UPDATED_AT__ || 0),
        apiBase: window.__HAKIMI_UNIVERSE_API_BASE__ || null,
        apiToken: window.__HAKIMI_UNIVERSE_API_TOKEN__ || null,
      };
    })()`;

export function buildInjectionExpression(bundle, latestDiskSettings, bridge) {
  const skinCssText = typeof bundle.readSkinCss === 'function' ? bundle.readSkinCss() : bundle.skinCss;
  const featCssText = typeof bundle.readFeatCss === 'function' ? bundle.readFeatCss() : bundle.featCss;
  const jsTextPayload = typeof bundle.readJs === 'function' ? bundle.readJs() : bundle.js;
  return `((skinCss, featCss, jsText, version, hash, skinCssHash, featCssHash, jsHash, diskSettings, baseUrl, syncUrl, syncToken) => {
    if (!${HOST_CHECK}) return { action: 'skipped_non_host' };
    let st = document.getElementById('agy-orbital-css');
    const stNew = !st;
    if (!st) { st = document.createElement('style'); st.id = 'agy-orbital-css'; }
    const startStandby = Boolean(diskSettings && diskSettings.enabled === false);
    if (startStandby) st.disabled = true;
    if (st.getAttribute('data-orb-css-hash') !== skinCssHash) {
      st.textContent = skinCss;
      st.setAttribute('data-orb-version', version);
      st.setAttribute('data-orb-hash', hash);
      st.setAttribute('data-orb-css-hash', skinCssHash);
    }
    if (stNew || !st.isConnected) document.head.appendChild(st);
    if (startStandby) st.disabled = true;

    let fst = document.getElementById('hakimi-universe-features-css');
    const fstNew = !fst;
    if (!fst) { fst = document.createElement('style'); fst.id = 'hakimi-universe-features-css'; }
    if (fst.getAttribute('data-hu-css-hash') !== featCssHash) {
      fst.textContent = featCss;
      fst.setAttribute('data-hu-css-hash', featCssHash);
    }
    fst.disabled = false;
    if (fstNew || !fst.isConnected) document.head.appendChild(fst);

    const invalidate = () => {
      ${CLEAR_BRIDGE}
      delete window.__AGY_ORBITAL_STANDALONE__;
      delete window.__AGY_ORBITAL_BUNDLE_HASH__;
      delete window.__AGY_ORBITAL_JS_HASH__;
      delete window.__HAKIMI_UNIVERSE_JS_HASH__;
      delete window.__HAKIMI_UNIVERSE_VERSION__;
    };
    const previous = window.__AGY_ORBITAL__;
    invalidate();
    try {
      if (diskSettings && typeof diskSettings === 'object') {
        window.__AGY_ORBITAL_DISK_SETTINGS__ = diskSettings;
      }
      if (baseUrl && syncToken) {
        window.__HAKIMI_UNIVERSE_API_BASE__ = baseUrl;
        window.__HAKIMI_UNIVERSE_API_TOKEN__ = syncToken;
        window.__AGY_ORBITAL_SYNC_URL__ = syncUrl;
        window.__AGY_ORBITAL_SYNC_TOKEN__ = syncToken;
      }
      (0, eval)(jsText);
      if (window.__AGY_ORBITAL__ === previous ||
          typeof window.__AGY_ORBITAL__?.repairSidebarEntry !== 'function' ||
          typeof window.__AGY_ORBITAL__?.status !== 'function' ||
          typeof window.__AGY_ORBITAL_INTERNAL__?.activateStandalone !== 'function') {
        throw new Error('Injected runtime is not ready');
      }
      window.__AGY_ORBITAL_STANDALONE__ = true;
      const mounted = window.__AGY_ORBITAL_INTERNAL__.activateStandalone();
      if (!mounted) {
        throw new Error('Injected stage failed to mount');
      }
      const root = document.documentElement;
      if (root && window.__AGY_ORBITAL_THEME_OBSERVER__) {
        const theme = root.getAttribute('data-agy-theme');
        root.setAttribute('data-agy-theme', theme ?? '');
        if (theme == null) root.removeAttribute('data-agy-theme');
      }
      const status = window.__AGY_ORBITAL__.status();
      if (!status || status.stageMounted !== true) {
        throw new Error('Injected stage is not mounted');
      }
      window.__AGY_ORBITAL_BUNDLE_HASH__ = hash;
      window.__AGY_ORBITAL_JS_HASH__ = jsHash;
      window.__HAKIMI_UNIVERSE_JS_HASH__ = jsHash;
      window.__HAKIMI_UNIVERSE_VERSION__ = version;
      return {
        injected: true,
        version,
        standalone: status ? status.standalone : null,
        enabled: status ? status.enabled : null,
        settings: status ? status.settings : null,
        hostCount: document.querySelectorAll('[id^="agy-orbital"], [id^="hu-"]').length,
      };
    } catch (error) {
      // The bundle itself can stamp its version before initialization fails.
      try { window.__HAKIMI_UNIVERSE_FEATURES__?.teardown?.(); } catch {}
      try { window.__AGY_ORBITAL__?.teardownStandalone?.(); } catch {}
      invalidate();
      st.remove?.();
      fst.remove?.();
      document.head.querySelector?.('style[data-orb-standby-css="1"]')?.remove();
      throw error;
    }
  })(${JSON.stringify(skinCssText)}, ${JSON.stringify(featCssText)}, ${JSON.stringify(jsTextPayload)}, ${JSON.stringify(bundle.version)}, ${JSON.stringify(bundle.hash)}, ${JSON.stringify(bundle.skinCssHash)}, ${JSON.stringify(bundle.featCssHash)}, ${JSON.stringify(bundle.jsHash)}, ${JSON.stringify(latestDiskSettings)}, ${JSON.stringify(bridge ? bridge.baseUrl : null)}, ${JSON.stringify(bridge ? bridge.url : null)}, ${JSON.stringify(bridge ? bridge.token : null)})`;
}
