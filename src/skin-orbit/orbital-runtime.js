// Hakimi Orbit Standalone Runtime (bundled in Hakimi Universe)
// Strictly synchronized to window.__HAKIMI_UNIVERSE_VERSION__ (package.json single source of truth).
// Standalone CDP Sidecar plugin runtime + categorized catch telemetry + diagnostics bridge + L3/L4 lifecycle API.
(() => {
  const ORB_DEBUG_STORE = 'agy-orbital-debug:v1';
  const diagErrors = [];
  const MAX_DIAG_ERRORS = 20;
  const catchCounts = {
    layout: 0,
    mount: 0,
    observer: 0,
    storage: 0,
    inject: 0,
    other: 0,
  };
  let lastError = null;

  const classifyCatchScope = (scope) => {
    const s = String(scope || '').toLowerCase();
    if (/(storage|settings\.parse|story\.)/.test(s)) return 'storage';
    if (/(obs|observer|matchmedia|motionquery)/.test(s)) return 'observer';
    if (/(inject|bundle|copy|asset|css)/.test(s)) return 'inject';
    if (/(layout|rect|spacer|scroll|sidebarvisible|browserhole|canary|matchclosest|guard)/.test(s)) return 'layout';
    if (/(mount|unmount|stage|settings|diag|timer|welcome|hotreload|bootstrap|api\.)/.test(s)) return 'mount';
    return 'other';
  };

  const isDebugEnabled = () => {
    try {
      if (window.__AGY_ORBITAL_DEBUG__ === true) return true;
      return localStorage.getItem(ORB_DEBUG_STORE) === '1';
    } catch (err) {
      catchCounts.storage += 1;
      lastError = {
        scope: 'storage.debugFlag',
        category: 'storage',
        message: err && err.message ? err.message : String(err || 'unknown error'),
        at: Date.now(),
      };
      return Boolean(window.__AGY_ORBITAL_DEBUG__);
    }
  };

  const orbCatch = (scope, err) => {
    const msg = err && err.message ? err.message : String(err || 'unknown error');
    const category = classifyCatchScope(scope);
    catchCounts[category] = (catchCounts[category] || 0) + 1;
    const entry = { scope, category, message: msg, at: Date.now() };
    lastError = entry;
    if (diagErrors.length >= MAX_DIAG_ERRORS) diagErrors.shift();
    diagErrors.push(entry);
    if (isDebugEnabled() && typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(`[orbital] ${scope}:`, err);
    }
  };

  const orbLog = (scope, msg, detail) => {
    if (!isDebugEnabled() || typeof console === 'undefined' || typeof console.info !== 'function') return;
    if (detail !== undefined) console.info(`[orbital] ${scope}: ${msg}`, detail);
    else console.info(`[orbital] ${scope}: ${msg}`);
  };

  try {
    const ORB_VERSION = (typeof window !== 'undefined' && typeof window.__HAKIMI_UNIVERSE_VERSION__ === 'string' && window.__HAKIMI_UNIVERSE_VERSION__) || 'dev';
    const ORB_ID = 'orbital';
    const COPY = typeof AGY_ORBITAL_COPY === 'object' && AGY_ORBITAL_COPY ? AGY_ORBITAL_COPY : {};
    const BRAND_COPY = COPY.brand && typeof COPY.brand === 'object' ? COPY.brand : {};
    const ORB_ACTIVE_STORE = 'agy-orbital-last-active:v1';
    const ORB_ELEMENT_STORE = 'agy-orbital-element:v1';
    const ORB_CRT_STORE = 'agy-orbital-crt:v1';
    const ORB_ACCESS_STORE = 'agy-orbital-access-mode:v1';
    const ORB_SETTINGS_STORE = 'agy-orbital-settings:v1';
    const ORB_LAST_SESSION_STORE = 'agy-orbital-last-session:v1';

    const VALID_ELEMENTS = new Set(['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon']);
    const VALID_CRT = new Set(['on', 'off']);
    const VALID_ACCESS = new Set(['auto', 'standard', 'full']);
    const VALID_PIXEL_SKY_MODES = new Set(['starfield', 'rain', 'snow', 'cloudy', 'storm', 'random', 'auto']);
    const VALID_BOOT_INTRO_STYLES = new Set(['crt', 'pixel-globe']);

    const DEFAULT_SETTINGS = Object.freeze({
      ...FAUCET_DEFAULTS,
      autoCheckUpdate: false,
      enabled: true,
      element: 'neon',
      pixelPolarity: 'ink',
      showHero: true,
      guestNetwork: true,
      showStatusBar: true,
      resumeLastSession: true,
      accessMode: 'auto',
      heroStageMode: 'auto',
      terminalRenderer: 'canvas',
      crtScanlines: true,
      crtEnhanced: false,
      liquidGlass: false,
      bootIntro: true,
      bootIntroStyle: 'crt',
      pixelSky: true,
      pixelSkyMode: 'starfield',
      weatherConsent: false,
      featModelPicker: true,
      featCodexQuote: true,
      featFileCtx: true,
      featStatsBar: true,
      statsCapMode: 'compact',
      featChronicle: true,
      chronicleConsent: false,
    });

    const SKIN_SETTINGS_DEFAULTS = Object.freeze({
      ...SKIN_FAUCETS,
      autoCheckUpdate: false,
      enabled: true,
      element: 'neon',
      pixelPolarity: 'ink',
      showHero: true,
      guestNetwork: true,
      showStatusBar: true,
      resumeLastSession: true,
      accessMode: 'auto',
      heroStageMode: 'auto',
      terminalRenderer: 'canvas',
      crtScanlines: true,
      crtEnhanced: false,
      liquidGlass: false,
      bootIntro: true,
      bootIntroStyle: 'crt',
      pixelSky: true,
      pixelSkyMode: 'starfield',
    });

    const FEATURE_SETTINGS_DEFAULTS = Object.freeze({
      ...FEATURE_FAUCETS,
      featModelPicker: true,
      featCodexQuote: true,
      featFileCtx: true,
      featStatsBar: true,
      statsCapMode: 'compact',
      featChronicle: true,
    });

    const ORB_DIAL_ENTRY = {
      id: ORB_ID,
      short: BRAND_COPY.dialShort || 'Orbit',
      label: BRAND_COPY.dialLabel || 'Hakimi Orbit',
      dot: '#b084ff',
      sliceBg: '#1c1736',
      sliceInk: '#ffba52',
      say: BRAND_COPY.dialSay || 'Hakimi Orbit online.',
    };

    const safeGetStorage = (key) => {
      try {
        return localStorage.getItem(key);
      } catch (err) {
        orbCatch(`storage.get(${key})`, err);
        return null;
      }
    };

    const safeSetStorage = (key, val) => {
      try {
        localStorage.setItem(key, val);
      } catch (err) {
        orbCatch(`storage.set(${key})`, err);
      }
    };

    const normalizeElement = (val) => {
      const s = typeof val === 'string' ? val.trim().toLowerCase() : '';
      return VALID_ELEMENTS.has(s) ? s : DEFAULT_SETTINGS.element;
    };

    const normalizeCrt = (val) => {
      if (val === true) return 'on';
      if (val === false) return 'off';
      const s = typeof val === 'string' ? val.trim().toLowerCase() : '';
      return VALID_CRT.has(s) ? s : 'off';
    };

    const normalizeAccess = (val) => {
      const s = typeof val === 'string' ? val.trim().toLowerCase() : '';
      return VALID_ACCESS.has(s) ? s : DEFAULT_SETTINGS.accessMode;
    };

    const normalizePixelSkyMode = (val) => {
      const s = typeof val === 'string' ? val.trim().toLowerCase() : '';
      return VALID_PIXEL_SKY_MODES.has(s) ? s : DEFAULT_SETTINGS.pixelSkyMode;
    };

    const normalizeBootIntroStyle = (val) => {
      const s = typeof val === 'string' ? val.trim().toLowerCase() : '';
      return VALID_BOOT_INTRO_STYLES.has(s) ? s : DEFAULT_SETTINGS.bootIntroStyle;
    };

    const VALID_PX_POLARITIES = new Set(['ink', 'blueprint']);
    const normalizePixelPolarity = (val) => {
      const s = typeof val === 'string' ? val.trim().toLowerCase() : '';
      return VALID_PX_POLARITIES.has(s) ? s : 'ink';
    };

    const normalizeBool = (val, fallback) => {
      if (typeof val === 'boolean') return val;
      if (val === 'on' || val === '1' || val === 'true') return true;
      if (val === 'off' || val === '0' || val === 'false') return false;
      return fallback;
    };

    const normalizeSettingsObject = (obj) => ({
      ...sanitizeFaucets(obj),
      enabled: normalizeBool(obj.enabled, DEFAULT_SETTINGS.enabled),
      element: normalizeElement(obj.element),
      pixelPolarity: normalizePixelPolarity(obj.pixelPolarity),
      showHero: normalizeBool(obj.showHero, DEFAULT_SETTINGS.showHero),
      guestNetwork: normalizeBool(obj.guestNetwork, DEFAULT_SETTINGS.guestNetwork),
      showStatusBar: normalizeBool(obj.showStatusBar, DEFAULT_SETTINGS.showStatusBar),
      resumeLastSession: normalizeBool(obj.resumeLastSession, DEFAULT_SETTINGS.resumeLastSession),
      accessMode: normalizeAccess(obj.accessMode),
      ...AGY_ORBITAL_CORE.normalizeStageSettings(obj),
      crtScanlines: normalizeBool(obj.crtScanlines, DEFAULT_SETTINGS.crtScanlines),
      crtEnhanced: normalizeBool(obj.crtEnhanced, DEFAULT_SETTINGS.crtEnhanced),
      liquidGlass: normalizeBool(obj.liquidGlass, DEFAULT_SETTINGS.liquidGlass),
      bootIntro: normalizeBool(obj.bootIntro, DEFAULT_SETTINGS.bootIntro),
      bootIntroStyle: normalizeBootIntroStyle(obj.bootIntroStyle),
      pixelSky: normalizeBool(obj.pixelSky, DEFAULT_SETTINGS.pixelSky),
      pixelSkyMode: normalizePixelSkyMode(obj.pixelSkyMode),
      autoCheckUpdate: obj.autoCheckUpdate === true,
      weatherConsent: obj.weatherConsent === true,
      featModelPicker: normalizeBool(obj.featModelPicker, DEFAULT_SETTINGS.featModelPicker),
      featCodexQuote: normalizeBool(obj.featCodexQuote, DEFAULT_SETTINGS.featCodexQuote),
      featFileCtx: normalizeBool(obj.featFileCtx, DEFAULT_SETTINGS.featFileCtx),
      statsCapMode: obj.statsCapMode === 'physical' ? 'physical' : 'compact',
      featChronicle: normalizeBool(obj.featChronicle, DEFAULT_SETTINGS.featChronicle),
      chronicleConsent: obj.chronicleConsent === true,
      featStatsBar: normalizeBool(obj.featStatsBar, DEFAULT_SETTINGS.featStatsBar),
    });

    const sanitizeLastSession = (raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const p = typeof raw.path === 'string' ? raw.path.trim() : '';
      if (!/^\/c\/[A-Za-z0-9_-]{4,}/i.test(p)) return null;
      const title = typeof raw.title === 'string' ? raw.title.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
      const ts = Number(raw.updatedAt);
      return {
        path: p.slice(0, 260),
        title,
        updatedAt: Number.isFinite(ts) && ts > 0 ? ts : Date.now(),
      };
    };

    const loadInitialLastSession = () => {
      const disk =
        window.__AGY_ORBITAL_DISK_SETTINGS__ && typeof window.__AGY_ORBITAL_DISK_SETTINGS__ === 'object'
          ? sanitizeLastSession(window.__AGY_ORBITAL_DISK_SETTINGS__.lastSession)
          : null;
      let local = null;
      const raw = safeGetStorage(ORB_LAST_SESSION_STORE);
      if (raw) {
        try {
          local = sanitizeLastSession(JSON.parse(raw));
        } catch {
          local = null;
        }
      }
      if (disk && local) {
        return disk.updatedAt >= local.updatedAt ? disk : local;
      }
      return disk || local || null;
    };

    const consentKeys = ['weatherConsent', 'chronicleConsent'];
    const consentTimestamps = {};
    const consentTime = (source, key) => {
      const ts = source?._consentTimestamps?.[key];
      return Number.isFinite(ts) && ts > 0 && Object.hasOwn(source, key) ? ts : 0;
    };
    const privacySnapshot = values => ({
      weatherConsent: values.weatherConsent, chronicleConsent: values.chronicleConsent,
      _consentTimestamps: { ...consentTimestamps },
    });

    const loadInitialSettings = () => {
      let localParsed = null;
      const raw = safeGetStorage(ORB_SETTINGS_STORE);
      if (raw) {
        try {
          const obj = JSON.parse(raw);
          if (obj && typeof obj === 'object') localParsed = obj;
        } catch (err) {
          orbCatch('settings.parse', err);
        }
      }
      const diskParsed =
        window.__AGY_ORBITAL_DISK_SETTINGS__ && typeof window.__AGY_ORBITAL_DISK_SETTINGS__ === 'object'
          ? window.__AGY_ORBITAL_DISK_SETTINGS__
          : null;

      let chosen = null;
      let fromDisk = false;
      if (localParsed && diskParsed) {
        const localTs = Number(localParsed._updatedAt) || 0;
        const diskTs = Number(diskParsed._updatedAt) || 0;
        if (diskTs >= localTs) {
          chosen = diskParsed;
          fromDisk = true;
        } else {
          chosen = localParsed;
        }
      } else if (diskParsed) {
        chosen = diskParsed;
        fromDisk = true;
      } else if (localParsed) {
        chosen = localParsed;
      }

      if (chosen) {
        const normalized = normalizeSettingsObject(chosen);
        for (const key of consentKeys) {
          const diskTime = consentTime(diskParsed, key);
          const localTime = consentTime(localParsed, key);
          if (!diskTime && !localTime) continue;
          consentTimestamps[key] = Math.max(diskTime, localTime);
          normalized[key] = diskTime === localTime ? diskParsed[key] === true && localParsed[key] === true
            : (diskTime > localTime ? diskParsed : localParsed)[key] === true;
        }
        if (consentTimestamps.weatherConsent && !normalized.weatherConsent && normalized.pixelSkyMode === 'auto') {
          normalized.pixelSkyMode = 'starfield';
        }
        window.__AGY_ORBITAL_DISK_SETTINGS__ = { ...diskParsed, ...privacySnapshot(normalized) };
        const chosenTs = Number(chosen._updatedAt) || 0;
        if (chosenTs > 0) {
          window.__AGY_ORBITAL_SETTINGS_UPDATED_AT__ = chosenTs;
        }
        if (fromDisk) {
          safeSetStorage(ORB_SETTINGS_STORE, JSON.stringify({ ...normalized, ...privacySnapshot(normalized), _updatedAt: chosenTs }));
          safeSetStorage(ORB_ELEMENT_STORE, normalized.element);
          safeSetStorage(ORB_CRT_STORE, normalized.crtEnhanced ? 'on' : 'off');
          safeSetStorage(ORB_ACCESS_STORE, normalized.accessMode);
        }
        return normalized;
      }
      // Migrate legacy Wave 8 keys on first Wave 9 boot
      const legacyElement = normalizeElement(safeGetStorage(ORB_ELEMENT_STORE));
      const legacyCrt = normalizeCrt(safeGetStorage(ORB_CRT_STORE)) === 'on';
      const legacyAccess = normalizeAccess(safeGetStorage(ORB_ACCESS_STORE));
      return {
        ...DEFAULT_SETTINGS,
        element: legacyElement,
        accessMode: legacyAccess,
        crtEnhanced: legacyCrt,
      };
    };

    let settings = loadInitialSettings();
    let lastSession = loadInitialLastSession();

    const syncSettingsToDiskBridge = async (payload) => {
      try {
        if (typeof window.__agyOrbitalPersistState === 'function') {
          window.__agyOrbitalPersistState(JSON.stringify(payload));
        }
      } catch {
        // fallback to HTTP sync bridge below
      }
      try {
        const syncUrl = window.__AGY_ORBITAL_SYNC_URL__;
        const syncToken = window.__AGY_ORBITAL_SYNC_TOKEN__;
        if (!syncUrl || !syncToken || typeof fetch !== 'function') return false;
        const res = await fetch(syncUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Orbital-Token': String(syncToken),
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(5000),
        });
        return res.ok && (await res.json()).ok;
      } catch { return false; }
    };

    const pendingKey = 'hu-consent-sync';
    let pendingConsent = safeGetStorage(pendingKey);
    let syncing;
    const flushConsent = (snapshot) => {
      if (!pendingConsent) return true;
      if (syncing) return syncing;
      const marker = pendingConsent;
      const patch = { _updatedAt: Number(marker), _consentTimestamps: { ...consentTimestamps } };
      for (const key of consentKeys) if (consentTimestamps[key]) patch[key] = settings[key];
      return syncing = syncSettingsToDiskBridge(snapshot ?? patch).then(ok => {
        if (marker === pendingConsent) {
          syncing = null;
          if (ok) {
            pendingConsent = null;
            try { if (safeGetStorage(pendingKey) === marker) localStorage.removeItem(pendingKey); } catch {}
          }
        }
        return ok;
      });
    };

    const persistSettings = (
      updatedAt = Math.max(Date.now(), Number(window.__AGY_ORBITAL_SETTINGS_UPDATED_AT__) || 0),
      timestamps = window.__AGY_ORBITAL_DISK_SETTINGS__?._consentTimestamps, trackConsent = false,
    ) => {
      const snapshot = { ...settings, _consentTimestamps: { ...timestamps }, _updatedAt: updatedAt };
      window.__AGY_ORBITAL_SETTINGS_REV__ = (Number(window.__AGY_ORBITAL_SETTINGS_REV__) || 0) + 1;
      window.__AGY_ORBITAL_SETTINGS_UPDATED_AT__ = updatedAt;
      const previous = window.__AGY_ORBITAL_DISK_SETTINGS__;
      window.__AGY_ORBITAL_DISK_SETTINGS__ = {
        ...snapshot, lastSession,
        ...(previous?.modelEffortMemory && { modelEffortMemory: previous.modelEffortMemory }),
        ...(previous?._memoryTimestamps && { _memoryTimestamps: previous._memoryTimestamps }),
      };
      safeSetStorage(ORB_SETTINGS_STORE, JSON.stringify(snapshot));
      safeSetStorage(ORB_ELEMENT_STORE, settings.element);
      safeSetStorage(ORB_CRT_STORE, settings.crtEnhanced ? 'on' : 'off');
      safeSetStorage(ORB_ACCESS_STORE, settings.accessMode);
      if (trackConsent) void flushConsent(snapshot);
      else void syncSettingsToDiskBridge(snapshot);
    };

    const persistSession = () => {
      if (lastSession) safeSetStorage(ORB_LAST_SESSION_STORE, JSON.stringify(lastSession));
      else try { localStorage.removeItem(ORB_LAST_SESSION_STORE); } catch {}
      window.__AGY_ORBITAL_DISK_SETTINGS__ = { ...window.__AGY_ORBITAL_DISK_SETTINGS__, lastSession };
      void syncSettingsToDiskBridge({ lastSession, _updatedAt: Date.now() });
    };

    const getLastSessionSnapshot = () => (lastSession ? { ...lastSession } : null);

    const saveLastSession = (raw) => {
      const next = sanitizeLastSession(raw);
      if (!next) return getLastSessionSnapshot();
      if (lastSession && lastSession.path === next.path && lastSession.title === next.title) {
        return getLastSessionSnapshot();
      }
      lastSession = next;
      persistSession();
      return getLastSessionSnapshot();
    };

    const clearLastSession = () => {
      if (!lastSession) return null;
      lastSession = null;
      persistSession();
      return null;
    };

    // 1. Idempotently register 7th theme slot into host renderer structures
    if (typeof DIAL_THEMES !== 'undefined' && Array.isArray(DIAL_THEMES)) {
      if (!DIAL_THEMES.some((item) => item && item.id === ORB_ID)) {
        DIAL_THEMES.push(ORB_DIAL_ENTRY);
      }
    }

    if (typeof VALID_THEME_IDS !== 'undefined' && VALID_THEME_IDS && typeof VALID_THEME_IDS.add === 'function') {
      VALID_THEME_IDS.add(ORB_ID);
    }

    if (typeof TITLEBAR_COLORS !== 'undefined' && TITLEBAR_COLORS && typeof TITLEBAR_COLORS === 'object') {
      TITLEBAR_COLORS.orbital = {
        light: ['#0c0a1a', '#f0eeff'],
        dark: ['#0c0a1a', '#f0eeff'],
      };
    }

    // Update window.__AGY_THEME__.list() so 'orbital' is discoverable via API
    if (window.__AGY_THEME__ && typeof window.__AGY_THEME__ === 'object') {
      window.__AGY_THEME__.list = () => {
        try {
          if (typeof VALID_THEME_IDS !== 'undefined' && VALID_THEME_IDS && typeof VALID_THEME_IDS[Symbol.iterator] === 'function') {
            return Array.from(VALID_THEME_IDS);
          }
          if (typeof DIAL_THEMES !== 'undefined' && Array.isArray(DIAL_THEMES)) {
            return [...DIAL_THEMES.map((x) => x.id), 'off'];
          }
        } catch (err) {
          orbCatch('theme.list', err);
        }
        return ['google', 'claude', 'nebula', 'everforest', 'kanagawa', 'bauhaus', ORB_ID, 'off'];
      };
    }

    // If a stale Control Center dialog was mounted before 7th slot registration, rebuild it on next open
    const staleCc = document.getElementById('agy-cc-backdrop');
    if (staleCc && typeof DIAL_THEMES !== 'undefined' && Array.isArray(DIAL_THEMES)) {
      const renderedSlices = staleCc.querySelectorAll('.agy-dial-slice').length;
      if (renderedSlices > 0 && renderedSlices !== DIAL_THEMES.length) {
        staleCc.remove();
      }
    }

    // 2. Cold-start timing recovery (recover ONLY if persisted theme was explicitly 'orbital')
    const savedLocalTheme = safeGetStorage(typeof THEME_STORE === 'string' ? THEME_STORE : 'agy-theme-mode:v1');
    const savedDiskTheme =
      typeof DISK_SAVED_INIT === 'object' && DISK_SAVED_INIT && typeof DISK_SAVED_INIT.theme === 'string'
        ? DISK_SAVED_INIT.theme
        : null;
    const shadowOrbitalActive = safeGetStorage(ORB_ACTIVE_STORE) === '1';
    const userAlreadyMutated = typeof userMutatedTheme === 'boolean' ? userMutatedTheme : false;

    const shouldRecoverOrbital =
      !userAlreadyMutated &&
      (savedLocalTheme === ORB_ID || savedDiskTheme === ORB_ID || shadowOrbitalActive);

    if (shouldRecoverOrbital && typeof applyThemeMode === 'function') {
      if (typeof lastTitleBarKey !== 'undefined') {
        try { lastTitleBarKey = ''; } catch (err) { orbCatch('titlebar.reset', err); }
      }
      applyThemeMode(ORB_ID, false);
    }

    // 3. Lightweight DOM synchronizer (supports Standalone Plugin Sidecar mode & legacy custom_theme mode with 100% zero residue)
    let stageController = null;
    let syncingAttrs = false;

    const isStandaloneMode = () => Boolean(window.__AGY_ORBITAL_STANDALONE__ === true);

    const getSavedHostState = () => {
      if (!window.__AGY_ORBITAL_SAVED_HOST__ || typeof window.__AGY_ORBITAL_SAVED_HOST__ !== 'object') {
        window.__AGY_ORBITAL_SAVED_HOST__ = {
          theme: null,
          scope: null,
          htmlExtras: {},
          bodyExtras: {},
          captured: false,
        };
      }
      if (!window.__AGY_ORBITAL_SAVED_HOST__.htmlExtras) window.__AGY_ORBITAL_SAVED_HOST__.htmlExtras = {};
      if (!window.__AGY_ORBITAL_SAVED_HOST__.bodyExtras) window.__AGY_ORBITAL_SAVED_HOST__.bodyExtras = {};
      return window.__AGY_ORBITAL_SAVED_HOST__;
    };

    const COMPETING_HTML_ATTRS = ['data-er-variant', 'data-prism-theme', 'data-theme-canvas'];
    const COMPETING_BODY_ATTRS = ['data-agy-home-glow', 'data-pv-deepsea'];

    const captureHostStateIfNeeded = (html, body) => {
      if (!html) return;
      const saved = getSavedHostState();
      const curTheme = html.getAttribute('data-agy-theme');
      const curScope = html.getAttribute('data-agy-scope');
      if (curTheme && curTheme !== 'off' && curTheme !== ORB_ID) {
        saved.theme = curTheme;
      }
      if (curScope && curScope !== 'full') {
        saved.scope = curScope;
      }
      for (let i = 0; i < COMPETING_HTML_ATTRS.length; i += 1) {
        const attr = COMPETING_HTML_ATTRS[i];
        if (html.hasAttribute(attr)) {
          saved.htmlExtras[attr] = html.getAttribute(attr);
        }
      }
      if (body) {
        for (let i = 0; i < COMPETING_BODY_ATTRS.length; i += 1) {
          const attr = COMPETING_BODY_ATTRS[i];
          if (body.hasAttribute(attr)) {
            saved.bodyExtras[attr] = body.getAttribute(attr);
          }
        }
      }
      saved.captured = true;
    };

    const parkCompetingHostAttrs = (html, body) => {
      if (html) {
        for (let i = 0; i < COMPETING_HTML_ATTRS.length; i += 1) {
          const attr = COMPETING_HTML_ATTRS[i];
          if (html.hasAttribute(attr)) html.removeAttribute(attr);
        }
      }
      if (body) {
        for (let i = 0; i < COMPETING_BODY_ATTRS.length; i += 1) {
          const attr = COMPETING_BODY_ATTRS[i];
          if (body.hasAttribute(attr)) body.removeAttribute(attr);
        }
      }
    };

    const restoreHostState = (html, body) => {
      if (!html) return;
      const saved = getSavedHostState();
      if (saved.theme) {
        if (html.getAttribute('data-agy-theme') !== saved.theme) html.setAttribute('data-agy-theme', saved.theme);
      } else if (html.getAttribute('data-agy-theme') === 'off') {
        html.removeAttribute('data-agy-theme');
      }
      if (saved.scope) {
        if (html.getAttribute('data-agy-scope') !== saved.scope) html.setAttribute('data-agy-scope', saved.scope);
      } else if (html.getAttribute('data-agy-scope') === 'full') {
        html.removeAttribute('data-agy-scope');
      }
      const htmlExtras = saved.htmlExtras || {};
      const htmlKeys = Object.keys(htmlExtras);
      for (let i = 0; i < htmlKeys.length; i += 1) {
        const attr = htmlKeys[i];
        const val = htmlExtras[attr];
        if (val !== null && val !== undefined && html.getAttribute(attr) !== val) {
          html.setAttribute(attr, val);
        }
      }
      if (body) {
        const bodyExtras = saved.bodyExtras || {};
        const bodyKeys = Object.keys(bodyExtras);
        for (let i = 0; i < bodyKeys.length; i += 1) {
          const attr = bodyKeys[i];
          const val = bodyExtras[attr];
          if (val !== null && val !== undefined && body.getAttribute(attr) !== val) {
            body.setAttribute(attr, val);
          }
        }
      }
    };

    // Reversible runtime suppression of competing third-party skin stylesheets in ONLINE (100% restored in STANDBY/teardown)
    const getSuppressedSkinMap = () => {
      if (!(window.__AGY_ORBITAL_SUPPRESSED_SKINS__ instanceof Map)) {
        window.__AGY_ORBITAL_SUPPRESSED_SKINS__ = new Map();
      }
      return window.__AGY_ORBITAL_SUPPRESSED_SKINS__;
    };

    const SAFE_COEXIST_STYLE_RX =
      /^(?:agy-orbital-css|hakimi-universe-features-css|agy-custom-ui-style|agy-cq-style|agy-input-stats-bar-style|ag-context-meter|agy-meme|hakimi-pet|quotabuddy|gemini-neko)/i;
    const COMPETING_SKIN_ID_RX = new RegExp(
      `^(?:agy-new-themes-fonts|agy-new-themes-style|agy-theme-canvas|theme-canvas|${'obs'}idian-prism|prism-theme|prism-skin|prism-ch\\d|prism-css|deepsea-tui|custom-theme|nebula-theme|kanagawa-theme|bauhaus-theme|edgerunners-theme|skin-)`,
      'i',
    );

    const isCompetingSkinStyleNode = (node) => {
      if (!node || node.nodeType !== 1) return false;
      const tag = node.tagName;
      if (tag !== 'STYLE' && !(tag === 'LINK' && String(node.getAttribute('rel') || '').toLowerCase() === 'stylesheet')) {
        return false;
      }
      const id = String(node.id || '');
      if (id && SAFE_COEXIST_STYLE_RX.test(id)) return false;
      if (
        node.hasAttribute('data-orb-standby-css') ||
        node.hasAttribute('data-agy-density-style') ||
        node.hasAttribute('data-agy-panel-style')
      ) {
        return false;
      }
      if (tag === 'LINK') {
        const href = String(node.getAttribute('href') || '');
        if (href.startsWith('/') || href.startsWith('./')) return false;
        if (id && COMPETING_SKIN_ID_RX.test(id)) return true;
        return false;
      }
      if (id && COMPETING_SKIN_ID_RX.test(id)) return true;
      const prismKey = `data-${'obs'}idian-prism`;
      const prismPluginRx = new RegExp(`(?:^dsh-skin-|${'obs'}idian-prism|theme-canvas)`, 'i');
      if (
        node.hasAttribute('data-agy-custom-css') ||
        node.hasAttribute('data-theme-canvas') ||
        node.hasAttribute('data-agy-theme-css') ||
        node.hasAttribute(prismKey) ||
        node.hasAttribute('data-prism-style') ||
        node.hasAttribute('data-skin-style') ||
        node.hasAttribute('data-theme-plugin')
      ) {
        return true;
      }
      const pluginAttr = String(node.getAttribute('data-plugin') || '');
      if (pluginAttr && prismPluginRx.test(pluginAttr)) return true;
      return false;
    };

    let repinningHead = false;
    const pinOrbitalCssToHeadTail = () => {
      if (repinningHead || !document.head) return;
      const orbCssEl = document.getElementById('agy-orbital-css');
      // Never detach/re-append an already-connected 256KB stylesheet in <head>:
      // moving a connected <style> triggers a 1-frame CSSOM teardown/rebuild full-screen flash in Chromium.
      if (!orbCssEl || orbCssEl.parentNode === document.head) return;
      repinningHead = true;
      try {
        document.head.appendChild(orbCssEl);
      } catch (err) {
        orbCatch('css.repinHeadTail', err);
      } finally {
        repinningHead = false;
      }
    };

    const suppressCompetingSkinNode = (el) => {
      if (!isCompetingSkinStyleNode(el)) return false;
      const suppressed = getSuppressedSkinMap();
      if (!suppressed.has(el)) {
        suppressed.set(el, Boolean(el.disabled));
      }
      if (!el.disabled) {
        try { el.disabled = true; } catch (err) { orbCatch('skin.suppress', err); }
      }
      return true;
    };

    const pruneSuppressedSkins = () => {
      const suppressed = getSuppressedSkinMap();
      for (const [el, disabled] of suppressed) {
        if (el.parentNode === document.head) continue;
        suppressed.delete(el);
        try { el.disabled = disabled; } catch (err) { orbCatch('skin.restore', err); }
      }
    };

    const suppressCompetingSkins = (allowInitialRepin = true) => {
      if (!document.head) return;
      pruneSuppressedSkins();
      const children = document.head.children;
      for (let i = 0; i < children.length; i += 1) {
        suppressCompetingSkinNode(children[i]);
      }
      if (allowInitialRepin) pinOrbitalCssToHeadTail();
    };

    const restoreCompetingSkins = () => {
      const suppressed = getSuppressedSkinMap();
      suppressed.forEach((prevDisabled, el) => {
        try {
          if (el && el.isConnected !== false) {
            el.disabled = Boolean(prevDisabled);
          }
        } catch (err) {
          orbCatch('skin.restore', err);
        }
      });
      suppressed.clear();
    };

    const detachHeadPriorityObserver = () => {
      if (window.__AGY_ORBITAL_HEAD_OBSERVER__ && typeof window.__AGY_ORBITAL_HEAD_OBSERVER__.disconnect === 'function') {
        try { window.__AGY_ORBITAL_HEAD_OBSERVER__.disconnect(); } catch (err) { orbCatch('headObserver.disconnect', err); }
      }
      window.__AGY_ORBITAL_HEAD_OBSERVER__ = null;
    };

    const attachHeadPriorityObserver = () => {
      if (!document.head || typeof MutationObserver !== 'function') return;
      if (window.__AGY_ORBITAL_HEAD_OBSERVER__) return;
      const obs = new MutationObserver((records) => {
        if (obs !== window.__AGY_ORBITAL_HEAD_OBSERVER__ || repinningHead || !isOrbitalActive()) return;
        pruneSuppressedSkins();
        try {
          for (let i = 0; i < records.length; i += 1) {
            const added = records[i] && records[i].addedNodes;
            if (!added || !added.length) continue;
            for (let j = 0; j < added.length; j += 1) {
              // Suppress competing skins strictly in place without detaching/re-appending 253KB #agy-orbital-css (prevents 1-frame full-screen CSSOM flash)
              if (added[j].parentNode === document.head) suppressCompetingSkinNode(added[j]);
            }
          }
        } catch (err) {
          orbCatch('headObserver.sync', err);
        }
      });
      obs.observe(document.head, { childList: true });
      window.__AGY_ORBITAL_HEAD_OBSERVER__ = obs;
    };

    const isOrbitalActive = () => {
      if (isStandaloneMode()) return Boolean(settings.enabled);
      return Boolean(document.documentElement && document.documentElement.getAttribute('data-agy-theme') === ORB_ID);
    };

    const syncStageLifecycle = (active) => {
      if (!stageController) return;
      try {
        if (isStandaloneMode()) {
          // In Standalone Plugin mode, sidebar entry + settings view remain mounted even in standby (enabled: false)
          stageController.mount({ skinActive: Boolean(active) });
        } else if (active) {
          stageController.mount({ skinActive: true });
        } else {
          stageController.unmount();
        }
      } catch (err) {
        orbCatch('stage.lifecycle', err);
      }
    };

    const setOrCleanAttr = (el, name, val) => {
      if (!el) return;
      if (val === null || val === undefined) {
        if (el.hasAttribute(name)) el.removeAttribute(name);
      } else if (el.getAttribute(name) !== val) {
        el.setAttribute(name, val);
      }
    };

    const STANDBY_CSS_ATTR = 'data-orb-standby-css';
    const syncStandbyStylesheet = (active) => {
      if (!isStandaloneMode() || !document.head) return;
      try {
        const mainCss = document.getElementById('agy-orbital-css');
        const standbyCssText = typeof AGY_ORBITAL_STANDBY_CSS === 'string' ? AGY_ORBITAL_STANDBY_CSS : '';
        let standbyEl = document.head.querySelector(`style[${STANDBY_CSS_ATTR}="1"]`);
        if (active) {
          if (mainCss) mainCss.disabled = false;
          if (standbyEl && standbyEl.parentNode) standbyEl.parentNode.removeChild(standbyEl);
        } else {
          if (standbyCssText) {
            if (!standbyEl) {
              standbyEl = document.createElement('style');
              standbyEl.setAttribute(STANDBY_CSS_ATTR, '1');
              standbyEl.textContent = standbyCssText;
              document.head.appendChild(standbyEl);
            } else if (standbyEl.textContent !== standbyCssText) {
              standbyEl.textContent = standbyCssText;
            }
            standbyEl.disabled = false;
            if (mainCss) mainCss.disabled = true;
          }
        }
      } catch (err) {
        orbCatch('css.standbyToggle', err);
      }
    };

    const syncOrbitalBodyAttrs = (persistShadowFlag) => {
      if (syncingAttrs) return;
      syncingAttrs = true;
      try {
        const html = document.documentElement;
        const body = document.body;
        const standalone = isStandaloneMode();
        const active = isOrbitalActive();

        syncStandbyStylesheet(active);

        if (persistShadowFlag && !standalone) {
          safeSetStorage(ORB_ACTIVE_STORE, active ? '1' : '0');
        }

        if (standalone) {
          setOrCleanAttr(html, 'data-orb-standalone', '1');
        } else {
          setOrCleanAttr(html, 'data-orb-standalone', null);
          setOrCleanAttr(html, 'data-orb-active', null);
        }

        setOrCleanAttr(html, 'data-orb-motion', null);
        setOrCleanAttr(body, 'data-orb-motion', null);
        setOrCleanAttr(html, 'data-orb-access-tint', null);
        setOrCleanAttr(html, 'data-orb-christmas', null);

        if (active) {
          if (standalone) {
            captureHostStateIfNeeded(html, body);
            setOrCleanAttr(html, 'data-orb-active', '1');
            // Park any coexisting community-kit / Theme Canvas skin cleanly without touching disk files
            if (html && html.hasAttribute('data-agy-theme') && html.getAttribute('data-agy-theme') !== 'off') {
              setOrCleanAttr(html, 'data-agy-theme', 'off');
            }
            if (html && html.getAttribute('data-agy-scope') === 'minimal') {
              setOrCleanAttr(html, 'data-agy-scope', 'full');
            }
            parkCompetingHostAttrs(html, body);
            suppressCompetingSkins();
            attachHeadPriorityObserver();
          }
          setOrCleanAttr(body, 'data-agy-orbital', '1');
          setOrCleanAttr(body, 'data-orbital-element', settings.element);
          setOrCleanAttr(html, 'data-orbital-element', settings.element);
          setOrCleanAttr(body, 'data-orb-px-polarity', settings.pixelPolarity);
          setOrCleanAttr(html, 'data-orb-px-polarity', settings.pixelPolarity);
          setOrCleanAttr(html, 'data-orb-hero', settings.showHero !== false ? '1' : '0');
          setOrCleanAttr(body, 'data-agy-crt', settings.crtEnhanced ? 'on' : 'off');
          setOrCleanAttr(body, 'data-agy-crt-scanlines', settings.crtScanlines ? 'on' : 'off');
          setOrCleanAttr(html, 'data-hu-liquid', settings.liquidGlass ? 'on' : 'off');
          setOrCleanAttr(body, 'data-orb-statusbar', settings.showStatusBar ? 'on' : 'off');
          setOrCleanAttr(html, 'data-orb-statusbar', settings.showStatusBar ? 'on' : 'off');
        } else {
          if (standalone) {
            detachHeadPriorityObserver();
            restoreCompetingSkins();
            setOrCleanAttr(html, 'data-orb-active', null);
            restoreHostState(html, body);
          }
          setOrCleanAttr(body, 'data-agy-orbital', null);
          setOrCleanAttr(body, 'data-orbital-element', null);
          setOrCleanAttr(html, 'data-orbital-element', null);
          setOrCleanAttr(body, 'data-orb-px-polarity', null);
          setOrCleanAttr(html, 'data-orb-px-polarity', null);
          setOrCleanAttr(html, 'data-orb-eink-flash', null);
          setOrCleanAttr(html, 'data-orb-hero', null);
          setOrCleanAttr(body, 'data-agy-crt', null);
          setOrCleanAttr(body, 'data-agy-crt-scanlines', null);
          setOrCleanAttr(html, 'data-hu-liquid', settings.liquidGlass ? 'on' : 'off');
          setOrCleanAttr(body, 'data-orb-statusbar', null);
          setOrCleanAttr(body, 'data-orb-access', null);
          setOrCleanAttr(body, 'data-orb-wait', null);
          setOrCleanAttr(html, 'data-orb-statusbar', null);
          setOrCleanAttr(html, 'data-orb-empty', null);
          setOrCleanAttr(html, 'data-orb-access', null);
          setOrCleanAttr(html, 'data-orb-wait', null);
          setOrCleanAttr(html, 'data-orb-browser-hole', null);
          setOrCleanAttr(html, 'data-orb-neko-stats', null);
          setOrCleanAttr(html, 'data-orb-neko-pet', null);
          setOrCleanAttr(html, 'data-orb-input-stats', null);
        }

        syncStageLifecycle(active);
      } finally {
        syncingAttrs = false;
      }
    };

    let einkFlashTimer = 0;
    const triggerEinkPolarityPulse = () => {
      const html = document.documentElement;
      if (!html) return;
      if (einkFlashTimer) {
        clearTimeout(einkFlashTimer);
        einkFlashTimer = 0;
      }
      if (html.getAttribute('data-agy-motion') === 'off' || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
        setOrCleanAttr(html, 'data-orb-eink-flash', null);
        return;
      }
      if (html.hasAttribute('data-orb-eink-flash')) {
        setOrCleanAttr(html, 'data-orb-eink-flash', null);
        void html.offsetWidth;
      }
      setOrCleanAttr(html, 'data-orb-eink-flash', '1');
      einkFlashTimer = setTimeout(() => {
        einkFlashTimer = 0;
        setOrCleanAttr(document.documentElement, 'data-orb-eink-flash', null);
      }, 155);
    };

    const getSettingsSnapshot = () => ({ ...settings });

    const applySettingsPatch = (patch) => {
      if (!patch || typeof patch !== 'object') return getSettingsSnapshot();
      const changed = [];
      const next = { ...settings };

      if (Object.prototype.hasOwnProperty.call(patch, 'enabled')) {
        const v = normalizeBool(patch.enabled, next.enabled);
        if (v !== next.enabled) { next.enabled = v; changed.push('enabled'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'element')) {
        const v = normalizeElement(patch.element);
        if (v !== next.element) { next.element = v; changed.push('element'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'pixelPolarity')) {
        const v = normalizePixelPolarity(patch.pixelPolarity);
        if (v !== next.pixelPolarity) { next.pixelPolarity = v; changed.push('pixelPolarity'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'showHero')) {
        const v = normalizeBool(patch.showHero, next.showHero);
        if (v !== next.showHero) { next.showHero = v; changed.push('showHero'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'guestNetwork')) {
        const v = normalizeBool(patch.guestNetwork, next.guestNetwork);
        if (v !== next.guestNetwork) { next.guestNetwork = v; changed.push('guestNetwork'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'showStatusBar')) {
        const v = normalizeBool(patch.showStatusBar, next.showStatusBar);
        if (v !== next.showStatusBar) { next.showStatusBar = v; changed.push('showStatusBar'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'resumeLastSession')) {
        const v = normalizeBool(patch.resumeLastSession, next.resumeLastSession);
        if (v !== next.resumeLastSession) { next.resumeLastSession = v; changed.push('resumeLastSession'); }
      }
      const stagePatch = AGY_ORBITAL_CORE.normalizeStageSettings(patch);
      for (const key of ['heroStageMode', 'terminalRenderer']) {
        if (!Object.prototype.hasOwnProperty.call(patch, key)) continue;
        const value = stagePatch[key];
        if (next[key] !== value) { next[key] = value; changed.push(key); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'accessMode')) {
        const v = normalizeAccess(patch.accessMode);
        if (v !== next.accessMode) { next.accessMode = v; changed.push('accessMode'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'crtScanlines')) {
        const v = normalizeBool(patch.crtScanlines, next.crtScanlines);
        if (v !== next.crtScanlines) { next.crtScanlines = v; changed.push('crtScanlines'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'crtEnhanced')) {
        const v = normalizeBool(patch.crtEnhanced, next.crtEnhanced);
        if (v !== next.crtEnhanced) { next.crtEnhanced = v; changed.push('crtEnhanced'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'liquidGlass')) {
        const v = normalizeBool(patch.liquidGlass, next.liquidGlass);
        if (v !== next.liquidGlass) { next.liquidGlass = v; changed.push('liquidGlass'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'bootIntro')) {
        const v = normalizeBool(patch.bootIntro, next.bootIntro);
        if (v !== next.bootIntro) { next.bootIntro = v; changed.push('bootIntro'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'bootIntroStyle')) {
        const v = normalizeBootIntroStyle(patch.bootIntroStyle);
        if (v !== next.bootIntroStyle) { next.bootIntroStyle = v; changed.push('bootIntroStyle'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'pixelSky')) {
        const v = normalizeBool(patch.pixelSky, next.pixelSky);
        if (v !== next.pixelSky) { next.pixelSky = v; changed.push('pixelSky'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'pixelSkyMode')) {
        const v = normalizePixelSkyMode(patch.pixelSkyMode);
        if (v !== next.pixelSkyMode) { next.pixelSkyMode = v; changed.push('pixelSkyMode'); }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'autoCheckUpdate') && next.autoCheckUpdate !== (patch.autoCheckUpdate === true)) {
        next.autoCheckUpdate = patch.autoCheckUpdate === true;
        changed.push('autoCheckUpdate');
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'weatherConsent')) {
        const v = patch.weatherConsent === true;
        if (v !== next.weatherConsent) { next.weatherConsent = v; changed.push('weatherConsent'); }
        if (!v && next.pixelSkyMode === 'auto') {
          next.pixelSkyMode = 'starfield';
          if (!changed.includes('pixelSkyMode')) changed.push('pixelSkyMode');
        }
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'statsCapMode')) {
        const mode = patch.statsCapMode === 'physical' ? 'physical' : 'compact';
        if (next.statsCapMode !== mode) {
          next.statsCapMode = mode;
          changed.push('statsCapMode');
        }
      }
      for (const fk of ['featModelPicker', 'featCodexQuote', 'featFileCtx', 'featStatsBar', 'featChronicle']) {
        if (Object.prototype.hasOwnProperty.call(patch, fk)) {
          const v = normalizeBool(patch[fk], next[fk]);
          if (v !== next[fk]) { next[fk] = v; changed.push(fk); }
        }
      }

      if (Object.hasOwn(patch, 'chronicleConsent') && next.chronicleConsent !== (patch.chronicleConsent === true)) {
        next.chronicleConsent = patch.chronicleConsent === true;
        changed.push('chronicleConsent');
      }

      const faucets = sanitizeFaucets(patch);
      for (const key of Object.keys(FAUCET_DEFAULTS)) {
        if (Object.hasOwn(patch, key) && next[key] !== faucets[key]) {
          next[key] = faucets[key];
          changed.push(key);
        }
      }

      settings = next;
      if (changed.includes('weatherConsent') && !settings.weatherConsent) {
        window.__AGY_PIXEL_ENGINES__?.clearWeatherCache?.();
      }
      const stamped = consentKeys.filter(key => Object.hasOwn(patch, key) && (changed.includes(key) || patch[key] === false));
      const updatedAt = Math.max(Date.now(), Number(window.__AGY_ORBITAL_SETTINGS_UPDATED_AT__) || 0, ...stamped.map(key => (consentTimestamps[key] || 0) + 1));
      for (const key of stamped) consentTimestamps[key] = updatedAt;
      if (stamped.length) {
        pendingConsent = String(updatedAt);
        safeSetStorage(pendingKey, pendingConsent);
        syncing = null;
      }
      persistSettings(updatedAt, consentTimestamps, stamped.length > 0);
      syncOrbitalBodyAttrs(false);
      if (
        next.element === 'pixel' &&
        (changed.includes('pixelPolarity') || (changed.includes('element') && next.pixelPolarity !== 'ink'))
      ) {
        triggerEinkPolarityPulse();
      }

      notifySettings(changed, Object.hasOwn(patch, 'element'));
      return getSettingsSnapshot();
    };

    const notifySettings = (changed, pickedElement = false) => {
      if (window.__HAKIMI_UNIVERSE_FEATURES__ && typeof window.__HAKIMI_UNIVERSE_FEATURES__.sync === 'function') {
        try {
          window.__HAKIMI_UNIVERSE_FEATURES__.sync(getSettingsSnapshot(), changed);
        } catch (err) {
          orbCatch('features.sync', err);
        }
      }

      if (stageController && typeof stageController.onSettingsChange === 'function') {
        try {
          stageController.onSettingsChange(getSettingsSnapshot(), changed, pickedElement);
        } catch (err) {
          orbCatch('stage.onSettingsChange', err);
        }
      }
    };

    const onConsentStorage = event => {
      if (event.key !== ORB_SETTINGS_STORE || !event.newValue) return;
      let incoming;
      try { incoming = JSON.parse(event.newValue); } catch { return; }
      const changed = [];
      if (Number.isFinite(incoming?._updatedAt) && incoming._updatedAt >= (window.__AGY_ORBITAL_SETTINGS_UPDATED_AT__ || 0)) {
        const next = normalizeSettingsObject(incoming);
        for (const key of Object.keys(next)) {
          if (!Object.hasOwn(incoming, key) || consentKeys.includes(key) || settings[key] === next[key]) continue;
          settings[key] = next[key];
          changed.push(key);
        }
        window.__AGY_ORBITAL_SETTINGS_UPDATED_AT__ = incoming._updatedAt;
      }
      for (const key of consentKeys) {
        if (!incoming || !Object.hasOwn(incoming, key)) continue;
        const ts = consentTime(incoming, key);
        const current = consentTimestamps[key] || 0;
        const value = incoming[key] === true;
        if (ts < current || (ts === current && value)) continue;
        if (ts) consentTimestamps[key] = ts;
        if (settings[key] === value) continue;
        settings[key] = value;
        changed.push(key);
      }
      const disk = window.__AGY_ORBITAL_DISK_SETTINGS__;
      window.__AGY_ORBITAL_DISK_SETTINGS__ = { ...disk, ...settings, ...privacySnapshot(settings), _updatedAt: window.__AGY_ORBITAL_SETTINGS_UPDATED_AT__ };
      if (!changed.length) return;
      if (changed.includes('weatherConsent') && !settings.weatherConsent) {
        window.__AGY_PIXEL_ENGINES__?.clearWeatherCache?.();
        if (settings.pixelSkyMode === 'auto') {
          settings.pixelSkyMode = 'starfield';
          changed.push('pixelSkyMode');
        }
      }
      syncOrbitalBodyAttrs(false);
      notifySettings(changed);
    };
    void flushConsent();
    const previousListener = window.__AGY_ORBITAL_CONSENT_LISTENER__;
    if (previousListener) window.removeEventListener('storage', previousListener);
    window.__AGY_ORBITAL_CONSENT_LISTENER__ = onConsentStorage;
    window.addEventListener('storage', onConsentStorage);

    detachHeadPriorityObserver();
    // Tear down any previous hot-reloaded stage instance BEFORE replacing __AGY_ORBITAL_INTERNAL__
    // so hot-reload NEVER leaks zombie timers, observers, or document capture listeners.
    if (
      window.__AGY_ORBITAL_INTERNAL__ &&
      typeof window.__AGY_ORBITAL_INTERNAL__.unmountCurrentStage === 'function'
    ) {
      try {
        window.__AGY_ORBITAL_INTERNAL__.unmountCurrentStage();
      } catch (err) {
        orbCatch('hotReload.unmountPrevStage', err);
      }
    }

    // Internal bridge for orbital-stage.js (L3 stage, L4 CRT & Settings Modal lifecycle)
    window.__AGY_ORBITAL_INTERNAL__ = {
      flushConsent,
      version: ORB_VERSION,
      defaults: DEFAULT_SETTINGS,
      isDebugEnabled,
      orbCatch,
      orbLog,
      classifyCatchScope,
      getCatchCounts() {
        return { ...catchCounts };
      },
      getLastError() {
        return lastError ? { ...lastError } : null;
      },
      getDiagErrors() {
        return diagErrors.slice();
      },
      getSettings: getSettingsSnapshot,
      updateSettings: applySettingsPatch,
      getLastSession: getLastSessionSnapshot,
      saveLastSession,
      clearLastSession,
      resetSettings() {
        return applySettingsPatch({ ...DEFAULT_SETTINGS });
      },
      resetSkinSettings() {
        return applySettingsPatch({ ...SKIN_SETTINGS_DEFAULTS });
      },
      resetFeatureSettings() {
        return applySettingsPatch({ ...FEATURE_SETTINGS_DEFAULTS });
      },
      unmountCurrentStage() {
        if (stageController && typeof stageController.unmount === 'function') {
          try {
            stageController.unmount();
          } catch (err) {
            orbCatch('stage.unmountCurrent', err);
          }
          stageController = null;
        }
      },
      registerStage(ctrl) {
        try {
          if (stageController && stageController !== ctrl && typeof stageController.unmount === 'function') {
            stageController.unmount();
          }
          stageController = ctrl;
          syncStageLifecycle(isOrbitalActive());
        } catch (err) {
          orbCatch('stage.register', err);
        }
      },
      activateStandalone() {
        syncOrbitalBodyAttrs(false);
        return Boolean(stageController && typeof stageController.isMounted === 'function' && stageController.isMounted());
      },
    };

    // Initial sync (persist shadow flag only if orbital is currently active, preserving clean install)
    syncOrbitalBodyAttrs(isOrbitalActive());

    if (window.__AGY_ORBITAL_THEME_OBSERVER__ && typeof window.__AGY_ORBITAL_THEME_OBSERVER__.disconnect === 'function') {
      try { window.__AGY_ORBITAL_THEME_OBSERVER__.disconnect(); } catch (err) { orbCatch('themeObserver.disconnect', err); }
    }

    if (typeof MutationObserver === 'function' && document.documentElement) {
      const themeObserver = new MutationObserver(() => {
        try {
          syncOrbitalBodyAttrs(true);
        } catch (err) {
          orbCatch('themeObserver.sync', err);
        }
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-agy-theme', 'data-agy-scope', 'data-er-variant', 'data-prism-theme', 'data-theme-canvas'],
      });
      window.__AGY_ORBITAL_THEME_OBSERVER__ = themeObserver;
    }

    // 4. Console & Extension API
    window.__AGY_ORBITAL__ = {
      version: ORB_VERSION,
      openDiagnostics() {
        try {
          if (stageController && typeof stageController.openDiagnostics === 'function') {
            return stageController.openDiagnostics();
          }
        } catch (err) {
          orbCatch('api.openDiagnostics', err);
        }
        return false;
      },
      closeDiagnostics() {
        try {
          if (stageController && typeof stageController.closeDiagnostics === 'function') {
            return stageController.closeDiagnostics();
          }
        } catch (err) {
          orbCatch('api.closeDiagnostics', err);
        }
        return false;
      },
      toggleDiagnostics() {
        try {
          if (stageController && typeof stageController.toggleDiagnostics === 'function') {
            return stageController.toggleDiagnostics();
          }
        } catch (err) {
          orbCatch('api.toggleDiagnostics', err);
        }
        return false;
      },
      exportDiagnosticsText() {
        return stageController.exportDiagnosticsText();
      },
      getDiagnostics() {
        try {
          const stageDiag =
            stageController && typeof stageController.getDiagnostics === 'function'
              ? stageController.getDiagnostics()
              : {};
          return {
            version: ORB_VERSION,
            mode: isOrbitalActive() ? 'ONLINE' : 'STANDBY',
            ...stageDiag,
            conflicts: window.__HAKIMI_UNIVERSE_FEATURES__?.status().conflicts || [],
            catchCounts: { ...catchCounts },
            lastError: lastError ? { ...lastError } : null,
            diagErrors: diagErrors.slice(),
          };
        } catch (err) {
          orbCatch('api.getDiagnostics', err);
          return {
            version: ORB_VERSION,
            mode: isOrbitalActive() ? 'ONLINE' : 'STANDBY',
            catchCounts: { ...catchCounts },
            lastError: lastError ? { ...lastError } : null,
            diagErrors: diagErrors.slice(),
          };
        }
      },
      getStoryState() {
        try {
          if (stageController && typeof stageController.getStoryState === 'function') {
            return stageController.getStoryState();
          }
        } catch (err) {
          orbCatch('api.getStoryState', err);
        }
        return null;
      },
      getStatusBarState() {
        try {
          if (stageController && typeof stageController.getStatusBarState === 'function') {
            return stageController.getStatusBarState();
          }
        } catch (err) {
          orbCatch('api.getStatusBarState', err);
        }
        return null;
      },
      recordCatch(scope, err) {
        orbCatch(scope || 'other.manual', err instanceof Error ? err : new Error(String(err || 'injected error')));
        return { catchCounts: { ...catchCounts }, lastError: lastError ? { ...lastError } : null };
      },
      setEnabled(enabled) {
        try {
          applySettingsPatch({ enabled: Boolean(enabled) });
        } catch (err) {
          orbCatch('api.setEnabled', err);
        }
        return Boolean(settings.enabled);
      },
      getEnabled() {
        return Boolean(settings.enabled);
      },
      teardownStandalone() {
        window.removeEventListener('storage', onConsentStorage);
        if (window.__AGY_ORBITAL_CONSENT_LISTENER__ === onConsentStorage) delete window.__AGY_ORBITAL_CONSENT_LISTENER__;
        try {
          if (window.__HAKIMI_UNIVERSE_FEATURES__ && typeof window.__HAKIMI_UNIVERSE_FEATURES__.teardown === 'function') {
            try { window.__HAKIMI_UNIVERSE_FEATURES__.teardown(); } catch (err) { orbCatch('features.teardown', err); }
          }
          if (window.__AGY_ORBITAL_THEME_OBSERVER__ && typeof window.__AGY_ORBITAL_THEME_OBSERVER__.disconnect === 'function') {
            window.__AGY_ORBITAL_THEME_OBSERVER__.disconnect();
            window.__AGY_ORBITAL_THEME_OBSERVER__ = null;
          }
          detachHeadPriorityObserver();
          restoreCompetingSkins();
          if (stageController && typeof stageController.unmount === 'function') {
            stageController.unmount();
          }
          const html = document.documentElement;
          const body = document.body;
          restoreHostState(html, body);
          setOrCleanAttr(html, 'data-orb-standalone', null);
          setOrCleanAttr(html, 'data-orb-active', null);
          setOrCleanAttr(html, 'data-orb-statusbar', null);
          setOrCleanAttr(html, 'data-orb-empty', null);
          setOrCleanAttr(html, 'data-orb-access', null);
          setOrCleanAttr(html, 'data-orb-wait', null);
          setOrCleanAttr(html, 'data-orb-browser-hole', null);
          setOrCleanAttr(html, 'data-orb-neko-stats', null);
          setOrCleanAttr(html, 'data-orb-neko-pet', null);
          setOrCleanAttr(html, 'data-orb-input-stats', null);
          if (einkFlashTimer) {
            clearTimeout(einkFlashTimer);
            einkFlashTimer = 0;
          }
          setOrCleanAttr(body, 'data-agy-orbital', null);
          setOrCleanAttr(body, 'data-orbital-element', null);
          setOrCleanAttr(html, 'data-orbital-element', null);
          setOrCleanAttr(body, 'data-orb-px-polarity', null);
          setOrCleanAttr(html, 'data-orb-px-polarity', null);
          setOrCleanAttr(html, 'data-orb-eink-flash', null);
          setOrCleanAttr(html, 'data-orb-hero', null);
          setOrCleanAttr(body, 'data-agy-crt', null);
          setOrCleanAttr(body, 'data-agy-crt-scanlines', null);
          setOrCleanAttr(html, 'data-hu-liquid', null);
          setOrCleanAttr(body, 'data-orb-statusbar', null);
          setOrCleanAttr(body, 'data-orb-access', null);
          setOrCleanAttr(body, 'data-orb-wait', null);
          const cssEl = document.getElementById('agy-orbital-css');
          if (cssEl && cssEl.parentNode) cssEl.parentNode.removeChild(cssEl);
          const standbyCssEl = document.head && document.head.querySelector(`style[${STANDBY_CSS_ATTR}="1"]`);
          if (standbyCssEl && standbyCssEl.parentNode) standbyCssEl.parentNode.removeChild(standbyCssEl);
          window.__AGY_ORBITAL_STANDALONE__ = false;
          return true;
        } catch (err) {
          orbCatch('api.teardownStandalone', err);
          return false;
        }
      },
      setDebug(enabled) {
        const on = Boolean(enabled);
        window.__AGY_ORBITAL_DEBUG__ = on;
        safeSetStorage(ORB_DEBUG_STORE, on ? '1' : '0');
        return on;
      },
      getDebug() {
        return isDebugEnabled();
      },
      getSettings() {
        return getSettingsSnapshot();
      },
      getLastSession() {
        return getLastSessionSnapshot();
      },
      saveLastSession(info) {
        return saveLastSession(info);
      },
      clearLastSession() {
        return clearLastSession();
      },
      attemptColdResume() {
        try {
          if (stageController && typeof stageController.attemptColdResume === 'function') {
            return stageController.attemptColdResume();
          }
        } catch (err) {
          orbCatch('api.attemptColdResume', err);
        }
        return false;
      },
      updateSettings(patch) {
        try {
          return applySettingsPatch(patch);
        } catch (err) {
          orbCatch('api.updateSettings', err);
          return getSettingsSnapshot();
        }
      },
      resetSettings() {
        try {
          return applySettingsPatch({ ...DEFAULT_SETTINGS });
        } catch (err) {
          orbCatch('api.resetSettings', err);
          return getSettingsSnapshot();
        }
      },
      openSettings() {
        try {
          if (stageController && typeof stageController.openSettings === 'function') {
            return stageController.openSettings();
          }
        } catch (err) {
          orbCatch('api.openSettings', err);
        }
        return false;
      },
      closeSettings() {
        try {
          if (stageController && typeof stageController.closeSettings === 'function') {
            return stageController.closeSettings();
          }
        } catch (err) {
          orbCatch('api.closeSettings', err);
        }
        return false;
      },
      setElement(el) {
        try {
          applySettingsPatch({ element: el });
        } catch (err) {
          orbCatch('api.setElement', err);
        }
        return settings.element;
      },
      getElement() {
        return settings.element;
      },
      setCrt(mode) {
        try {
          const on = normalizeCrt(mode) === 'on';
          applySettingsPatch({ crtEnhanced: on });
        } catch (err) {
          orbCatch('api.setCrt', err);
        }
        return settings.crtEnhanced ? 'on' : 'off';
      },
      getCrt() {
        return settings.crtEnhanced ? 'on' : 'off';
      },
      setMood(mood) {
        try {
          if (stageController && typeof stageController.setMood === 'function') {
            return stageController.setMood(mood);
          }
        } catch (err) {
          orbCatch('api.setMood', err);
        }
        return { mode: 'auto', active: 'default' };
      },
      getMood() {
        try {
          if (stageController && typeof stageController.getMood === 'function') {
            return stageController.getMood();
          }
        } catch (err) {
          orbCatch('api.getMood', err);
        }
        return { mode: 'auto', active: 'default' };
      },
      setAccessMode(mode) {
        try {
          applySettingsPatch({ accessMode: mode });
        } catch (err) {
          orbCatch('api.setAccessMode', err);
        }
        return settings.accessMode;
      },
      getAccessMode() {
        return settings.accessMode;
      },
      triggerGlitch(mode) {
        try {
          if (stageController && typeof stageController.triggerGlitch === 'function') {
            return stageController.triggerGlitch(mode);
          }
        } catch (err) {
          orbCatch('api.triggerGlitch', err);
        }
        return false;
      },
      listSprites() {
        try {
          if (stageController && typeof stageController.listSprites === 'function') {
            return stageController.listSprites();
          }
        } catch (err) {
          orbCatch('api.listSprites', err);
        }
        return {
          count: 0,
          slots: [],
          avatarsCount: 0,
          avatarSlots: [],
          guestsCount: 0,
          guestSlots: [],
          mode: 'hologram_placeholder',
          missingCore: ['default', 'cheerful', 'confused', 'serious'],
        };
      },
      repairSidebarEntry() {
        return Boolean(stageController?.repairSidebarEntry?.());
      },
      relayout() {
        try {
          if (stageController && typeof stageController.layoutAll === 'function') {
            stageController.layoutAll();
            return true;
          }
        } catch (err) {
          orbCatch('api.relayout', err);
        }
        return false;
      },
      playBootIntro(force = true) {
        try {
          if (stageController && typeof stageController.playBootIntro === 'function') {
            return stageController.playBootIntro(Boolean(force));
          }
        } catch (err) {
          orbCatch('api.playBootIntro', err);
        }
        return false;
      },
      status() {
        const hostTheme = document.documentElement
          ? document.documentElement.getAttribute('data-agy-theme')
          : null;
        const moodInfo = this.getMood();
        const spritesInfo = this.listSprites();
        const isEmptyScreen =
          stageController && typeof stageController.getIsEmptyScreen === 'function'
            ? stageController.getIsEmptyScreen()
            : false;
        const diag =
          stageController && typeof stageController.getDiagnostics === 'function'
            ? stageController.getDiagnostics()
            : {
                topToolbarBottom: 74,
                rightBoxRect: null,
                composerFound: Boolean(document.querySelector('.surface-composer, .surface-composer-card')),
                hasMessages: Boolean(
                  document.querySelector(
                    '[data-quotable="true"], [data-testid="planner-response-text"], .markdown-body',
                  ),
                ),
                heroVisible: false,
                sidebarVisible: false,
                brandCardVisible: false,
                sidebarEntryVisible: false,
                sidebarSettingsEntryMounted: false,
                contextMeterGuardActive: false,
                historyLoading: false,
                settingsOpen: false,
                accessMode: settings.accessMode,
                fullAccessActive: false,
                nativePermissionDetected: { detected: false, tier: 'unknown', label: '', source: 'none' },
                layoutWriteCount: 0,
                avatarsCount: 0,
                guestsCount: 0,
                welcomePhase: 'hold',
                terminalPowerState: 'off',
              };
        return {
          version: ORB_VERSION,
          standalone: isStandaloneMode(),
          enabled: Boolean(settings.enabled),
          active: isOrbitalActive(),
          hostTheme,
          element: settings.element,
          pixelPolarity: settings.pixelPolarity,
          crt: settings.crtEnhanced ? 'on' : 'off',
          settings: getSettingsSnapshot(),
          bodyOrbitalAttr: document.body ? document.body.getAttribute('data-agy-orbital') : null,
          dialCount: typeof DIAL_THEMES !== 'undefined' && Array.isArray(DIAL_THEMES) ? DIAL_THEMES.length : null,
          slotRegistered:
            typeof VALID_THEME_IDS !== 'undefined' && VALID_THEME_IDS && typeof VALID_THEME_IDS.has === 'function'
              ? VALID_THEME_IDS.has(ORB_ID)
              : false,
          stageMounted:
            stageController && typeof stageController.isMounted === 'function'
              ? stageController.isMounted()
              : false,
          isEmptyScreen,
          historyLoading: Boolean(diag.historyLoading),
          settingsOpen: Boolean(diag.settingsOpen),
          topToolbarBottom: diag.topToolbarBottom,
          rightBoxRect: diag.rightBoxRect,
          composerFound: diag.composerFound,
          hasMessages: diag.hasMessages,
          heroVisible: diag.heroVisible,
          sidebarVisible: Boolean(diag.sidebarVisible),
          brandCardVisible: diag.brandCardVisible,
          sidebarEntryVisible: Boolean(diag.sidebarEntryVisible ?? diag.sidebarSettingsEntryMounted),
          sidebarSettingsEntryMounted: Boolean(diag.sidebarSettingsEntryMounted),
          contextMeterGuardActive: Boolean(diag.contextMeterGuardActive),
          accessMode: diag.accessMode,
          heroStageMode: settings.heroStageMode,
          terminalRenderer: settings.terminalRenderer,
          heroMode: diag.heroMode,
          heroSource: diag.heroSource,
          fullAccessActive: diag.fullAccessActive,
          nativePermissionDetected: diag.nativePermissionDetected ?? { detected: false, tier: 'unknown', label: '', source: 'none' },
          layoutWriteCount: typeof diag.layoutWriteCount === 'number' ? diag.layoutWriteCount : 0,
          avatarsCount: diag.avatarsCount ?? spritesInfo.avatarsCount ?? 0,
          guestsCount: diag.guestsCount ?? spritesInfo.guestsCount ?? 0,
          welcomePhase: diag.welcomePhase ?? 'hold',
          terminalPowerState: diag.terminalPowerState ?? 'off',
          mood: moodInfo,
          spritesMode: spritesInfo.mode,
          spritesCount: spritesInfo.count,
          canary: diag.canary ?? { checked: false, missing: [], present: [] },
          perf: diag.perf ?? { heartbeatMs: 125, rectReadCount: 0, layoutCallCount: 0, pollSkipCount: 0, asciiSkipCount: 0, heartbeatTickCount: 0 },
          storyState: diag.storyState ?? null,
          guestsLoaded: diag.guestsLoaded ?? [],
          statusBarState: diag.statusBarState ?? null,
          diagPanelOpen: Boolean(diag.diagPanelOpen),
          suppressedSkinCount: getSuppressedSkinMap().size,
          catchCounts: { ...catchCounts },
          lastError: lastError ? { ...lastError } : null,
          debug: isDebugEnabled(),
          diagErrors: diagErrors.slice(),
        };
      },
    };
  } catch (err) {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn('[orbital] runtime bootstrap error:', err);
    }
  }
})();
