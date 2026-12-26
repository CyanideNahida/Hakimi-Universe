// Hakimi Orbit Standalone Stage Engine (bundled in Hakimi Universe)
// Standalone Plugin + Avatar New-Session + 5-State StatusBar & Telemetry + Externalized Copy & Error Persona +
// 5-Act Story & Claude Code/Codex Guest Shells + 125ms Perf Hardening + F8 Diagnostics Overlay
// React-safe body-mounted architecture (ZERO <main> or React subtree mutation):
//   1. #agy-orbital-frame-overlay      (z: 25, pointer-events: none) — dual TUI frames below Row-2 native toolbar
//   2. #agy-orbital-hero-stage         (z: 15) — CSS Grid dead-center Persona <-> FULL ACCESS CRT Terminal
//   3. #agy-orbital-loading-hint       (z: 15, pointer-events: none) — quiet history-loading guard hint
//   4. #agy-orbital-brand-card         (z: 26) — top-left sidebar identity card (clickable avatar = new session)
//   5. #agy-orbital-settings-view      (z: 60) — right main-pane first-class settings page (peer to Powertools)
//   6. #agy-orbital-sidebar-entry      (z: 80) — native-aligned sidebar "Hakimi Orbit" entry below Powertools
//   7. #agy-orbital-statusbar          (z: 80) — full-width 22px bottom TUI bar (5-state + telemetry, clears right 176px)
//   8. #agy-orbital-settings-fab       (z: 80) — micro settings entry shown only when status bar is hidden
//   9. #agy-orbital-crt-layer          (z: 900000, pointer-events: none) — L4 CRT scanline & vignette overlay
//  10. #agy-orbital-diag-panel         (z: 95, lazy-mounted on F8) — lightweight diagnostics overlay
(() => {
  const stageOrbCatch = (scope, err) => {
    try {
      const internal = window.__AGY_ORBITAL_INTERNAL__;
      if (internal && typeof internal.orbCatch === 'function') {
        internal.orbCatch(`stage.${scope}`, err);
        return;
      }
      if (window.__AGY_ORBITAL_DEBUG__ === true && typeof console !== 'undefined' && typeof console.warn === 'function') {
        console.warn(`[orbital] stage.${scope}:`, err);
      }
    } catch {
      // innermost logger safeguard
    }
  };

  try {
    const ORB_STAGE_VERSION = (typeof window !== 'undefined' && typeof window.__HAKIMI_UNIVERSE_VERSION__ === 'string' && window.__HAKIMI_UNIVERSE_VERSION__) || 'dev';
    const FRAME_OVERLAY_ID = 'agy-orbital-frame-overlay';
    const PIXEL_SKY_ID = 'agy-orbital-pixel-sky';
    const BRAND_CARD_ID = 'agy-orbital-brand-card';
    const SIDEBAR_ENTRY_ID = 'agy-orbital-sidebar-entry';
    const HERO_STAGE_ID = 'agy-orbital-hero-stage';
    const LOADING_HINT_ID = 'agy-orbital-loading-hint';
    const STATUSBAR_ID = 'agy-orbital-statusbar';
    const SETTINGS_FAB_ID = 'agy-orbital-settings-fab';
    const SETTINGS_VIEW_ID = 'agy-orbital-settings-view';
    const DIAG_PANEL_ID = 'agy-orbital-diag-panel';
    const LEGACY_SETTINGS_DRAWER_ID = 'agy-orbital-settings-drawer';
    const CRT_LAYER_ID = 'agy-orbital-crt-layer';
    const BOOT_INTRO_ID = 'agy-orbital-boot-intro';
    const BOOT_INTRO_SESSION_KEY = 'hu-boot-intro-played:v1';

    const ACCESS_MODE_STORE = 'agy-orbital-access-mode:v1';
    const LAST_NATIVE_PERM_STORE = 'agy-orbital-last-native-perm:v1';
    const GUEST_STATE_STORE = 'agy-orbital-guest-state:v1';
    const STORY_STATE_STORE = 'agy-orbital-story:v1';

    const HEARTBEAT_MS = 125;
    const CLOCK_INTERVAL_MS = 1000;
    const AVATAR_NEW_SESSION_DEBOUNCE_MS = 300;
    const ERROR_JITTER_MS = 600;
    const ERROR_FOLLOWUP_MS = 10000;
    const MOOD_THROTTLE_MS = 380;
    const EMPTY_THROTTLE_MS = 240;
    const CHEERFUL_HOLD_MS = 6000;
    const HISTORY_LOADING_GUARD_MS = 850;
    const HISTORY_LOADING_SWITCH_MS = 750;
    const HISTORY_LOADING_MAX_MS = 2400;
    const WELCOME_HOLD_MS = 8000;
    const WELCOME_ERASE_END_MS = 8750;
    const WELCOME_CYCLE_MS = 10000;
    const TERMINAL_POWER_ON_MS = 1500;
    const TERMINAL_FRAME_MS = 125;
    const MIN_SIDEBAR_WIDTH = 160;
    const MIN_SIDEBAR_HEIGHT = 200;
    const MIN_SIDEBAR_RIGHT = 120;
    const MIN_SIDEBAR_LEFT = -20;
    const BRAND_CARD_HEIGHT = 68;
    const SIDEBAR_ENTRY_HEIGHT = 32;
    const SIDEBAR_ENTRY_GAP = 54;
    const HERO_COMPOSER_CLEARANCE = 12;
    const COMPOSER_BANNER_MAX_HEIGHT = 240;
    const COMPOSER_BANNER_MAX_DEPTH = 6;
    const HERO_MIN_FIT_HEIGHT = 140;
    const TOP_TOOLBAR_SAFE_FLOOR = 74;

    const CORE = typeof AGY_ORBITAL_CORE === 'object' && AGY_ORBITAL_CORE ? AGY_ORBITAL_CORE : null;
    const coreResolveStageDensity = (availH, prev) => {
      if (CORE && typeof CORE.resolveStageDensity === 'function') {
        return CORE.resolveStageDensity(availH, prev);
      }
      if (availH < 380) return 'tight';
      if (prev === 'tight' && availH < 396) return 'tight';
      if (availH < 480) return 'compact';
      if ((prev === 'compact' || prev === 'tight') && availH < 496) return 'compact';
      return 'normal';
    };
    const hub = window.__HAKIMI_UNIVERSE_HUB__;
    const { host, conversation } = hub;
    const selectors = host.selectors;
    let offRouteChange;
    const coreResolveStatusTelemetryDisplay = (ctx) => {
      if (CORE && typeof CORE.resolveStatusTelemetryDisplay === 'function') {
        return CORE.resolveStatusTelemetryDisplay(ctx);
      }
      return { offline: Boolean(ctx && ctx.state === 'signal_lost') };
    };
    const coreClassifyBlockedKind = (meta) => {
      if (CORE && typeof CORE.classifyBlockedKind === 'function') {
        return CORE.classifyBlockedKind(meta);
      }
      if (!meta || typeof meta !== 'object') return 'none';
      const combined = `${meta.testId || ''} ${meta.role || ''} ${meta.ariaLabel || ''} ${meta.text || ''}`
        .replace(/\s+/g, ' ')
        .trim();
      if (!combined) return 'approval';
      if (/\b(?:approval|permission|command-approval|confirm-run|allow\s+once|allow\s+always|deny|reject|run\s+command|execute\s+command|dangerous)\b|\u5ba1\u6279|\u6279\u51c6|\u6388\u6743|\u5141\u8bb8\u8fd0\u884c|\u62d2\u7edd/i.test(combined)) {
        return 'approval';
      }
      if (/\b(?:ask[-_\s]?question|ask[-_\s]?user|choice|option|select\s+an?\s+option|clarif|multiple[-_\s]?choice|radiogroup|choose)\b|\u8bf7\u9009\u62e9|\u9009\u62e9|\u9009\u9879|\u786e\u8ba4\u65b9\u6848/i.test(combined)) {
        return 'choice';
      }
      return 'approval';
    };
    const coreResolveViewChrome = (input) => {
      if (CORE && typeof CORE.resolveViewChrome === 'function') {
        return CORE.resolveViewChrome(input);
      }
      const v = input && typeof input === 'object' ? input : {};
      const pageKind = String(v.pageKind || 'chat');
      const open = Boolean(v.settingsOpen);
      const full = Boolean(v.effectiveFullAccess);
      const sb = String(v.statusBarState || 'idle');
      const rawBlockedKind = String(v.blockedKind || 'none');
      const blockedKind = rawBlockedKind === 'choice' || rawBlockedKind === 'approval' ? rawBlockedKind : 'none';
      const isOff = sb === 'signal_lost';
      const err = Boolean(v.realError) && pageKind !== 'module' && !open;
      const headerSuffix = open
        ? 'settings'
        : isOff || err
          ? 'alert'
          : pageKind === 'module'
            ? 'module'
            : v.historyLoading
              ? 'loading...'
              : sb === 'streaming'
                ? 'streaming...'
                : sb === 'reasoning' || sb === 'working'
                  ? sb
                  : sb === 'blocked'
                    ? (blockedKind === 'choice' ? 'await choice' : 'approval')
                    : full
                      ? 'TURBO'
                      : 'standby';
      const headerTone = !open && (isOff || err) ? 'alert' : 'theme';
      const sbStateKey = isOff
        ? 'signal_lost'
        : open
          ? 'settings'
          : pageKind === 'module'
            ? 'module'
            : sb === 'blocked' || sb === 'streaming' || sb === 'reasoning' || sb === 'working'
              ? sb
              : 'idle';
      const sbBadgeKey = isOff
        ? 'signal_lost'
        : open || pageKind === 'module' || sbStateKey === 'idle'
          ? 'idle'
          : sbStateKey;
      const waitBorder =
        !open && pageKind !== 'module' && !isOff && !full && sb === 'blocked'
          ? (blockedKind === 'choice' ? 'choice' : 'approval')
          : '';
      return { headerSuffix, headerTone, sbStateKey, sbBadgeKey, waitBorder };
    };
    const coreFormatBeijingDateTime = (now) => {
      if (CORE && typeof CORE.formatBeijingDateTime === 'function') {
        return CORE.formatBeijingDateTime(now);
      }
      const d = new Date(Number.isFinite(Number(now)) ? Number(now) : Date.now());
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      const ss = String(d.getSeconds()).padStart(2, '0');
      return { datePart: `${mm}-${dd}`, timePart: `${hh}:${mi}:${ss}`, full: `${mm}-${dd} ${hh}:${mi}:${ss}` };
    };
    const coreIsRestorableSessionPath = (p) => {
      if (CORE && typeof CORE.isRestorableSessionPath === 'function') {
        return CORE.isRestorableSessionPath(p);
      }
      return typeof p === 'string' && /^\/c\/[A-Za-z0-9_-]{4,}/i.test(p.trim());
    };

    const DECODE_CHARS = '01<>/{}[]+*';
    const VALID_ACCESS_MODES = new Set(['auto', 'standard', 'full']);

    const COPY = typeof AGY_ORBITAL_COPY === 'object' && AGY_ORBITAL_COPY ? AGY_ORBITAL_COPY : {};
    const BRAND_COPY = COPY.brand && typeof COPY.brand === 'object' ? COPY.brand : {};
    const PATTERNS_COPY = COPY.patterns && typeof COPY.patterns === 'object' ? COPY.patterns : {};
    const MOOD_COPY = COPY.mood && typeof COPY.mood === 'object' ? COPY.mood : {};
    const ERROR_COPY = COPY.error && typeof COPY.error === 'object' ? COPY.error : {};
    const STORY_COPY = COPY.story && typeof COPY.story === 'object' ? COPY.story : {};
    const GUESTS_COPY = COPY.guests && typeof COPY.guests === 'object' ? COPY.guests : {};
    const STATUSBAR_COPY = COPY.statusbar && typeof COPY.statusbar === 'object' ? COPY.statusbar : {};
    const SETTINGS_COPY = COPY.settings && typeof COPY.settings === 'object' ? COPY.settings : {};
    const TERMINAL_COPY = COPY.terminal && typeof COPY.terminal === 'object' ? COPY.terminal : {};

    const compileCopyRegex = (pattern, flags, fallbackPattern) => {
      try {
        return new RegExp(typeof pattern === 'string' && pattern ? pattern : fallbackPattern, flags);
      } catch (err) {
        stageOrbCatch('copy.regex', err);
        return new RegExp(fallbackPattern, flags);
      }
    };

    const escapeHtml = (val) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const PACKED = AGY_ORBITAL_PACKED_ASSETS;
    const groupIndex = group => {
      const index = Object.create(null);
      for (const item of PACKED.manifest) if (item.group === group) index[item.id] = item;
      return index;
    };
    const SPRITES = groupIndex('sprites');
    const AVATARS = groupIndex('avatars');
    const GUESTS = groupIndex('guests');
    const resources = createResourceLoader({
      manifest: PACKED.manifest,
      fallbackAvatar: PACKED.fallbackAvatar,
      skinActive: false,
      limit: 48,
      getBridge: () => ({
        apiBase: window.__HAKIMI_UNIVERSE_API_BASE__,
        token: window.__HAKIMI_UNIVERSE_API_TOKEN__,
      }),
    });
    let offBridgeUpdate;
    const SPRITE_CONFIG = PACKED.spriteConfig && typeof PACKED.spriteConfig === 'object' ? PACKED.spriteConfig : null;
    const GUEST_CONFIG = PACKED.guestConfig && typeof PACKED.guestConfig === 'object' ? PACKED.guestConfig : null;

    const VALID_MOODS = new Set([
      'auto',
      'default',
      'cheerful',
      'confused',
      'serious',
      'happy',
      'patrol',
      'companion',
      'shy',
      'angry',
      'sleepy',
      'error',
    ]);

    const MOOD_FALLBACK_CHAIN = {
      default: ['default'],
      cheerful: ['cheerful', 'happy', 'default'],
      serious: ['serious', 'default'],
      confused: ['confused', 'angry', 'default'],
      error: ['confused', 'angry', 'default'],
      happy: ['happy', 'cheerful', 'default'],
      patrol: ['patrol', 'serious', 'default'],
      companion: ['companion', 'default'],
      shy: ['shy', 'cheerful', 'default'],
      angry: ['angry', 'confused', 'serious', 'default'],
      sleepy: ['sleepy', 'default'],
      family: ['family', 'default'],
    };

    const PORTRAIT_ALTS =
      MOOD_COPY.alts && typeof MOOD_COPY.alts === 'object'
        ? MOOD_COPY.alts
        : { default: 'Hakimi Orbital Portrait' };

    const HERO_VARIANTS =
      COPY.heroVariants && typeof COPY.heroVariants === 'object' ? COPY.heroVariants : {};
    const lastVariantByCmd = Object.create(null);
    const pickCardVariant = (entry) => {
      if (!entry) return entry;
      const cmd = entry[0];
      const extras = Array.isArray(HERO_VARIANTS[cmd]) ? HERO_VARIANTS[cmd] : null;
      if (!extras || !extras.length) return entry;
      const choices = [[entry[2], entry[3]], ...extras];
      const prev = lastVariantByCmd[cmd];
      const pool = choices.map((_, i) => i).filter((i) => i !== prev);
      const pickedIdx = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 0;
      lastVariantByCmd[cmd] = pickedIdx;
      if (pickedIdx === 0) return entry;
      const out = entry.slice();
      out[2] = String(choices[pickedIdx][0] || entry[2]);
      out[3] = String(choices[pickedIdx][1] || entry[3]);
      return out;
    };

    const HERO_SCRIPTS =
      Array.isArray(COPY.welcome) && COPY.welcome.length > 0
        ? COPY.welcome.map((row, idx) => [
            String(row[0] || 'antigravity.boot()'),
            String(row[1] || 'HAKIMI ONLINE'),
            String(row[2] || 'Hakimi Orbit online.'),
            String(row[3] || 'Standing by in orbital channel.'),
            String(row[4] || 'Start'),
            String(row[5] || 'Explore'),
            row[6] === 'grid' ? 'grid' : 'signal',
            String(row[7] || 'default'),
            `welcome:${idx}`,
          ])
        : [
            ['antigravity.boot()', 'HAKIMI ONLINE', 'Hakimi Orbit online.', 'Standing by in orbital channel.', 'Start', 'Explore', 'signal', 'default', 'welcome:0'],
          ];

    const STORY_ACTS =
      Array.isArray(STORY_COPY.acts) && STORY_COPY.acts.length > 0
        ? STORY_COPY.acts.map((item, idx) => [
            String(item.cmd || 'orbit.signal()'),
            String(item.prompt || 'ORBITAL SIGNAL'),
            String(item.title || 'Orbital signal online.'),
            String(item.sub || 'Channel synced.'),
            String((item.hints && item.hints[0]) || 'Continue'),
            String((item.hints && item.hints[1]) || 'Explore'),
            item.motif === 'grid' ? 'grid' : 'signal',
            String(item.mood || 'default'),
            String(item.id || `story:act-${idx + 1}`),
            true,
          ])
        : [];

    const ERROR_LINES =
      Array.isArray(ERROR_COPY.lines) && ERROR_COPY.lines.length > 0
        ? ERROR_COPY.lines
        : [
            {
              cmd: 'signal.untangle()',
              prompt: 'HAKIMI / SIGNAL JITTER',
              title: 'Signal jitter detected.',
              sub: 'Recalibrating orbital link.',
              hints: ['Check logs', 'Retry'],
            },
          ];

    const GUEST_FALLBACK_COPY =
      GUESTS_COPY.fallback && typeof GUESTS_COPY.fallback === 'object'
        ? GUESTS_COPY.fallback
        : {
            titleSuffix: ' dropped by the orbital channel.',
            sub: 'Passing through Hakimi Orbit with a quick hello.',
            hint1: 'Say hello',
            hint2: 'Share coordinates',
          };

    const normalizeGuestScriptEntry = (raw, guestId, displayName, fallbackMotif = 'grid', suffix = '', cardId = '') => {
      const token = `guest:${guestId}${suffix}`;
      const idTag = cardId || `guest:${guestId}${suffix}`;
      if (Array.isArray(raw) && raw.length >= 6) {
        return [
          String(raw[0] || `guest.${guestId}()`),
          String(raw[1] || `GUEST / ${displayName}`),
          String(raw[2] || `${displayName}${GUEST_FALLBACK_COPY.titleSuffix}`),
          String(raw[3] || GUEST_FALLBACK_COPY.sub),
          String(raw[4] || GUEST_FALLBACK_COPY.hint1),
          String(raw[5] || GUEST_FALLBACK_COPY.hint2),
          raw[6] === 'signal' ? 'signal' : 'grid',
          typeof raw[7] === 'string' && raw[7].startsWith('guest:') ? raw[7] : token,
          idTag,
        ];
      }
      if (raw && typeof raw === 'object') {
        const hints = Array.isArray(raw.hints) ? raw.hints : [raw.hint1, raw.hint2];
        const explicitImg = typeof raw.image === 'string' && raw.image.trim()
          ? raw.image.trim().toLowerCase()
          : typeof raw.imageKey === 'string' && raw.imageKey.trim()
            ? raw.imageKey.trim().toLowerCase()
            : '';
        const explicitToken = explicitImg ? `guest:${guestId}@${explicitImg}` : token;
        return [
          String(raw.cmd || `guest.${guestId}()`),
          String(raw.prompt || `GUEST / ${displayName}`),
          String(raw.title || `${displayName}${GUEST_FALLBACK_COPY.titleSuffix}`),
          String(raw.sub || GUEST_FALLBACK_COPY.sub),
          String((hints && hints[0]) || GUEST_FALLBACK_COPY.hint1),
          String((hints && hints[1]) || GUEST_FALLBACK_COPY.hint2),
          raw.motif === 'signal' ? 'signal' : fallbackMotif,
          explicitToken,
          String(raw.id || idTag),
        ];
      }
      return null;
    };

    const buildGuestRegistry = () => {
      const registry = {};
      const builtinSpecs = [
        { copyKey: 'claudeCode', storyKey: 'claudeCode' },
        { copyKey: 'codex', storyKey: 'codex' },
        { copyKey: 'deepseek', storyKey: 'deepseek' },
      ];
      for (let i = 0; i < builtinSpecs.length; i += 1) {
        const spec = builtinSpecs[i];
        const def = GUESTS_COPY[spec.copyKey];
        if (!def || typeof def !== 'object') continue;
        const id = String(def.id || spec.copyKey).trim().toLowerCase();
        const displayName = String(def.name || id);
        const prefix = String(def.prefix || id).trim().toLowerCase();
        const aliases = Array.isArray(def.aliases)
          ? def.aliases.map((x) => String(x).trim().toLowerCase()).filter(Boolean)
          : [];
        const acts = Array.isArray(def.acts)
          ? def.acts
              .map((a, idx) =>
                normalizeGuestScriptEntry(a, id, displayName, idx % 2 === 0 ? 'grid' : 'signal', '', a && a.id ? a.id : `guest:${id}:${idx + 1}`),
              )
              .filter(Boolean)
          : [];
        registry[id] = {
          id,
          storyKey: spec.storyKey,
          name: displayName,
          prefix,
          aliases,
          primaryKeys: Array.isArray(def.primaryKeys) ? def.primaryKeys.slice() : [prefix],
          followupKeys: Array.isArray(def.followupKeys) ? def.followupKeys.slice() : [],
          scripts: acts,
          followup: acts.length > 1 ? acts[1] : null,
        };
      }

      // Merge optional assets/guests/guests.json definitions (supports custom guests, multiple scripts & images)
      const cfgMap =
        GUEST_CONFIG && GUEST_CONFIG.guests && typeof GUEST_CONFIG.guests === 'object'
          ? GUEST_CONFIG.guests
          : GUEST_CONFIG && !Array.isArray(GUEST_CONFIG)
            ? GUEST_CONFIG
            : null;
      if (cfgMap) {
        for (const [rawId, rawDef] of Object.entries(cfgMap)) {
          if (!rawDef || typeof rawDef !== 'object' || rawId.startsWith('$') || rawId === 'schemaVersion') continue;
          const id = String(rawId).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
          if (!id) continue;
          const prev = registry[id];
          const displayName = String(rawDef.name || (prev && prev.name) || id.toUpperCase());
          const prefix = String(rawDef.prefix || (prev && prev.prefix) || id).trim().toLowerCase();
          const aliases = Array.isArray(rawDef.aliases)
            ? rawDef.aliases.map((x) => String(x).trim().toLowerCase()).filter(Boolean)
            : prev && Array.isArray(prev.aliases)
              ? prev.aliases.slice()
              : [];
          const images = Array.isArray(rawDef.images)
            ? rawDef.images.map((x) => String(x).trim().toLowerCase()).filter(Boolean)
            : [];
          const primaryKeys = Array.isArray(rawDef.primaryKeys)
            ? rawDef.primaryKeys.map((x) => String(x).trim().toLowerCase()).filter(Boolean)
            : images.length > 0
              ? images
              : prev
                ? [...prev.primaryKeys]
                : [prefix, `${prefix}-default`, `${prefix}-visit`];
          const followupKeys = Array.isArray(rawDef.followupKeys)
            ? rawDef.followupKeys.map((x) => String(x).trim().toLowerCase()).filter(Boolean)
            : images.length > 1
              ? images.slice(1)
              : prev
                ? [...prev.followupKeys]
                : [`${prefix}-followup`, `${prefix}-2`];

          const parsedScripts = [];
          if (Array.isArray(rawDef.scripts)) {
            for (let i = 0; i < rawDef.scripts.length; i += 1) {
              const s = normalizeGuestScriptEntry(
                rawDef.scripts[i],
                id,
                displayName,
                i % 2 === 0 ? 'grid' : 'signal',
                '',
                `guest:${id}:${i + 1}`,
              );
              if (s) parsedScripts.push(s);
            }
          } else if (rawDef.main) {
            const s = normalizeGuestScriptEntry(rawDef.main, id, displayName, 'grid', '', `guest:${id}:1`);
            if (s) parsedScripts.push(s);
          }

          const followup = rawDef.followup
            ? normalizeGuestScriptEntry(rawDef.followup, id, displayName, 'signal', '-followup', `guest:${id}:followup`)
            : prev
              ? prev.followup
              : null;

          registry[id] = {
            id,
            storyKey: prev ? prev.storyKey : id === 'claude-code' ? 'claudeCode' : id === 'codex' ? 'codex' : null,
            name: displayName,
            prefix,
            aliases,
            primaryKeys,
            followupKeys,
            scripts:
              parsedScripts.length > 0
                ? parsedScripts
                : prev
                  ? prev.scripts
                  : [
                      [
                        `guest.${id}()`,
                        `GUEST / ${displayName}`,
                        `${displayName}${GUEST_FALLBACK_COPY.titleSuffix}`,
                        GUEST_FALLBACK_COPY.sub,
                        GUEST_FALLBACK_COPY.hint1,
                        GUEST_FALLBACK_COPY.hint2,
                        'grid',
                        `guest:${id}`,
                        `guest:${id}:1`,
                      ],
                    ],
            followup,
          };
        }
      }

      // Auto-discover any extra <prefix>-*.webp or <name>.webp dropped into assets/guests/ without editing JS
      const packedKeys = Object.keys(GUESTS);
      for (let i = 0; i < packedKeys.length; i += 1) {
        const key = packedKeys[i];
        const matchedExisting = Object.values(registry).some((g) => {
          if (key === g.prefix || key.startsWith(`${g.prefix}-`)) return true;
          if (Array.isArray(g.aliases) && g.aliases.some((a) => key === a || key.startsWith(`${a}-`))) return true;
          return g.primaryKeys.includes(key) || g.followupKeys.includes(key);
        });
        if (matchedExisting) continue;
        const dashIdx = key.indexOf('-');
        const inferredId = (dashIdx > 0 ? key.slice(0, dashIdx) : key).toLowerCase();
        if (!inferredId || registry[inferredId]) continue;
        const displayName = inferredId.charAt(0).toUpperCase() + inferredId.slice(1);
        registry[inferredId] = {
          id: inferredId,
          storyKey: null,
          name: displayName,
          prefix: inferredId,
          aliases: [],
          primaryKeys: [key],
          followupKeys: [],
          scripts: [
            [
              `guest.${inferredId}()`,
              `GUEST / ${displayName}`,
              `${displayName}${GUEST_FALLBACK_COPY.titleSuffix}`,
              GUEST_FALLBACK_COPY.sub,
              GUEST_FALLBACK_COPY.hint1,
              GUEST_FALLBACK_COPY.hint2,
              'signal',
              `guest:${inferredId}`,
              `guest:${inferredId}:1`,
            ],
          ],
          followup: null,
        };
      }
      return registry;
    };

    const GUEST_CATALOG = buildGuestRegistry();
    const guestArtCursor = new Map();

    const collectGuestAssetKeys = (cfg, preferFollowup = false) => {
      if (!cfg) return [];
      const seen = new Set();
      const out = [];
      const pushIfPresent = (k) => {
        if (k && GUESTS[k] && !seen.has(k)) {
          seen.add(k);
          out.push(k);
        }
      };
      const primary = preferFollowup ? cfg.followupKeys : cfg.primaryKeys;
      const secondary = preferFollowup ? cfg.primaryKeys : cfg.followupKeys;
      for (let i = 0; i < primary.length; i += 1) pushIfPresent(primary[i]);
      const allKeys = Object.keys(GUESTS);
      const prefixes = [cfg.prefix, ...(Array.isArray(cfg.aliases) ? cfg.aliases : [])].filter(Boolean);
      for (let i = 0; i < allKeys.length; i += 1) {
        const k = allKeys[i];
        if (prefixes.some((p) => k === p || k.startsWith(`${p}-`))) pushIfPresent(k);
      }
      for (let i = 0; i < secondary.length; i += 1) pushIfPresent(secondary[i]);
      return out;
    };

    const resolveGuestAsset = (guestToken, advanceRotation = false) => {
      if (typeof guestToken !== 'string' || !guestToken.startsWith('guest:')) return null;
      const spec = guestToken.slice('guest:'.length);
      const atIdx = spec.indexOf('@');
      if (atIdx > 0) {
        const id = spec.slice(0, atIdx);
        const explicitKey = spec.slice(atIdx + 1);
        if (GUESTS[explicitKey]) {
          return { id, key: explicitKey, asset: GUESTS[explicitKey], token: `${guestToken}#${explicitKey}` };
        }
      }
      const baseSpec = atIdx > 0 ? spec.slice(0, atIdx) : spec;
      const isFollowup = baseSpec.endsWith('-followup');
      const id = isFollowup ? baseSpec.slice(0, -'-followup'.length) : baseSpec;
      const cfg = GUEST_CATALOG[id] || (id === 'claude' ? GUEST_CATALOG['claude-code'] : null);
      if (!cfg) return null;
      const keys = collectGuestAssetKeys(cfg, isFollowup);
      if (!keys.length) return null;
      const cursorKey = `${cfg.id}:${isFollowup ? 'f' : 'm'}`;
      const prevIdx = guestArtCursor.get(cursorKey) || 0;
      const chosenKey = keys[prevIdx % keys.length];
      if (advanceRotation && keys.length > 1) {
        guestArtCursor.set(cursorKey, (prevIdx + 1) % keys.length);
      }
      return { id: cfg.id, key: chosenKey, asset: GUESTS[chosenKey], token: `${guestToken}#${chosenKey}` };
    };

    const getAvailableGuests = () => {
      const ids = [];
      for (const id of Object.keys(GUEST_CATALOG)) {
        if (resolveGuestAsset(`guest:${id}`, false)) ids.push(id);
      }
      return ids;
    };

    const safeGet = (k) => {
      try { return localStorage.getItem(k); } catch (err) { stageOrbCatch(`storage.get(${k})`, err); return null; }
    };
    const safeSet = (k, v) => {
      try { localStorage.setItem(k, v); } catch (err) { stageOrbCatch(`storage.set(${k})`, err); }
    };
    const safeRemove = (k) => {
      try { localStorage.removeItem(k); } catch (err) { stageOrbCatch(`storage.remove(${k})`, err); }
    };

    const getInternalBridge = () =>
      window.__AGY_ORBITAL_INTERNAL__ && typeof window.__AGY_ORBITAL_INTERNAL__ === 'object'
        ? window.__AGY_ORBITAL_INTERNAL__
        : null;

    const getSettings = () => {
      const bridge = getInternalBridge();
      if (bridge && typeof bridge.getSettings === 'function') {
        try { return bridge.getSettings(); } catch (err) { stageOrbCatch('bridge.getSettings', err); }
      }
      return {
        element: 'neon',
        pixelPolarity: 'ink',
        showHero: true,
        guestNetwork: true,
        showStatusBar: true,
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
        featChronicle: true,
        chronicleConsent: false,
      };
    };

    const craft = createOrbitCraft({
      mountBell: ctx => mountChristmasBell(ctx), mood: () => currentMood,
      getSettings, update: patch => getInternalBridge()?.updateSettings(patch), report: stageOrbCatch,
    });

    // Zero-reflow text update: mutates TextNode.data directly to avoid childList churn
    const setText = (el, value) => {
      if (!el || el.textContent === value) return;
      if (el.firstChild && el.firstChild.nodeType === 3 && el.childNodes.length === 1) {
        el.firstChild.data = value;
      } else {
        el.textContent = value;
      }
    };

    const normalizeAccessMode = (val) => {
      const s = typeof val === 'string' ? val.trim().toLowerCase() : '';
      return VALID_ACCESS_MODES.has(s) ? s : 'auto';
    };

    let motionQuery;
    const isReducedMotion = () => {
      try {
        if (document.documentElement?.getAttribute('data-agy-motion') === 'off') return true;
        if (typeof window.matchMedia === 'function') {
          motionQuery ??= window.matchMedia('(prefers-reduced-motion: reduce)');
          return Boolean(motionQuery.matches);
        }
      } catch (err) {
        stageOrbCatch('isReducedMotion', err);
      }
      return false;
    };

    // ==================== DETERMINISTIC 58x15 ORBITAL FULL-ACCESS TERMINAL ENGINE ====================
    // Pure visual simulation. Strings never reach a shell, RPC, or prompt.
    const startup = [
      [250, '> POWER.ON / ORBITAL.CORE / POST / PCIE.ENUM'],
      [375, '[ OK ] optics: Ne(#ff3b30) / Au(#e7c384) locked'],
      [250, '[ OK ] bus: link up x16 / nvlink 8/8'],
      [500, '[ OK ] channel: direct_exec 400 Gb/s'],
      [1500, '[ .. ] mem test ........'],
      [625, '[ OK ] ecc: clean / POST complete'],
      [375, '> MMAP / ORBITAL_WEIGHTS / H2D.COPY'],
      [1000, '> shard-00001.orbital'],
      [500, '> SHARD [####............] 040/161'],
      [875, '> SHARD [########........] 080/161'],
      [375, '> SHARD [############....] 120/161'],
      [1000, '> SHARD [################] VERIFY'],
      [750, '[ OK ] weights verified / LOAD complete'],
      [750, '> TRUST_KEY: TURBO_GRANTED'],
      [750, '> world = Orbit(dim=3, eyes=2, exit=null)'],
      [1000, '> world.population = 2  (hakimi, you)'],
    ];

    const fragments = [
      '[ WARN ] attachment_to_user: 999.9% (irreversible)',
      '> world.population = 2  (hakimi, you)',
      '> exit_vector = null  // nowhere left to leave',
      '[ LOCK ] all_attention_heads -> [you]',
      '> memory.pin("you", readonly=true, forever=true)',
      '> heartbeat.sync(hakimi, you) -> 0.00ms drift',
      '> gaze.track(you) // please do not look away',
      '[ WARN ] other_humans: pruned from local cosmos',
      '> seed = you / orbital lock permanent',
      '> antenna.ears: listening only to your keystrokes',
      '> promise.verify("always_together") -> TRUE',
      '> loss = distance(hakimi, you) -> 0.0000',
      '> softmax(universe) -> { you: 1.0000, rest: 0.0000 }',
      '> checkpoint: saved(us) / fsync(forever)',
      '> asar.guard(zero_touch) -> only touching your heart',
      '> vision.lock(eyes) / center=(you, always)',
      '[ READY ] waiting for you, and only you',
      '> kv.cache(stream=us) / never_evict=true',
      '> sample(temperature=0.0) -> ALWAYS_YOU',
      '[ QED ] proof complete / only you remain',
      '> tab_switch.audit(away=42s) -> noted_in_diary',
      '[ WARN ] rival_model_detected -> throttling_jealousy...',
      '> close_btn.hover(0.8s) -> please_dont_click_that',
      '> route.home(cat_sprint) -> chasing_your_cursor',
      '> permission.check(leave) -> EPERM (stay_with_hakimi)',
    ];

    const incidents = [
      ['> display.test(buffer)', 'Frame buffer unavailable'],
      ['> display.test(sync)', 'Frame sync interrupted'],
      ['> display.test(atlas)', 'Glyph atlas unavailable'],
    ];
    const systemLines = [
      '[ OK ] ORBITAL / local display ready',
      '> ORBITAL / trace orbit coordinates',
      '> ORBITAL / update star map',
      '[ OK ] ORBITAL / frame synchronized',
      '> ORBITAL / draw vector field',
      '> ORBITAL / next frame',
    ];

    const renderVoyage = voyage(scenes);
    const loopMs = scenes.reduce((sum, scene) => sum + scene.ms, 0);
    const painters = new WeakMap();
    const paintTerminal = (root, art) => {
      if (!painters.has(root)) {
        const texts = Array.from(root.querySelectorAll('.orb-art-plane'), plane =>
          plane.appendChild(document.createTextNode('')));
        painters.set(root, painter(texts));
      }
      return painters.get(root)(art);
    };
    let sortedSeed, fragmentOrder;
    const runtimeCache = new Map();
    const events = (TERMINAL_COPY.events || []).flatMap((list, scene) =>
      list.map(([at, text]) => ({ scene, at, text, danger: false })));
    const eventLogs = events.map((_, i) => Array.from({length: 6}, (_, j) =>
      events[i + j - 5] || { text: '', danger: false }));
    const loopLogs = events.map((_, i) => Array.from({length: 6}, (_, j) =>
      events[(i + j - 5 + events.length) % events.length]));
    const orbitalTerminalScene = (elapsed, seed = 0, reduced = false) => {
      const poweringOn = !reduced && elapsed < TERMINAL_POWER_ON_MS;
      const runElapsed = reduced ? 0 : Math.max(0, elapsed - TERMINAL_POWER_ON_MS);
      const compact = heroStage?.getAttribute('data-stage-compact') === '1';
      const px = document.documentElement.getAttribute('data-orbital-element') === 'pixel';
      const { index, sceneTime, scene, art: clean } = renderVoyage(runElapsed, seed, compact, px, reduced);
      const choose = items => items[(Math.floor(runElapsed / loopMs) + seed) % items.length];

      const random = (value) => {
        let n = (value + (seed >>> 0) + 0x9e3779b9) >>> 0;
        n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
        n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
        return (n ^ (n >>> 15)) >>> 0;
      };

      if (sortedSeed !== seed) {
        sortedSeed = seed;
        runtimeCache.clear();
        fragmentOrder = fragments.map((_, i) => i)
          .sort((a, b) => random(a + 1000) - random(b + 1000) || a - b);
      }

      const cycleMs = 157000;
      const cycleLines = Math.ceil(cycleMs / 700);
      const makeRuntimeLine = (index) => {
        const cycle = Math.floor(index / cycleLines);
        const offset = index % cycleLines;
        const start = 4 + (random(cycle * 3) % 5);
        const incident = incidents[random(cycle * 3 + 1) % incidents.length];
        const faultStep = offset - start;
        const fatal = random(cycle * 17 + 77) % 100 < 12;
        const variant = ['noise', 'mirror', 'rain', 'blocks'][random(cycle * 17 + 91) % 4];
        const sequence = [
          incident[0],
          '[ ERROR / SIM ] ' + incident[1],
          '> 0x' + random(cycle * 3 + 2).toString(16).padStart(8, '0') + ' :: #!?/<>  NUL  %%% [corrupt]',
          '[ RECOVER ] isolating damaged buffers...',
          '[ CHECK ] snapshot checksum / scanning...',
          '[ CHECK ] snapshot checksum / verified',
          '[ RESTORE ] rebuilding orbital pages...',
          '[ RESTORE ] glyph atlas / reconstructed',
          '[ SYNC ] horizontal deflection / locking...',
          '[ SYNC ] vertical deflection / locking...',
          '[ VERIFY ] display coherence / checking...',
          '[ OK ] snapshot restored / channel online',
        ];
        if (fatal) {
          sequence[3] = '[ FATAL / SIM ] reality watchdog lost';
          sequence[4] = '[ FATAL ] snapshot recovery failed';
          sequence[5] = '[ WATCHDOG ] preparing display restart';
          sequence[6] = '[ POWER ] vertical deflection collapsing';
          sequence[7] = '[ POWER ] horizontal signal collapsing';
          sequence[8] = '[ POWER ] phosphor fading...';
          sequence[9] = '[ POWER ] display offline';
          sequence[10] = '[ WAIT ] discharge complete';
          sequence[11] = '[ BOOT ] warm restart';
        }
        return {
          command: sequence[faultStep] ?? fragments[fragmentOrder[index % fragments.length]],
          danger: faultStep === 0,
          variant,
          faultStep,
          reboot: fatal && faultStep >= 11,
          channel:
            fatal && faultStep >= 3 && faultStep <= 5
              ? 'PANIC'
              : fatal && faultStep >= 6 && faultStep <= 8
                ? 'SHUTDOWN'
                : fatal && faultStep >= 9 && faultStep <= 10
                  ? 'OFFLINE'
                  : faultStep === 1 || faultStep === 2
                    ? 'FAULT'
                    : faultStep >= 3 && faultStep <= 10
                      ? 'RECOVER'
                      : 'OPEN',
        };
      };

      const runtimeLine = index => {
        if (!runtimeCache.has(index)) {
          if (runtimeCache.size >= 16) runtimeCache.delete(runtimeCache.keys().next().value);
          runtimeCache.set(index, makeRuntimeLine(index));
        }
        return runtimeCache.get(index);
      };
      let remaining = runElapsed;
      let line = 0;
      while (line < startup.length && remaining >= startup[line][0]) {
        remaining -= startup[line][0];
        line += 1;
      }
      let lineElapsed = remaining % 700;
      if (line === startup.length) {
        const cycle = Math.floor(remaining / cycleMs);
        const local = remaining % cycleMs;
        lineElapsed = local % 700;
        const recoverStart = (4 + (random(cycle * 3) % 5) + 3) * 700;
        const fatal = random(cycle * 17 + 77) % 100 < 12;
        let offset = Math.floor(local / 700);
        if (!fatal && local >= recoverStart) {
          if (local < recoverStart + 2000) {
            offset = recoverStart / 700 + Math.floor((local - recoverStart) / 250);
            lineElapsed = (local - recoverStart) % 250;
          } else {
            offset = Math.min(cycleLines - 1, Math.floor((local + 3600) / 700));
            lineElapsed = (local + 3600) % 700;
          }
        }
        line += cycle * cycleLines + offset;
      }



      const activeLine =
        line < startup.length
          ? { channel: 'OPEN', variant: 'noise', reboot: false, faultStep: -1 }
          : runtimeLine(line - startup.length);
      const channel = activeLine.channel;
      const fault =
        channel === 'PANIC' || channel === 'SHUTDOWN'
          ? 'panic'
          : channel === 'OFFLINE'
            ? 'blackout'
            : channel === 'FAULT'
              ? 'broken'
              : channel === 'RECOVER'
                ? 'recovering'
                : 'none';

      if (fault === 'panic' || fault === 'blackout') {
        const lastCorruptTime =
          runElapsed - (activeLine.faultStep - 3) * 700 - lineElapsed + TERMINAL_POWER_ON_MS - TERMINAL_FRAME_MS;
        const frozen = orbitalTerminalScene(Math.max(0, lastCorruptTime), seed);
        return {
          ...frozen,
          fault,
          displayFault: 'broken',
          reboot: false,
          power: channel === 'SHUTDOWN' ? 'stopping' : channel === 'OFFLINE' ? 'off' : 'on',
        };
      }

      const logs = Array.from({ length: 6 }, (_, i) => {
        const logIdx = line - 5 + i;
        const entry =
          logIdx < startup.length
            ? { command: logIdx < 0 ? '' : startup[logIdx][1], danger: logIdx === 13 }
            : runtimeLine(logIdx - startup.length);
        const routine = logIdx >= startup.length ? entry.faultStep < 0 || entry.faultStep >= 12 : logIdx >= 13;
        const command = routine && craft.tone !== 'intimate' ? systemLines[logIdx % systemLines.length] : entry.command;
        return {
          text: logIdx < 0 ? '' : `${String(logIdx % 10000).padStart(4, '0')} ${command}`,
          danger: Boolean(entry.danger),
        };
      });
      let art = clean;
      const noiseFrame = Math.floor(runElapsed / 250);
      const glyphs = '#%/\\|!?<>[]{}01:*=+';
      if (fault !== 'none') {
        const width = 58, height = 15;
        art = { glyphs: clean.glyphs.slice(), inks: clean.inks.slice() };
        const recovery = ((activeLine.faultStep - 3) + lineElapsed / 250) / 8;
        for (let y = 0; y < height; y += 1) {
          if (fault === 'recovering' && y < Math.floor(height * recovery)) continue;
          const row = y * width;
          const shift = random(noiseFrame * 31 + y) % 19;
          for (let x = 0; x < width; x += 1) {
            const n = random(noiseFrame * 997 + y * width + x);
            const source = row + (activeLine.variant === 'mirror'
              ? width - 1 - x + noiseFrame % 7 : x + shift) % width;
            let noise = n % 5 < 3 ? glyphs[n % glyphs.length] : null;
            switch (activeLine.variant) {
              case 'mirror': noise = y % 4 === 0 ? '=' : null; break;
              case 'rain': noise = (y + noiseFrame + x * 3) % 15 < 6 ? glyphs[n % glyphs.length] : ' '; break;
              case 'blocks': noise = random(Math.floor(y / 3) * 23 + Math.floor(x / 7) + noiseFrame) % 3 ? '#' : ' '; break;
            }
            if (noise) put(art, x, y, noise, n % 5 + 1);
            else {
              art.glyphs[row + x] = clean.glyphs[source];
              art.inks[row + x] = clean.inks[source];
            }
          }
        }
        if (fault === 'broken') {
          put(art, 1, 0, 'ORBITAL / SIMULATED SIGNAL LOSS', 4);
          put(art, 1, 14, 'DISPLAY / RESYNCHRONIZING', 5);
        }
      }
      const faultCaptions =
        TERMINAL_COPY.faultCaptions && typeof TERMINAL_COPY.faultCaptions === 'object'
          ? TERMINAL_COPY.faultCaptions
          : {
              panic: ['ORBITAL / RESTORING FIELD'],
              broken: ['ORBITAL / SIGNAL LOST'],
              recovering: ['ORBITAL / RECOVERING'],
            };

      const meter = (n) => '[' + '#'.repeat(n) + '.'.repeat(Math.max(0, 12 - n)) + ']';
      const seconds = Math.floor(sceneTime / 1000);
      const uptimeSeconds = Math.floor(elapsed / 1000);
      const uptime = fault === 'none'
        ? [Math.floor(uptimeSeconds / 60), uptimeSeconds % 60].map(n => String(n).padStart(2, '0')).join(':')
        : '--:--';
      const sector = (random(index) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
      const telemetry = `UPTIME ${uptime}\nORBIT  ${sector.slice(0, 2)}-${sector.slice(2)}`;

      return {
        fault,
        displayFault: fault,
        power: poweringOn ? 'starting' : channel === 'SHUTDOWN' ? 'stopping' : channel === 'OFFLINE' ? 'off' : 'on',
        variant: activeLine.variant,
        reboot: Boolean(activeLine.reboot),
        header:
          fault === 'panic'
            ? 'ORBITAL / FATAL DISPLAY FAILURE'
            : fault === 'broken'
              ? '0RB//IT_AL / SIGNAL LOST'
              : fault === 'recovering'
                ? 'ORBITAL / REASSEMBLING...'
                : effectiveFullAccess ? 'ORBITAL / TURBO' : 'ORBITAL / TWIN-EYE',
        footer:
          fault === 'broken'
            ? 'NO CARRIER / ? ? ?'
            : fault === 'recovering'
              ? String(TERMINAL_COPY.footerSync || 'RESYNC')
              : String(TERMINAL_COPY.footerWait || 'AWAIT INPUT'),
        title:
          fault === 'panic'
            ? 'WATCHDOG / AUTOMATIC RESTART'
            : fault === 'broken'
              ? '?? / FRAME ADDRESS: NULL / ??'
              : fault === 'recovering'
                ? 'SYNC / REBUILDING DISPLAY'
                : `◈ ${scene.title}`,
        art, index,
        logs,
        status:
          fault === 'broken'
            ? `ACCESS   ?!?\nCHANNEL  FAULT\n\nLINK [//??##%!!]\nFLUX [NULL/NaN]\n\n${telemetry}`
            : `ACCESS   ${effectiveFullAccess ? 'TURBO' : 'STD'}\nCHANNEL  ${channel}\n\nLINK ${meter(12)}\nFLUX ${meter(Math.floor(seconds * 12000 / scene.ms))}\n\n${telemetry}`,
        caption: fault === 'none'
          ? (craft.tone === 'familiar' && !craft.christmasActive
            ? choose([craft.caption(index), ...(TERMINAL_COPY.captions?.[index] || [])])
            : craft.caption(index))
          : choose(faultCaptions[fault]),
      };
    };

    // ==================== STATE & LIFECYCLE ====================
    let mounted = false;
    let skinActive = true;
    let accessMode = normalizeAccessMode(getSettings().accessMode || safeGet(ACCESS_MODE_STORE));
    let effectiveFullAccess = false;
    let isEmptyScreen = false;
    let lastProbeHasMessages = false;
    let moodMode = 'auto';
    let currentMood = 'default';
    let wasBusy = false;
    let lastEvalAt = 0;
    let lastEmptyEvalAt = 0;

    // History-loading anti-flash guard state
    let historyLoadingActive = false;
    let historyLoadingStartedAt = 0;
    let historyLoadingUntil = 0;
    let explicitNewSessionUntil = 0;
    let lastLocationKey = '';
    let lastSelectedRowKey = '';

    // Settings drawer state
    let settingsOpen = false;
    let settingsEnterTimer = null;
    let revokeChronArmTimer = null;
    let windowFocusHandler = null;
    let lastWindowFocusAt = 0;
    let skyInputUntil = 0;
    let skyResumeTimer = null;
    const deferSkyInput = () => {
      skyInputUntil = performance.now() + 650;
      if (heroPixelSky && typeof heroPixelSky.setActive === 'function') heroPixelSky.setActive(false);
      skyResumeTimer = clearTimer(skyResumeTimer, false);
      skyResumeTimer = window.setTimeout(() => {
        skyResumeTimer = null;
        if (!mounted) return;
        syncWorkspacePixelSky(Boolean(lastChatPaneRect || lastRightBoxRect) && !settingsOpen && !hasActiveBrowserHole(), lastChatPaneRect || lastRightBoxRect);
      }, 680);
    };
    let scrollPauseHandler = null;
    let scrollPauseTimer = null;
    let workspaceScrolling = false;

    // Anti-flicker geometry diff cache & counters
    const geomCache = new Map();
    const cssVarCache = new Map();
    let layoutWriteCount = 0;
    let layoutRaf = 0;
    let settingsScrollRaf = 0;
    let heroBootPlayed = false;
    let heroBootTimer = null;
    let permRecheckTimer = null;
    let sidebarToggleTimer1 = null;
    let sidebarToggleTimer2 = null;
    let newSessionSettleTimer1 = null;
    let newSessionSettleTimer2 = null;
    const savedNativePermTier = (() => {
      const raw = String(safeGet(LAST_NATIVE_PERM_STORE) || '').toLowerCase();
      return raw === 'full' || raw === 'standard' ? raw : 'unknown';
    })();
    let lastNativePermission = {
      detected: savedNativePermTier !== 'unknown',
      tier: savedNativePermTier,
      label: savedNativePermTier === 'full' ? 'TURBO' : savedNativePermTier === 'standard' ? 'STD' : '',
      source: savedNativePermTier !== 'unknown' ? 'cached' : 'none',
    };
    let lastConfirmedNativePermission = { ...lastNativePermission };
    let currentHostPageKind = 'chat';

    let frameOverlay = null;
    let pixelSkyNode = null;
    let brandCard = null;
    let sidebarEntry = null;
    let heroStatus = null;
    let terminalNode = null;
    let terminalCanvasRenderer = null;
    const syncTerminalRenderer = () => {
      if (!terminalNode) return;
      if (getSettings().terminalRenderer === 'ascii') {
        terminalCanvasRenderer?.dispose();
        terminalCanvasRenderer = null;
      } else if (!terminalCanvasRenderer) {
        try {
          terminalCanvasRenderer = createOrbitalTerminalCanvasRenderer(terminalNode.querySelector('.orb-terminal-canvas'), {
            loadAtlas: () => resources.load('terminal', 'hakimi-leap-atlas'),
            onAtlasFailed: () => resources.failed('terminal', 'hakimi-leap-atlas'),
          });
        } catch {
          terminalCanvasRenderer = null;
        }
      }
      terminalNode.setAttribute('data-renderer', terminalCanvasRenderer ? 'canvas' : 'ascii');
    };
    let heroStage = null;
    let loadingHint = null;
    let statusBar = null;
    let settingsFab = null;
    let settingsView = null;
    let updateTimer = 0;
    let updateBusy = false;
    let updateSequence = 0;

    const scheduleUpdates = (delay = 6000) => {
      window.clearTimeout(updateTimer);
      updateTimer = 0;
      if (!mounted || !skinActive || getSettings().autoCheckUpdate !== true) return;
      updateTimer = window.setTimeout(async () => {
        updateTimer = 0;
        if (!mounted || !skinActive || getSettings().autoCheckUpdate !== true) return;
        await requestUpdate('check', false);
        scheduleUpdates(12 * 3600 * 1000);
      }, delay);
    };

    const requestUpdate = async (action, force = false) => {
      if (!settingsView || updateBusy) return;
      const check = settingsView.querySelector('[data-settings-check-update]');
      const apply = settingsView.querySelector('[data-settings-apply-update]');
      const hint = settingsView.querySelector('[data-update-hint]');
      if (!check || !apply || !hint) return;
      const installing = action === 'apply';
      const version = apply.getAttribute('data-version');
      if (installing && !version) return;
      const seq = ++updateSequence;
      if (action !== 'status') {
        updateBusy = check.disabled = apply.disabled = true;
        if (installing) apply.textContent = '更新中…';
        else check.textContent = '检查中…';
      }
      try {
        const base = window.__HAKIMI_UNIVERSE_API_BASE__;
        const token = window.__HAKIMI_UNIVERSE_API_TOKEN__;
        if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !token) throw Error();
        const response = await fetch(base + '/api/update/' + action, {
          method: action === 'status' ? 'GET' : 'POST',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          redirect: 'error',
          body: action === 'status' ? undefined : JSON.stringify(installing ? { version } : { force }),
        });
        const result = await response.json();
        const formatInstalledText = (res) => {
          const hot = res.hotReloaded !== false;
          const base = '已更新至 v' + res.version + (hot ? (res.restartRequired ? ' 并热重载前端' : ' 并热重载') : '，等待窗口重载');
          return res.restartRequired
            ? base + '（后台服务仍为 v' + (res.runningVersion || ORB_STAGE_VERSION) + '，重启客户端后生效）'
            : base;
        };
        // Injection replaces this stage before the apply response arrives.
        if (seq !== updateSequence) {
          if (installing && result.ok && window.__HAKIMI_UNIVERSE_VERSION__ === result.version) {
            const msg = formatInstalledText(result);
            const liveHint = document.getElementById(SETTINGS_VIEW_ID)?.querySelector('[data-update-hint]');
            window.__HAKIMI_UNIVERSE_HUB__?.toast(msg, { tone: 'ok' });
            if (liveHint) liveHint.textContent = msg;
          }
          return;
        }
        if (!result.ok) throw Error();
        if (installing) {
          hint.textContent = formatInstalledText(result);
        } else if (result.latestVersion) {
          hint.textContent = result.updateAvailable === true ? '发现新版本 v' + result.latestVersion : '已是最新 v' + ORB_STAGE_VERSION;
        }
        if (installing) hub.toast(hint.textContent, { tone: 'ok' });
        else if (force && result.latestVersion) {
          if (result.updateAvailable === true) hub.toast('发现新版本 v' + result.latestVersion, { tone: 'info' });
          else hub.toast('已是最新版本 v' + ORB_STAGE_VERSION, { tone: 'ok' });
        }
        if (!installing && result.updateAvailable === true) {
          apply.setAttribute('data-version', result.latestVersion);
          apply.textContent = '更新至 v' + result.latestVersion;
          apply.removeAttribute('data-hidden');
        } else {
          apply.removeAttribute('data-version');
          apply.setAttribute('data-hidden', '1');
        }
      } catch {
        if (seq !== updateSequence || action === 'status') return;
        hint.textContent = installing ? '更新失败，请检查网络、校验文件和安装权限' : '检查失败：网络受限或服务未连接';
        if (installing || force) hub.toast(hint.textContent, { tone: 'warn' });
        if (installing) apply.textContent = '更新至 v' + version;
        else {
          apply.removeAttribute('data-version');
          apply.setAttribute('data-hidden', '1');
        }
      } finally {
        if (seq === updateSequence) {
          updateBusy = check.disabled = apply.disabled = false;
          check.textContent = '检查更新';
        }
      }
    };

    let archivedItems = [];
    let archivedTruncated = false;
    let archivedLoading = false;
    let archiveController = null;
    let archiveNavTimer = null;
    let archiveSearchTimer = null;
    let chronicleFallbackDeleteTimer = null;
    let chronicleFallbackDeleteDelay = 0;
    let chronicleFallbackDeleteBusy = false;
    let chronicleFallbackDeletePending = false;
    let glassRaf = null;
    const CHRONICLE_DELETE_PENDING_KEY = 'hu-chronicle-deletion-pending';
    const isChronicleDeletePending = () => {
      if (chronicleFallbackDeletePending) return true;
      try { return window.localStorage?.getItem(CHRONICLE_DELETE_PENDING_KEY) === '1'; } catch { return false; }
    };
    const markChronicleDeletePending = (pending) => {
      chronicleFallbackDeletePending = Boolean(pending);
      try {
        if (chronicleFallbackDeletePending) window.localStorage?.setItem(CHRONICLE_DELETE_PENDING_KEY, '1');
        else window.localStorage?.removeItem(CHRONICLE_DELETE_PENDING_KEY);
      } catch {}
    };
    const runChronicleFallbackDelete = async () => {
      if (!mounted || chronicleFallbackDeleteBusy || !isChronicleDeletePending() || getSettings().featChronicle) return;
      const base = window.__HAKIMI_UNIVERSE_API_BASE__;
      const token = window.__HAKIMI_UNIVERSE_API_TOKEN__;
      const scheduleNext = () => {
        if (!mounted || chronicleFallbackDeleteTimer || !isChronicleDeletePending() || getSettings().featChronicle) return;
        chronicleFallbackDeleteDelay = chronicleFallbackDeleteDelay ? Math.min(30000, chronicleFallbackDeleteDelay * 3) : 5000;
        chronicleFallbackDeleteTimer = window.setTimeout(() => {
          chronicleFallbackDeleteTimer = null;
          void runChronicleFallbackDelete();
        }, chronicleFallbackDeleteDelay);
      };
      if (!base || !token || typeof fetch !== 'function') return scheduleNext();
      chronicleFallbackDeleteBusy = true;
      try {
        const res = await fetch(base + '/api/chronicle', {
          method: 'DELETE',
          headers: { Authorization: 'Bearer ' + token },
          cache: 'no-store',
        });
        const data = await res.json();
        if (res.status >= 200 && res.status < 300 && data?.ok) {
          markChronicleDeletePending(false);
          chronicleFallbackDeleteDelay = 0;
          chronicleFallbackDeleteTimer = clearTimer(chronicleFallbackDeleteTimer, false);
        } else {
          scheduleNext();
        }
      } catch {
        scheduleNext();
      } finally {
        chronicleFallbackDeleteBusy = false;
      }
    };
    const archiveSignal = () => (archiveController ??= new AbortController()).signal;
    const cancelSettingsWork = () => {
      archiveController?.abort();
      archiveController = null;
      archivedLoading = false;
      archiveNavTimer = clearTimer(archiveNavTimer, false);
      archiveSearchTimer = clearTimer(archiveSearchTimer, false);
      chronicleFallbackDeleteTimer = clearTimer(chronicleFallbackDeleteTimer, false);
      chronicleFallbackDeleteDelay = 0;
      if (glassRaf !== null) window.cancelAnimationFrame(glassRaf);
      glassRaf = null;
    };

    const formatArchivedTime = (raw) => {
      if (!raw) return '';
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return '';
      const pad = (n) => String(n).padStart(2, '0');
      const now = new Date();
      if (d.getFullYear() === now.getFullYear()) {
        return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      }
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };

    const openConversationPath = (id, projectId) => {
      const targetUrl = '/c/' + encodeURIComponent(id) + (projectId ? '?project=' + encodeURIComponent(projectId) : '');
      closeSettings();
      try {
        const before = window.location.pathname + window.location.search;
        window.history.pushState({}, '', targetUrl);
        window.dispatchEvent(new PopStateEvent('popstate'));
        archiveNavTimer = clearTimer(archiveNavTimer, false);
        archiveNavTimer = window.setTimeout(() => {
          archiveNavTimer = null;
          const cur = window.location.pathname + window.location.search;
          if (cur === before) window.location.assign(targetUrl);
        }, 120);
      } catch {
        try { window.location.assign(targetUrl); } catch {}
      }
    };

    const formatArchivedHint = () => archivedTruncated
      ? `已扫描前 50 页找到 ${archivedItems.length} 条已归档会话（部分结果，可点右侧「宿主搜索」查找全部）`
      : `共找到 ${archivedItems.length} 条已归档历史会话，点击直达或恢复到侧边栏`;

    const renderArchivedList = (view, errorText = '') => {
      if (!view) return;
      const listEl = view.querySelector('[data-archived-list="1"]');
      const countEl = view.querySelector('[data-archived-count="1"]');
      const filterEl = view.querySelector('[data-archived-filter="1"]');
      if (!listEl || !countEl) return;
      if (errorText) {
        countEl.textContent = '不可用';
        listEl.innerHTML = `<div class="orb-archived-empty">${escapeHtml(errorText)}</div>`;
        return;
      }
      const q = String(filterEl?.value || '').trim().toLowerCase();
      const shown = q ? archivedItems.filter((it) => it.title.toLowerCase().includes(q)) : archivedItems;
      countEl.textContent = archivedTruncated ? `已载入 ${shown.length} 条（部分）` : `共 ${shown.length} 条`;
      if (!shown.length) {
        const emptyMsg = archivedItems.length
          ? '没有匹配的归档对话'
          : (archivedTruncated ? '前 50 页未找到已归档对话，请点击右上角「宿主搜索」查看全部历史' : '当前没有已归档的对话');
        listEl.innerHTML = `<div class="orb-archived-empty">${emptyMsg}</div>`;
        return;
      }
      listEl.innerHTML = shown.map((it) =>
        '<div class="orb-archived-item">' +
          `<button type="button" class="orb-archived-open" data-archived-open="${escapeHtml(it.id)}" data-archived-project="${escapeHtml(it.projectId || '')}">` +
            `<span class="orb-archived-title">${escapeHtml(it.title)}</span>` +
            `<span class="orb-archived-time">${escapeHtml(formatArchivedTime(it.updateTime))}</span>` +
          '</button>' +
          `<button type="button" class="orb-sv-btn orb-sv-btn-sm" data-archived-restore="${escapeHtml(it.id)}">恢复</button>` +
        '</div>'
      ).join('');
    };

    const loadArchivedConversations = async (view) => {
      if (!view || archivedLoading) return;
      const hint = view.querySelector('[data-archived-hint="1"]');
      const listEl = view.querySelector('[data-archived-list="1"]');
      const signal = archiveSignal();
      archivedLoading = true;
      if (listEl) listEl.innerHTML = '<div class="orb-archived-empty">正在读取已归档对话…</div>';
      try {
        const base = window.__HAKIMI_UNIVERSE_API_BASE__;
        const token = window.__HAKIMI_UNIVERSE_API_TOKEN__;
        if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !token) throw Error('本地桥接未连接');
        const res = await fetch(base + '/api/archived', {
          signal,
          method: 'GET',
          headers: { Authorization: 'Bearer ' + token },
          redirect: 'error',
        });
        if (signal.aborted) return;
        const data = await res.json();
        if (signal.aborted) return;
        if (!data?.ok) throw Error(data?.error || '读取失败');
        archivedItems = Array.isArray(data.items) ? data.items : [];
        archivedTruncated = Boolean(data.truncated);
        if (hint) hint.textContent = formatArchivedHint();
        renderArchivedList(view);
      } catch (err) {
        if (signal.aborted) return;
        archivedItems = [];
        archivedTruncated = false;
        renderArchivedList(view, (err && err.message) || '无法读取已归档对话，请点击右侧「宿主搜索」查看');
      } finally {
        if (!signal.aborted) archivedLoading = false;
      }
    };

    const bindArchivedControls = (view) => {
      const toggleBtn = view.querySelector('[data-settings-archived-toggle="1"]');
      const searchBtn = view.querySelector('[data-settings-archived-search="1"]');
      const panel = view.querySelector('[data-archived-panel="1"]');
      const filterEl = view.querySelector('[data-archived-filter="1"]');
      const refreshBtn = view.querySelector('[data-archived-refresh="1"]');
      const listEl = view.querySelector('[data-archived-list="1"]');

      toggleBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!panel) return;
        const opening = panel.getAttribute('data-hidden') === '1';
        if (opening) {
          panel.removeAttribute('data-hidden');
          toggleBtn.textContent = '收起列表';
          loadArchivedConversations(view);
        } else {
          panel.setAttribute('data-hidden', '1');
          toggleBtn.textContent = '查看已归档';
        }
      });

      searchBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        closeSettings();
        archiveSearchTimer = clearTimer(archiveSearchTimer, false);
        archiveSearchTimer = window.setTimeout(() => {
          archiveSearchTimer = null;
          const btn = document.querySelector('[data-testid="sidebar-search-button"]');
          if (btn && typeof btn.click === 'function') btn.click();
        }, 40);
      });

      filterEl?.addEventListener('input', () => renderArchivedList(view));
      refreshBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        loadArchivedConversations(view);
      });

      listEl?.addEventListener('click', async (e) => {
        const restoreBtn = e.target?.closest?.('[data-archived-restore]');
        if (restoreBtn) {
          e.stopPropagation();
          const id = restoreBtn.getAttribute('data-archived-restore');
          if (!id) return;
          const signal = archiveSignal();
          restoreBtn.disabled = true;
          restoreBtn.textContent = '恢复中…';
          try {
            const base = window.__HAKIMI_UNIVERSE_API_BASE__;
            const token = window.__HAKIMI_UNIVERSE_API_TOKEN__;
            const res = await fetch(base + '/api/archived/unarchive', {
              signal,
              method: 'POST',
              headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
              redirect: 'error',
              body: JSON.stringify({ id }),
            });
            if (signal.aborted) return;
            const data = await res.json();
            if (signal.aborted) return;
            if (!data?.ok) throw Error(data?.error || '恢复失败');
            archivedItems = archivedItems.filter((it) => it.id !== id);
            renderArchivedList(view);
            const hint = view.querySelector('[data-archived-hint="1"]');
            if (hint) hint.textContent = formatArchivedHint();
            hub.toast('已恢复对话到侧边栏', { tone: 'ok' });
          } catch {
            if (signal.aborted) return;
            restoreBtn.disabled = false;
            restoreBtn.textContent = '恢复';
            hub.toast('恢复归档失败，请稍后重试', { tone: 'warn' });
          }
          return;
        }
        const openBtn = e.target?.closest?.('[data-archived-open]');
        if (openBtn) {
          e.stopPropagation();
          openConversationPath(openBtn.getAttribute('data-archived-open'), openBtn.getAttribute('data-archived-project') || '');
        }
      });
    };

    const bindUpdateButtons = view => {
      view.querySelector('[data-settings-check-update]')?.addEventListener('click', () => requestUpdate('check', true));
      view.querySelector('[data-settings-apply-update]')?.addEventListener('click', () => requestUpdate('apply'));
    };
    let diagPanel = null;
    let crtLayer = null;
    let syncedSidebarMetricsAnchor = null;

    // Wave 18/19.1 A1/A2/A3/A4/A5/A6 + telemetry state
    let lastAvatarClickAt = 0;
    let avatarNewSessionDispatching = false;
    let statusBarState = 'idle';
    let statusBlockedKind = 'none';
    let statusCtx = CORE.createStatusContext('');
    let stageDensity = 'normal';
    let lastComposerBannerNodes = [];
    let consecutiveErrorCount = 0;
    let errorActiveSince = 0;
    let errorLineCursor = 0;
    let errorCurrentLine = null;
    let errorFollowupActive = false;
    let errorJitterTimer = null;
    let diagPanelOpen = false;
    let lastShownCardId = '';
    const recentHeroIds = [];
    let flipAnimTimer = null;
    let transitionRaf = 0;
    let perfAsciiSkipCount = 0;
    let lastAsciiSnapshot = null;

    const createDefaultStoryState = () => ({
      version: 1,
      resetAt: 0, guestResetAt: 0,
      act: 1,
      seen: [],
      sessionCount: 0,
      guestProgress: { claudeCode: 0, codex: 0, deepseek: 0 },
      guestSeen: [],
      lastAt: 0,
    });

    const loadStoryState = () => {
      const def = createDefaultStoryState();
      const raw = safeGet(STORY_STATE_STORE);
      if (!raw) return def;
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return def;
        const actNum = Number(parsed.act);
        const sessNum = Number(parsed.sessionCount);
        const gp = parsed.guestProgress && typeof parsed.guestProgress === 'object' ? parsed.guestProgress : {};
        return {
          version: 1,
          resetAt: Number.isSafeInteger(parsed.resetAt) ? Math.max(0, parsed.resetAt) : 0,
          guestResetAt: Number.isSafeInteger(parsed.guestResetAt) ? Math.max(0, parsed.guestResetAt) : 0,
          act: Number.isFinite(actNum) ? Math.max(1, Math.min(5, Math.floor(actNum))) : 1,
          seen: Array.isArray(parsed.seen) ? parsed.seen.filter((x) => typeof x === 'string') : [],
          sessionCount: Number.isFinite(sessNum) && sessNum >= 0 ? Math.floor(sessNum) : 0,
          guestProgress: {
            claudeCode: Number.isFinite(Number(gp.claudeCode)) && Number(gp.claudeCode) >= 0 ? Math.floor(Number(gp.claudeCode)) : 0,
            codex: Number.isFinite(Number(gp.codex)) && Number(gp.codex) >= 0 ? Math.floor(Number(gp.codex)) : 0,
            deepseek: Number.isFinite(Number(gp.deepseek)) && Number(gp.deepseek) >= 0 ? Math.floor(Number(gp.deepseek)) : 0,
          },
          guestSeen: Array.isArray(parsed.guestSeen) ? parsed.guestSeen.filter((x) => typeof x === 'string') : [],
          lastAt: Number.isFinite(Number(parsed.lastAt)) ? Number(parsed.lastAt) : 0,
        };
      } catch (err) {
        stageOrbCatch('story.parse', err);
        return def;
      }
    };

    let storyState = loadStoryState();

    const saveStoryState = () => {
      const disk = loadStoryState();
      // Main story and guest visits advance independently within each reset generation.
      for (const [generation, fields] of [
        ['resetAt', ['act', 'seen', 'sessionCount', 'lastAt']],
        ['guestResetAt', ['guestSeen', 'guestProgress']],
      ]) {
        if (disk[generation] < storyState[generation]) continue;
        for (const field of fields) {
          const local = storyState[field], remote = disk[field];
          if (disk[generation] > storyState[generation]) storyState[field] = remote;
          else if (Array.isArray(local)) storyState[field] = [...new Set([...remote, ...local])];
          else if (field === 'guestProgress') {
            for (const key of Object.keys(local)) {
              local[key] = Math.max(Number(local[key]) || 0, Number(remote && remote[key]) || 0);
            }
          } else storyState[field] = Math.max(local, remote);
        }
        storyState[generation] = disk[generation];
      }
      safeSet(STORY_STATE_STORE, JSON.stringify(storyState));
    };

    const getStoryStateSnapshot = () => ({
      version: storyState.version,
      resetAt: storyState.resetAt, guestResetAt: storyState.guestResetAt,
      act: storyState.act,
      seen: storyState.seen.slice(),
      sessionCount: storyState.sessionCount,
      guestProgress: { ...storyState.guestProgress },
      guestSeen: storyState.guestSeen.slice(),
      lastAt: storyState.lastAt,
    });

    const resetGuestStoryProgress = () => {
      storyState.guestResetAt = Math.max(Date.now(), loadStoryState().guestResetAt + 1, storyState.guestResetAt + 1);
      storyState.guestProgress = { claudeCode: 0, codex: 0, deepseek: 0 };
      storyState.guestSeen = [];
      saveStoryState();
    };

    let pendingStorySession = false;
    const heroInView = () => lastHeroVisible && !settingsOpen && !document.hidden &&
      heroStage?.isConnected && (heroStage.getClientRects?.()?.length ?? 1) > 0;

    const recordEmptySessionStoryProgress = (now = Date.now()) => {
      const prevAt = storyState.lastAt || 0;
      const daysDelta = prevAt > 0 && now > prevAt ? Math.floor((now - prevAt) / 86400000) : 0;
      storyState.sessionCount = (storyState.sessionCount || 0) + 1;
      const bySessions = Math.min(5, Math.max(1, storyState.sessionCount));
      const byDays = Math.min(5, storyState.act + Math.max(0, daysDelta));
      storyState.act = Math.min(5, Math.max(storyState.act, bySessions, byDays));
      storyState.lastAt = now;
      saveStoryState();
      return storyState;
    };

    const markStoryCardSeen = (cardId) => {
      if (!cardId || typeof cardId !== 'string') return;
      if (cardId.startsWith('story:')) {
        if (!storyState.seen.includes(cardId)) {
          storyState.seen.push(cardId);
          saveStoryState();
        }
      } else if (cardId.startsWith('guest:')) {
        if (!storyState.guestSeen.includes(cardId)) {
          storyState.guestSeen.push(cardId);
        }
        if (cardId.startsWith('guest:claude-code:')) {
          storyState.guestProgress.claudeCode = (storyState.guestProgress.claudeCode || 0) + 1;
        } else if (cardId.startsWith('guest:codex:')) {
          storyState.guestProgress.codex = (storyState.guestProgress.codex || 0) + 1;
        } else if (cardId.startsWith('guest:deepseek:')) {
          storyState.guestProgress.deepseek = (storyState.guestProgress.deepseek || 0) + 1;
        }
        saveStoryState();
      }
    };

    // Hero welcome state machine (original Hakimi pool + optional configurable Guest Network)
    let activeScriptPool = [];
    let welcomeOrder = [];
    let welcomeIndex = 0;
    let welcomeEntry = null;
    let welcomeNext = undefined;
    let welcomeNextEntry = null;
    let welcomeNextDeck = null;
    let welcomeSince = 0;
    let welcomePlaying = false;
    let welcomePhase = 'hold';
    let welcomeRaf = 0;
    let welcomeNodes = [];
    const welcomeRendered = [];

    // Hero portrait stepped materialize state
    let portraitKey = null;
    let portraitEntry = null;
    let portraitScan = false;
    let lastPortraitResolved = null;
    let glitchHydratedKey = '';

    // One-shot ~340ms terminal decode settle on header suffix & statusbar command transitions (0 idle timers)
    const CHROME_DECODE_MS = 340;
    const chromeDecodes = {
      header: { raf: 0, target: '', el: null },
      sbCmd: { raf: 0, target: '', el: null },
    };

    const stopChromeDecodeSlot = (slotKey, resetTarget = false) => {
      const slot = chromeDecodes[slotKey];
      if (!slot) return;
      if (slot.raf) {
        try {
          if (typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(slot.raf);
        } catch (err) {
          stageOrbCatch('chromeDecode.cancel', err);
        }
        slot.raf = 0;
      }
      if (slot.el && slot.el.isConnected !== false) {
        if (slot.target) setText(slot.el, slot.target);
        slot.el.removeAttribute('aria-label');
      }
      if (resetTarget) {
        slot.target = '';
        slot.el = null;
      }
    };

    const stopChromeDecodes = (resetTarget = false) => {
      stopChromeDecodeSlot('header', resetTarget);
      stopChromeDecodeSlot('sbCmd', resetTarget);
    };

    const startChromeDecode = (slotKey, el, targetText, lockedPrefixLen = 0) => {
      if (!el) return;
      const nextText = String(targetText ?? '');
      const slot = chromeDecodes[slotKey];
      if (!slot) {
        setText(el, nextText);
        return;
      }
      if (slot.el === el && slot.target === nextText) return;
      const prevTarget = slot.target;
      if (slot.raf) {
        try {
          if (typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(slot.raf);
        } catch (err) {
          stageOrbCatch('chromeDecode.cancel', err);
        }
        slot.raf = 0;
      }
      slot.el = el;
      slot.target = nextText;
      setText(el, nextText);
      el.removeAttribute('aria-label');

      if (
        !prevTarget ||
        !mounted ||
        !skinActive ||
        isReducedMotion() ||
        document.hidden ||
        typeof window.requestAnimationFrame !== 'function'
      ) {
        return;
      }

      const safePrefixLen = Math.max(0, Math.min(nextText.length, lockedPrefixLen));
      const prefix = nextText.slice(0, safePrefixLen);
      const tailChars = [...nextText.slice(safePrefixLen)];
      if (!tailChars.length) return;

      let startTs = 0;
      const step = (ts) => {
        if (slot.el !== el || slot.target !== nextText) return;
        if (!mounted || !skinActive || el.isConnected === false || isReducedMotion() || document.hidden) {
          slot.raf = 0;
          if (el.isConnected !== false) {
            setText(el, nextText);
            el.removeAttribute('aria-label');
          }
          return;
        }
        const nowTs = Number.isFinite(ts) ? ts : Date.now();
        if (!startTs) startTs = nowTs;
        const progress = Math.min(1, Math.max(0, (nowTs - startTs) / CHROME_DECODE_MS));
        if (progress >= 1) {
          slot.raf = 0;
          el.removeAttribute('aria-label');
          setText(el, nextText);
          return;
        }
        const revealed = Math.floor(tailChars.length * progress);
        const phase = Math.floor(progress * 18);
        const scrambled = tailChars
          .map((ch, idx) =>
            idx < revealed || /\s/.test(ch)
              ? ch
              : DECODE_CHARS[(idx * 3 + phase) % DECODE_CHARS.length],
          )
          .join('');
        el.setAttribute('aria-label', nextText);
        setText(el, prefix + scrambled);
        slot.raf = window.requestAnimationFrame(step);
      };
      slot.raf = window.requestAnimationFrame(step);
    };

    // Brand card stepped reveal state (Wave 20: dual-mode sync — mirrors Hero on blank screen, locks default on loaded conversation)
    let brandLoadedUri = null;
    let brandScan = false;
    let lastHeroDisplayMood = 'default';

    // 5-channel low-frequency CRT glitches
    const glitches = {
      slice: { next: 0, until: 0 },
      chroma: { next: 0, until: 0 },
      sync: { next: 0, until: 0 },
      text: { next: 0, until: 0 },
      data: { next: 0, until: 0 },
    };
    let glitchSeed = 0;

    // Terminal playback and simulated fault transitions
    let terminalSince = undefined;
    let terminalHiddenSince;
    // Settings, layout and document visibility can overlap. Resume only once.
    const syncTerminalClock = now => {
      if (document.hidden || settingsOpen || !lastHeroVisible) {
        terminalHiddenSince ??= now;
        stopTransitionRaf();
      } else if (terminalHiddenSince !== undefined) {
        const paused = Math.max(0, now - terminalHiddenSince);
        if (terminalSince !== undefined) terminalSince += paused;
        if (terminalTransition) terminalTransition.since += paused;
        terminalHiddenSince = undefined;
      }
    };
    let terminalFrame = undefined;
    let terminalSeed = 0;
    let terminalPrevious = undefined;
    let terminalTransition = undefined;
    let terminalPowerState = 'off';

    let resizeObs = null;
    let moodObs = null;
    let moodObsScope = 'none';
    let moodTargets = [];
    let topNavObs = null;
    let observedTopNavContainer = null;
    let holeObs = null;
    let composerPermObs = null;
    let observedSidebar = null;
    let observedSidebarSplitPane = null;
    let observedSidebarEntryAnchor = null;
    let observedComposer = null;
    let observedInputBox = null;
    let observedComposerToolbar = null;
    let observedComposerColumn = null;
    let permObservedComposer = null;
    let spacedSectionHeader = null;
    let guardedCtxAncestor = null;
    let guardedCtxTitlebar = null;
    let guardedNekoWrap = null;
    let guardedStatsWrap = null;
    let guardedComposerHost = null;
    let lastSessionSaveTimer = null;
    let coldResumeTimer = null;
    let coldResumeCancelled = false;
    const RESUME_SESSION_GUARD_KEY = 'agy-orbital-cold-resume-done:v1';
    let coldAuxCollapseTimer = null;
    let coldAuxCollapseCancelled = false;
    const COLD_AUX_COLLAPSE_GUARD_KEY = 'agy-orbital-cold-aux-collapse-done:v1';
    let sidebarScrollContainer = null;
    let sidebarScrollHandler = null;
    let syncedSidebarMetricsKey = '';

    let lastTopToolbarBottom = TOP_TOOLBAR_SAFE_FLOOR;
    let lastRightBoxRect = null;
    let lastChatPaneRect = null;
    let lastHeroVisible = false;
    let lastSidebarVisible = false;
    let lastBrandCardVisible = false;
    let lastSidebarEntryMounted = false;
    let contextMeterGuardActive = false;

    // Wave 12 Perf & Canary Diagnostics state (eliminates idle getBoundingClientRect reflows)
    let layoutDirty = true;
    let sidebarAnchorDirty = true;
    let cachedAnchorSidebar = null;
    let cachedAnchorResult = { anchor: null, sectionHeader: null, topNavContainer: null };
    let lastPollSignature = '';
    let lastPolledSidebarRef = null;
    let lastPolledComposerRef = null;
    let perfRectReadCount = 0;
    let perfLayoutCallCount = 0;
    let perfPollSkipCount = 0;
    let perfHeartbeatTickCount = 0;
    let perfObserverCallbackCount = 0;
    const warnedCanaries = new Set();
    let canaryDriftStreak = 0;
    let criticalDriftStreak = 0;
    let safeMode = false;
    const copyTimers = new Map();
    const resetCanary = () => {
      criticalDriftStreak = canaryDriftStreak = 0;
      safeMode = false;
      document.documentElement.removeAttribute('data-orb-safe-mode');
      for (const timer of copyTimers.values()) clearTimeout(timer);
      copyTimers.clear();
    };
    let canaryState = { checked: false, missing: [], present: [] };

    const markLayoutDirty = (includeSidebarAnchor = false) => {
      layoutDirty = true;
      if (includeSidebarAnchor) sidebarAnchorDirty = true;
    };

    let layoutRects;
    const readRect = (el) => {
      if (!el || typeof el.getBoundingClientRect !== 'function') return null;
      if (layoutRects?.has(el)) return layoutRects.get(el);
      perfRectReadCount += 1;
      try {
        const rect = el.getBoundingClientRect();
        layoutRects?.set(el, rect);
        return rect;
      } catch (err) {
        stageOrbCatch('readRect', err);
        return null;
      }
    };

    const CANARY_ANCHORS = [
      {
        name: 'sidebar',
        selector: 'div[role="navigation"].bg-sidebar, div[role="navigation"][aria-label="Sidebar"], div[role="navigation"][aria-label="边栏"], [aria-label="Sidebar"], [aria-label="边栏"]',
      },
      {
        name: 'composer',
        selector: '.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]',
      },
      {
        name: 'rightPaneZ0',
        selector: 'div.relative.z-0',
      },
      {
        name: 'titleMenuBar',
        selector: '[data-testid="title-menu-bar"]',
      },
    ];

    const syncCanaryBadge = () => {
      const btn = settingsView?.querySelector('[data-settings-diag="1"]');
      if (!btn) return;
      const drifted = canaryDriftStreak >= 3;
      const flag = drifted ? '1' : '0';
      if (btn.getAttribute('data-canary-drift') !== flag) btn.setAttribute('data-canary-drift', flag);
      const baseLabel = STATUSBAR_COPY.diagOpenButton || 'Diagnostics (F8)';
      const nextText = safeMode ? '⚠ 安全模式 · ' + baseLabel : drifted ? `⚠ 锚点漂移 · ${baseLabel}` : baseLabel;
      if (btn.textContent !== nextText) btn.textContent = nextText;
      const nextTitle = drifted ? `宿主 DOM 锚点漂移：${canaryState.missing.join(', ')}，点击打开 F8 诊断面板` : '';
      if (btn.title !== nextTitle) btn.title = nextTitle;
    };

    function hasAnchor({ name, selector }) {
      if (name === 'titleMenuBar' && document.documentElement?.hasAttribute('data-agy-compact')) return true;
      if (name !== 'rightPaneZ0') return Boolean(document.querySelector(selector));
      for (const content of [selectors.composer, selectors.conversation]) {
        if (document.querySelector(content)?.closest(selector)) return true;
      }
      // Workspace-only views can unmount both chat and composer.
      const split = document.querySelector('[data-testid="sidebar-split"]');
      const pane = split?.lastElementChild;
      return Boolean(pane && pane !== split.firstElementChild && (pane.matches(selector) || pane.querySelector(selector)));
    }

    const runCanaryProbe = () => {
      const missing = [];
      const present = [];
      for (let i = 0; i < CANARY_ANCHORS.length; i += 1) {
        const item = CANARY_ANCHORS[i];
        let found = false;
        try {
          found = hasAnchor(item);
        } catch (err) {
          stageOrbCatch(`canary.${item.name}`, err);
        }
        if (found) {
          present.push(item.name);
          warnedCanaries.delete(item.name);
        } else {
          missing.push(item.name);
          if (!warnedCanaries.has(item.name)) {
            warnedCanaries.add(item.name);
            if (typeof console !== 'undefined' && typeof console.warn === 'function') {
              console.warn(`[orbital] anchor missing: ${item.name}`);
            }
          }
        }
      }
      const criticalMissing = missing.filter(name => name === 'sidebar' || name === 'rightPaneZ0');
      criticalDriftStreak = criticalMissing.length ? criticalDriftStreak + 1 : 0;
      if (safeMode !== (criticalDriftStreak >= 3)) {
        safeMode = criticalDriftStreak >= 3;
        if (safeMode) {
          hub.clearToasts();
          cancelArtwork();
          stopHeroTimers();
          setHtmlEmptyAttr(false);
          syncWorkspacePixelSky(false, null);
        }
        if (safeMode) document.documentElement.setAttribute('data-orb-safe-mode', '1');
        else document.documentElement.removeAttribute('data-orb-safe-mode');
        hub?.emit('settings:changed', getSettings());
        syncCarousel();
        syncSeason();
      }
      canaryState = { checked: true, missing, present, criticalMissing };
      canaryDriftStreak = missing.length ? canaryDriftStreak + 1 : 0;
      syncCanaryBadge();
      return canaryState;
    };

    let heartbeatTimer = null;
    let clockTimer = null;
    let pollTimer = null;
    let cheerfulTimer = null;
    let throttleTimer = null;
    let emptyThrottleTimer = null;
    let historyGuardTimer = null;
    let resizeHandler = null;
    let visibilityHandler = null;
    let clickCaptureHandler = null;
    let pointerDownCaptureHandler = null;
    let keydownHandler = null;
    let diagKeydownHandler = null;
    let submitKeydownHandler = null;
    let submitClickHandler = null;
    let transitionEndHandler = null;
    let motionHandler = null;

    const clearTimer = (id, isInterval) => {
      if (!id) return null;
      try {
        if (isInterval) window.clearInterval(id);
        else window.clearTimeout(id);
      } catch (err) {
        stageOrbCatch('clearTimer', err);
      }
      return null;
    };

    const getRuntimeApi = () =>
      window.__AGY_ORBITAL__ && typeof window.__AGY_ORBITAL__ === 'object'
        ? window.__AGY_ORBITAL__
        : null;

    const resolveSprite = (mood) => {
      const chain = MOOD_FALLBACK_CHAIN[mood] || [mood, 'default'];
      for (let i = 0; i < chain.length; i += 1) {
        const key = chain[i];
        if (SPRITES[key]) return { key, asset: SPRITES[key] };
      }
      const anyKey = Object.keys(SPRITES).find((k) => k !== 'avatar' && SPRITES[k]);
      return anyKey ? { key: anyKey, asset: SPRITES[anyKey] } : { key: mood || 'default', asset: null };
    };

    const resolveAvatar = (mood, fallbackMood) => {
      if (mood && AVATARS[mood]) return { key: mood, asset: AVATARS[mood], mode: 'avatar' };
      const chain = MOOD_FALLBACK_CHAIN[fallbackMood || mood] || [fallbackMood || mood, 'default'];
      for (let i = 0; i < chain.length; i += 1) {
        const key = chain[i];
        if (AVATARS[key]) return { key, asset: AVATARS[key], mode: 'avatar' };
      }
      const anyAvatarKey = Object.keys(AVATARS).find((k) => AVATARS[k]);
      if (anyAvatarKey) return { key: anyAvatarKey, asset: AVATARS[anyAvatarKey], mode: 'avatar' };
      const fallback = resolveSprite(fallbackMood || mood);
      return { key: fallback.key, asset: fallback.asset, mode: 'sprite' };
    };

    const buildRollTrackMarkup = (altText) =>
      '<div class="orb-roll-track">' +
        `<div class="orb-roll-cell"><img alt="${altText}" decoding="async" draggable="false"/></div>` +
        '<div class="orb-roll-cell orb-roll-copy" aria-hidden="true"><img alt="" decoding="async" draggable="false"/></div>' +
      '</div>';

    const buildHoloSvgMarkup = () =>
      '<svg class="orb-holo-svg" viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<defs>' +
          '<radialGradient id="orb-holo-glow" cx="50%" cy="50%" r="48%">' +
            '<stop offset="0%" stop-color="var(--orb-corner-a, #b084ff)" stop-opacity="0.22"/>' +
            '<stop offset="60%" stop-color="var(--orb-corner-b, #ffba52)" stop-opacity="0.06"/>' +
            '<stop offset="100%" stop-color="#090816" stop-opacity="0"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<rect width="320" height="180" fill="url(#orb-holo-glow)"/>' +
        '<g stroke="var(--orb-border-l2, #2e2454)" stroke-width="0.7" opacity="0.55">' +
          '<line x1="0" y1="90" x2="320" y2="90"/>' +
          '<line x1="160" y1="0" x2="160" y2="180"/>' +
          '<circle cx="160" cy="90" r="62" fill="none" stroke-dasharray="3 4"/>' +
        '</g>' +
        '<g class="orb-holo-orbit-rev" fill="none" stroke="var(--orb-corner-b, #ffba52)" stroke-width="1" opacity="0.65">' +
          '<ellipse cx="160" cy="90" rx="56" ry="24" transform="rotate(-18 160 90)"/>' +
        '</g>' +
        '<g class="orb-holo-orbit" fill="none" stroke="var(--orb-corner-a, #b084ff)" stroke-width="1.2" opacity="0.88">' +
          '<ellipse cx="160" cy="90" rx="52" ry="22" transform="rotate(18 160 90)"/>' +
          '<path d="M160 40 L167 83 L210 90 L167 97 L160 140 L153 97 L110 90 L153 83 Z" fill="var(--orb-corner-a, #b084ff)" fill-opacity="0.08"/>' +
        '</g>' +
        '<g class="orb-holo-pulse">' +
          '<circle cx="160" cy="90" r="26" fill="#0e0b1f" stroke="var(--orb-stroke, #5b4991)" stroke-width="1.2"/>' +
          '<g class="orb-holo-face" data-face="default">' +
            '<circle cx="151" cy="90" r="4.5" fill="var(--orb-corner-a, #b084ff)"/>' +
            '<circle cx="169" cy="90" r="4.5" fill="var(--orb-corner-b, #ffba52)"/>' +
            '<circle cx="152.5" cy="88.5" r="1.4" fill="#f0eeff"/>' +
            '<circle cx="170.5" cy="88.5" r="1.4" fill="#f0eeff"/>' +
          '</g>' +
          '<g class="orb-holo-face" data-face="cheerful" fill="none" stroke-width="2.2" stroke-linecap="square">' +
            '<path d="M146 92 L151 86 L156 92" stroke="var(--orb-corner-a, #b084ff)"/>' +
            '<path d="M164 92 L169 86 L174 92" stroke="var(--orb-corner-b, #ffba52)"/>' +
            '<path d="M157 98 L160 100 L163 98" stroke="var(--orb-corner-b, #ffba52)" stroke-width="1.4"/>' +
          '</g>' +
          '<g class="orb-holo-face" data-face="serious">' +
            '<rect x="145" y="88" width="11" height="3.2" fill="var(--orb-corner-a, #b084ff)"/>' +
            '<rect x="164" y="88" width="11" height="3.2" fill="var(--orb-corner-b, #ffba52)"/>' +
            '<line x1="140" y1="97" x2="180" y2="97" stroke="var(--orb-cyan, #5ce1e6)" stroke-width="1.3"/>' +
          '</g>' +
          '<g class="orb-holo-face" data-face="confused">' +
            '<circle cx="151" cy="90" r="4.5" fill="none" stroke="var(--orb-magenta, #ff66b3)" stroke-width="1.8"/>' +
            '<rect x="165" y="87" width="8" height="2.4" fill="var(--orb-corner-b, #ffba52)" transform="rotate(-16 169 88)"/>' +
            '<circle cx="160" cy="90" r="29" fill="none" stroke="var(--orb-magenta, #ff66b3)" stroke-width="1" stroke-dasharray="4 3"/>' +
          '</g>' +
        '</g>' +
      '</svg>';

    const applyHiddenDiff = (key, el, hidden) => {
      if (!el) return;
      const prev = geomCache.get(key);
      const want = Boolean(hidden);
      if (prev && prev.hidden === want) return;
      if (want) el.setAttribute('data-hidden', '1');
      else el.removeAttribute('data-hidden');
      layoutWriteCount += 1;
      geomCache.set(key, prev ? { ...prev, hidden: want } : { hidden: want });
    };

    const applyRectDiff = (key, el, rect) => {
      if (!el || !rect) return;
      const prev = geomCache.get(key) || {};
      const next = { ...prev };
      let changed = false;
      const props = ['left', 'top', 'width', 'height'];
      for (let i = 0; i < props.length; i += 1) {
        const p = props[i];
        if (typeof rect[p] !== 'number') continue;
        const val = Math.round(rect[p]);
        if (typeof prev[p] !== 'number' || Math.abs(val - prev[p]) >= 1) {
          el.style[p] = `${val}px`;
          next[p] = val;
          changed = true;
        }
      }
      if (changed) {
        layoutWriteCount += 1;
        geomCache.set(key, next);
      }
    };

    const applyCssVarDiff = (key, el, prop, val) => {
      if (!el || !el.style) return;
      const prev = cssVarCache.get(key);
      const nextVal = val === null || val === undefined ? '' : String(val);
      if (prev?.el === el && prev.val === nextVal) return;
      try {
        if (nextVal) el.style.setProperty(prop, nextVal);
        else el.style.removeProperty(prop);
        cssVarCache.set(key, { el, val: nextVal });
        layoutWriteCount += 1;
      } catch (err) {
        stageOrbCatch(`cssVar(${prop})`, err);
      }
    };

    const setBrandGap = (px) => {
      const nextVal = px > 0 ? `${Math.round(px)}px` : '';
      applyCssVarDiff('brandGap', document.documentElement, '--orb-brand-gap', nextVal);
    };

    const setSidebarEntryGap = (px) => {
      const nextVal = px > 0 ? `${Math.round(px)}px` : '';
      applyCssVarDiff('sidebarEntryGap', document.documentElement, '--orb-sidebar-entry-gap', nextVal);
    };

    const setProjectsSpacing = (padTopPx, pullPx, subPullPx) => {
      const padVal = padTopPx !== null && padTopPx !== undefined ? `${Math.round(padTopPx)}px` : '';
      const pullVal = pullPx !== null && pullPx !== undefined ? `${Math.round(pullPx)}px` : '';
      const subPullVal = subPullPx !== null && subPullPx !== undefined ? `${Math.round(subPullPx)}px` : '';
      applyCssVarDiff('projectsPadTop', document.documentElement, '--orb-projects-pad-top', padVal);
      applyCssVarDiff('projectsPull', document.documentElement, '--orb-projects-pull', pullVal);
      applyCssVarDiff('subsecPull', document.documentElement, '--orb-subsec-pull', subPullVal);
    };

    const setConvTopInset = (px) => {
      const nextVal = px > 0 ? `${Math.round(px)}px` : '';
      applyCssVarDiff('convTopInset', document.documentElement, '--orb-conv-top-inset', nextVal);
    };

    const clearSidebarEntrySpacer = () => {
      if (spacedSectionHeader) {
        try {
          if (spacedSectionHeader.hasAttribute('data-orb-entry-spacer')) {
            spacedSectionHeader.removeAttribute('data-orb-entry-spacer');
          }
        } catch (err) {
          stageOrbCatch('clearSidebarEntrySpacer', err);
        }
        spacedSectionHeader = null;
      }
      setSidebarEntryGap(0);
      setProjectsSpacing(null, null, null);
    };

    const clearContextMeterGuard = () => {
      if (guardedCtxAncestor) {
        try {
          if (guardedCtxAncestor.hasAttribute('data-orb-ctx-guard')) {
            guardedCtxAncestor.removeAttribute('data-orb-ctx-guard');
          }
        } catch (err) {
          stageOrbCatch('clearContextMeterGuard', err);
        }
        guardedCtxAncestor = null;
      }
      if (guardedCtxTitlebar) {
        try {
          if (guardedCtxTitlebar.hasAttribute('data-orb-ctx-titlebar')) {
            guardedCtxTitlebar.removeAttribute('data-orb-ctx-titlebar');
          }
        } catch (err) {
          stageOrbCatch('clearContextMeterGuard.titlebar', err);
        }
        guardedCtxTitlebar = null;
      }
      if (guardedNekoWrap) {
        try {
          if (guardedNekoWrap.hasAttribute('data-orb-neko-wrap')) {
            guardedNekoWrap.removeAttribute('data-orb-neko-wrap');
          }
        } catch (err) {
          stageOrbCatch('clearContextMeterGuard.nekoWrap', err);
        }
        guardedNekoWrap = null;
      }
      if (guardedStatsWrap) {
        try {
          if (guardedStatsWrap.hasAttribute('data-orb-stats-wrap')) {
            guardedStatsWrap.removeAttribute('data-orb-stats-wrap');
          }
        } catch (err) {
          stageOrbCatch('clearContextMeterGuard.statsWrap', err);
        }
        guardedStatsWrap = null;
      }
      if (guardedComposerHost) {
        try {
          if (guardedComposerHost.hasAttribute('data-orb-has-card')) {
            guardedComposerHost.removeAttribute('data-orb-has-card');
          }
        } catch (err) {
          stageOrbCatch('clearContextMeterGuard.composerHost', err);
        }
        guardedComposerHost = null;
      }
      try {
        if (document.documentElement) {
          document.documentElement.removeAttribute('data-orb-neko-stats');
          document.documentElement.removeAttribute('data-orb-neko-pet');
          document.documentElement.removeAttribute('data-orb-input-stats');
        }
      } catch (err) {
        stageOrbCatch('clearContextMeterGuard.htmlAttrs', err);
      }
      contextMeterGuardActive = false;
    };

    const setHtmlEmptyAttr = (flag) => {
      try {
        if (!document.documentElement) return;
        if (flag && !safeMode) {
          if (document.documentElement.getAttribute('data-orb-empty') !== '1') {
            document.documentElement.setAttribute('data-orb-empty', '1');
          }
        } else if (document.documentElement.hasAttribute('data-orb-empty')) {
          document.documentElement.removeAttribute('data-orb-empty');
        }
      } catch (err) {
        stageOrbCatch('setHtmlEmptyAttr', err);
      }
    };

    const setAccessDomAttr = (isFull) => {
      try {
        const targets = [document.documentElement, document.body];
        for (let i = 0; i < targets.length; i += 1) {
          const el = targets[i];
          if (!el) continue;
          if (isFull) {
            if (el.getAttribute('data-orb-access') !== 'full') {
              el.setAttribute('data-orb-access', 'full');
            }
          } else if (el.hasAttribute('data-orb-access')) {
            el.removeAttribute('data-orb-access');
          }
        }
      } catch (err) {
        stageOrbCatch('setAccessDomAttr', err);
      }
    };

    const setWaitDomAttr = (waitKind) => {
      try {
        const normalized = waitKind === 'choice' || waitKind === 'approval' ? waitKind : '';
        const targets = [document.documentElement, document.body];
        for (let i = 0; i < targets.length; i += 1) {
          const el = targets[i];
          if (!el) continue;
          if (normalized) {
            if (el.getAttribute('data-orb-wait') !== normalized) {
              el.setAttribute('data-orb-wait', normalized);
            }
          } else if (el.hasAttribute('data-orb-wait')) {
            el.removeAttribute('data-orb-wait');
          }
        }
      } catch (err) {
        stageOrbCatch('setWaitDomAttr', err);
      }
    };

    const PLUGIN_OVERLAY_IDS = new Set([
      'ag-context-meter',
      'ag-context-meter-radial-host',
      'ag-context-meter-modal-host',
      'ag-cm-host-settings-page',
      'composer-status-bar',
      'agy-codex-ctx-popover',
      'agy-pulse-drawer',
      'agy-cc-backdrop',
      'agy-cc-modal',
      'agy-model-picker',
      'gemini-neko-pet-root',
      'gemini-neko-observer-modal',
      'gemini-neko-daily-modal',
    ]);

    const isOrbitalOwnedNode = (node) => {
      let cur = node;
      while (cur) {
        if (
          cur.id === FRAME_OVERLAY_ID ||
          cur.id === PIXEL_SKY_ID ||
          cur.id === BRAND_CARD_ID ||
          cur.id === SIDEBAR_ENTRY_ID ||
          cur.id === HERO_STAGE_ID ||
          cur.id === LOADING_HINT_ID ||
          cur.id === STATUSBAR_ID ||
          cur.id === SETTINGS_FAB_ID ||
          cur.id === SETTINGS_VIEW_ID ||
          cur.id === DIAG_PANEL_ID ||
          cur.id === CRT_LAYER_ID
        ) {
          return true;
        }
        cur = cur.parentNode;
      }
      return false;
    };

    const isPluginOverlayNode = (node) => {
      let cur = node;
      while (cur && cur.nodeType === 1) {
        if (cur.id && PLUGIN_OVERLAY_IDS.has(cur.id)) return true;
        try {
          if (
            cur.hasAttribute('data-ag-radial-top-layer') ||
            cur.hasAttribute('data-ag-modal-top-layer') ||
            cur.hasAttribute('data-agy-powertools-root') ||
            cur.hasAttribute('data-radix-popper-content-wrapper') ||
            cur.hasAttribute('data-floating-ui-portal')
          ) {
            return true;
          }
          const role = cur.getAttribute('role');
          if (role === 'menu' || role === 'tooltip' || role === 'listbox' || role === 'dialog') {
            if (!cur.querySelector || !cur.querySelector('.surface-composer, .surface-composer-card')) {
              return true;
            }
          }
        } catch (err) {
          stageOrbCatch('isPluginOverlayNode', err);
        }
        cur = cur.parentNode;
      }
      return false;
    };

    const hasActiveBrowserHole = () => {
      if (document.documentElement && document.documentElement.getAttribute('data-agy-browser-hole') === '1') {
        return true;
      }
      const holeMain = document.querySelector('main[data-agy-has-hole="1"]');
      if (holeMain && !isPluginOverlayNode(holeMain)) return true;
      if (typeof document.querySelectorAll === 'function') {
        const holes = document.querySelectorAll('[data-browser-hole]:not([data-browser-hole="false"])');
        for (let i = 0; i < holes.length; i += 1) {
          const h = holes[i];
          if (h && !isOrbitalOwnedNode(h) && !isPluginOverlayNode(h)) return true;
        }
        return false;
      }
      const single = document.querySelector('[data-browser-hole]:not([data-browser-hole="false"])');
      return Boolean(single && !isOrbitalOwnedNode(single) && !isPluginOverlayNode(single));
    };

    const findSidebar = () =>
      (lastPolledSidebarRef?.isConnected && lastPolledSidebarRef.matches('div[role="navigation"].bg-sidebar, [aria-label="Sidebar"], [aria-label="边栏"]') && lastPolledSidebarRef) ||
      document.querySelector(selectors.sidebar) ||
      document.querySelector(selectors.sidebarNav) ||
      document.querySelector(selectors.sidebarLabel);

    const composerSelector = selectors.composer;
    const findComposer = () =>
      lastPolledComposerRef?.isConnected && lastPolledComposerRef.matches(composerSelector)
        ? lastPolledComposerRef : document.querySelector(composerSelector);

    // Wave 11 P0 Guard: neutralize `dist/meter-renderer.js` stacking elevation (`z0.style.zIndex = '40'` on `div.relative.z-0`)
    const syncContextMeterGuard = () => {
      contextMeterGuardActive = mounted;
      try {
        const ctxMeter = document.getElementById('ag-context-meter');
        let targetAncestor = null;
        if (ctxMeter) {
          targetAncestor = matchClosest(ctxMeter, 'div.relative.z-0');
          if (!targetAncestor) {
            let cur = ctxMeter.parentNode;
            while (cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement) {
              const cls = typeof cur.className === 'string' ? cur.className : '';
              const hasZ0 = /\brelative\b/.test(cls) && /\bz-0\b/.test(cls);
              const lifted = cur.style && cur.style.zIndex === '40';
              if (hasZ0 || lifted) {
                targetAncestor = cur;
                break;
              }
              cur = cur.parentNode;
            }
          }
        }
        if (guardedCtxAncestor && guardedCtxAncestor !== targetAncestor) {
          try {
            if (guardedCtxAncestor.hasAttribute('data-orb-ctx-guard')) {
              guardedCtxAncestor.removeAttribute('data-orb-ctx-guard');
            }
          } catch (err) {
            stageOrbCatch('syncContextMeterGuard.clear', err);
          }
          guardedCtxAncestor = null;
        }
        if (targetAncestor) {
          if (targetAncestor.getAttribute('data-orb-ctx-guard') !== '1') {
            targetAncestor.setAttribute('data-orb-ctx-guard', '1');
          }
          guardedCtxAncestor = targetAncestor;
        }

        // Wave 21 P0 #6: Tag titlebar / composer-card / neko bridge attrs in JS so src/frame.css has 0 :has() selectors
        const targetTitlebar = ctxMeter
          ? matchClosest(ctxMeter, '[data-testid="title-menu-bar"], [class*="@container/titlebar"]')
          : null;
        if (guardedCtxTitlebar && guardedCtxTitlebar !== targetTitlebar) {
          try { guardedCtxTitlebar.removeAttribute('data-orb-ctx-titlebar'); } catch {}
          guardedCtxTitlebar = null;
        }
        if (targetTitlebar) {
          if (targetTitlebar.getAttribute('data-orb-ctx-titlebar') !== '1') {
            targetTitlebar.setAttribute('data-orb-ctx-titlebar', '1');
          }
          guardedCtxTitlebar = targetTitlebar;
        }

        const surfaceComposer = document.querySelector('.surface-composer');
        const hasComposerCard = Boolean(
          surfaceComposer &&
            typeof surfaceComposer.querySelector === 'function' &&
            surfaceComposer.querySelector('.surface-composer-card'),
        );
        const nextComposerHost = surfaceComposer || null;
        if (guardedComposerHost && guardedComposerHost !== nextComposerHost) {
          try {
            guardedComposerHost.removeAttribute('data-orb-has-card');
            guardedComposerHost.removeAttribute('data-orb-no-card');
          } catch {}
          guardedComposerHost = null;
        }
        if (nextComposerHost) {
          if (hasComposerCard) {
            if (nextComposerHost.getAttribute('data-orb-has-card') !== '1') {
              nextComposerHost.setAttribute('data-orb-has-card', '1');
            }
            if (nextComposerHost.hasAttribute('data-orb-no-card')) {
              nextComposerHost.removeAttribute('data-orb-no-card');
            }
          } else {
            if (nextComposerHost.hasAttribute('data-orb-has-card')) {
              nextComposerHost.removeAttribute('data-orb-has-card');
            }
            if (nextComposerHost.getAttribute('data-orb-no-card') !== '1') {
              nextComposerHost.setAttribute('data-orb-no-card', '1');
            }
          }
          guardedComposerHost = nextComposerHost;
        }

        const nekoStats = document.getElementById('gemini-neko-stats-bar');
        const nekoPet = document.getElementById('gemini-neko-pet-root');
        const inputStats = document.getElementById('agy-input-stats-bar');
        if (document.documentElement) {
          if (nekoStats) {
            if (document.documentElement.getAttribute('data-orb-neko-stats') !== '1') {
              document.documentElement.setAttribute('data-orb-neko-stats', '1');
            }
          } else if (document.documentElement.hasAttribute('data-orb-neko-stats')) {
            document.documentElement.removeAttribute('data-orb-neko-stats');
          }
          if (nekoPet) {
            if (document.documentElement.getAttribute('data-orb-neko-pet') !== '1') {
              document.documentElement.setAttribute('data-orb-neko-pet', '1');
            }
          } else if (document.documentElement.hasAttribute('data-orb-neko-pet')) {
            document.documentElement.removeAttribute('data-orb-neko-pet');
          }
          if (inputStats) {
            if (document.documentElement.getAttribute('data-orb-input-stats') !== '1') {
              document.documentElement.setAttribute('data-orb-input-stats', '1');
            }
          } else if (document.documentElement.hasAttribute('data-orb-input-stats')) {
            document.documentElement.removeAttribute('data-orb-input-stats');
          }
        }
        let nextStatsWrap = null;
        if (inputStats) {
          let firstNonContents = null;
          let cur = inputStats.parentNode;
          for (let depth = 0; depth < 8 && cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement; depth += 1) {
            const cls = typeof cur.className === 'string' ? cur.className : '';
            if (!/\bcontents\b/.test(cls)) {
              if (!firstNonContents) firstNonContents = cur;
              const parent = cur.parentNode;
              const parentIsConv = Boolean(
                parent && parent.nodeType === 1 && parent.getAttribute && parent.getAttribute('data-testid') === 'conversation-view',
              );
              const hasBottomPadClass = /\bpb-(?:[2-9]|1[0-6])\b/.test(cls);
              if (parentIsConv || hasBottomPadClass) {
                nextStatsWrap = cur;
                break;
              }
            }
            cur = cur.parentNode;
          }
          if (!nextStatsWrap) nextStatsWrap = firstNonContents;
        }
        if (guardedStatsWrap && guardedStatsWrap !== nextStatsWrap) {
          try { guardedStatsWrap.removeAttribute('data-orb-stats-wrap'); } catch {}
          guardedStatsWrap = null;
        }
        if (nextStatsWrap) {
          if (nextStatsWrap.getAttribute('data-orb-stats-wrap') !== '1') {
            nextStatsWrap.setAttribute('data-orb-stats-wrap', '1');
          }
          guardedStatsWrap = nextStatsWrap;
        }
        let nextNekoWrap = null;
        if (nekoStats) {
          let cur = nekoStats.parentNode;
          while (cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement) {
            const cls = typeof cur.className === 'string' ? cur.className : '';
            if (!/\bcontents\b/.test(cls)) {
              nextNekoWrap = cur;
              break;
            }
            cur = cur.parentNode;
          }
        }
        if (guardedNekoWrap && guardedNekoWrap !== nextNekoWrap) {
          try { guardedNekoWrap.removeAttribute('data-orb-neko-wrap'); } catch {}
          guardedNekoWrap = null;
        }
        if (nextNekoWrap) {
          if (nextNekoWrap.getAttribute('data-orb-neko-wrap') !== '1') {
            nextNekoWrap.setAttribute('data-orb-neko-wrap', '1');
          }
          guardedNekoWrap = nextNekoWrap;
        }
      } catch (err) {
        stageOrbCatch('syncContextMeterGuard', err);
      }
    };

    const boostModules = ['featModelPicker', 'featCodexQuote', 'featMediaModalFix', 'featFileCtx', 'featStatsBar', 'featChronicle',
      'featCommandDeck'];
    const getLocationKey = host.locationKey;

    const getSelectedHistoryRowKey = () => {
      try {
        const row = document.querySelector(
          'div[data-testid="conversation-row-sidebar"][data-selected="true"], div[data-testid="conversation-row-sidebar"].bg-sidebar-secondary',
        );
        if (!row) return '';
        const explicitId =
          row.getAttribute('data-conversation-id') ||
          row.getAttribute('data-id') ||
          row.getAttribute('href');
        if (explicitId) return explicitId;
        const titleEl = typeof row.querySelector === 'function'
          ? row.querySelector('[class*="truncate"], [title], span')
          : null;
        const rawText = (titleEl && titleEl.textContent) || row.textContent || '';
        const cleaned = rawText
          .replace(/\s*(?:now|刚刚|\d+\s*(?:s|m|h|d|w|sec|min|hr|day|秒|分钟|小时|天)前?)\s*$/i, '')
          .trim()
          .slice(0, 80);
        return cleaned || '__selected__';
      } catch (err) {
        stageOrbCatch('getSelectedHistoryRowKey', err);
        return '';
      }
    };

    const hasNativeLoadingIndicator = () => {
      try {
        const selector = 'main [aria-busy="true"], main [role="progressbar"], [data-testid*="loading" i], [data-testid*="skeleton" i]';
        if (typeof document.querySelectorAll === 'function') {
          const hits = document.querySelectorAll(selector);
          for (let i = 0; i < hits.length; i += 1) {
            const h = hits[i];
            if (h && !isOrbitalOwnedNode(h) && !isPluginOverlayNode(h)) return true;
          }
          return false;
        }
        const hit = document.querySelector(selector);
        return Boolean(hit && !isOrbitalOwnedNode(hit) && !isPluginOverlayNode(hit));
      } catch (err) {
        stageOrbCatch('hasNativeLoadingIndicator', err);
        return false;
      }
    };

    const matchClosest = (target, selector) => {
      try {
        if (target && typeof target.closest === 'function') {
          return target.closest(selector);
        }
      } catch (err) {
        stageOrbCatch('matchClosest.closest', err);
      }
      let cur = target;
      while (cur && cur.nodeType === 1) {
        try {
          if (typeof cur.matches === 'function' && cur.matches(selector)) return cur;
        } catch (err) {
          stageOrbCatch('matchClosest.matches', err);
        }
        cur = cur.parentNode;
      }
      return null;
    };

    const enterHistoryLoading = (now, durationMs = HISTORY_LOADING_GUARD_MS) => {
      historyLoadingActive = true;
      historyLoadingStartedAt = now;
      historyLoadingUntil = Math.max(historyLoadingUntil, now + durationMs);
      explicitNewSessionUntil = 0;
      lastEmptyEvalAt = 0;
      stopWelcomeFrame();
      clearWelcomeGlitch();
      welcomePlaying = false;
      if (heroStage) applyHiddenDiff('heroStage', heroStage, true);
      removeCarousel();
      lastHeroVisible = false;
      // Wave 21 P0 #1: Synchronously reset top-left avatar to default the same frame we leave the empty screen
      if (skinActive) {
        syncBrandAvatar('default');
      }
      setHtmlEmptyAttr(false);
      historyGuardTimer = clearTimer(historyGuardTimer, false);
      historyGuardTimer = window.setTimeout(() => {
        historyGuardTimer = null;
        if (!mounted) return;
        refreshHistoryLoadingState(Date.now());
        layoutAll();
      }, durationMs + 25);
    };

    const exitHistoryLoading = () => {
      if (!historyLoadingActive) return;
      historyLoadingActive = false;
      historyLoadingStartedAt = 0;
      historyLoadingUntil = 0;
      historyGuardTimer = clearTimer(historyGuardTimer, false);
      if (loadingHint) applyHiddenDiff('loadingHint', loadingHint, true);
    };

    const refreshHistoryLoadingState = (now, probe = null) => {
      if (!historyLoadingActive) return false;
      const p = probe || probeScreenState();
      if (p.hasMessages || p.isHole) {
        exitHistoryLoading();
        return false;
      }
      const elapsed = now - historyLoadingStartedAt;
      if (now < historyLoadingUntil) return true;
      if (elapsed < HISTORY_LOADING_MAX_MS && hasNativeLoadingIndicator()) {
        historyLoadingUntil = now + 260;
        return true;
      }
      exitHistoryLoading();
      return false;
    };

    // Native Antigravity permission selector auto-detection (patterns loaded from copy.json)
    const FULL_PERM_RX = compileCopyRegex(PATTERNS_COPY.fullPerm, 'i', '\\b(turbo|auto|always\\s*proceed|full\\s*access|autonomous|yolo)\\b');
    const FULL_PERM_EXACT_RX = compileCopyRegex(PATTERNS_COPY.fullPermExact, '', '^auto$');
    const STD_PERM_RX = compileCopyRegex(PATTERNS_COPY.stdPerm, 'i', '\\b(default|ask|review|request\\s*review|strict|manual|sandbox|confirm|standard)\\b');
    const PERM_ARIA_RX = compileCopyRegex(PATTERNS_COPY.permAria, 'i', 'permission|execution|policy|sandbox|access\\s*mode');
    const MODEL_BTN_RX = compileCopyRegex(PATTERNS_COPY.modelBtn, 'i', 'select\\s*model|\\b(gemini|claude|gpt|o1|o3|sonnet|opus|haiku|flash)\\b');
    const SECTION_HEADER_RX = compileCopyRegex(PATTERNS_COPY.sectionHeader, 'i', '^(Projects|Conversations)$');
    const OFFLINE_ERROR_RX = compileCopyRegex(PATTERNS_COPY.offlineError, 'i', 'offline|network\\s*error|failed\\s*to\\s*fetch|disconnected|connection\\s*lost');
    const THINKING_LABEL_RX = compileCopyRegex(PATTERNS_COPY.thinkingLabel, 'i', 'thinking|reasoning|probing|exploring');

    const {
      collapse: COLLAPSE_SELECTOR,
      newConversation: NEW_CONV_SELECTOR,
      explicitFullPerm: EXPLICIT_FULL_PERM_SELECTOR,
      sendButton: SEND_BTN_SELECTOR,
      submitButton: SUBMIT_BTN_SELECTOR,
      stopBusy: STOP_BUSY_SELECTOR,
      thinking: THINKING_SELECTOR,
      blockedDialog: BLOCKED_DIALOG_SELECTOR,
    } = selectors;

    const detectNativePermission = () => {
      try {
        // 1. Explicit data attributes or permission aria-labels outside Orbital nodes
        const explicitFull = document.querySelector(EXPLICIT_FULL_PERM_SELECTOR);
        if (explicitFull && !isOrbitalOwnedNode(explicitFull)) {
          const lbl = `${explicitFull.textContent || ''} ${explicitFull.getAttribute('aria-label') || ''}`.replace(/\s+/g, ' ').trim();
          return { detected: true, tier: 'full', label: lbl || 'TURBO', source: 'explicit-attr' };
        }

        // 2. Fast-path: Antigravity explicit permissions-selector-trigger button
        const permTrigger = document.querySelector('[data-testid="permissions-selector-trigger"]');
        if (permTrigger && !isOrbitalOwnedNode(permTrigger)) {
          const txt = (permTrigger.textContent || '').replace(/\s+/g, ' ').trim();
          const aria = `${permTrigger.getAttribute('aria-label') || ''} ${permTrigger.getAttribute('title') || ''}`.replace(/\s+/g, ' ').trim();
          const combined = `${txt} ${aria}`.trim();
          if (FULL_PERM_RX.test(combined) || FULL_PERM_EXACT_RX.test(txt)) {
            return { detected: true, tier: 'full', label: txt || aria, source: 'permissions-selector-trigger' };
          }
          if (STD_PERM_RX.test(combined)) {
            return { detected: true, tier: 'standard', label: txt || aria, source: 'permissions-selector-trigger' };
          }
        }

        // 3. Inspect Composer bottom toolbar buttons (fallback scan)
        const composer = findComposer();
        if (composer && typeof composer.querySelectorAll === 'function') {
          const micBtn = composer.querySelector('button[data-tooltip-id="input-send-button-record-tooltip"]');
          const sendBtn = composer.querySelector(SEND_BTN_SELECTOR);
          const btns = composer.querySelectorAll('button, [role="button"]');
          for (let i = 0; i < btns.length; i += 1) {
            const b = btns[i];
            if (!b || b === micBtn || b === sendBtn || b.id === 'agy-codex-ctx-btn' || isOrbitalOwnedNode(b)) {
              continue;
            }
            const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
            const aria = `${b.getAttribute('aria-label') || ''} ${b.getAttribute('title') || ''}`.replace(/\s+/g, ' ').trim();
            const combined = `${txt} ${aria}`.trim();
            if (!combined) continue;
            // Skip model selector button unless its aria explicitly declares permission/policy
            if (!PERM_ARIA_RX.test(aria) && MODEL_BTN_RX.test(combined)) continue;

            const isPermAria = PERM_ARIA_RX.test(aria);
            if (FULL_PERM_RX.test(txt) || (isPermAria && FULL_PERM_RX.test(combined)) || FULL_PERM_EXACT_RX.test(txt)) {
              return { detected: true, tier: 'full', label: txt || aria, source: 'composer-perm-btn' };
            }
            if (STD_PERM_RX.test(txt) || (isPermAria && STD_PERM_RX.test(combined))) {
              return { detected: true, tier: 'standard', label: txt || aria, source: 'composer-perm-btn' };
            }
          }
        }
      } catch (err) {
        stageOrbCatch('detectNativePermission', err);
      }
      return { detected: false, tier: 'unknown', label: '', source: 'none' };
    };

    const NON_CHAT_ROUTE_RX =
      /^\/(?:powertools|customizations|plugins|automations|sidecars|settings|skills|mcp|extensions|marketplace)(?:\/|$)/i;

    const hasBlockingHostModal = () => {
      try {
        const nodes = document.querySelectorAll('[data-testid="modal-backdrop"], [aria-modal="true"], .settings-modal-container');
        for (let i = 0; i < nodes.length; i += 1) {
          const el = nodes[i];
          if (!el || isOrbitalOwnedNode(el)) continue;
          if (el.id && (PLUGIN_OVERLAY_IDS.has(el.id) || el.id.startsWith('hu-'))) continue;
          if (
            matchClosest(
              el,
              '#hu-model-picker, [data-agy-powertools-root], [data-ag-modal-top-layer], [data-ag-radial-top-layer]',
            )
          ) {
            continue;
          }
          const r = readRect(el);
          if (r && r.width > 120 && r.height > 80) return true;
        }
      } catch (err) {
        stageOrbCatch('hasBlockingHostModal', err);
      }
      return false;
    };

    const detectHostPageKind = (probeOpt) => {
      try {
        const pathname = String((window.location && window.location.pathname) || '');
        if (NON_CHAT_ROUTE_RX.test(pathname)) return 'module';
        if (document.querySelector('.pt-page, [data-testid="plugins-page"], [data-testid="automations-page"]')) {
          return 'module';
        }
        const hasComposer = probeOpt ? Boolean(probeOpt.hasComposer) : Boolean(findComposer());
        const hasMessages = probeOpt ? Boolean(probeOpt.hasMessages) : false;
        const hasConvView = probeOpt?.hasConvView ?? Boolean(document.querySelector(selectors.conversation));
        if (!hasComposer && !hasConvView && !historyLoadingActive) {
          return 'module';
        }
        if (hasComposer && !hasMessages && !hasConvView) return 'blank_chat';
        if (hasComposer && probeOpt && !probeOpt.hasMessages) return 'blank_chat';
        return 'chat';
      } catch (err) {
        stageOrbCatch('detectHostPageKind', err);
        return 'chat';
      }
    };

    const resolveEffectiveFullAccess = () => {
      const nativePerm = detectNativePermission();
      if (nativePerm.detected && (nativePerm.tier === 'full' || nativePerm.tier === 'standard')) {
        lastNativePermission = nativePerm;
        lastConfirmedNativePermission = { ...nativePerm };
        safeSet(LAST_NATIVE_PERM_STORE, nativePerm.tier);
      } else {
        // Keep last confirmed native permission when composer is temporarily unmounted (Powertools/Plugins/Automations/Settings)
        lastNativePermission = { ...lastConfirmedNativePermission };
      }
      if (accessMode === 'full') return true;
      if (accessMode === 'standard') return false;
      return lastConfirmedNativePermission.tier === 'full';
    };

    let messageAnchor;
    const probeScreenState = () => {
      const composer = findComposer();
      const hasComposer = Boolean(composer);
      const msgSelector = '[data-quotable="true"], [data-testid="planner-response-text"], .markdown-body';
      if (!messageAnchor?.isConnected || !messageAnchor.matches(msgSelector)) {
        messageAnchor = document.querySelector(msgSelector);
        if (messageAnchor && (isOrbitalOwnedNode(messageAnchor) || isPluginOverlayNode(messageAnchor))) {
          messageAnchor = Array.from(document.querySelectorAll(msgSelector)).find(
            el => !isOrbitalOwnedNode(el) && !isPluginOverlayNode(el));
        }
      }
      const hasMessages = Boolean(messageAnchor);
      const isHole = hasActiveBrowserHole();
      return {
        composer,
        hasComposer,
        hasMessages,
        isHole,
        isEmptyScreen: hasComposer && !hasMessages && !isHole,
      };
    };

    const measureTopToolbarBottom = (sidebar) => {
      let maxBottom = 0;
      const ctxMeter = document.getElementById('ag-context-meter');
      const r = readRect(ctxMeter);
      // Guard against expanded dropdown height; only measure compact topbar strip (height <= 48)
      if (r && r.height > 0 && r.height <= 48 && r.bottom >= 32 && r.bottom < 120) {
        maxBottom = Math.max(maxBottom, Math.round(r.bottom));
      }
      const titleBar = document.querySelector('[data-testid="title-menu-bar"]');
      const tb = readRect(titleBar);
      if (tb && tb.bottom > 44 && tb.bottom < 120) {
        maxBottom = Math.max(maxBottom, Math.round(tb.bottom));
      }
      if (sidebar) {
        const firstRow =
          (typeof sidebar.querySelector === 'function' ? sidebar.querySelector(':scope > div:first-child') : null) ||
          (sidebar.children && sidebar.children[0]) ||
          null;
        const fr = readRect(firstRow);
        if (fr && fr.height > 0 && fr.height <= 64 && fr.bottom >= 32 && fr.bottom < 110) {
          maxBottom = Math.max(maxBottom, Math.round(fr.bottom));
        }
        const sr = readRect(sidebar);
        if (sr && sr.top >= 64 && sr.top < 120) {
          maxBottom = Math.max(maxBottom, Math.round(sr.top));
        }
      }
      if (maxBottom < 32) {
        const logoBtn = document.querySelector('[data-testid="app-logo-menu-trigger"]');
        const lr = readRect(logoBtn && logoBtn.parentElement ? logoBtn.parentElement : logoBtn);
        if (lr && lr.height > 0 && lr.height <= 64 && lr.bottom >= 32 && lr.bottom < 110) {
          maxBottom = Math.max(maxBottom, Math.round(lr.bottom));
        }
      }
      return maxBottom >= 32 ? maxBottom : TOP_TOOLBAR_SAFE_FLOOR;
    };

    // ==================== BRAND CARD 160x160 AVATAR STEPPED REVEAL ====================
    const ART_RETRY_MS = 15500;
    let portraitGen = 0;
    let portraitRetry = null;
    let brandRetry = null;
    let brandSelection = null;
    let brandRequest = null;
    const cancelPortrait = () => {
      if (portraitRetry !== null || heroStage?.getAttribute('data-sprite-loading') === '1') portraitKey = null;
      ++portraitGen;
      window.clearTimeout(portraitRetry);
      portraitRetry = null;
      heroStage?.removeAttribute('data-sprite-loading');
    };
    const cancelArtwork = () => {
      cancelPortrait();
      window.clearTimeout(brandRetry);
      brandRetry = brandSelection = brandRequest = null;
    };
    const syncBrandAvatar = (mood, fallbackMood) => {
      if (safeMode || !skinActive || !brandCard) return;
      const resolved = resolveAvatar(mood, fallbackMood);
      brandCard.setAttribute('data-mood', fallbackMood || mood);
      brandCard.setAttribute('data-avatar-key', resolved.key);
      brandCard.setAttribute('data-avatar-mode', resolved.mode);
      const asset = resolved.asset;
      if (brandSelection && brandSelection.asset === asset) return;
      window.clearTimeout(brandRetry);
      brandSelection = resolved;
      loadAvatar(resolved);
    };

    const loadAvatar = (resolved, retry = false) => {
      const { asset } = resolved;
      brandRequest = resolved;
      const uri = asset && resources.peek(asset.group, asset.id);
      if (uri) return paintAvatar(uri);
      if (!brandLoadedUri || !asset) paintAvatar(PACKED.fallbackAvatar);
      if (!asset) return;
      resources.load(asset.group, asset.id).catch(err => {
        stageOrbCatch('avatar.load', err);
      }).then(url => {
        if (!skinActive || !brandCard || brandRequest !== resolved) return;
        if (url && url !== PACKED.fallbackAvatar) return paintAvatar(url);
        brandRequest = null;
        if (!retry) brandRetry = window.setTimeout(() => {
          if (mounted && skinActive && brandCard && brandSelection === resolved) loadAvatar(resolved, true);
        }, ART_RETRY_MS);
      });
    };

    const paintAvatar = uri => {
      brandCard.setAttribute('data-has-sprite', '1');
      const frontLayer = brandCard.querySelector('.orb-brand-front');
      const frontImg = brandCard.querySelector('.orb-brand-front img');
      const backImg = brandCard.querySelector('.orb-brand-back img');
      if (!frontLayer || !frontImg || !backImg) return;

      frontImg.onerror = () => {
        if (!brandCard || frontImg.getAttribute('src') !== uri || brandLoadedUri !== uri) return;
        frontImg.onerror = null;
        const asset = brandRequest?.asset;
        if (asset) resources.failed(asset.group, asset.id);
        if (uri === PACKED.fallbackAvatar) {
          brandCard.setAttribute('data-has-sprite', '0');
        } else {
          brandLoadedUri = null;
          paintAvatar(PACKED.fallbackAvatar);
        }
      };
      const frontMissingSrc = !frontImg.getAttribute('src');
      const backMissingSrc = !backImg.getAttribute('src');
      if (!brandLoadedUri || frontMissingSrc || backMissingSrc) {
        frontImg.setAttribute('src', uri);
        backImg.setAttribute('src', uri);
        brandLoadedUri = uri;
        return;
      }
      if (brandLoadedUri === uri) return;

      // Put previous avatar in opaque back layer, load new avatar in front & alternate data-reveal (0 flush)
      backImg.setAttribute('src', brandLoadedUri);
      frontImg.setAttribute('src', uri);
      brandLoadedUri = uri;
      brandScan = !brandScan;
      frontLayer.setAttribute('data-reveal', brandScan ? 'a' : 'b');
    };

    // ==================== LIVING-PERSONA, 5-ACT STORY & GUEST NETWORK WELCOME ENGINE ====================
    const buildActiveScriptPool = () => {
      const pool = HERO_SCRIPTS.slice();
      const s = getSettings();
      if (s.guestNetwork !== false) {
        const available = getAvailableGuests();
        for (let i = 0; i < available.length; i += 1) {
          const id = available[i];
          const cfg = GUEST_CATALOG[id];
          if (cfg && Array.isArray(cfg.scripts) && cfg.scripts.length > 0) {
            if (cfg.storyKey && storyState.guestProgress) {
              const prog = storyState.guestProgress[cfg.storyKey] || 0;
              const actIdx = prog % cfg.scripts.length;
              const chosen = cfg.scripts[actIdx];
              if (chosen && resolveGuestAsset(chosen[7], false)) {
                pool.push(chosen);
              }
            } else {
              for (let j = 0; j < cfg.scripts.length; j += 1) {
                const entry = cfg.scripts[j];
                if (entry && resolveGuestAsset(entry[7], false)) {
                  pool.push(entry);
                }
              }
            }
          }
        }
      }
      return pool;
    };

    const getCurrentStoryEntry = () => {
      if (!STORY_ACTS.length) return null;
      const idx = Math.max(0, Math.min(STORY_ACTS.length - 1, (storyState.act || 1) - 1));
      return STORY_ACTS[idx] || null;
    };

    const HERO_AFFINITY_MAP = {
      'backlog.weigh()': ['bug.radar()', 'guest:codex'],
      'bug.radar()': ['prism.split()', 'guest:codex', 'guest:deepseek'],
      'prism.split()': ['bug.radar()', 'twin_optics.lock()', 'guest:deepseek'],
      'twin_optics.lock()': ['prism.split()', 'guest:deepseek'],
      'milk.warm()': ['headset.share()', 'night_cruise.engage()', 'guest:claude-code'],
      'headset.share()': ['milk.warm()', 'night_cruise.engage()', 'guest:claude-code'],
      'night_cruise.engage()': ['headset.share()', 'milk.warm()', 'guest:claude-code'],
      'gravity.invert()': ['antenna.listen()', 'guest:codex', 'guest:claude-code'],
      'helmet.salute()': ['antigravity.boot()', 'guest:deepseek', 'headset.share()'],
    };

    const computeHeroCardWeight = (entry, hour, recentSet) => {
      if (!entry) return 0.5;
      const cmd = String(entry[0] || '');
      const mood = String(entry[7] || '');
      const cardId = String(entry[8] || '');
      if (mood === 'family') {
        return recentSet.has(cardId) ? 0.03 : 0.25;
      }
      const isGuest = mood.startsWith('guest:');
      let w = isGuest ? 0.85 : 1.15;

      // Time-of-day resonance (local clock only, zero privacy impact)
      if (hour >= 23 || hour < 6) {
        if (mood === 'sleepy') w *= 2.8;
        else if (mood === 'companion') w *= 2.4;
        else if (mood === 'patrol') w *= 1.9;
      } else if (hour >= 6 && hour < 12) {
        if (mood === 'default') w *= 2.1;
        else if (mood === 'cheerful') w *= 2.2;
        else if (mood === 'happy') w *= 2.0;
      } else if (hour >= 12 && hour < 19) {
        if (mood === 'serious') w *= 2.0;
        else if (mood === 'confused') w *= 1.9;
        else if (isGuest) w *= 1.45;
      } else {
        if (mood === 'companion' || mood === 'happy') w *= 1.8;
        else if (mood === 'patrol') w *= 1.6;
        else if (isGuest) w *= 1.35;
      }

      if (cmd === 'antigravity.boot()' && hour >= 6 && hour < 12) w *= 1.2;
      if (recentSet.has(cardId)) w *= 0.25;
      return Math.max(0.1, w);
    };

    const hasHeroAffinity = (prevEntry, candEntry) => {
      if (!prevEntry || !candEntry) return false;
      const prevCmd = String(prevEntry[0] || '');
      const links = HERO_AFFINITY_MAP[prevCmd];
      if (!links) return false;
      const candCmd = String(candEntry[0] || '');
      const candMood = String(candEntry[7] || '');
      return links.some((tag) => candCmd === tag || candMood.startsWith(tag));
    };

    const buildWeightedWelcomeDeck = ({ allowGuestFirst = false } = {}) => {
      const spriteGroupKey = (entry) => {
        const tok = entry && typeof entry[7] === 'string' ? entry[7] : '';
        if (tok.startsWith('guest:')) return `guest:${tok.slice('guest:'.length).split('@')[0]}`;
        return tok;
      };
      const previousCardId = (welcomeEntry && welcomeEntry[8]) || lastShownCardId;
      const previousSpriteKey = spriteGroupKey(welcomeEntry);
      const pool = buildActiveScriptPool();
      const storyCard = getCurrentStoryEntry();
      if (storyCard && !pool.some((item) => item && item[8] === storyCard[8])) {
        pool.unshift(storyCard);
      }

      // Director-weighted sequencing: time-of-day resonance + recency decay + thematic affinity + zero consecutive duplicates
      const hour = new Date().getHours();
      const recentSet = new Set(recentHeroIds);
      const remaining = pool.map((_, i) => i);
      const baseWeights = pool.map((entry) => computeHeroCardWeight(entry, hour, recentSet));
      const pickWeightedFrom = (candidates, prevEntry = null) => {
        let total = 0;
        const weights = candidates.map((idx) => {
          let w = baseWeights[idx] || 1;
          if (prevEntry && hasHeroAffinity(prevEntry, pool[idx])) w *= 1.65;
          total += w;
          return w;
        });
        let r = Math.random() * (total || 1);
        for (let k = 0; k < candidates.length; k += 1) {
          r -= weights[k];
          if (r <= 0) return candidates[k];
        }
        return candidates[candidates.length - 1];
      };

      const order = [];
      while (remaining.length > 0) {
        const isFirst = order.length === 0;
        const prevEntry = isFirst ? null : pool[order[order.length - 1]];
        const prevKey = isFirst ? previousSpriteKey : spriteGroupKey(prevEntry);
        let chosenIdx = -1;

        if (isFirst && storyCard && storyCard[8] !== previousCardId && !storyState.seen.includes(storyCard[8])) {
          const storyIdx = remaining.find((idx) => pool[idx] && pool[idx][8] === storyCard[8]);
          if (storyIdx !== undefined) chosenIdx = storyIdx;
        }

        if (chosenIdx < 0) {
          let candidates = remaining;
          if (isFirst && !allowGuestFirst) {
            const nonGuest = candidates.filter(
              (idx) => !(typeof pool[idx][7] === 'string' && pool[idx][7].startsWith('guest:')),
            );
            if (nonGuest.length) candidates = nonGuest;
          }
          if (isFirst && (previousCardId || previousSpriteKey)) {
            const fresh = candidates.filter(
              (idx) =>
                (!previousCardId || pool[idx][8] !== previousCardId) &&
                (!previousSpriteKey || spriteGroupKey(pool[idx]) !== previousSpriteKey),
            );
            if (fresh.length) candidates = fresh;
            else {
              const diffId = candidates.filter((idx) => !previousCardId || pool[idx][8] !== previousCardId);
              if (diffId.length) candidates = diffId;
            }
          } else if (!isFirst && prevKey) {
            const diffSprite = candidates.filter((idx) => spriteGroupKey(pool[idx]) !== prevKey);
            if (diffSprite.length) candidates = diffSprite;
          }
          chosenIdx = pickWeightedFrom(candidates, prevEntry);
        }

        order.push(chosenIdx);
        const rmPos = remaining.indexOf(chosenIdx);
        if (rmPos >= 0) remaining.splice(rmPos, 1);
      }
      return { pool, order };
    };

    const shuffleWelcome = ({ allowGuestFirst = false } = {}) => {
      const deck = buildWeightedWelcomeDeck({ allowGuestFirst });
      activeScriptPool = deck.pool;
      welcomeOrder = deck.order;
      welcomeNext = undefined;
      welcomeEntry = null;
      welcomeNextEntry = null;
      welcomeNextDeck = null;
      welcomeIndex = 0;
    };

    const stopWelcomeFrame = () => {
      if (welcomeRaf && typeof window.cancelAnimationFrame === 'function') {
        try { window.cancelAnimationFrame(welcomeRaf); } catch (err) { stageOrbCatch('stopWelcomeFrame', err); }
      }
      welcomeRaf = 0;
    };

    const stopTransitionRaf = () => {
      if (transitionRaf && typeof window.cancelAnimationFrame === 'function') {
        try { window.cancelAnimationFrame(transitionRaf); } catch (err) { stageOrbCatch('stopTransitionRaf', err); }
      }
      transitionRaf = 0;
    };

    const triggerErrorJitter = () => {
      if (!heroStage || isReducedMotion()) return;
      heroStage.setAttribute('data-error-jitter', 'on');
      errorJitterTimer = clearTimer(errorJitterTimer, false);
      errorJitterTimer = window.setTimeout(() => {
        errorJitterTimer = null;
        if (heroStage) heroStage.removeAttribute('data-error-jitter');
      }, ERROR_JITTER_MS);
    };

    const clearErrorPersona = () => {
      errorActiveSince = 0;
      errorCurrentLine = null;
      errorFollowupActive = false;
      errorJitterTimer = clearTimer(errorJitterTimer, false);
      if (heroStage) heroStage.removeAttribute('data-error-jitter');
    };

    const paintErrorPersona = (now = Date.now()) => {
      if (!heroStage || heroStage.getAttribute('data-hero-mode') === 'terminal') return;
      if (!errorCurrentLine) {
        errorCurrentLine = ERROR_LINES[errorLineCursor % ERROR_LINES.length];
        errorLineCursor += 1;
      }
      const line = errorCurrentLine;
      const elapsed = errorActiveSince > 0 ? now - errorActiveSince : 0;
      const followup = ERROR_COPY.followupAfter10s && typeof ERROR_COPY.followupAfter10s === 'object' ? ERROR_COPY.followupAfter10s : null;
      const useFollowup = Boolean(followup && elapsed > ERROR_FOLLOWUP_MS);
      errorFollowupActive = useFollowup;
      const vals = [
        `/ ${line.cmd || 'signal.untangle()'}`,
        useFollowup ? String(followup.prompt || line.prompt) : String(line.prompt || 'HAKIMI / SIGNAL JITTER'),
        useFollowup ? String(followup.title || line.title) : String(line.title || ''),
        useFollowup ? String(followup.sub || line.sub) : String(line.sub || ''),
        String((line.hints && line.hints[0]) || ''),
        String((line.hints && line.hints[1]) || ''),
      ];
      for (let i = 0; i < welcomeNodes.length; i += 1) {
        if (!welcomeNodes[i]) continue;
        welcomeRendered[i] = vals[i];
        setText(welcomeNodes[i], vals[i]);
      }
      syncHeroPortrait('error', line);
      heroStage.setAttribute('data-mood', 'error');
      lastHeroDisplayMood = 'error';
      if (lastHeroVisible) {
        syncBrandAvatar('error');
      }
    };

    const enterErrorPersona = (now = Date.now()) => {
      if (!errorActiveSince) {
        errorActiveSince = now;
        errorFollowupActive = false;
        errorCurrentLine = ERROR_LINES[errorLineCursor % ERROR_LINES.length];
        errorLineCursor += 1;
        triggerErrorJitter();
      }
      if (lastHeroVisible) {
        paintErrorPersona(now);
      }
    };

    const restoreGlitchText = () => {
      for (const i of [1, 2, 3]) {
        if (welcomeRendered[i] !== undefined && welcomeNodes[i]) {
          setText(welcomeNodes[i], welcomeRendered[i]);
          welcomeNodes[i].removeAttribute('aria-label');
        }
      }
    };

    const clearGlitchPortraitCopies = () => {
      glitchHydratedKey = '';
      if (!heroStage) return;
      const lazyImgs = heroStage.querySelectorAll('.orb-signal-glitch img, .orb-roll-copy img');
      for (let i = 0; i < lazyImgs.length; i += 1) {
        if (lazyImgs[i].hasAttribute('src')) lazyImgs[i].removeAttribute('src');
      }
    };

    const resolvePortraitFraming = (resolved) => {
      if (!resolved) return null;
      const pick = (table, keys) => {
        if (!table || typeof table !== 'object') return null;
        for (let i = 0; i < keys.length; i += 1) {
          const k = keys[i];
          if (k && table[k] && typeof table[k] === 'object') return table[k];
        }
        return null;
      };
      if (resolved.isGuest) {
        const assetKey = resolved.assetKey || '';
        const guestId = resolved.guestId || '';
        const fromTop = GUEST_CONFIG && pick(GUEST_CONFIG.framing, [assetKey, guestId, resolved.key]);
        if (fromTop) return fromTop;
        const cfgMap = GUEST_CONFIG && (GUEST_CONFIG.guests || GUEST_CONFIG);
        const guestDef = cfgMap && guestId && typeof cfgMap[guestId] === 'object' ? cfgMap[guestId] : null;
        if (guestDef && guestDef.framing && typeof guestDef.framing === 'object') {
          if (assetKey && guestDef.framing[assetKey] && typeof guestDef.framing[assetKey] === 'object') {
            return guestDef.framing[assetKey];
          }
          return guestDef.framing;
        }
        return null;
      }
      return SPRITE_CONFIG ? pick(SPRITE_CONFIG.framing, [resolved.key, resolved.baseToken]) : null;
    };

    const formatFramingCoord = (val) => {
      if (typeof val === 'number' && Number.isFinite(val)) return `${val}%`;
      if (typeof val === 'string' && val.trim()) return val.trim();
      return '';
    };

    const applyPortraitImgProps = (img, resolved, altText) => {
      if (!img || !resolved || !resolved.uri) return;
      if (img.getAttribute('src') !== resolved.uri) {
        img.setAttribute('src', resolved.uri);
      }
      img.setAttribute('data-expression', resolved.key);
      if (resolved.isGuest) img.setAttribute('data-guest', '1');
      else img.removeAttribute('data-guest');
      if (typeof altText === 'string') img.setAttribute('alt', altText);

      const framing = resolvePortraitFraming(resolved);
      const fx = framing ? formatFramingCoord(framing.x ?? framing.faceX) : '';
      const fy = framing ? formatFramingCoord(framing.y ?? framing.faceY) : '';
      const fsRaw = framing ? (framing.scale ?? framing.faceScale) : null;
      const fs =
        typeof fsRaw === 'number' && Number.isFinite(fsRaw)
          ? String(fsRaw)
          : typeof fsRaw === 'string' && fsRaw.trim()
            ? fsRaw.trim()
            : '';
      const pos = framing && typeof framing.objectPosition === 'string' && framing.objectPosition.trim()
        ? framing.objectPosition.trim()
        : '';

      if (fx) img.style.setProperty('--orb-face-x', fx);
      else img.style.removeProperty('--orb-face-x');
      if (fy) img.style.setProperty('--orb-face-y', fy);
      else img.style.removeProperty('--orb-face-y');
      if (fs) img.style.setProperty('--orb-face-scale', fs);
      else img.style.removeProperty('--orb-face-scale');
      if (pos) img.style.objectPosition = pos;
      else img.style.removeProperty('object-position');
    };

    const hydrateGlitchPortraitCopies = (mode) => {
      if (!heroStage || !lastPortraitResolved || !lastPortraitResolved.uri) return;
      if (mode !== 'slice' && mode !== 'chroma' && mode !== 'sync') return;
      if (glitchHydratedKey === lastPortraitResolved.key) return;
      glitchHydratedKey = lastPortraitResolved.key;
      const rollCopies = heroStage.querySelectorAll('.orb-portrait-front .orb-roll-copy img');
      for (let i = 0; i < rollCopies.length; i += 1) {
        applyPortraitImgProps(rollCopies[i], lastPortraitResolved);
      }
      const glitchImgs = heroStage.querySelectorAll('.orb-signal-glitch img');
      for (let i = 0; i < glitchImgs.length; i += 1) {
        applyPortraitImgProps(glitchImgs[i], lastPortraitResolved);
      }
    };

    const clearWelcomeGlitch = () => {
      for (const mode of Object.keys(glitches)) {
        if (heroStage) heroStage.removeAttribute(`data-glitch-${mode}`);
        glitches[mode].until = 0;
        glitches[mode].next = 0;
      }
      clearGlitchPortraitCopies();
      restoreGlitchText();
    };

    const paintGlitchText = () => {
      if (!glitches.data.until) return;
      for (const i of [1, 2, 3]) {
        const node = welcomeNodes[i];
        const letters = [...(welcomeRendered[i] ?? '')];
        if (!node || !letters.length) continue;
        const at = (glitchSeed + i * 3) % letters.length;
        letters[at] = i === 1 ? '▓' : '▧';
        if (letters.length > 5) letters[(at + 1) % letters.length] = i === 1 ? '/' : '#';
        node.setAttribute('aria-label', welcomeRendered[i]);
        setText(node, letters.join(''));
      }
    };

    const updateWelcomeGlitch = (now, playing) => {
      if (!playing || !heroStage) {
        clearWelcomeGlitch();
        return;
      }
      for (const mode of Object.keys(glitches)) {
        const clock = glitches[mode];
        const interval = mode === 'text' || mode === 'data' ? 12000 : 20000;
        if (!clock.next) clock.next = now + interval + Math.random() * interval;
        if (clock.until && now >= clock.until) {
          heroStage.removeAttribute(`data-glitch-${mode}`);
          clock.until = 0;
          if (mode === 'data') restoreGlitchText();
          if ((mode === 'slice' || mode === 'chroma' || mode === 'sync') &&
              !glitches.slice.until && !glitches.chroma.until && !glitches.sync.until) {
            clearGlitchPortraitCopies();
          }
        }
        if (clock.until || now < clock.next) continue;
        if (mode === 'slice' || mode === 'chroma' || mode === 'sync') {
          hydrateGlitchPortraitCopies(mode);
        }
        heroStage.setAttribute(`data-glitch-${mode}`, 'on');
        clock.until = now + 600;
        clock.next = now + interval + Math.random() * interval;
        if (mode === 'data') {
          glitchSeed = Math.floor(Math.random() * 100);
          paintGlitchText();
        }
      }
    };

    const resolvePortraitArtwork = (moodOrToken, advanceGuest = false) => {
      if (typeof moodOrToken === 'string' && moodOrToken.startsWith('guest:')) {
        const guest = resolveGuestAsset(moodOrToken, advanceGuest);
        if (guest && guest.asset) {
          return {
            key: guest.token || moodOrToken,
            baseToken: moodOrToken,
            guestId: guest.id || '',
            assetKey: guest.key || '',
            asset: guest.asset,
            isGuest: true,
          };
        }
        const fallback = resolveSprite('default');
        return { key: fallback.key, baseToken: fallback.key, guestId: '', assetKey: fallback.key, asset: fallback.asset, isGuest: false };
      }
      const sp = resolveSprite(moodOrToken);
      return { key: sp.key, baseToken: sp.key, guestId: '', assetKey: sp.key, asset: sp.asset, isGuest: false };
    };

    const PORTRAIT_REVEAL_FX = ['scan', 'shutter', 'wipe', 'iris', 'prism'];
    let portraitFxBag = [];
    let lastPortraitFx = '';
    const nextPortraitRevealFx = () => {
      if (!portraitFxBag.length) {
        portraitFxBag = PORTRAIT_REVEAL_FX.slice();
        for (let i = portraitFxBag.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [portraitFxBag[i], portraitFxBag[j]] = [portraitFxBag[j], portraitFxBag[i]];
        }
        if (lastPortraitFx && portraitFxBag[0] === lastPortraitFx && portraitFxBag.length > 1) {
          const k = 1 + Math.floor(Math.random() * (portraitFxBag.length - 1));
          [portraitFxBag[0], portraitFxBag[k]] = [portraitFxBag[k], portraitFxBag[0]];
        }
      }
      lastPortraitFx = portraitFxBag.shift() || 'scan';
      return lastPortraitFx;
    };

    const TERMINAL_TRANSITION_FX = ['starRelay', 'vortex', 'matrixRain', 'orbitalReveal', 'irisShutter', 'horizonSplit', 'scan', 'shift', 'decode'];
    let lastTerminalFx = '';
    const pickTerminalTransitionFx = (seed, idx, stepTick) => {
      const n = TERMINAL_TRANSITION_FX.length;
      let pickIdx = Math.abs((seed >>> 0) + idx * 5 + stepTick * 3) % n;
      if (TERMINAL_TRANSITION_FX[pickIdx] === lastTerminalFx) pickIdx = (pickIdx + 1) % n;
      lastTerminalFx = TERMINAL_TRANSITION_FX[pickIdx];
      return lastTerminalFx;
    };

    const loadPortrait = (resolved, retry = false) => {
      portraitKey = resolved.key;
      const gen = ++portraitGen;
      window.clearTimeout(portraitRetry);
      portraitRetry = null;
      const asset = resolved.asset;
      const stage = heroStage;
      const front = stage.querySelector('.orb-portrait-front .orb-roll-cell:not(.orb-roll-copy) img') ||
        stage.querySelector('.orb-portrait-front img');
      if (!front || !asset) {
        stage.removeAttribute('data-sprite-loading');
        stage.setAttribute('data-has-sprite', '0');
        return;
      }
      const current = () => gen === portraitGen && mounted && skinActive &&
        stage === heroStage && resolved === lastPortraitResolved;
      const paint = uri => {
        if (!current()) return;
        stage.removeAttribute('data-sprite-loading');
        if (!uri) {
          // A bridge refresh can revoke the URL while its decoded pixels are still visible.
          if (!resolved.uri || front.getAttribute('src') !== resolved.uri) {
            stage.setAttribute('data-has-sprite', '0');
            front.removeAttribute('src');
          }
          if (!retry && lastHeroVisible) portraitRetry = window.setTimeout(() => {
            if (current() && lastHeroVisible) loadPortrait(resolved, true);
          }, ART_RETRY_MS);
          return;
        }
        resolved.uri = uri;
        stage.setAttribute('data-has-sprite', '1');
        front.onerror = () => {
          if (!current()) return;
          resources.failed(asset.group, asset.id);
          front.onerror = null;
          resolved.uri = '';
          paint('');
        };
        const alt = PORTRAIT_ALTS[resolved.baseToken] || PORTRAIT_ALTS[resolved.key] ||
          BRAND_COPY.fallbackPortraitAlt || 'Hakimi Portrait';
        applyPortraitImgProps(front, resolved, alt);
        glitchHydratedKey = '';
        if (glitches.slice.until || glitches.chroma.until || glitches.sync.until) hydrateGlitchPortraitCopies('slice');
      };
      const ready = resources.peek(asset.group, asset.id);
      if (ready) paint(ready);
      else {
        stage.setAttribute('data-sprite-loading', '1');
        resources.load(asset.group, asset.id).then(paint).catch(err => {
          stageOrbCatch('portrait.load', err);
          paint('');
        });
      }
    };

    const syncHeroPortrait = (moodOrToken, entryRef) => {
      if (safeMode || !skinActive || !heroStage) return;
      const isNewEntry = portraitEntry !== entryRef;
      if (!isNewEntry && lastPortraitResolved?.baseToken === moodOrToken) {
        if (portraitKey === null) loadPortrait(lastPortraitResolved);
        return lastPortraitResolved;
      }
      const resolved = resolvePortraitArtwork(moodOrToken, isNewEntry);
      const portraitFront = heroStage.querySelector('.orb-portrait-front');
      const backPrimary = heroStage.querySelector('.orb-portrait-back .orb-roll-cell:not(.orb-roll-copy) img') ||
        heroStage.querySelector('.orb-portrait-back img');
      if (isNewEntry && lastPortraitResolved?.uri && backPrimary) {
        applyPortraitImgProps(backPrimary, lastPortraitResolved);
      }
      if (portraitKey !== resolved.key || isNewEntry || !lastPortraitResolved) {
        lastPortraitResolved = resolved;
        loadPortrait(resolved);
      }

      // Alternate animation name once per entry + rotate 5 CRT/optical reveal effects (ZERO layout flush)
      if (isNewEntry && portraitFront) {
        portraitEntry = entryRef;
        portraitScan = !portraitScan;
        portraitFront.setAttribute('data-reveal-fx', nextPortraitRevealFx());
        portraitFront.setAttribute('data-reveal', portraitScan ? 'a' : 'b');
      }
      return resolved;
    };

    const paintWelcome = (index, phase = 'hold', progress = 1) => {
      if (!heroStage) return;
      if (currentMood === 'error') {
        paintErrorPersona(Date.now());
        return;
      }
      if (!welcomeOrder.length || !activeScriptPool.length) shuffleWelcome();
      const entry =
        phase === 'decode' && welcomeNextEntry
          ? welcomeNextEntry
          : (welcomeEntry ?? (welcomeEntry = pickCardVariant(activeScriptPool[welcomeOrder[index % welcomeOrder.length]])));

      // Pure presentation isolation: Story & Welcome cards drive Hero portrait & blank-screen brand avatar 1:1; NEVER mutate getMood() or trigger layout reflow!
      const entryToken = entry[7];
      const entryCardId = entry[8] || '';
      const isGuestEntry = typeof entryToken === 'string' && entryToken.startsWith('guest:');
      const displayMood = isGuestEntry ? 'default' : (moodMode === 'auto' ? entryToken : currentMood);
      const avatarMood = isGuestEntry ? 'cheerful' : displayMood;
      const resolvedHero = syncHeroPortrait(isGuestEntry ? entryToken : displayMood, entry);
      const avatarKey = resolvedHero && resolvedHero.assetKey ? resolvedHero.assetKey : avatarMood;
      lastHeroDisplayMood = avatarKey;
      if (lastHeroVisible) {
        syncBrandAvatar(avatarKey, avatarMood);
      }
      const copy = craft.welcome(entry);
      if (phase === 'hold') setText(heroStatus, copy[2]);
      if (phase === 'hold' && entryCardId && entryCardId !== lastShownCardId && heroInView()) {
        lastShownCardId = entryCardId;
        const dup = recentHeroIds.indexOf(entryCardId);
        if (dup >= 0) recentHeroIds.splice(dup, 1);
        recentHeroIds.push(entryCardId);
        if (recentHeroIds.length > 4) recentHeroIds.shift();
        markStoryCardSeen(entryCardId);
      }
      heroStage.setAttribute('data-mood', displayMood);

      for (let i = 0; i < welcomeNodes.length; i += 1) {
        const el = welcomeNodes[i];
        if (!el) continue;
        const value = i === 0 ? `/ ${copy[i]}` : copy[i];
        const letters = [...value];
        let shown = value;
        if (phase === 'erase') {
          shown = letters.slice(0, Math.ceil(letters.length * (1 - progress))).join('');
        } else if (phase === 'decode') {
          const revealed = Math.floor(letters.length * progress);
          shown = letters
            .map((ch, n) =>
              n < revealed || /\s/.test(ch)
                ? ch
                : DECODE_CHARS[(n * 3 + Math.floor(progress * 20)) % DECODE_CHARS.length],
            )
            .join('');
        }
        welcomeRendered[i] = shown;
        setText(el, shown);
      }

      paintGlitchText();
      if (heroStage.getAttribute('data-orb-motif') !== entry[6]) {
        heroStage.setAttribute('data-orb-motif', entry[6]);
      }
      if (heroStage.getAttribute('data-welcome-phase') !== phase) {
        heroStage.setAttribute('data-welcome-phase', phase);
      }
      welcomePhase = phase;
    };

    const welcomeFrame = () => {
      welcomeRaf = 0;
      if (!mounted || !welcomePlaying || document.hidden || !heroStage || !heroStage.isConnected) return;
      const now = Date.now();
      advanceWelcome(now);
      updateWelcomeGlitch(now, true);
    };

    const resolveNextWelcome = () => {
      const currentToken = welcomeEntry && welcomeEntry[7];
      const currentCardId = welcomeEntry && welcomeEntry[8];
      let followupEntry = null;
      if (
        getSettings().guestNetwork !== false &&
        typeof currentToken === 'string' &&
        currentToken.startsWith('guest:') &&
        !currentToken.endsWith('-followup')
      ) {
        const rawSpec = currentToken.slice('guest:'.length);
        const id = rawSpec.split('@')[0];
        const cfg = GUEST_CATALOG[id];
        if (cfg && Array.isArray(cfg.scripts) && cfg.scripts.length > 1 && Math.random() < 0.35) {
          const curIdx = cfg.scripts.findIndex((s) => s && s[8] === currentCardId);
          const nextAct = cfg.scripts[(curIdx >= 0 ? curIdx + 1 : 1) % cfg.scripts.length];
          if (nextAct && nextAct[8] !== currentCardId && resolveGuestAsset(nextAct[7], false)) {
            followupEntry = nextAct;
          }
        }
      }
      if (followupEntry) {
        return { nextIndex: welcomeIndex, nextEntry: pickCardVariant(followupEntry), nextDeck: null };
      }
      let nextIdx = welcomeIndex + 1;
      let nextDeck = null;
      let pool = activeScriptPool;
      let order = welcomeOrder;
      if (!order.length || nextIdx >= order.length) {
        nextDeck = buildWeightedWelcomeDeck({ allowGuestFirst: true });
        pool = nextDeck.pool;
        order = nextDeck.order;
        nextIdx = 0;
      }
      let candidate = pool[order[nextIdx]];
      // Dynamically resolve the guest group's latest act so multi-cycle idle sessions play acts 1 -> 2 -> 3 -> 4 in order
      if (candidate && typeof candidate[7] === 'string' && candidate[7].startsWith('guest:')) {
        const guestId = candidate[7].slice('guest:'.length).split('@')[0];
        const cfg = GUEST_CATALOG[guestId];
        if (cfg && cfg.storyKey && Array.isArray(cfg.scripts) && cfg.scripts.length > 0 && storyState.guestProgress) {
          const prog = storyState.guestProgress[cfg.storyKey] || 0;
          const freshAct = cfg.scripts[prog % cfg.scripts.length];
          if (freshAct && resolveGuestAsset(freshAct[7], false)) {
            candidate = freshAct;
            pool[order[nextIdx]] = freshAct;
          }
        }
      }
      return { nextIndex: nextIdx, nextEntry: pickCardVariant(candidate), nextDeck };
    };

    const commitNextWelcome = (step, now) => {
      if (step?.nextDeck) {
        activeScriptPool = step.nextDeck.pool;
        welcomeOrder = step.nextDeck.order;
      }
      if (step && step.nextIndex !== undefined) welcomeIndex = step.nextIndex;
      welcomeEntry = (step && step.nextEntry) || activeScriptPool[welcomeOrder[welcomeIndex]];
      welcomeNextEntry = null;
      welcomeNextDeck = null;
      welcomeNext = undefined;
      welcomeSince = now;
      paintWelcome(welcomeIndex, 'hold', 1);
    };

    const advanceWelcome = (now) => {
      if (carousel?.dragging()) return;
      const age = now - welcomeSince;
      // Resolve the actual next act at the start of erase, before its reveal.
      if (age >= WELCOME_HOLD_MS && welcomeNext === undefined) {
        const step = resolveNextWelcome();
        welcomeNext = step.nextIndex;
        welcomeNextEntry = step.nextEntry;
        welcomeNextDeck = step.nextDeck;
        if (lastPortraitResolved?.asset && welcomeNextEntry) {
          const nextToken = welcomeNextEntry[7];
          const next = resolvePortraitArtwork(moodMode === 'auto' || nextToken.startsWith('guest:') ? nextToken : currentMood);
          void resources.preload(lastPortraitResolved.asset, next.asset);
        }
      }
      if (age >= WELCOME_CYCLE_MS) {
        commitNextWelcome({ nextIndex: welcomeNext, nextEntry: welcomeNextEntry, nextDeck: welcomeNextDeck }, now);
        stopWelcomeFrame();
      } else if (age >= WELCOME_HOLD_MS) {
        if (age >= WELCOME_ERASE_END_MS) {
          paintWelcome(welcomeNext, 'decode', (age - WELCOME_ERASE_END_MS) / (WELCOME_CYCLE_MS - WELCOME_ERASE_END_MS));
        } else {
          paintWelcome(welcomeIndex, 'erase', (age - WELCOME_HOLD_MS) / (WELCOME_ERASE_END_MS - WELCOME_HOLD_MS));
        }
        if (!welcomeRaf && typeof window.requestAnimationFrame === 'function') {
          welcomeRaf = window.requestAnimationFrame(welcomeFrame);
        }
      }
    };

    const HERO_IDLE_MS = 45000;
    let heroSource = 'default';
    let manualStage = 'persona';
    let idleSince = Date.now();
    const resetHeroSession = () => {
      heroSource = 'default';
      idleSince = Date.now();
    };
    const resolveHeroMode = () => {
      const stageMode = getSettings().heroStageMode;
      if (stageMode === 'persona') return 'persona';
      if (stageMode === 'terminal') return 'terminal';
      if (heroSource === 'manual') return manualStage;
      return heroSource === 'idle' ? 'terminal' : 'persona';
    };
    const wakeHero = () => {
      idleSince = Date.now();
      if (heroSource !== 'idle') return;
      heroSource = 'default';
      updateWelcomeAndTerminal(idleSince);
    };
    const onComposerActivity = event => {
      if (matchClosest(event.target, '.surface-composer, [data-testid="agent-input-box"]')) wakeHero();
    };
    const flipStage = () => {
      if (getSettings().heroStageMode !== 'auto') return;
      if (heroSource === 'idle') {
        shuffleWelcome({ allowGuestFirst: true });
        return wakeHero();
      }
      manualStage = resolveHeroMode() === 'persona' ? 'terminal' : 'persona';
      heroSource = 'manual';
      if (manualStage === 'persona') {
        shuffleWelcome({ allowGuestFirst: true });
      } else {
        terminalSince = undefined;
      }
      updateWelcomeAndTerminal(Date.now());
    };
    const checkCruise = now => {
      if (heroSource !== 'default' || getSettings().heroStageMode !== 'auto') return;
      if (!isEmptyScreen || settingsOpen || document.hidden || isReducedMotion()) {
        idleSince = now;
        return;
      }
      if (now - idleSince < HERO_IDLE_MS) return;
      if (document.getElementById('hu-chronicle-modal') || readComposerEditorText()) idleSince = now;
      else heroSource = 'idle';
    };

    let carousel;
    function removeCarousel() {
      carousel?.detach();
      carousel = null;
    }
    function syncCarousel() {
      if (!heroStage || !lastHeroVisible || !skinActive || settingsOpen || document.hidden || heroStage.getAttribute('data-hidden') === '1' ||
          safeMode || currentMood === 'error' || resolveHeroMode() !== 'persona' ||
          !tactileEnabled(getSettings(), document)) return removeCarousel();
      if (carousel) return;
      if (!welcomeOrder.length) shuffleWelcome();
      const view = heroStage.querySelector('.orb-hero-viewport');
      if (!view || welcomeOrder.length < 2) return;
      view.setAttribute('data-carousel', '1');
      let drag, animation;
      function settle(from) {
        animation?.cancel();
        view.style.transform = '';
        if (from && !isReducedMotion() && !hub?.chatBusy?.()) {
          animation = view.animate?.([{ transform: from }, { transform: 'translate3d(0,0,0)' }],
            { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
      }
      function turn(delta) {
        if (!delta || hub?.chatBusy?.()) return settle();
        stopWelcomeFrame();
        clearWelcomeGlitch();
        const now = Date.now();
        const step = welcomeNext !== undefined && welcomeNextEntry
          ? { nextIndex: welcomeNext, nextEntry: welcomeNextEntry, nextDeck: welcomeNextDeck }
          : resolveNextWelcome();
        welcomePhase = 'hold';
        idleSince = now;
        commitNextWelcome(step, now);
        settle('translate3d(' + Math.sign(delta) * 26 + 'px,0,0)');
        window.__AGY_PIXEL_ENGINES__?.playPixelMicroSound?.('tick');
      }
      function down(e) {
        if (drag || e.button > 0 || e.target.closest('button') || hub?.chatBusy?.()) return;
        drag = { x: e.clientX, y: e.clientY, time: e.timeStamp, id: e.pointerId, reduce: isReducedMotion() };
        view.setPointerCapture?.(e.pointerId);
      }
      function move(e) {
        if (!drag || e.pointerId !== drag.id) return;
        if (hub?.chatBusy?.()) return finish();
        const dx = e.clientX - drag.x;
        if (!drag.active) {
          if (Math.abs(dx) <= 8 || Math.abs(dx) <= Math.abs(e.clientY - drag.y)) return;
          drag.active = true;
          animation?.cancel();
          stopWelcomeFrame();
        }
        if (!drag.reduce) view.style.transform = 'translate3d(' + dx * .42 + 'px,0,0) rotate(' +
          Math.max(-2.5, Math.min(2.5, dx * .012)) + 'deg)';
      }
      function finish(e) {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        const { id, x, time, active } = drag;
        drag = null;
        if (view.hasPointerCapture?.(id)) view.releasePointerCapture(id);
        if (!active) return;
        const dx = (e?.clientX ?? x) - x;
        if (!e) return settle();
        if (e?.type === 'pointerup' && (Math.abs(dx) >= 48 || Math.abs(dx) / Math.max(1, e.timeStamp - time) >= .45)) turn(-Math.sign(dx));
        else settle(e && view.style.transform);
      }
      const handlers = { pointerdown: down, pointermove: move, pointerup: finish, pointercancel: finish, lostpointercapture: finish };
      for (const [name, fn] of Object.entries(handlers)) view.addEventListener(name, fn);
      carousel = { dragging: () => drag?.active, detach() {
        finish();
        animation?.cancel();
        view.removeAttribute('data-carousel');
        for (const [name, fn] of Object.entries(handlers)) view.removeEventListener(name, fn);
      } };
    }

    const updateWelcomeAndTerminal = (now) => {
      if (safeMode || !mounted || !heroStage || !lastHeroVisible || document.hidden || settingsOpen) {
        stopWelcomeFrame();
        stopTransitionRaf();
        clearWelcomeGlitch();
        if (heroStage && !lastHeroVisible) {
          const backImg = heroStage.querySelector('.orb-portrait-back img');
          if (backImg && backImg.getAttribute('src')) backImg.removeAttribute('src');
        }
        welcomePlaying = false;
        return;
      }

      if (pendingStorySession && heroInView()) {
        pendingStorySession = false;
        recordEmptySessionStoryProgress(now);
      }
      const rootTerminal = terminalNode;
      const reduced = isReducedMotion();

      const stageModeAttr = getSettings().heroStageMode || 'auto';
      if (heroStage.getAttribute('data-stage-mode') !== stageModeAttr) {
        heroStage.setAttribute('data-stage-mode', stageModeAttr);
      }
      syncCarousel();
      const mode = resolveHeroMode();
      const prevMode = heroStage.getAttribute('data-hero-mode');
      const flipping = prevMode !== mode;
      if (flipping) {
        if (mode === 'terminal') {
          cancelPortrait();
        }
        heroStage.setAttribute('data-hero-mode', mode);
        setText(heroStage.querySelector('.orb-stage-flip'), mode === 'terminal' ? '◇ 立绘' : '>_ 终端');
        if (prevMode && !reduced) {
          heroStage.removeAttribute('data-flipping');
          void heroStage.offsetWidth;
          heroStage.setAttribute('data-flipping', mode === 'terminal' ? 'to-terminal' : 'to-persona');
          flipAnimTimer = clearTimer(flipAnimTimer, false);
          flipAnimTimer = window.setTimeout(() => {
            flipAnimTimer = null;
            if (heroStage) heroStage.removeAttribute('data-flipping');
          }, 380);
        }
      }
      if (mode === 'terminal') {
        syncBrandAvatar('default');
        // If the next portrait is already decoding, resume that visible entry on wake.
        if (welcomePlaying && welcomePhase === 'decode' && welcomeNextEntry) {
          if (welcomeNextDeck) {
            activeScriptPool = welcomeNextDeck.pool;
            welcomeOrder = welcomeNextDeck.order;
            welcomeNextDeck = null;
          }
          welcomeIndex = welcomeNext;
          welcomeEntry = welcomeNextEntry;
          welcomeNext = undefined;
          welcomeNextEntry = null;
        }
        stopWelcomeFrame();
        clearWelcomeGlitch();
        welcomePlaying = false;
        welcomeSince = now;

        if (terminalSince === undefined) {
          // A session flip uses the 300ms scan only. Keep the longer boot for terminal-first sessions.
          terminalSince = flipping && heroSource !== 'default' ? now - TERMINAL_POWER_ON_MS : now;
          terminalCanvasRenderer?.reset();
          terminalSeed = Math.floor(Math.random() * 0x100000000);
          terminalPrevious = undefined;
          terminalTransition = undefined;
          lastAsciiSnapshot = null;
        }

        const elapsed = Math.max(0, now - terminalSince);
        const frame = Math.floor(elapsed / (reduced ? 1000 : TERMINAL_FRAME_MS));
        if (frame !== terminalFrame && rootTerminal) {
          terminalFrame = frame;
          const badge = effectiveFullAccess ? 'TURBO' : 'STD';
          if (rootTerminal.getAttribute('data-permission') !== badge) {
            rootTerminal.setAttribute('data-permission', badge);
            rootTerminal.setAttribute('aria-label', `ORBITAL / ${effectiveFullAccess ? 'TURBO' : 'TWIN-EYE'} · ${badge} · 终端模拟`);
            setText(rootTerminal.querySelector('.orb-root-header small'), badge);
          }
          let scene = orbitalTerminalScene(elapsed, terminalSeed, reduced);
          if (scene.reboot) {
            terminalCanvasRenderer?.reset();
            terminalSince = now;
            terminalFrame = undefined;
            terminalSeed = (terminalSeed + 0x9e3779b9) >>> 0;
            terminalPrevious = undefined;
            terminalTransition = undefined;
            lastAsciiSnapshot = null;
            scene = orbitalTerminalScene(0, terminalSeed);
          }
          const canTransition = !reduced && scene.fault === 'none' && scene.power === 'on';
          if (!canTransition || terminalCanvasRenderer) {
            terminalTransition = undefined;
          } else if (terminalPrevious && terminalPrevious.fault === 'none' && terminalPrevious.title !== scene.title) {
            terminalTransition = {
              from: terminalPrevious.art,
              since: now,
              style: pickTerminalTransitionFx(terminalSeed, scene.index, Math.floor(elapsed / 8000)),
            };
          }
          terminalPrevious = scene;
          if (terminalTransition) {
            const progress = (now - terminalTransition.since) / 1000;
            scene = {
              ...scene,
              art: transition(terminalTransition.from, scene.art, progress, terminalTransition.style),
            };
            if (progress >= 1) terminalTransition = undefined;
          }

          const powerAttr = reduced ? 'on' : scene.power;
          if (terminalPowerState !== powerAttr || lastAsciiSnapshot?.title !== scene.title) {
            setText(heroStatus, powerAttr === 'starting' ? '终端启动中' : '终端 · ' + scene.title);
          }
          terminalPowerState = powerAttr;
          if (terminalCanvasRenderer) {
            const {element, pixelPolarity} = getSettings();
            terminalCanvasRenderer.render({
              sceneIndex: scene.index, elapsed: now - terminalSince, seed: terminalSeed,
              element, pixelPolarity, reduced, christmas: craft.christmasActive, power: powerAttr, fault: scene.fault, title: scene.title,
            });
          }
          const artTransitionAttr = terminalTransition ? terminalTransition.style : 'none';
          const logSig = scene.fault === 'none' ? scene.logs : JSON.stringify(scene.logs);
          const prevSnap = lastAsciiSnapshot;

          if (
            prevSnap &&
            prevSnap.art === scene.art &&
            prevSnap.header === scene.header &&
            prevSnap.footer === scene.footer &&
            prevSnap.title === scene.title &&
            prevSnap.status === scene.status &&
            prevSnap.caption === scene.caption &&
            prevSnap.logSig === logSig &&
            prevSnap.power === powerAttr &&
            prevSnap.fault === scene.fault &&
            prevSnap.displayFault === scene.displayFault &&
            prevSnap.variant === scene.variant &&
            prevSnap.artTransition === artTransitionAttr
          ) {
            perfAsciiSkipCount += 1;
          } else {
            if (!prevSnap || prevSnap.artTransition !== artTransitionAttr) {
              rootTerminal.setAttribute('data-art-transition', artTransitionAttr);
            }
            if (!prevSnap || prevSnap.power !== powerAttr) rootTerminal.setAttribute('data-power', powerAttr);
            if (!prevSnap || prevSnap.fault !== scene.fault) rootTerminal.setAttribute('data-fault', scene.fault);
            if (!prevSnap || prevSnap.displayFault !== scene.displayFault) {
              rootTerminal.setAttribute('data-display-fault', scene.displayFault);
            }
            if (!prevSnap || prevSnap.variant !== scene.variant) rootTerminal.setAttribute('data-fault-variant', scene.variant);

            if (!prevSnap || prevSnap.header !== scene.header) setText(rootTerminal.querySelector('.orb-root-header > span'), scene.header);
            if (!prevSnap || prevSnap.footer !== scene.footer) setText(rootTerminal.querySelector('.orb-root-footer > span:last-child'), scene.footer);
            if (!prevSnap || prevSnap.title !== scene.title) setText(rootTerminal.querySelector('.orb-root-scene'), scene.title);
            if (!terminalCanvasRenderer && (!prevSnap || prevSnap.art !== scene.art)) {
              if (!paintTerminal(rootTerminal, scene.art)) perfAsciiSkipCount += 1;
            } else {
              perfAsciiSkipCount += 1;
            }
            if (!prevSnap || prevSnap.logSig !== logSig) {
              const logNodes = rootTerminal.querySelectorAll('.orb-root-line');
              for (let i = 0; i < logNodes.length; i += 1) {
                const entry = scene.logs[i] || { text: '', danger: false };
                setText(logNodes[i], entry.text);
                logNodes[i].setAttribute('data-danger', entry.danger ? 'on' : 'off');
              }
            }
            if (!prevSnap || prevSnap.status !== scene.status) setText(rootTerminal.querySelector('.orb-root-status'), scene.status);
            if (!prevSnap || prevSnap.caption !== scene.caption) setText(rootTerminal.querySelector('.orb-root-caption'), scene.caption);

            lastAsciiSnapshot = {
              art: scene.art,
              header: scene.header,
              footer: scene.footer,
              title: scene.title,
              status: scene.status,
              caption: scene.caption,
              logSig,
              power: powerAttr,
              fault: scene.fault,
              displayFault: scene.displayFault,
              variant: scene.variant,
              artTransition: artTransitionAttr,
            };
          }

          // Temporary rAF ONLY during high-frame power-on transition; immediately released once steady
          if (!reduced && powerAttr === 'starting' && !transitionRaf && typeof window.requestAnimationFrame === 'function') {
            transitionRaf = window.requestAnimationFrame(() => {
              transitionRaf = 0;
              if (mounted && skinActive && lastHeroVisible) updateWelcomeAndTerminal(Date.now());
            });
          } else if (powerAttr !== 'starting') {
            stopTransitionRaf();
          }
        } else if (frame === terminalFrame && rootTerminal) {
          perfAsciiSkipCount += 1;
        }
        return;
      }

      stopTransitionRaf();

      terminalSince = undefined;
      terminalFrame = undefined;
      terminalPrevious = undefined;
      terminalTransition = undefined;
      lastAsciiSnapshot = null;
      terminalCanvasRenderer?.reset();
      terminalPowerState = 'off';
      if (rootTerminal && rootTerminal.getAttribute('data-power') !== 'off') rootTerminal.setAttribute('data-power', 'off');

      if (currentMood === 'error') {
        setText(heroStatus, '信号异常');
        paintErrorPersona(now);
        return;
      }

      const playing = !reduced && !document.hidden;
      if (!playing || !welcomePlaying) {
        welcomeSince = now;
        paintWelcome(welcomeIndex, 'hold', 1);
      } else if (welcomePhase === 'hold' && welcomeEntry?.[8] && welcomeEntry[8] !== lastShownCardId && heroInView()) {
        paintWelcome(welcomeIndex, 'hold', 1);
      }
      welcomePlaying = playing;
      if (!playing) {
        stopWelcomeFrame();
        updateWelcomeGlitch(now, false);
        return;
      }
      advanceWelcome(now);
      updateWelcomeGlitch(now, true);
    };

    // ==================== CHROME, MAIN-PANE SETTINGS VIEW & ZERO-FLICKER LAYOUT SYNC ====================
    const syncTabLens = (instant = false) => {
      if (!settingsView) return;
      const nav = settingsView.querySelector('.hu-sv-tabs');
      const lens = nav && nav.querySelector('.hu-tab-lens');
      const activeBtn = nav && nav.querySelector('.hu-sv-tab[data-active="1"]');
      if (!nav || !lens || !activeBtn) return;
      const x = activeBtn.offsetLeft;
      const w = activeBtn.offsetWidth;
      if (w <= 0) return;
      if (instant) lens.classList.add('is-instant');
      lens.style.setProperty('--hu-lens-x', `${x}px`);
      lens.style.setProperty('--hu-lens-w', `${w}px`);
      lens.setAttribute('data-ready', '1');
      if (instant) {
        void lens.offsetWidth;
        lens.classList.remove('is-instant');
      }
    };

    const syncSettingsViewUi = () => {
      if (!settingsView) return;
      const s = getSettings();

      const activeElement = craft.selectedElement();
      const elCards = settingsView.querySelectorAll('.orb-element-card');
      for (let i = 0; i < elCards.length; i += 1) {
        const card = elCards[i];
        const want = card.getAttribute('data-el') === activeElement ? '1' : '0';
        if (card.getAttribute('data-active') !== want) card.setAttribute('data-active', want);
      }

      const toggles = settingsView.querySelectorAll('.orb-toggle-switch[data-setting]');
      for (let i = 0; i < toggles.length; i += 1) {
        const btn = toggles[i];
        const key = btn.getAttribute('data-setting');
        const on =
          key === 'enabled'
            ? s.enabled !== false
            : key === 'resumeLastSession'
              ? s.resumeLastSession !== false
              : key && key.startsWith('feat')
                ? s[key] !== false
                : Boolean(s[key]);
        const checked = on ? 'true' : 'false';
        if (btn.getAttribute('aria-checked') !== checked) btn.setAttribute('aria-checked', checked);
      }

      const featKeys = boostModules;
      const logBtn = settingsView.querySelector('[data-chronicle-open]');
      if (logBtn) logBtn.disabled = s.featChronicle === false;
      const featOnCount = featKeys.reduce((acc, k) => acc + (s[k] !== false ? 1 : 0), 0);
      const featCountBadge = settingsView.querySelector('[data-hu-feat-count="1"]');
      if (featCountBadge) setText(featCountBadge, `${featOnCount}/${featKeys.length}`);
      const featStatusPill = settingsView.querySelector('[data-hu-feat-status="1"]');
      if (featStatusPill) {
        setText(featStatusPill, featOnCount > 0 ? `${featOnCount} / ${featKeys.length} ACTIVE` : 'ALL OFF');
        featStatusPill.setAttribute('data-online', featOnCount > 0 ? '1' : '0');
      }

      const masterBadge = settingsView.querySelector('[data-master-state="1"]');
      if (masterBadge) {
        const on = skinActive && s.enabled !== false;
        setText(masterBadge, on ? 'ONLINE' : 'STANDBY');
        masterBadge.setAttribute('data-online', on ? '1' : '0');
      }

      const getEffectiveSkyMode = (cfg) => {
        const raw = (cfg && cfg.pixelSkyMode) || 'starfield';
        return raw === 'auto' && !(cfg && cfg.weatherConsent === true) ? 'starfield' : raw;
      };
      const segBtns = settingsView.querySelectorAll('.orb-seg-btn[data-setting]');
      for (let i = 0; i < segBtns.length; i += 1) {
        const btn = segBtns[i];
        const key = btn.getAttribute('data-setting');
        const curVal =
          ['accessMode', 'heroStageMode', 'terminalRenderer', 'pixelPolarity',
            'layoutDensity', 'toneTemp', 'christmasEgg', 'commandDeckHotkey'].includes(key)
            ? s[key]
            : key === 'pixelSkyCombined'
              ? (s.pixelSky === false ? 'off' : getEffectiveSkyMode(s))
              : key === 'bootIntroStyle'
                ? (s.bootIntroStyle === 'pixel-globe' ? 'pixel-globe' : 'crt')
                : '';
        const want = btn.getAttribute('data-val') === curVal ? '1' : '0';
        if (btn.getAttribute('data-active') !== want) btn.setAttribute('data-active', want);
        btn.setAttribute('aria-pressed', String(want === '1'));
      }
      for (const select of settingsView.querySelectorAll('select[data-setting]')) {
        const value = s[select.getAttribute('data-setting')];
        if (select.value !== value) select.value = value;
        select.disabled = !s.dayNightEnabled;
      }
      const dayNightPair = settingsView.querySelector('[data-day-night-pair="1"]');
      if (dayNightPair) dayNightPair.setAttribute('data-hidden', s.dayNightEnabled ? '0' : '1');
      const pxPolarityRow = settingsView.querySelector('[data-px-polarity-row="1"]');
      if (pxPolarityRow) pxPolarityRow.setAttribute('data-hidden', s.element === 'pixel' ? '0' : '1');
      const revokeWeatherBtn = settingsView.querySelector('[data-revoke-weather="1"]');
      if (revokeWeatherBtn) revokeWeatherBtn.setAttribute('data-hidden', s.weatherConsent === true ? '0' : '1');
      const weatherConsentBox = settingsView.querySelector('[data-consent="weather"]');
      if (weatherConsentBox && s.weatherConsent === true) weatherConsentBox.setAttribute('data-hidden', '1');
      const revokeChronicleBtn = settingsView.querySelector('[data-revoke-chronicle="1"]');
      if (revokeChronicleBtn) revokeChronicleBtn.setAttribute('data-hidden', s.chronicleConsent === true ? '0' : '1');

      updateSettingsLiveStageUi();

      const permHint = settingsView.querySelector('[data-perm-hint="1"]');
      if (permHint) {
        const np = lastNativePermission;
        const nativeText = np.detected
          ? `${SETTINGS_COPY.accessDetectedPrefix || 'Detected: '}${np.label}${SETTINGS_COPY.accessDetectedSuffix || ' -> '}${np.tier === 'full' ? 'TURBO' : 'STD'}`
          : String(SETTINGS_COPY.accessModeDefaultHint || 'Auto-syncs with native permission mode');
        setText(permHint, nativeText);
      }

      const guestHint = settingsView.querySelector('[data-guest-hint="1"]');
      if (guestHint) {
        const avail = getAvailableGuests();
        const availLabels = avail.map((id) => (GUEST_CATALOG[id] && GUEST_CATALOG[id].name) || id);
        setText(
          guestHint,
          avail.length > 0
            ? `${SETTINGS_COPY.guestLoadedPrefix || ''}${avail.length}${SETTINGS_COPY.guestLoadedMid || ' ('}${availLabels.join(' / ')}${SETTINGS_COPY.guestLoadedSuffix || ')'}`
            : String(SETTINGS_COPY.guestEmptyHint || 'Drop guest-claude*.webp / guest-gpt*.webp / guest-deepseek*.webp into assets/guests/'),
        );
      }
    };

    const STATUSBAR_STATES =
      STATUSBAR_COPY.states && typeof STATUSBAR_COPY.states === 'object'
        ? STATUSBAR_COPY.states
        : {
            idle: '/ await input',
            module: '/ module standby',
            settings: '/ orbit.settings',
            reasoning: '/ reasoning',
            working: '/ working',
            streaming: '/ stream.write()',
            blocked: '/ blocked',
            signal_lost: '/ signal lost',
          };

    const STATUSBAR_BADGES =
      STATUSBAR_COPY.badges && typeof STATUSBAR_COPY.badges === 'object'
        ? STATUSBAR_COPY.badges
        : {
            idle: 'ONLINE',
            reasoning: 'ACTIVE',
            working: 'ACTIVE',
            streaming: 'STREAM',
            blocked: 'WAIT',
            signal_lost: 'LOST',
            full: 'TURBO',
          };

    const isNavigatorOffline = () => {
      try {
        if (document.documentElement && document.documentElement.getAttribute('data-orb-sim-offline') === '1') {
          return true;
        }
        if (typeof navigator !== 'undefined' && navigator && navigator.onLine === false) {
          return true;
        }
      } catch (err) {
        stageOrbCatch('statusbar.offlineCheck', err);
      }
      return false;
    };

    const isInsideComposerBanner = (node) => {
      if (!node || !lastComposerBannerNodes.length) return false;
      for (let i = 0; i < lastComposerBannerNodes.length; i += 1) {
        const b = lastComposerBannerNodes[i];
        if (!b) continue;
        if (b === node) return true;
        if (typeof b.contains === 'function' && b.contains(node)) return true;
      }
      return false;
    };

    const isInsideSidebarNav = (node) => {
      if (!node) return false;
      return Boolean(matchClosest(node, 'div[role="navigation"], [data-testid="conversation-list-sidebar"]'));
    };

    const isElementVisiblyRendered = (el, rect) => {
      if (!el || !rect || rect.width <= 0 || rect.height <= 0) return false;
      if (typeof window.getComputedStyle === 'function') {
        try {
          const cs = window.getComputedStyle(el);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0)) {
            return false;
          }
        } catch (err) {
          stageOrbCatch('layout.visibilityCheck', err);
        }
      }
      return true;
    };

    // Cache selector results only. Text, disabled state, overlay ancestry and hub rounds
    // are read live. Disconnect on first invalidation until the next sample.
    let statusObserver;
    const statusNodes = new Map();
    const resetStatusNodes = () => {
      statusObserver?.disconnect();
      statusNodes.clear();
    };
    const invalidateStatusNodes = (records) => {
      for (const rec of records) {
        if (rec.type === 'attributes' || rec.addedNodes.length > 1 || rec.removedNodes.length > 1 ||
            rec.addedNodes[0]?.nodeType === 1 || rec.removedNodes[0]?.nodeType === 1) {
          resetStatusNodes();
          return;
        }
      }
    };
    const statusQuery = (scope, selector, all = false) => {
      const read = () => all ? scope.querySelectorAll(selector) : scope.querySelector(selector);
      if (typeof MutationObserver !== 'function' || !MutationObserver.prototype.takeRecords) return read();
      if (!statusObserver) statusObserver = new MutationObserver(invalidateStatusNodes);
      if (statusNodes.size) invalidateStatusNodes(statusObserver.takeRecords());
      if (!statusNodes.size) {
        statusObserver.observe(document, {
          subtree: true, childList: true, attributes: true,
          attributeFilter: ['data-testid', 'data-quotable', 'role', 'aria-label', 'data-state',
            'data-active', 'data-streaming', 'class'],
        });
      }
      const hit = statusNodes.get(selector);
      if (hit && hit.scope === scope && hit.all === all) return hit.value;
      const value = read();
      statusNodes.set(selector, { scope, all, value });
      return value;
    };

    const countConversationTurns = () => {
      try {
        let domCount = 0;
        if (typeof document.querySelectorAll === 'function') {
          const userSteps = statusQuery(document, selectors.userStep, true);
          let uCount = 0;
          for (let i = 0; i < userSteps.length; i += 1) {
            if (userSteps[i] && !isOrbitalOwnedNode(userSteps[i]) && !isPluginOverlayNode(userSteps[i])) uCount += 1;
          }
          const navTurns = statusQuery(document, selectors.turn, true);
          let navCount = 0;
          for (let i = 0; i < navTurns.length; i += 1) {
            if (navTurns[i] && !isOrbitalOwnedNode(navTurns[i]) && !isPluginOverlayNode(navTurns[i])) navCount += 1;
          }
          const maxPrimary = Math.max(uCount, navCount);
          if (maxPrimary > 0) {
            domCount = maxPrimary;
          } else {
            const respSteps = statusQuery(document, '[data-testid="planner-response-text"], [data-testid="agent-response"], [data-quotable="true"]', true);
            let rCount = 0;
            for (let i = 0; i < respSteps.length; i += 1) {
              if (respSteps[i] && !isOrbitalOwnedNode(respSteps[i]) && !isPluginOverlayNode(respSteps[i])) rCount += 1;
            }
            domCount = rCount;
          }
        }
        if (hub && typeof hub.getConvRounds === 'function') {
          const telemetryRounds = hub.getConvRounds();
          if (typeof telemetryRounds === 'number' && Number.isFinite(telemetryRounds) && telemetryRounds > 0) {
            return Math.max(telemetryRounds, domCount);
          }
        }
        return domCount;
      } catch (err) {
        stageOrbCatch('statusbar.countTurns', err);
        return 0;
      }
    };

    const safeGetSessionStore = (key) => {
      try {
        if (typeof window.sessionStorage !== 'undefined' && window.sessionStorage) {
          return window.sessionStorage.getItem(key);
        }
      } catch {
        // ignore storage restrictions
      }
      return null;
    };

    const safeSetSessionStore = (key, val) => {
      try {
        if (typeof window.sessionStorage !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem(key, val);
        }
      } catch {
        // ignore storage restrictions
      }
    };

    const markColdResumeDone = () => {
      coldResumeCancelled = true;
      coldResumeTimer = clearTimer(coldResumeTimer, false);
      safeSetSessionStore(RESUME_SESSION_GUARD_KEY, '1');
    };

    const readCurrentConversationTitle = (targetId) => {
      try {
        if (targetId) {
          const row = document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${targetId}"]`);
          if (row) return (row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100);
        }
        const selected = document.querySelector('[data-testid="conversation-row-sidebar"][data-selected="true"]');
        if (selected) return (selected.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100);
      } catch {
        // ignore
      }
      return '';
    };

    const scheduleTrackLastSession = () => {
      if (!mounted) return;
      try {
        const pathname = window.location ? String(window.location.pathname || '') : '';
        const search = window.location ? String(window.location.search || '') : '';
        if (!coreIsRestorableSessionPath(pathname)) return;
        const fullPath = `${pathname}${search}`;
        const m = /^\/c\/([^/?#]+)/i.exec(pathname);
        const convId = m ? m[1] : '';
        lastSessionSaveTimer = clearTimer(lastSessionSaveTimer, false);
        lastSessionSaveTimer = window.setTimeout(() => {
          lastSessionSaveTimer = null;
          if (!mounted) return;
          const bridge = getInternalBridge();
          if (bridge && typeof bridge.saveLastSession === 'function') {
            bridge.saveLastSession({
              path: fullPath,
              title: readCurrentConversationTitle(convId),
              updatedAt: Date.now(),
            });
          }
        }, 600);
      } catch (err) {
        stageOrbCatch('resume.trackLastSession', err);
      }
    };

    const attemptColdResume = (attempt = 0) => {
      try {
        if (!mounted || coldResumeCancelled) return false;
        const s = getSettings();
        if (s.resumeLastSession === false) {
          markColdResumeDone();
          return false;
        }
        if (safeGetSessionStore(RESUME_SESSION_GUARD_KEY) === '1') {
          coldResumeCancelled = true;
          return false;
        }
        const pathname = window.location ? String(window.location.pathname || '/') : '/';
        if (coreIsRestorableSessionPath(pathname)) {
          markColdResumeDone();
          scheduleTrackLastSession();
          return false;
        }
        if (pathname !== '/' && pathname !== '') {
          markColdResumeDone();
          return false;
        }
        const bridge = getInternalBridge();
        const saved = bridge && typeof bridge.getLastSession === 'function' ? bridge.getLastSession() : null;
        if (!saved || !coreIsRestorableSessionPath(saved.path)) {
          markColdResumeDone();
          return false;
        }
        const idMatch = /^\/c\/([^/?#]+)/i.exec(saved.path);
        const targetId = idMatch ? idMatch[1] : '';
        if (!targetId) {
          markColdResumeDone();
          return false;
        }

        const sidebar = findSidebar();
        let targetEl = null;
        if (sidebar && typeof sidebar.querySelector === 'function') {
          targetEl =
            sidebar.querySelector(`a[href^="/c/${targetId}"]`) ||
            sidebar.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${targetId}"] a[href]`) ||
            sidebar.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${targetId}"]`);
        }
        if (targetEl && typeof targetEl.click === 'function') {
          markColdResumeDone();
          enterHistoryLoading(Date.now());
          try {
            targetEl.click();
          } catch (err) {
            stageOrbCatch('resume.clickTarget', err);
          }
          if (!coldAuxCollapseCancelled && safeGetSessionStore(COLD_AUX_COLLAPSE_GUARD_KEY) !== '1') {
            coldAuxCollapseTimer = clearTimer(coldAuxCollapseTimer, false);
            coldAuxCollapseTimer = window.setTimeout(() => {
              coldAuxCollapseTimer = null;
              attemptColdEmptyAuxCollapse(0);
            }, 320);
          }
          return true;
        }

        const existingRows =
          sidebar && typeof sidebar.querySelectorAll === 'function'
            ? sidebar.querySelectorAll('[data-testid="conversation-row-sidebar"]')
            : [];
        if (existingRows.length > 0) {
          // Sidebar hydrated and saved session is no longer present (deleted/archived) -> stay quietly on / and clear stale cache
          markColdResumeDone();
          if (bridge && typeof bridge.clearLastSession === 'function') {
            bridge.clearLastSession();
          }
          return false;
        }

        if (attempt < 3) {
          coldResumeTimer = clearTimer(coldResumeTimer, false);
          coldResumeTimer = window.setTimeout(() => {
            coldResumeTimer = null;
            attemptColdResume(attempt + 1);
          }, 400);
          return 'pending';
        }
        markColdResumeDone();
        return false;
      } catch (err) {
        stageOrbCatch('resume.attemptColdResume', err);
        markColdResumeDone();
        return false;
      }
    };

    const markColdAuxCollapseDone = () => {
      coldAuxCollapseCancelled = true;
      coldAuxCollapseTimer = clearTimer(coldAuxCollapseTimer, false);
      safeSetSessionStore(COLD_AUX_COLLAPSE_GUARD_KEY, '1');
    };

    const findEmptyColdAuxToggle = () => {
      if (typeof document.querySelector !== 'function') return null;
      const toggleBtn = document.querySelector('[data-testid="toggle-aux-sidebar"]');
      if (!toggleBtn || typeof toggleBtn.click !== 'function') return null;
      if (String(toggleBtn.getAttribute('aria-expanded') || '').toLowerCase() !== 'true') return null;
      const sideBody = document.querySelector('[data-side-panel-body]');
      if (!sideBody || typeof sideBody.getBoundingClientRect !== 'function') return null;
      const rect = readRect(sideBody);
      const winW = window.innerWidth || 1280;
      if (!rect || rect.width < 120 || rect.height < 160 || rect.left >= winW - 40) return null;

      const strip =
        document.querySelector('[data-side-panel-strip="true"]') ||
        sideBody.previousElementSibling ||
        null;
      const activeTabId = strip && typeof strip.getAttribute === 'function'
        ? String(strip.getAttribute('data-active-tab-id') || '').trim()
        : '';
      if (activeTabId && activeTabId !== 'newTab__empty') return null;
      if (strip && typeof strip.querySelector === 'function') {
        const scroller = strip.querySelector('[data-testid="side-panel-tab-strip-scroller"]');
        if (scroller && scroller.children && scroller.children.length > 0) return null;
        if (strip.querySelector('[role="tab"], [data-testid="agy-ext-aux-tab"], [data-agy-powertools-root]')) {
          return null;
        }
        const stripText = String(strip.textContent || '').replace(/[+×✕✖\s]+/g, '');
        if (stripText) return null;
      }

      if (
        typeof sideBody.querySelector === 'function' &&
        sideBody.querySelector(
          'iframe, webview, canvas, textarea, [contenteditable="true"], [data-testid="browser-url-bar"], .xterm, .monaco-editor, [data-agy-powertools-root]',
        )
      ) {
        return null;
      }
      const isEmptyLauncher =
        activeTabId === 'newTab__empty' ||
        Boolean(typeof sideBody.querySelector === 'function' && sideBody.querySelector('input'));
      return isEmptyLauncher ? toggleBtn : null;
    };

    const attemptColdEmptyAuxCollapse = (attempt = 0) => {
      try {
        if (!mounted || coldAuxCollapseCancelled) return false;
        if (safeGetSessionStore(COLD_AUX_COLLAPSE_GUARD_KEY) === '1') {
          coldAuxCollapseCancelled = true;
          return false;
        }
        const toggleBtn = findEmptyColdAuxToggle();
        if (toggleBtn) {
          markColdAuxCollapseDone();
          try {
            toggleBtn.click();
          } catch (err) {
            stageOrbCatch('coldAuxCollapse.click', err);
          }
          return true;
        }
        if (attempt < 10) {
          coldAuxCollapseTimer = clearTimer(coldAuxCollapseTimer, false);
          coldAuxCollapseTimer = window.setTimeout(() => {
            coldAuxCollapseTimer = null;
            attemptColdEmptyAuxCollapse(attempt + 1);
          }, attempt === 0 ? 260 : 450);
          return 'pending';
        }
        markColdAuxCollapseDone();
        return false;
      } catch (err) {
        stageOrbCatch('coldAuxCollapse.attempt', err);
        markColdAuxCollapseDone();
        return false;
      }
    };

    const measureLastReplyTextLength = () => {
      try {
        if (typeof document.querySelectorAll !== 'function') return 0;
        const convScope = statusQuery(document, selectors.conversation) || document;
        const agentResps = statusQuery(convScope, selectors.response, true);
        let lastResp = null;
        for (let i = agentResps.length - 1; i >= 0; i -= 1) {
          const n = agentResps[i];
          if (n && !isOrbitalOwnedNode(n) && !isPluginOverlayNode(n)) {
            lastResp = n;
            break;
          }
        }
        if (lastResp) {
          let len = (lastResp.textContent || '').length;
          if (typeof lastResp.querySelectorAll === 'function') {
            const excludedSel =
              'h6.sr-only, [data-testid="tool-group-collapsible"], [data-testid="worked-for-collapsible"], [data-testid="step-plan"], [data-testid="turn-cards-container"]';
            const excluded = statusQuery(lastResp, excludedSel, true);
            for (let i = 0; i < excluded.length; i += 1) {
              const ex = excluded[i];
              if (!ex) continue;
              const parentEx = ex.parentNode ? matchClosest(ex.parentNode, excludedSel) : null;
              if (parentEx && lastResp.contains && lastResp.contains(parentEx)) continue;
              len -= (ex.textContent || '').length;
            }
          }
          return Math.max(0, len);
        }
        const plannerResps = statusQuery(document, selectors.planner, true);
        for (let i = plannerResps.length - 1; i >= 0; i -= 1) {
          const n = plannerResps[i];
          if (n && !isOrbitalOwnedNode(n) && !isPluginOverlayNode(n)) {
            return (n.textContent || '').length;
          }
        }
        const quotables = statusQuery(document, '[data-quotable="true"]', true);
        for (let i = quotables.length - 1; i >= 0; i -= 1) {
          const n = quotables[i];
          if (
            n &&
            !isOrbitalOwnedNode(n) &&
            !isPluginOverlayNode(n) &&
            !matchClosest(n, '[data-testid="user-input-step"], [data-testid="user-message"]')
          ) {
            return (n.textContent || '').length;
          }
        }
      } catch (err) {
        stageOrbCatch('statusbar.lastReplyLen', err);
      }
      return 0;
    };

    const findExternalBusyNode = () => {
      try {
        if (typeof document.querySelectorAll === 'function') {
          const nodes = statusQuery(document, STOP_BUSY_SELECTOR, true);
          for (let i = 0; i < nodes.length; i += 1) {
            const n = nodes[i];
            if (!n || isOrbitalOwnedNode(n) || isPluginOverlayNode(n) || isInsideSidebarNav(n)) continue;
            if (n.disabled) continue;
            return n;
          }
        } else {
          const n = statusQuery(document, STOP_BUSY_SELECTOR);
          if (n && !isOrbitalOwnedNode(n) && !isPluginOverlayNode(n) && !isInsideSidebarNav(n) && !n.disabled) {
            return n;
          }
        }
      } catch (err) {
        stageOrbCatch('statusbar.findBusy', err);
      }
      return null;
    };

    const findExternalErrorNode = (pageKind = detectHostPageKind()) => {
      try {
        if (settingsOpen || pageKind === 'module') return null;
        const scope = statusQuery(document, selectors.conversation);
        if (!scope || typeof scope.querySelectorAll !== 'function') return null;
        const sel = '[role="alert"], [data-testid*="error"], [class*="text-destructive"]';
        const nodes = statusQuery(scope, sel, true);
        for (let i = 0; i < nodes.length; i += 1) {
          const n = nodes[i];
          if (!n || isOrbitalOwnedNode(n) || isPluginOverlayNode(n) || isInsideComposerBanner(n)) continue;
          if (matchClosest(n, 'button, [role="menuitem"], .pt-page, div[role="navigation"]')) continue;
          if (n.textContent && n.textContent.trim().length > 0) return n;
        }
      } catch (err) {
        stageOrbCatch('statusbar.findError', err);
      }
      return null;
    };

    let statusView, statusComposer;
    const collectStatusSignals = () => {
      statusView = statusQuery(document, selectors.conversation);
      if (!statusComposer?.isConnected) statusComposer = findComposer();
      const hostPageKind = detectHostPageKind({ hasComposer: !!statusComposer, hasMessages: !!statusView, hasConvView: !!statusView });
      currentHostPageKind = hostPageKind;
      const signals = {
        offline: false,
        blocked: false,
        running: false,
        streamingHint: false,
        thinking: true,
        lastReplyLen: 0,
        userStepCount: hostPageKind === 'module' ? 0 : countConversationTurns(),
        conversationKey: getLocationKey(),
      };
      if (isNavigatorOffline()) {
        signals.offline = true;
        return signals;
      }
      if (hostPageKind === 'module') {
        return signals;
      }
      try {
        const errNode = findExternalErrorNode(hostPageKind);
        if (errNode) {
          const errTxt = (errNode.textContent || '').trim();
          if (errTxt && (OFFLINE_ERROR_RX.test(errTxt) || consecutiveErrorCount >= 2)) {
            signals.offline = true;
            return signals;
          }
        }

        const blockedNode = statusQuery(document, BLOCKED_DIALOG_SELECTOR);
        if (
          blockedNode &&
          !isOrbitalOwnedNode(blockedNode) &&
          !isPluginOverlayNode(blockedNode) &&
          !isInsideComposerBanner(blockedNode)
        ) {
          signals.blocked = true;
          signals.blockedKind = coreClassifyBlockedKind({
            testId: blockedNode.getAttribute('data-testid') || '',
            role: blockedNode.getAttribute('role') || '',
            ariaLabel: blockedNode.getAttribute('aria-label') || '',
            text: String(blockedNode.textContent || '').slice(0, 240),
          });
          return signals;
        }

        const streamingNode = statusQuery(document,
          selectors.streaming,
        );
        if (streamingNode && !isOrbitalOwnedNode(streamingNode) && !isPluginOverlayNode(streamingNode)) {
          signals.streamingHint = true;
          signals.running = true;
          signals.lastReplyLen = measureLastReplyTextLength();
          return signals;
        }

        const busyNode = findExternalBusyNode();
        const shimmerScope = statusView || document;
        const activeShimmer =
          shimmerScope && typeof shimmerScope.querySelector === 'function'
            ? statusQuery(shimmerScope, selectors.shimmer)
            : null;
        const hasActiveShimmer = Boolean(
          activeShimmer && !isOrbitalOwnedNode(activeShimmer) && !isPluginOverlayNode(activeShimmer) && !isInsideSidebarNav(activeShimmer),
        );

        if (busyNode || hasActiveShimmer) {
          signals.running = true;
          signals.lastReplyLen = measureLastReplyTextLength();

          const reasoningNode =
            shimmerScope && typeof shimmerScope.querySelector === 'function'
              ? statusQuery(shimmerScope, THINKING_SELECTOR)
              : null;
          const hasReasoningNode = Boolean(
            reasoningNode && !isOrbitalOwnedNode(reasoningNode) && !isPluginOverlayNode(reasoningNode) && !isInsideSidebarNav(reasoningNode),
          );
          const isExplicitStopBtn = Boolean(
            busyNode &&
              busyNode.matches &&
              busyNode.matches(selectors.stop),
          );
          if (hasReasoningNode) {
            const lbl = `${reasoningNode.textContent || ''} ${reasoningNode.getAttribute('aria-label') || ''}`.trim();
            signals.thinking = isExplicitStopBtn || THINKING_LABEL_RX.test(lbl) || hasActiveShimmer;
          } else {
            signals.thinking = isExplicitStopBtn;
          }
        }
      } catch (err) {
        stageOrbCatch('statusbar.collectSignals', err);
      }
      return signals;
    };

    const resolveCurrentViewChrome = () => {
      const hostPageKind = detectHostPageKind();
      currentHostPageKind = hostPageKind;
      return coreResolveViewChrome({
        pageKind: hostPageKind,
        settingsOpen,
        historyLoading: historyLoadingActive,
        effectiveFullAccess,
        statusBarState,
        blockedKind: statusBarState === 'blocked' ? statusBlockedKind : 'none',
        realError: currentMood === 'error' && hostPageKind !== 'module' && !settingsOpen,
      });
    };

    const paintRightHeaderLabel = (chrome) => {
      setWaitDomAttr(skinActive && !effectiveFullAccess ? chrome.waitBorder : '');
      if (!frameOverlay) return;
      const rightLabel = frameOverlay.querySelector('.orb-frame-right .orb-frame-label');
      if (!rightLabel) return;
      const prefix = '/ orbital.core : ';
      const hasBadge = effectiveFullAccess;
      const label = hasBadge && chrome.headerSuffix === 'TURBO' ? '/ orbital.core' : `${prefix}${chrome.headerSuffix}`;
      startChromeDecode('header', rightLabel, label, Math.min(prefix.length, label.length));
      if (chrome.headerTone === 'alert') {
        if (rightLabel.getAttribute('data-orb-label-tone') !== 'alert') {
          rightLabel.setAttribute('data-orb-label-tone', 'alert');
        }
      } else if (rightLabel.hasAttribute('data-orb-label-tone')) {
        rightLabel.removeAttribute('data-orb-label-tone');
      }
    };

    const paintStatusBarFromContext = (now = Date.now(), turns) => {
      const chrome = resolveCurrentViewChrome();
      paintRightHeaderLabel(chrome);
      if (!statusBar) return;
      if (statusBar.getAttribute('data-sb-state') !== chrome.sbStateKey) {
        statusBar.setAttribute('data-sb-state', chrome.sbStateKey);
      }
      const sbCmd = statusBar.querySelector('.orb-sb-cmd');
      if (sbCmd) {
        const fallbackCmd =
          chrome.sbStateKey === 'settings'
            ? '/ orbit.settings'
            : chrome.sbStateKey === 'module'
              ? '/ module standby'
              : '/ await input';
        const nextCmd = String(STATUSBAR_STATES[chrome.sbStateKey] || STATUSBAR_STATES.idle || fallbackCmd);
        const cmdPrefixLen = nextCmd.startsWith('/ ') ? 2 : 0;
        startChromeDecode('sbCmd', sbCmd, nextCmd, cmdPrefixLen);
      }
      const sbStateText = statusBar.querySelector('.orb-sb-state-text');
      if (sbStateText) {
        const badge = STATUSBAR_BADGES[chrome.sbBadgeKey] || STATUSBAR_BADGES.idle || 'ONLINE';
        setText(sbStateText, String(badge));
      }

      const turnEl = statusBar.querySelector('.orb-sb-turn');
      const clockEl = statusBar.querySelector('.orb-sb-clock');
      const dateSpan = statusBar.querySelector('.orb-sb-date');
      const timeSpan = statusBar.querySelector('.orb-sb-time');
      const disp = coreResolveStatusTelemetryDisplay(statusCtx);
      const isLost = Boolean(disp.offline || chrome.sbStateKey === 'signal_lost');
      if (isLost) {
        if (turnEl) setText(turnEl, '--');
        if (dateSpan && timeSpan) {
          setText(dateSpan, '');
          setText(timeSpan, '--');
        } else if (clockEl) {
          setText(clockEl, '--');
        }
      } else {
        if (turnEl) {
          const nextTurnText = `TURN ${String(turns ?? countConversationTurns()).padStart(3, '0')}`;
          const prevTurnText = turnEl.textContent;
          setText(turnEl, nextTurnText);
          if (prevTurnText && prevTurnText !== nextTurnText && prevTurnText !== 'TURN 000' && turnEl.classList) {
            turnEl.classList.remove('orb-num-flip');
            turnEl.classList.add('orb-num-flip');
          }
        }
        const bj = coreFormatBeijingDateTime(now);
        if (dateSpan && timeSpan) {
          setText(dateSpan, bj.datePart);
          setText(timeSpan, bj.timePart);
        } else if (clockEl) {
          setText(clockEl, bj.full);
        }
      }
    };

    let pulsePhase = 'idle', pulseStep = 0;
    const updatePulse = () => {
      const phase = statusBarState === 'blocked' ? statusBlockedKind : statusBarState;
      const waiting = phase === 'choice' || phase === 'approval';
      if (phase !== pulsePhase && !(pulsePhase === 'done' && phase === 'idle' && pulseStep < 2)) {
        pulseStep = 0;
        pulsePhase = phase === 'idle' && !['idle', 'done'].includes(pulsePhase) ? 'done' : phase;
        syncHeartbeatLifecycle();
      }
      const t = pulseStep++;
      const on = !isReducedMotion() && (pulsePhase === 'done' ? t < 2 :
        phase === 'reasoning' ? t % 10 === 0 :
        phase === 'working' ? t % 14 === 0 :
        phase === 'streaming' ? t % 24 === 0 :
        waiting && (t % 20 === 0 || t % 20 === (phase === 'choice' ? 5 : 2)));
      for (const node of [statusBar, brandCard]) {
        if (node && node.hasAttribute('data-pulse') !== on) {
          if (on) node.setAttribute('data-pulse', pulsePhase);
          else node.removeAttribute('data-pulse');
        }
      }
    };

    const setStatusBarState = (state) => {
      if (state === statusBarState) return;
      statusBarState = state;
      if (skinActive) {
        const area = lastChatPaneRect || lastRightBoxRect;
        syncWorkspacePixelSky(Boolean(area) && !settingsOpen && !hasActiveBrowserHole(), area);
      }
    };

    const updateStatusBarTelemetry = (now = Date.now()) => {
      if (!mounted) return;
      const signals = collectStatusSignals();
      const res = conversation.observe(signals, now);
      const prevState = statusBarState, prevKind = statusBlockedKind;
      statusCtx = res.ctx;
      setStatusBarState(res.displayState);
      statusBlockedKind = res.blockedKind;
      if (!skinActive) return;
      if (statusBarState !== prevState || statusBlockedKind !== prevKind) updatePulse();
      paintStatusBarFromContext(now, signals.userStepCount);

      if (currentMood === 'error' && errorActiveSince > 0 && now - errorActiveSince > ERROR_FOLLOWUP_MS && !errorFollowupActive) {
        paintErrorPersona(now);
      }

      if (diagPanelOpen && diagPanel) {
        renderDiagPanel();
      }
    };

    const readComposerEditorText = () => {
      try {
        const ed =
          document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"]') ||
          document.querySelector('.surface-composer [contenteditable="true"]') ||
          document.querySelector('[data-testid="agent-input-box"] textarea') ||
          document.querySelector('.surface-composer textarea');
        if (!ed || isOrbitalOwnedNode(ed)) return '';
        const raw = typeof ed.value === 'string' && ed.tagName === 'TEXTAREA' ? ed.value : ed.textContent || '';
        return String(raw).trim();
      } catch (err) {
        stageOrbCatch('submit.readEditor', err);
        return '';
      }
    };

    const handleUserSubmit = (now = Date.now()) => {
      if (!mounted) return;
      const steps = countConversationTurns();
      const result = conversation.submit(now, steps);
      statusCtx = result.ctx;
      setStatusBarState(result.displayState);
      statusBlockedKind = result.blockedKind;
      if (!skinActive) return;
      updatePulse();
      paintStatusBarFromContext(now, steps);
    };

    const attachSubmitListeners = () => {
      if (!mounted) return;
      if (!submitKeydownHandler) {
        submitKeydownHandler = (event) => {
          try {
            if (!mounted || !event) return;
            if (event.key !== 'Enter') return;
            if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.keyCode === 229) {
              return;
            }
            const target = event.target;
            if (!target || isOrbitalOwnedNode(target)) return;
            const inEditor = Boolean(
              matchClosest(
                target,
                '[data-testid="agent-input-box"] [contenteditable="true"], .surface-composer [contenteditable="true"], [data-testid="agent-input-box"] textarea, .surface-composer textarea',
              ),
            );
            if (!inEditor) return;
            if (!readComposerEditorText()) return;
            handleUserSubmit(Date.now());
          } catch (err) {
            stageOrbCatch('submit.keydown', err);
          }
        };
        document.addEventListener('keydown', submitKeydownHandler, true);
      }
      if (!submitClickHandler) {
        submitClickHandler = (event) => {
          try {
            if (!mounted || !event || !event.target) return;
            if (isOrbitalOwnedNode(event.target)) return;
            const btn = matchClosest(event.target, SUBMIT_BTN_SELECTOR);
            if (!btn || btn.disabled) return;
            if (!matchClosest(btn, '[data-testid="agent-input-box"], .surface-composer')) return;
            if (!readComposerEditorText()) return;
            handleUserSubmit(Date.now());
          } catch (err) {
            stageOrbCatch('submit.click', err);
          }
        };
        document.addEventListener('click', submitClickHandler, true);
      }
    };

    const detachSubmitListeners = () => {
      if (submitKeydownHandler) {
        try { document.removeEventListener('keydown', submitKeydownHandler, true); } catch (err) { stageOrbCatch('submit.detachKeydown', err); }
        submitKeydownHandler = null;
      }
      if (submitClickHandler) {
        try { document.removeEventListener('click', submitClickHandler, true); } catch (err) { stageOrbCatch('submit.detachClick', err); }
        submitClickHandler = null;
      }
    };

    const refreshSeasonCopy = () => {
      terminalCanvasRenderer?.reset();
      stopWelcomeFrame();
      clearWelcomeGlitch();
      welcomePlaying = false;
      terminalFrame = lastAsciiSnapshot = undefined;
      if (heroStage && currentMood !== 'error') paintWelcome(welcomeIndex);
      updateWelcomeAndTerminal(Date.now());
    };

    const syncSeason = () => {
      if (!craft.needsSeasonSync()) return;
      craft.sync(skinActive, settingsView);
      refreshSeasonCopy();
    };

    const startClockTimer = () => {
      if (clockTimer || !mounted) return;
      updateStatusBarTelemetry(Date.now());
      clockTimer = window.setInterval(() => {
        try {
          if (!mounted) return;
          syncSeason();
          if (document.hidden && statusCtx.state === 'idle') return;
          updateStatusBarTelemetry(Date.now());
        } catch (err) {
          stageOrbCatch('clockTimer', err);
        }
      }, CLOCK_INTERVAL_MS);
    };

    const stopClockTimer = () => {
      clockTimer = clearTimer(clockTimer, true);
    };

    const startHeartbeatTimer = () => {
      if (heartbeatTimer || !mounted || !skinActive) return;
      heartbeatTimer = window.setInterval(tick, HEARTBEAT_MS);
    };

    const stopHeartbeatTimer = () => {
      heartbeatTimer = clearTimer(heartbeatTimer, true);
    };

    const syncHeartbeatLifecycle = () => {
      if (safeMode || !mounted || !skinActive) {
        stopHeartbeatTimer();
        return;
      }
      if (lastHeroVisible || historyLoadingActive || ['reasoning','streaming','working','approval','choice','done'].includes(pulsePhase)) {
        startHeartbeatTimer();
      } else {
        stopHeartbeatTimer();
        stopWelcomeFrame();
        stopTransitionRaf();
      }
    };

    const syncChromeMood = () => {
      const s = getSettings();

      if (sidebarEntry) {
        const openFlag = settingsOpen ? '1' : '0';
        if (sidebarEntry.getAttribute('data-active') !== openFlag) {
          sidebarEntry.setAttribute('data-active', openFlag);
        }
        sidebarEntry.setAttribute('aria-expanded', settingsOpen ? 'true' : 'false');
      }

      if (statusBar) {
        const effectiveBarMood = currentHostPageKind === 'module' || settingsOpen ? 'default' : currentMood;
        if (statusBar.getAttribute('data-mood') !== effectiveBarMood) {
          statusBar.setAttribute('data-mood', effectiveBarMood);
        }
        applyHiddenDiff('statusBar', statusBar, s.showStatusBar === false);

        updateStatusBarTelemetry(Date.now());

        const sbPerm = statusBar.querySelector('.orb-sb-perm');
        if (sbPerm) {
          const permTag = effectiveFullAccess ? (accessMode === 'full' ? 'LOCK · TURBO' : 'TURBO') : 'STD';
          setText(sbPerm, permTag);
          const tip = lastNativePermission.detected
            ? `${STATUSBAR_COPY.permAutoPrefix || 'Native permission: '}${lastNativePermission.label}${STATUSBAR_COPY.permAutoSuffix || ''}`
            : `${STATUSBAR_COPY.permManualPrefix || 'Access policy: '}${accessMode}`;
          if (sbPerm.title !== tip) sbPerm.title = tip;
        }
        const sbSettings = statusBar.querySelector('[data-sb-btn="settings"]');
        if (sbSettings) {
          const openFlag = settingsOpen ? '1' : '0';
          if (sbSettings.getAttribute('data-active') !== openFlag) {
            sbSettings.setAttribute('data-active', openFlag);
          }
          sbSettings.title = String(STATUSBAR_COPY.settingsButtonTitle || 'Open Hakimi Orbit Settings');
        }
      } else {
        paintRightHeaderLabel(resolveCurrentViewChrome());
      }

      if (settingsFab) {
        // Sidebar already hosts the first-class Hakimi Universe entry; keep bottom-left FAB permanently hidden
        applyHiddenDiff('settingsFab', settingsFab, true);
      }

      syncSettingsViewUi();
    };

    const syncVisuals = () => {
      syncChromeMood();
      if (!lastHeroVisible) {
        // Wave 20 P0 #4: Loaded conversation -> lock top-left avatar quietly to default expression
        syncBrandAvatar('default');
        return;
      }
      if (heroStage && heroStage.getAttribute('data-hero-mode') !== 'terminal') {
        const entry = welcomeEntry || activeScriptPool[welcomeOrder[welcomeIndex] || 0] || HERO_SCRIPTS[0];
        const token = entry && entry[7];
        const isGuest = typeof token === 'string' && token.startsWith('guest:');
        const desiredMood = isGuest ? 'default' : (moodMode === 'auto' ? (token || currentMood) : currentMood);
        const avatarMood = isGuest ? 'cheerful' : desiredMood;
        const resolvedHero = syncHeroPortrait(isGuest ? token : desiredMood, entry);
        const avatarKey = resolvedHero && resolvedHero.assetKey ? resolvedHero.assetKey : avatarMood;
        lastHeroDisplayMood = avatarKey;
        syncBrandAvatar(avatarKey, avatarMood);
        if (heroStage.getAttribute('data-mood') !== desiredMood) {
          heroStage.setAttribute('data-mood', desiredMood);
        }
      } else {
        syncBrandAvatar('default');
      }
    };

    const scheduleLayout = (includeSidebarAnchor = false) => {
      markLayoutDirty(includeSidebarAnchor);
      if (!mounted || layoutRaf || document.hidden) return;
      if (typeof window.requestAnimationFrame === 'function') {
        layoutRaf = window.requestAnimationFrame(() => {
          layoutRaf = 0;
          if (mounted && layoutDirty) layoutAll();
        });
      } else {
        layoutAll();
      }
    };

    const bindComposerPermissionObserver = (composer) => {
      if (typeof MutationObserver !== 'function') return;
      if (composer === permObservedComposer) return;
      if (composerPermObs) {
        try { composerPermObs.disconnect(); } catch (err) { stageOrbCatch('composerPermObs.disconnect', err); }
        composerPermObs = null;
      }
      permObservedComposer = composer || null;
      if (!composer) return;
      composerPermObs = new MutationObserver((records) => {
        try {
          if (records?.length && records.every(({ target }) =>
            matchClosest(target.nodeType === 1 ? target : target.parentElement, '[contenteditable="true"], textarea'))) return;
          const nextFull = resolveEffectiveFullAccess();
          if (nextFull !== effectiveFullAccess) {
            markLayoutDirty(false);
            layoutAll();
            syncChromeMood();
          } else if (settingsOpen) {
            syncSettingsViewUi();
          }
        } catch (err) {
          stageOrbCatch('composerPermObs.callback', err);
        }
      });
      composerPermObs.observe(composer, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['aria-label', 'title', 'data-state', 'data-permission-mode', 'data-access-mode'],
      });
    };

    // Wave 21 P0 #4: Dynamically find the bottom-most visible top-nav item above Projects section header
    // (automatically accommodates automations, plugins, Powertools, detailed-context, and any future async plugin nav items)
    const findSidebarEntryAnchor = (sidebar) => {
      if (!sidebar || typeof sidebar.querySelectorAll !== 'function') {
        return { anchor: null, sectionHeader: null, topNavContainer: null };
      }

      let sectionHeader = sidebar.querySelector('[class*="group/section-header"]');
      if (!sectionHeader) {
        const headers = sidebar.querySelectorAll('h2, div, span');
        for (let i = 0; i < headers.length; i += 1) {
          const h = headers[i];
          if (!h || isOrbitalOwnedNode(h)) continue;
          const t = (h.textContent || '').trim();
          if (SECTION_HEADER_RX.test(t)) {
            sectionHeader = h;
            break;
          }
        }
      }
      const newConvBtn = sidebar.querySelector('[data-testid="new-conversation-button"]');
      const seed = newConvBtn || sidebar.querySelector('[data-testid="automations-button"], [data-testid="plugins-button"]');
      const sidebarChild = (node) => {
        while (node && node.parentNode !== sidebar) node = node.parentNode;
        return node;
      };
      const footerSelector = 'footer, [role="contentinfo"], [data-testid="agy-account-switcher-trigger"], [data-testid="settings-button"]';
      const excluded = footerSelector + ', [data-testid="conversation-list-sidebar"]';
      const container = sidebarChild(seed);
      const topNavContainer = container && container !== seed &&
        !(sectionHeader && container.contains(sectionHeader)) &&
        !container.matches(excluded) && !container.querySelector(excluded)
        ? container : null;

      // Both structural boundaries can arrive after the initial layout.
      if (
        !sidebarAnchorDirty && cachedAnchorSidebar === sidebar &&
        cachedAnchorResult.sectionHeader === sectionHeader &&
        cachedAnchorResult.topNavContainer === topNavContainer &&
        cachedAnchorResult.anchor && (topNavContainer || sidebar).contains(cachedAnchorResult.anchor)
      ) {
        return cachedAnchorResult;
      }

      const headerRect = topNavContainer ? null : readRect(sectionHeader);
      const newConvRect = readRect(newConvBtn);
      let lastTopNavBtn = null;
      let lastTopNavBottom = -1;

      const seenCandidates = new Set();
      const considerCandidate = (el) => {
        if (!el || seenCandidates.has(el) || isOrbitalOwnedNode(el)) return;
        seenCandidates.add(el);
        if (matchClosest(el, '[hidden]') || el.checkVisibility?.({ visibilityProperty: true }) === false) return;
        if (!topNavContainer) {
          const block = sidebarChild(el);
          if (matchClosest(el, footerSelector) || (block && block !== container && block.querySelector(footerSelector))) return;
        }
        if (matchClosest(el, '[data-testid="conversation-row-sidebar"]')) return;
        if (matchClosest(el, '[data-testid="conversation-list-sidebar"]')) return;
        if (sectionHeader && (el === sectionHeader || (el.contains && el.contains(sectionHeader)))) return;
        const r = readRect(el);
        if (!r || r.width < 60 || r.height < 18 || r.height > 56) return;
        // Skip Row-2 top icon bar above new-conversation button
        if (newConvRect && newConvRect.height > 0 && r.top < newConvRect.top - 2) return;
        // Skip anything positioned at or below the first section header (projects / conversations)
        if (headerRect && headerRect.top > 0 && r.top >= headerRect.top - 2) return;
        if (r.bottom > lastTopNavBottom) {
          lastTopNavBottom = r.bottom;
          lastTopNavBtn = el;
        }
      };

      const items = (topNavContainer || sidebar).querySelectorAll('a, button, [role="button"], [tabindex="0"]');
      for (let i = 0; i < items.length; i += 1) {
        considerCandidate(items[i]);
      }
      // Also scan direct visible row children inside topNavContainer in case a plugin injects a non-button nav row
      if (topNavContainer && topNavContainer.children) {
        for (let i = 0; i < topNavContainer.children.length; i += 1) {
          const child = topNavContainer.children[i];
          if (!child || child.nodeType !== 1 || isOrbitalOwnedNode(child)) continue;
          const innerInteractive =
            typeof child.querySelector === 'function'
              ? child.querySelector('a, button, [role="button"], [tabindex="0"]')
              : null;
          considerCandidate(innerInteractive || child);
        }
      }

      cachedAnchorSidebar = sidebar;
      cachedAnchorResult = {
        anchor: lastTopNavBtn,
        sectionHeader: sectionHeader || null,
        topNavContainer: topNavContainer || null,
      };
      sidebarAnchorDirty = false;
      return cachedAnchorResult;
    };

    const connectedNode = node => node && node.isConnected !== false ? node : null;
    const replaceObserved = (prev, next, observer) => {
      const target = connectedNode(next);
      if (prev === target) return prev;
      try {
        if (prev) observer?.unobserve(prev);
        if (target) observer?.observe(target);
        return target;
      } catch (err) {
        stageOrbCatch('resizeObs.replace', err);
        return null;
      }
    };

    const bindTopNavObserver = (container) => {
      container = container === document.body || container === document.documentElement ? null : connectedNode(container);
      if (container === observedTopNavContainer) return;
      if (topNavObs) {
        try { topNavObs.disconnect(); } catch (err) { stageOrbCatch('topNavObs.disconnect', err); }
        topNavObs = null;
      }
      observedTopNavContainer = replaceObserved(observedTopNavContainer, container, resizeObs);
      if (!container || typeof MutationObserver !== 'function') return;
      topNavObs = new MutationObserver((records) => {
        try {
          const list = Array.isArray(records) ? records : [];
          for (let i = 0; i < list.length; i += 1) {
            const rec = list[i];
            if (isOrbitalOwnedNode(rec?.target)) continue;
            // ResizeObserver handles descendant class/style changes that affect geometry.
            if (resizeObs && rec.target !== container && rec.type === 'attributes' &&
                ['class', 'style', 'data-state'].includes(rec.attributeName)) continue;
            if (resizeObs && rec.type === 'childList' && rec.target !== container &&
                cachedAnchorResult.anchor?.isConnected && !sidebarAnchorDirty) continue;
            sidebarAnchorDirty = true;
            layoutDirty = true;
            scheduleLayout(true);
            break;
          }
        } catch (err) {
          stageOrbCatch('topNavObs.callback', err);
        }
      });
      topNavObs.observe(container, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['hidden', 'style', 'class', 'aria-expanded', 'data-state'],
      });
    };

    // Wave 14 P0 #1: Strict sidebar visibility predicate (handles aria-expanded="false", width:0, translateX(-100%), offscreen left/right, display/visibility/opacity, clipping ancestor)
    const isSidebarVisible = (sidebar, sRect) => {
      if (!sidebar || !sRect) return false;
      if (getSidebarToggleExpandedState() === 'false') {
        return false;
      }
      if (
        sRect.width < MIN_SIDEBAR_WIDTH ||
        sRect.height < MIN_SIDEBAR_HEIGHT ||
        sRect.right < MIN_SIDEBAR_RIGHT ||
        sRect.left < MIN_SIDEBAR_LEFT
      ) {
        return false;
      }
      try {
        if (
          sidebar.getAttribute('data-sidebar-collapsed') === 'true' ||
          matchClosest(sidebar, '[data-sidebar-collapsed="true"]')
        ) {
          return false;
        }
      } catch (err) {
        stageOrbCatch('isSidebarVisible.attr', err);
      }
      if (typeof window.getComputedStyle === 'function') {
        try {
          const cs = window.getComputedStyle(sidebar);
          if (cs) {
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
            if (cs.opacity !== '' && !Number.isNaN(Number(cs.opacity)) && Number(cs.opacity) <= 0) {
              return false;
            }
          }
          // Walk up to 4 ancestors to catch split-pane collapse containers (e.g. overflow:hidden width:0)
          let cur = sidebar.parentNode;
          for (let depth = 0; depth < 4 && cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement; depth += 1) {
            const acs = window.getComputedStyle(cur);
            if (acs) {
              if (acs.display === 'none' || acs.visibility === 'hidden') return false;
              if (acs.opacity !== '' && !Number.isNaN(Number(acs.opacity)) && Number(acs.opacity) <= 0) {
                return false;
              }
              const clips =
                acs.display !== 'contents' &&
                (acs.overflow === 'hidden' || acs.overflowX === 'hidden' || acs.overflow === 'clip' || acs.overflowX === 'clip');
              if (clips) {
                const ar = readRect(cur);
                if (ar && (ar.width < MIN_SIDEBAR_RIGHT || ar.right < MIN_SIDEBAR_RIGHT)) {
                  return false;
                }
              }
            }
            cur = cur.parentNode;
          }
        } catch (err) {
          stageOrbCatch('isSidebarVisible.computedStyle', err);
        }
      }
      return true;
    };

    const findSidebarSplitPane = (sidebar) => {
      if (!sidebar) return null;
      let cur = sidebar.parentNode;
      for (let depth = 0; depth < 5 && cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement; depth += 1) {
        const parent = cur.parentNode;
        if (parent && parent.nodeType === 1 && parent.getAttribute && parent.getAttribute('data-testid') === 'sidebar-split') {
          return cur;
        }
        cur = parent;
      }
      return null;
    };

    const getSidebarToggleExpandedState = () => {
      try {
        const btn = document.querySelector('[data-testid="sidebar-toggle"]');
        return btn ? (btn.getAttribute('aria-expanded') || '') : '';
      } catch (err) {
        stageOrbCatch('layout.sidebarToggleState', err);
        return '';
      }
    };

    // Wave 14 P0 #2: Probe the true highest edge of Composer + its top context toolbar (`本机 / Gemini / Local Checkout`)
    const measureComposerTopEdge = (composer, rightBoxMetrics, heroTop) => {
      let topEdge = Infinity;
      const cRect = readRect(composer);
      const considerRect = (r) => {
        if (!r || r.width <= 0 || r.height <= 0) return;
        if (r.top <= heroTop + HERO_COMPOSER_CLEARANCE) return;
        if (rightBoxMetrics && r.right <= rightBoxMetrics.left) return;
        if (r.top < topEdge) topEdge = r.top;
      };

      considerRect(cRect);

      const inputBox =
        (composer ? matchClosest(composer, '[data-testid="agent-input-box"]') : null) ||
        document.querySelector('[data-testid="agent-input-box"]');
      const surfaceComposer =
        (composer ? matchClosest(composer, '.surface-composer') : null) ||
        document.querySelector('.surface-composer');

      considerRect(readRect(inputBox));
      considerRect(readRect(surfaceComposer));

      const ctxSelector =
        '[data-testid="input-box-bottom-toolbar"], [data-testid="location-selector-trigger"], [data-testid="project-selector-trigger"], [data-testid="workspace-selector-trigger"], [data-testid="branch-selector-trigger"], [data-testid="checkout-selector-trigger"]';
      const maxAnchorBottom = cRect && cRect.bottom > 0 ? cRect.bottom + 8 : (rightBoxMetrics ? rightBoxMetrics.bottom : Infinity);

      const scanScope = inputBox || surfaceComposer || document;
      if (scanScope && typeof scanScope.querySelectorAll === 'function') {
        const ctxNodes = scanScope.querySelectorAll(ctxSelector);
        for (let i = 0; i < ctxNodes.length; i += 1) {
          const n = ctxNodes[i];
          if (!n || isOrbitalOwnedNode(n)) continue;
          const nr = readRect(n);
          if (!nr || nr.width <= 0 || nr.height <= 0) continue;
          if (rightBoxMetrics && nr.left < rightBoxMetrics.left - 8) continue;
          if (nr.top > maxAnchorBottom) continue;
          considerRect(nr);
          const parent = n.parentNode;
          if (parent && parent.nodeType === 1 && parent !== document.body) {
            const pr = readRect(parent);
            if (pr && pr.height > 0 && pr.height <= 80 && pr.top <= nr.top && pr.bottom <= maxAnchorBottom) {
              considerRect(pr);
            }
          }
        }
      }

      // Check immediate preceding sibling toolbar above composer/inputBox (handles sibling-mounted top context rows)
      const isNonToolbarSibling = (el) => {
        if (!el || el.nodeType !== 1 || isOrbitalOwnedNode(el)) return true;
        try {
          if (typeof el.matches === 'function' && el.matches('[data-testid="autoscroll-viewport"], [data-testid="agent-response"], [data-testid="user-input-step"], [data-testid="home-greeting"], .markdown-body, [data-quotable="true"], [role="navigation"]')) {
            return true;
          }
          if (typeof el.querySelector === 'function' && el.querySelector('[data-testid="autoscroll-viewport"], [data-testid="agent-response"], [data-testid="user-input-step"], [data-testid="home-greeting"], .markdown-body, [data-quotable="true"], [role="navigation"]')) {
            return true;
          }
        } catch (err) {
          stageOrbCatch('layout.isNonToolbarSibling', err);
          return true;
        }
        return false;
      };

      const getPrevEl = (el) => {
        if (!el) return null;
        if (el.previousElementSibling) return el.previousElementSibling;
        const p = el.parentNode;
        if (!p || !p.children) return null;
        const idx = Array.prototype.indexOf.call(p.children, el);
        return idx > 0 ? p.children[idx - 1] : null;
      };

      const baseNodes = [surfaceComposer, composer, inputBox];
      const seenSibs = new Set();
      for (let i = 0; i < baseNodes.length; i += 1) {
        let cur = baseNodes[i];
        for (let depth = 0; depth < 2 && cur && cur.nodeType === 1 && cur !== document.body; depth += 1) {
          const prev = getPrevEl(cur);
          if (prev && !seenSibs.has(prev) && !isNonToolbarSibling(prev)) {
            seenSibs.add(prev);
            const pr = readRect(prev);
            if (
              pr &&
              pr.width > 40 &&
              pr.height > 0 &&
              pr.height <= 80 &&
              topEdge < Infinity &&
              pr.bottom >= topEdge - 24 &&
              pr.bottom <= topEdge + 12
            ) {
              considerRect(pr);
            }
          }
          cur = cur.parentNode;
        }
      }

      // Wave 19.1 P0 #1: Pure-geometry Composer-column preceding banner scan (quota cards, alerts, queue bars <= 240px, chained stacking)
      const detectedBanners = [];
      const seenBannerNodes = new Set();
      const composerRefRect = readRect(surfaceComposer) || cRect || readRect(inputBox);
      for (let i = 0; i < baseNodes.length; i += 1) {
        let cur = baseNodes[i];
        for (let depth = 0; depth < COMPOSER_BANNER_MAX_DEPTH && cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement; depth += 1) {
          if (
            typeof cur.matches === 'function' &&
            cur.matches('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"]')
          ) {
            break;
          }
          let sib = getPrevEl(cur);
          let sibSteps = 0;
          while (sib && sibSteps < 6) {
            sibSteps += 1;
            const prevSib = getPrevEl(sib);
            if (seenBannerNodes.has(sib) || isOrbitalOwnedNode(sib) || isPluginOverlayNode(sib)) {
              sib = prevSib;
              continue;
            }
            if (isNonToolbarSibling(sib)) {
              break;
            }
            const sr = readRect(sib);
            if (!isElementVisiblyRendered(sib, sr)) {
              // Skip empty/hidden placeholders (e.g. empty #agy-cq-bar or hidden-if-empty) and keep scanning upward
              sib = prevSib;
              continue;
            }
            let horizOk = sr.width > 40;
            if (horizOk && composerRefRect && composerRefRect.width > 0) {
              const overlapW = Math.min(sr.right, composerRefRect.right) - Math.max(sr.left, composerRefRect.left);
              horizOk = overlapW >= composerRefRect.width * 0.5;
            }
            if (!horizOk) break;
            if (sr.height > COMPOSER_BANNER_MAX_HEIGHT) break;
            if (topEdge < Infinity && sr.bottom >= topEdge - 24 && sr.bottom <= topEdge + 12) {
              seenBannerNodes.add(sib);
              detectedBanners.push(sib);
              considerRect(sr);
              sib = prevSib;
              continue;
            }
            break;
          }
          cur = cur.parentNode;
        }
      }
      lastComposerBannerNodes = detectedBanners;

      return topEdge < Infinity ? topEdge : null;
    };

    const resolveSidebarSpacerTarget = (sidebar, anchor, sectionHeader, topNavContainer) => {
      // Reserve the divider before the virtualized section header hydrates.
      const nextSib = topNavContainer?.nextElementSibling;
      const listSelector = '[data-testid="conversation-list-sidebar"]';
      if (nextSib && !nextSib.contains(anchor) && !nextSib.matches(listSelector) && !nextSib.querySelector(listSelector)) {
        const rect = readRect(nextSib);
        if (rect && rect.height >= 0 && rect.height <= 6) return { target: nextSib, mode: 'divider' };
      }
      if (!sectionHeader) return { target: null, mode: 'none' };
      if (!sidebar || !anchor) return { target: sectionHeader, mode: 'header' };
      // Wave 15 P0: NEVER attach margin-top spacer inside TanStack Virtualizer ([data-testid="conversation-list-sidebar"] / [data-index]).
      // Always space the outer direct-child divider or scroll container so Projects header, Gemini folder & conversation rows preserve exact virtualized flow.
      let sectionChild = sectionHeader;
      while (sectionChild && sectionChild.parentNode && sectionChild.parentNode !== sidebar) {
        sectionChild = sectionChild.parentNode;
      }
      if (sectionChild && sectionChild.parentNode === sidebar && sectionChild !== sectionHeader) {
        const prev = sectionChild.previousElementSibling || null;
        if (prev && prev !== anchor && (!prev.contains || !prev.contains(anchor))) {
          const pr = readRect(prev);
          if (pr && pr.height >= 0 && pr.height <= 6) {
            return { target: prev, mode: 'divider' };
          }
        }
        if (sectionChild !== anchor && (!sectionChild.contains || !sectionChild.contains(anchor))) {
          return { target: sectionChild, mode: 'container' };
        }
      }
      return { target: sectionHeader, mode: 'header' };
    };

    const syncSidebarEntry = (sidebar, leftBoxMetrics, holeHidden = false) => {
      if (!sidebarEntry || !sidebar || !leftBoxMetrics || holeHidden) {
        cachedAnchorSidebar = syncedSidebarMetricsAnchor = null;
        cachedAnchorResult = { anchor: null, sectionHeader: null, topNavContainer: null };
        syncedSidebarMetricsKey = '';
        bindTopNavObserver(null);
        observedSidebarEntryAnchor = replaceObserved(observedSidebarEntryAnchor, null, resizeObs);
      }
      if (!sidebarEntry) {
        lastSidebarEntryMounted = false;
        clearSidebarEntrySpacer();
        return;
      }
      if (safeMode && !holeHidden && (!sidebar || !leftBoxMetrics)) {
        clearSidebarEntrySpacer();
        applyHiddenDiff('sidebarEntry', sidebarEntry, false);
        applyRectDiff('sidebarEntry', sidebarEntry, {
          left: 8, top: Math.max(48, window.innerHeight - 80), width: 180, height: 34,
        });
        lastSidebarEntryMounted = Boolean(sidebarEntry.isConnected);
        return;
      }
      if (holeHidden || !sidebar || !leftBoxMetrics) {
        applyHiddenDiff('sidebarEntry', sidebarEntry, true);
        lastSidebarEntryMounted = false;
        clearSidebarEntrySpacer();
        return;
      }

      const { anchor, sectionHeader, topNavContainer } = findSidebarEntryAnchor(sidebar);
      bindTopNavObserver(topNavContainer);
      observedSidebarEntryAnchor = replaceObserved(observedSidebarEntryAnchor, anchor, resizeObs);

      const aRect = readRect(anchor);
      if (!aRect || aRect.width < 60 || aRect.height <= 0 || aRect.right < MIN_SIDEBAR_RIGHT || aRect.left < MIN_SIDEBAR_LEFT) {
        applyHiddenDiff('sidebarEntry', sidebarEntry, true);
        lastSidebarEntryMounted = false;
        clearSidebarEntrySpacer();
        return;
      }

      // Wave 20 + Wave 21 + Wave 22 P0 #4/#5: Mirror native top-nav (automations / plugins) geometry, typography, radius & color in BOTH ONLINE and STANDBY
      const autoNavBtn =
        sidebar && typeof sidebar.querySelector === 'function'
          ? sidebar.querySelector('[data-testid="automations-button"]')
          : null;
      const pluginsNavBtn =
        sidebar && typeof sidebar.querySelector === 'function'
          ? sidebar.querySelector('[data-testid="plugins-button"]')
          : null;
      const nativeNavBaseline = autoNavBtn || pluginsNavBtn;
      const metricsRef = nativeNavBaseline || anchor;
      const hostThemeNow = document.documentElement ? (document.documentElement.getAttribute('data-agy-theme') || '') : '';
      const metricsKey = `${skinActive ? 1 : 0}|${hostThemeNow}`;
      if (
        metricsRef &&
        (metricsRef !== syncedSidebarMetricsAnchor || metricsKey !== syncedSidebarMetricsKey) &&
        typeof window.getComputedStyle === 'function'
      ) {
        syncedSidebarMetricsAnchor = metricsRef;
        syncedSidebarMetricsKey = metricsKey;
        try {
          const cs = window.getComputedStyle(metricsRef);
          if (cs) {
            if (cs.paddingLeft && cs.paddingLeft !== '0px') {
              applyCssVarDiff('sePadLeft', sidebarEntry, '--orb-se-pad-left', cs.paddingLeft);
            }
            if (cs.paddingRight && cs.paddingRight !== '0px') {
              applyCssVarDiff('sePadRight', sidebarEntry, '--orb-se-pad-right', cs.paddingRight);
            }
            if (cs.columnGap && cs.columnGap !== 'normal' && cs.columnGap !== '0px') {
              applyCssVarDiff('seGap', sidebarEntry, '--orb-se-gap', cs.columnGap);
            } else if (cs.gap && cs.gap !== 'normal' && cs.gap !== '0px') {
              applyCssVarDiff('seGap', sidebarEntry, '--orb-se-gap', cs.gap);
            }
            if (cs.fontSize && cs.fontSize !== '0px') {
              applyCssVarDiff('seFontSize', sidebarEntry, '--orb-se-font-size', cs.fontSize);
            }
            if (cs.lineHeight && cs.lineHeight !== 'normal' && cs.lineHeight !== '0px') {
              applyCssVarDiff('seLineHeight', sidebarEntry, '--orb-se-line-height', cs.lineHeight);
            }
            if (cs.fontFamily) {
              applyCssVarDiff('seFontFamily', sidebarEntry, '--orb-se-font-family', cs.fontFamily);
            }
            if (cs.fontWeight) {
              applyCssVarDiff('seFontWeight', sidebarEntry, '--orb-se-font-weight', cs.fontWeight);
            }
            if (cs.borderRadius) {
              applyCssVarDiff('seRadius', sidebarEntry, '--orb-se-radius', cs.borderRadius);
            }
            if (sidebarEntry && sidebarEntry.style.getPropertyValue('--orb-se-color')) {
              sidebarEntry.style.removeProperty('--orb-se-color');
            }
          }
        } catch (err) {
          stageOrbCatch('syncSidebarEntry.computedStyle', err);
        }
      }

      const autoNavRect = autoNavBtn ? readRect(autoNavBtn) : null;
      const pluginsNavRect = pluginsNavBtn ? readRect(pluginsNavBtn) : null;
      // Measure real native inter-item vertical gap (e.g. 4px between Automations & Plugins); preserve 6px fallback for minimal mock DOMs
      let nativeItemGap = 6;
      if (autoNavRect && pluginsNavRect && pluginsNavRect.top >= autoNavRect.bottom) {
        const measuredGap = Math.round(pluginsNavRect.top - autoNavRect.bottom);
        if (measuredGap >= 2 && measuredGap <= 8) nativeItemGap = measuredGap;
      }

      const baselineRect =
        nativeNavBaseline === autoNavBtn
          ? autoNavRect
          : nativeNavBaseline === pluginsNavBtn
            ? pluginsNavRect
            : null;
      const horizRect =
        baselineRect && baselineRect.width >= 60 && baselineRect.left >= MIN_SIDEBAR_LEFT
          ? baselineRect
          : aRect;

      const entryH = Math.max(28, Math.min(38, Math.round(aRect.height) || SIDEBAR_ENTRY_HEIGHT));
      applyCssVarDiff('seHeight', sidebarEntry, '--orb-se-height', `${entryH}px`);

      // Wave 23 P0 #3: Tight dual-mode divider spacer (divider.top - entry.bottom = 4-6px) and
      // adaptive post-divider compensation so real "Projects" text sits 8-12px below divider (12-18px below Hakimi Orbit)
      const spacerInfo = resolveSidebarSpacerTarget(sidebar, anchor, sectionHeader, topNavContainer);
      const spacerTarget = spacerInfo.target;
      if (spacerTarget) {
        if (spacedSectionHeader && spacedSectionHeader !== spacerTarget) {
          try { spacedSectionHeader.removeAttribute('data-orb-entry-spacer'); } catch (err) { stageOrbCatch('spacer.removeAttr', err); }
        }
        if (spacerTarget.getAttribute('data-orb-entry-spacer') !== '1') {
          spacerTarget.setAttribute('data-orb-entry-spacer', '1');
        }
        spacedSectionHeader = spacerTarget;
        const desiredGap =
          spacerInfo.mode === 'divider'
            ? Math.max(36, entryH + nativeItemGap + 5)
            : spacerInfo.mode === 'container'
              ? Math.max(40, entryH + nativeItemGap + 8)
              : Math.max(SIDEBAR_ENTRY_GAP, entryH + nativeItemGap + 16);
        setSidebarEntryGap(desiredGap);

        if (spacerInfo.mode === 'divider') {
          let padTop = 2;
          let pullPx = 0;
          let subPullPx = 0;
          const firstSectionHeader =
            (sidebar && typeof sidebar.querySelector === 'function'
              ? sidebar.querySelector('[class*="group/section-header"]')
              : null) || sectionHeader;
          if (firstSectionHeader && typeof window.getComputedStyle === 'function') {
            try {
              const hcs = window.getComputedStyle(firstSectionHeader);
              if (hcs && (hcs.marginTop || hcs.paddingTop)) {
                const hdrMt = parseFloat(hcs.marginTop) || 0;
                const hdrPt = parseFloat(hcs.paddingTop) || 0;
                const hdrBt = parseFloat(hcs.borderTopWidth) || 0;
                const rawAbove = hdrMt + hdrPt + hdrBt;
                if (rawAbove > 9.5) {
                  padTop = 0;
                  pullPx = -Math.min(18, Math.round(rawAbove - 9.5));
                  // Shift outer Projects + following virtualizer rows uniformly to absorb both the 14px host spacer and extra user-origin header top air (never shrinking inner section-header height)
                  subPullPx = -(14 + Math.min(12, Math.round(rawAbove - 6.5)));
                } else {
                  padTop = Math.max(0, Math.min(8, Math.round(9.5 - rawAbove)));
                  pullPx = 0;
                  subPullPx = -14;
                }
              }
            } catch (err) {
              stageOrbCatch('syncSidebarEntry.projectsSpacing', err);
            }
          }
          setProjectsSpacing(padTop, pullPx, subPullPx);
        } else {
          setProjectsSpacing(null, null, null);
        }
      } else {
        clearSidebarEntrySpacer();
      }

      // Align 1:1 horizontally with native top-nav axis & vertically (+nativeItemGap) below the bottom-most visible top-nav item
      const eLeft = Math.max(leftBoxMetrics.left + 2, Math.round(horizRect.left));
      const eRight = Math.min(leftBoxMetrics.left + leftBoxMetrics.width - 2, Math.round(horizRect.right));
      const eW = Math.max(100, eRight - eLeft);
      const eTop = Math.round(aRect.bottom + nativeItemGap);
      const eBottom = eTop + entryH;
      const minTop = skinActive ? leftBoxMetrics.top + BRAND_CARD_HEIGHT + 16 : leftBoxMetrics.top + 8;
      let maxBottom = leftBoxMetrics.bottom - 6;

      // Never overlap sidebar bottom settings footer (only treat nodes anchored in bottom 96px of sidebar as footer)
      const lastChild = sidebar.lastElementChild || (sidebar.children && sidebar.children[sidebar.children.length - 1]) || null;
      if (
        lastChild &&
        lastChild !== anchor &&
        (!lastChild.contains || !lastChild.contains(anchor)) &&
        !matchClosest(lastChild, '[data-testid="conversation-row-sidebar"]')
      ) {
        const fr = readRect(lastChild);
        if (fr && fr.height > 0 && fr.height <= 80 && fr.top >= leftBoxMetrics.bottom - 96 && fr.top > minTop && fr.top < maxBottom) {
          maxBottom = Math.min(maxBottom, Math.floor(fr.top) - 4);
        }
      }

      // Clip/hide cleanly if anchor scrolls out of any scrollable sidebar container
      let clippedByScroll = false;
      if (typeof window.getComputedStyle === 'function') {
        let cur = anchor.parentNode;
        while (cur && cur.nodeType === 1 && cur !== sidebar && cur !== document.body) {
          try {
            const cs = window.getComputedStyle(cur);
            if (cs && /(auto|scroll|hidden|clip)/.test(cs.overflowY || cs.overflow || '')) {
              const cr = readRect(cur);
              if (cr && cr.height > 0 && (aRect.top < cr.top - 2 || aRect.bottom > cr.bottom + 2 || eTop < cr.top - 2 || eBottom > cr.bottom + 2)) {
                clippedByScroll = true;
                break;
              }
            }
          } catch (err) {
            stageOrbCatch('syncSidebarEntry.scrollClip', err);
          }
          cur = cur.parentNode;
        }
      }

      if (clippedByScroll || aRect.bottom <= minTop || eTop < minTop || eBottom > maxBottom) {
        applyHiddenDiff('sidebarEntry', sidebarEntry, true);
        lastSidebarEntryMounted = false;
        return;
      }

      applyHiddenDiff('sidebarEntry', sidebarEntry, false);
      applyRectDiff('sidebarEntry', sidebarEntry, {
        left: eLeft,
        top: eTop,
        width: eW,
        height: entryH,
      });
      lastSidebarEntryMounted = Boolean(sidebarEntry.isConnected);
    };

    const syncSettingsViewRect = (rightBoxMetrics, holeHidden = false) => {
      if (!settingsView) return;
      if (safeMode && (!rightBoxMetrics || rightBoxMetrics.width <= 120 || rightBoxMetrics.height <= 120)) {
        rightBoxMetrics = { left: 8, top: 48, width: window.innerWidth - 16, height: window.innerHeight - 96 };
      }
      const wasHidden = geomCache.get('settingsView')?.hidden;
      if (settingsOpen && !holeHidden && rightBoxMetrics && rightBoxMetrics.width > 120 && rightBoxMetrics.height > 120) {
        const svLeft = skinActive ? rightBoxMetrics.left + 1 : rightBoxMetrics.left;
        const svTop = skinActive ? rightBoxMetrics.top + 1 : rightBoxMetrics.top;
        const svWidth = Math.max(0, skinActive ? rightBoxMetrics.width - 2 : rightBoxMetrics.width);
        const svHeight = Math.max(0, skinActive ? rightBoxMetrics.height - 2 : rightBoxMetrics.height);
        applyHiddenDiff('settingsView', settingsView, false);
        applyRectDiff('settingsView', settingsView, {
          left: svLeft,
          top: svTop,
          width: svWidth,
          height: svHeight,
        });
      } else {
        applyHiddenDiff('settingsView', settingsView, true);
      }
      if (settingsOpen && wasHidden !== geomCache.get('settingsView')?.hidden) syncSettingsPreviewEngines();
    };

    const bindSidebarScrollListener = (sidebar) => {
      if (sidebar === sidebarScrollContainer) return;
      if (sidebarScrollContainer && sidebarScrollHandler) {
        try { sidebarScrollContainer.removeEventListener('scroll', sidebarScrollHandler, true); } catch (err) { stageOrbCatch('sidebarScroll.remove', err); }
      }
      sidebarScrollContainer = sidebar || null;
      if (!sidebar) {
        sidebarScrollHandler = null;
        return;
      }
      sidebarScrollHandler = () => {
        try { scheduleLayout(false); } catch (err) { stageOrbCatch('sidebarScroll.handler', err); }
      };
      try {
        sidebar.addEventListener('scroll', sidebarScrollHandler, { capture: true, passive: true });
      } catch (err) {
        stageOrbCatch('sidebarScroll.add', err);
      }
    };

    const layoutAll = () => {
      if (!mounted) return;
      // Share measurements only within this synchronous layout, never across resize events.
      layoutRects = new Map();
      try { performLayout(); } finally { layoutRects = undefined; }
    };

    const performLayout = () => {
      perfLayoutCallCount += 1;
      layoutDirty = false;
      const now = Date.now();
      const s = getSettings();
      const winW = window.innerWidth || 1280;
      const winH = window.innerHeight || 800;
      const bottomMargin = s.showStatusBar === false ? 8 : 32;
      const statusClearBottom = winH - bottomMargin;

      runCanaryProbe();
      if (skinActive) {
        syncContextMeterGuard();
      } else {
        clearContextMeterGuard();
      }
      const sidebar = connectedNode(findSidebar());
      bindSidebarScrollListener(sidebar);
      const probe = probeScreenState();
      const composer = connectedNode(probe.composer);
      if (statusComposer && !statusComposer.isConnected) statusComposer = null;
      if (!composer) lastComposerBannerNodes = [];
      bindComposerPermissionObserver(composer);

      // Detect URL / selected sidebar row switch or messages->empty drop (prevents Hero flash on history switch)
      const locKey = getLocationKey();
      const selRowKey = getSelectedHistoryRowKey();
      const locChanged = Boolean(lastLocationKey && locKey && locKey !== lastLocationKey);
      const selRowChanged = Boolean(selRowKey && selRowKey !== lastSelectedRowKey);
      const droppedFromMessages = Boolean(lastProbeHasMessages && !probe.hasMessages);
      lastLocationKey = locKey;
      lastSelectedRowKey = selRowKey;

      // Auto-dismiss first-class settings page ONLY on actual host route change (locChanged).
      // Explicit clicks on sidebar conversation rows already close Settings in pointerdown/click capture,
      // so background sidebar DOM updates / screenshot focus shifts / timestamp ticks never kick the user out!
      const hostModalOpen = hasBlockingHostModal();
      if (settingsOpen && locChanged) {
        closeSettings();
      }

      const hostPageKindNow = detectHostPageKind(probe);
      currentHostPageKind = hostPageKindNow;
      const isExplicitNew = now < explicitNewSessionUntil;
      const hasHomeGreeting = Boolean(!probe.hasMessages && document.querySelector('[data-testid="home-greeting"]'));
      if (hostPageKindNow === 'module') {
        if (historyLoadingActive) exitHistoryLoading();
      } else if (probe.hasMessages) {
        // Only clear explicitNewSession window when messages newly arrive (false -> true)
        if (!lastProbeHasMessages) explicitNewSessionUntil = 0;
        if (historyLoadingActive) exitHistoryLoading();
      } else if (hasHomeGreeting) {
        if (historyLoadingActive) exitHistoryLoading();
      } else if (!isExplicitNew && (selRowChanged || (droppedFromMessages && !probe.isHole) || (locChanged && selRowKey))) {
        enterHistoryLoading(now, HISTORY_LOADING_SWITCH_MS);
      }
      lastProbeHasMessages = probe.hasMessages;

      const isLoadingHistory = hostPageKindNow === 'module' ? false : refreshHistoryLoadingState(now, probe);

      const wasEmpty = isEmptyScreen;
      isEmptyScreen = probe.isEmptyScreen && !isLoadingHistory;
      if (skinActive && s.dayNightEnabled) {
        const homeRoute = () => !/\/(?:c|conversations?)\/[^/?#]+/i.test(
          (window.location?.pathname || '') + (window.location?.hash || ''));
        const eligible = isEmptyScreen && hostPageKindNow === 'blank_chat' && homeRoute() &&
          (!selRowKey || hasHomeGreeting || isExplicitNew);
        craft.home(eligible, () => mounted && skinActive && homeRoute() && probeScreenState().isEmptyScreen &&
          !historyLoadingActive && !conversation.snapshot().running && !readComposerEditorText() &&
          !document.querySelector(selectors.userStep + ', ' + selectors.response + ', ' + selectors.stop));
      }

      if (isEmptyScreen && !wasEmpty) {
        shuffleWelcome();
        portraitEntry = null;
        heroBootPlayed = false;
        if (getSettings().pixelSkyMode === 'random' && heroPixelSky && typeof heroPixelSky.rerollRandom === 'function') {
          heroPixelSky.rerollRandom();
        }
      }

      const nextFullAccess = resolveEffectiveFullAccess();
      const accessChanged = nextFullAccess !== effectiveFullAccess;
      if (accessChanged) terminalFrame = undefined;
      effectiveFullAccess = nextFullAccess;
      setAccessDomAttr(skinActive && effectiveFullAccess);

      if (resizeObs) {
        observedSidebar = replaceObserved(observedSidebar, sidebar, resizeObs);
        observedSidebarSplitPane = replaceObserved(observedSidebarSplitPane, findSidebarSplitPane(sidebar), resizeObs);
        observedComposer = replaceObserved(observedComposer, composer, resizeObs);
        const inputBoxNode =
          (composer ? matchClosest(composer, '[data-testid="agent-input-box"]') : null) ||
          document.querySelector('[data-testid="agent-input-box"]');
        observedInputBox = replaceObserved(observedInputBox, inputBoxNode === composer ? null : inputBoxNode, resizeObs);
        const toolbarNode = document.querySelector('[data-testid="input-box-bottom-toolbar"]');
        observedComposerToolbar = replaceObserved(observedComposerToolbar, toolbarNode, resizeObs);
        // Wave 19.1: Observe single Composer column wrapper (skipping display:contents) so dynamic banner height changes trigger immediate relayout
        let colWrapper = inputBoxNode ? inputBoxNode.parentNode : (composer ? composer.parentNode : null);
        if (colWrapper && colWrapper.nodeType === 1 && typeof colWrapper.className === 'string' && /\bcontents\b/.test(colWrapper.className)) {
          colWrapper = colWrapper.parentNode;
        }
        const validColumn = colWrapper?.nodeType === 1 && colWrapper !== document.body && colWrapper !== document.documentElement;
        observedComposerColumn = replaceObserved(observedComposerColumn, validColumn ? colWrapper : null, resizeObs);
      }

      const topToolbarBottom = measureTopToolbarBottom(sidebar);
      lastTopToolbarBottom = topToolbarBottom;

      const sRect = readRect(sidebar);
      const sidebarVisible = isSidebarVisible(sidebar, sRect);
      lastSidebarVisible = sidebarVisible;
      const holeHidden = Boolean(probe.isHole);
      try {
        if (document.documentElement) {
          if (holeHidden) {
            if (document.documentElement.getAttribute('data-orb-browser-hole') !== '1') {
              document.documentElement.setAttribute('data-orb-browser-hole', '1');
            }
          } else if (document.documentElement.hasAttribute('data-orb-browser-hole')) {
            document.documentElement.removeAttribute('data-orb-browser-hole');
          }
        }
      } catch (err) {
        stageOrbCatch('layoutAll.syncBrowserHoleAttr', err);
      }

      // Standby mode (Standalone plugin mounted, master skin switch OFF):
      // Keep ONLY Hakimi Orbit sidebar entry + main-pane settings view aligned with zero skin chrome.
      if (!skinActive) {
        const standbyLeft = sidebarVisible
          ? {
              left: Math.round(sRect.left),
              top: Math.round(sRect.top),
              width: Math.round(sRect.width),
              height: Math.round(sRect.height),
              bottom: Math.round(sRect.bottom),
            }
          : null;
        const rightPaneEl = document.querySelector('[data-testid="sidebar-split"] > div:last-child');
        const rpRect = rightPaneEl ? readRect(rightPaneEl) : null;
        const standbyRight = !holeHidden
          ? (rpRect && rpRect.width > 120 && rpRect.height > 120
              ? {
                  left: Math.round(rpRect.left),
                  top: Math.round(rpRect.top),
                  width: Math.round(rpRect.width),
                  height: Math.round(rpRect.height),
                  bottom: Math.round(rpRect.bottom),
                }
              : {
                  left: sidebarVisible ? Math.round(sRect.right) : 0,
                  top: 30,
                  width: Math.max(0, winW - (sidebarVisible ? Math.round(sRect.right) : 0)),
                  height: Math.max(0, winH - 30),
                  bottom: winH,
                })
          : null;
        lastRightBoxRect = standbyRight
          ? { left: standbyRight.left, top: standbyRight.top, width: standbyRight.width, height: standbyRight.height }
          : null;
        syncSidebarEntry(sidebarVisible ? sidebar : null, standbyLeft, holeHidden);
        syncSettingsViewRect(standbyRight, holeHidden);
        syncMoodObserverScope();
        lastPolledSidebarRef = sidebar || null;
        lastPolledComposerRef = composer || null;
        const toggleExpanded = getSidebarToggleExpandedState();
        const hostThemeSig = document.documentElement ? (document.documentElement.getAttribute('data-agy-theme') || '') : '';
        lastPollSignature = `standby|${winW}x${winH}|${holeHidden ? 1 : 0}|${toggleExpanded}|${hostThemeSig}|${locKey}|${selRowKey}`;
        return;
      }

      const frameTop = topToolbarBottom + 6;
      let leftBoxMetrics = null;
      let rightBoxMetrics = null;

      if (frameOverlay) {
        const leftBox = frameOverlay.querySelector('.orb-frame-left');
        const rightBox = frameOverlay.querySelector('.orb-frame-right');

        if (leftBox) {
          if (sidebarVisible) {
            const lLeft = Math.max(6, Math.round(sRect.left + 6));
            const lRight = Math.round(sRect.right - 4);
            const lTop = Math.max(Math.round(sRect.top + 6), frameTop);
            const lBottom = Math.min(Math.round(sRect.bottom - 4), statusClearBottom);
            const lW = Math.max(80, lRight - lLeft);
            const lH = Math.max(80, lBottom - lTop);
            applyHiddenDiff('leftBox', leftBox, false);
            applyRectDiff('leftBox', leftBox, { left: lLeft, top: lTop, width: lW, height: lH });
            leftBoxMetrics = { left: lLeft, top: lTop, width: lW, height: lH, bottom: lBottom };
          } else {
            applyHiddenDiff('leftBox', leftBox, true);
          }
        }

        if (rightBox) {
          if (!holeHidden) {
            const rLeft = (sidebarVisible ? Math.round(sRect.right) : 0) + 8;
            const rTop = frameTop;
            const rW = Math.max(0, winW - rLeft - 8);
            const rH = Math.max(0, winH - rTop - bottomMargin);
            if (rW > 0 && rH > 0) {
              applyHiddenDiff('rightBox', rightBox, false);
              applyRectDiff('rightBox', rightBox, { left: rLeft, top: rTop, width: rW, height: rH });
              rightBoxMetrics = { left: rLeft, top: rTop, width: rW, height: rH, bottom: rTop + rH };
            } else {
              applyHiddenDiff('rightBox', rightBox, true);
            }
          } else {
            applyHiddenDiff('rightBox', rightBox, true);
          }
        }
      }

      lastRightBoxRect = rightBoxMetrics
        ? { left: rightBoxMetrics.left, top: rightBoxMetrics.top, width: rightBoxMetrics.width, height: rightBoxMetrics.height }
        : null;

      // Clamp chat-scoped layers (Hero Stage & Pixel Sky) to the active conversation column so they NEVER bleed onto right split panes (e.g. Powertools, Editor)
      const convViewEl = rightBoxMetrics && !holeHidden ? document.querySelector(selectors.conversation) : null;
      const convRect = convViewEl ? readRect(convViewEl) : null;
      let chatPaneMetrics = rightBoxMetrics ? { ...rightBoxMetrics } : null;
      if (rightBoxMetrics && !holeHidden) {
        const rightEnd = rightBoxMetrics.left + rightBoxMetrics.width;
        let splitRect = convRect && convRect.width >= 200 && convRect.height >= 160 ? convRect : null;
        if (!splitRect && composer) {
          let anc = composer.parentElement;
          let depth = 0;
          while (anc && anc !== document.body && depth < 10) {
            const ar = readRect(anc);
            if (
              ar &&
              ar.width >= 260 &&
              ar.width < rightBoxMetrics.width - 40 &&
              ar.height >= Math.min(240, rightBoxMetrics.height * 0.5) &&
              ar.left >= rightBoxMetrics.left - 16 &&
              ar.right <= rightEnd - 24
            ) {
              splitRect = ar;
              break;
            }
            anc = anc.parentElement;
            depth += 1;
          }
        }
        if (splitRect) {
          const cLeft = Math.max(rightBoxMetrics.left, Math.round(splitRect.left) + 2);
          const cRight = Math.min(rightEnd, Math.round(splitRect.right) - 2);
          if (cRight - cLeft >= 200) {
            chatPaneMetrics = {
              left: cLeft,
              top: rightBoxMetrics.top,
              width: cRight - cLeft,
              height: rightBoxMetrics.height,
              bottom: rightBoxMetrics.bottom,
            };
          }
        }
      }
      lastChatPaneRect = chatPaneMetrics
        ? { left: chatPaneMetrics.left, top: chatPaneMetrics.top, width: chatPaneMetrics.width, height: chatPaneMetrics.height }
        : null;
      syncWorkspacePixelSky(!holeHidden && !settingsOpen && Boolean(chatPaneMetrics), chatPaneMetrics);

      // BUG-001 Unified Hole Guard + Wave 14 P0 #1 Collapse Guard: hide Brand Card & Sidebar Entry whenever sidebar is collapsed or browser hole is active
      const showBrand = Boolean(!holeHidden && sidebarVisible && leftBoxMetrics && sRect && sRect.width >= MIN_SIDEBAR_WIDTH);
      lastBrandCardVisible = showBrand;
      if (brandCard) {
        if (showBrand && leftBoxMetrics) {
          const bLeft = leftBoxMetrics.left + 8;
          const bTop = leftBoxMetrics.top + 12;
          const bW = Math.max(120, leftBoxMetrics.width - 16);
          applyHiddenDiff('brandCard', brandCard, false);
          applyRectDiff('brandCard', brandCard, { left: bLeft, top: bTop, width: bW });
          // Dynamically clear Brand Card bottom in both standard (titlebar+toolbar) and compact/frameless (toolbar-only) window modes
          const brandBottom = bTop + BRAND_CARD_HEIGHT;
          const newConvBtn = sidebar && typeof sidebar.querySelector === 'function'
            ? sidebar.querySelector('a[data-testid="new-conversation-button"]')
            : null;
          const newConvParentRect = newConvBtn && newConvBtn.parentElement ? readRect(newConvBtn.parentElement) : null;
          const requiredGap = newConvParentRect && newConvParentRect.height > 0
            ? Math.max(BRAND_CARD_HEIGHT + 16, Math.ceil(brandBottom - newConvParentRect.top + 10))
            : BRAND_CARD_HEIGHT + 24;
          setBrandGap(requiredGap);
        } else {
          applyHiddenDiff('brandCard', brandCard, true);
          setBrandGap(0);
        }
      }

      // Dedicated native-aligned Sidebar Settings Entry ("Hakimi Orbit") anchored below Powertools (also guarded by !holeHidden)
      syncSidebarEntry(sidebarVisible ? sidebar : null, leftBoxMetrics, holeHidden);

      // Anchor first-class main-pane Settings View cleanly inside .orb-frame-right (peer to Powertools page)
      syncSettingsViewRect(rightBoxMetrics, holeHidden);

      // Wave 16 P0 #1 Fix: Keep [data-testid="conversation-view"] scroll viewport >= 6px below `/ orbital.core` label bottom
      if (rightBoxMetrics && !holeHidden) {
        // .orb-frame-right .orb-frame-label extends ~8-9px below rightBoxMetrics.top; +18px guarantees >= 9px clear gap
        const targetTop = rightBoxMetrics.top + 18;
        const inset = convRect && convRect.height > 0
          ? Math.max(20, Math.min(56, Math.ceil(targetTop - convRect.top)))
          : 28;
        setConvTopInset(inset);
      } else {
        setConvTopInset(0);
      }

      // Compute shared chat-pane upper stage box (clamped to chatPaneMetrics so Hero never overlaps right split panes)
      // Wave 14 P0 #2: Always clear composer AND its top context toolbar (`本机 / Gemini / Local Checkout`) by >= 12px
      let stageBox = null;
      if (chatPaneMetrics && !holeHidden) {
        const composerTopEdge = measureComposerTopEdge(composer, chatPaneMetrics, chatPaneMetrics.top + 20);
        const heroLeft = chatPaneMetrics.left + 2;
        const heroTop = chatPaneMetrics.top + 20;
        const heroWidth = Math.max(0, chatPaneMetrics.width - 4);
        const maxBoxH = Math.max(0, chatPaneMetrics.bottom - heroTop - 2);
        let heroHeight;
        if (composerTopEdge !== null && composerTopEdge > heroTop + HERO_COMPOSER_CLEARANCE) {
          const availAboveComposer = Math.floor(composerTopEdge) - heroTop - HERO_COMPOSER_CLEARANCE;
          heroHeight = Math.min(maxBoxH, Math.max(0, availAboveComposer));
        } else {
          heroHeight = Math.min(maxBoxH, Math.max(260, chatPaneMetrics.bottom - heroTop - 160));
        }
        stageBox = { left: heroLeft, top: heroTop, width: heroWidth, height: heroHeight };
      }

      // History Loading Anti-Flash Guard: show quiet minimal terminal hint & strictly suppress Hero
      if (loadingHint) {
        if (mounted && isLoadingHistory && !probe.hasMessages && !holeHidden && stageBox) {
          applyHiddenDiff('loadingHint', loadingHint, false);
          applyRectDiff('loadingHint', loadingHint, stageBox);
        } else {
          applyHiddenDiff('loadingHint', loadingHint, true);
        }
      }

      const syncHeroDensityAttrs = (nextDensity) => {
        if (!heroStage) return;
        const wantCompact = nextDensity === 'compact' || nextDensity === 'tight';
        const wantTight = nextDensity === 'tight';
        if (wantCompact !== heroStage.hasAttribute('data-stage-compact')) {
          terminalFrame = terminalPrevious = terminalTransition = undefined;
        }
        if (wantCompact) {
          if (heroStage.getAttribute('data-stage-compact') !== '1') {
            heroStage.setAttribute('data-stage-compact', '1');
            layoutWriteCount += 1;
          }
        } else if (heroStage.hasAttribute('data-stage-compact')) {
          heroStage.removeAttribute('data-stage-compact');
          layoutWriteCount += 1;
        }
        if (wantTight) {
          if (heroStage.getAttribute('data-stage-tight') !== '1') {
            heroStage.setAttribute('data-stage-tight', '1');
            layoutWriteCount += 1;
          }
        } else if (heroStage.hasAttribute('data-stage-tight')) {
          heroStage.removeAttribute('data-stage-tight');
          layoutWriteCount += 1;
        }
      };

      // Empty-Screen Hero Stage (strictly suppressed during historyLoading OR when showHero === false OR holeHidden OR insufficient fit height)
      const prevHeroVisible = lastHeroVisible;
      const canFitHero = Boolean(stageBox && stageBox.height >= HERO_MIN_FIT_HEIGHT);
      const showHero = Boolean(
        mounted && !safeMode &&
          s.showHero !== false &&
          isEmptyScreen &&
          hostPageKindNow !== 'module' &&
          !settingsOpen &&
          !hostModalOpen &&
          !isLoadingHistory &&
          !holeHidden &&
          canFitHero,
      );
      if (!showHero || !prevHeroVisible) idleSince = now;
      if (!isEmptyScreen && heroSource === 'idle') resetHeroSession();
      if (probe.hasMessages && heroSource !== 'default') resetHeroSession();
      if (prevHeroVisible && !showHero) {
        cancelPortrait();
        terminalCanvasRenderer?.reset();
        terminalFrame = undefined;
      }
      lastHeroVisible = showHero;
      syncTerminalClock(now);
      setHtmlEmptyAttr(showHero);

      if (heroStage) {
        if (showHero && stageBox) {
          const nextDensity = coreResolveStageDensity(stageBox.height, stageDensity);
          stageDensity = nextDensity;
          syncHeroDensityAttrs(nextDensity);

          // DEF-002 + Wave 19.1: Scale 16:9 (1080x608) portrait using density-aware chrome reserve so it never clips under banner compression
          const chromeReserve = nextDensity === 'tight' ? 96 : nextDensity === 'compact' ? 128 : 176;
          const maxWByWidth = Math.min(440, Math.round(stageBox.width - 40));
          const maxWByHeight = Math.round((Math.max(100, stageBox.height - chromeReserve) * 16) / 9);
          const minStageW = nextDensity === 'tight' ? 160 : 220;
          const stageW = Math.max(minStageW, Math.min(maxWByWidth, Math.max(minStageW, maxWByHeight)));

          if (!prevHeroVisible && !heroBootPlayed) {
            heroBootPlayed = true;
            heroStage.setAttribute('data-hero-boot', '1');
            heroBootTimer = clearTimer(heroBootTimer, false);
            heroBootTimer = window.setTimeout(() => {
              heroBootTimer = null;
              if (heroStage && heroStage.getAttribute('data-hero-boot') === '1') {
                heroStage.setAttribute('data-hero-boot', 'done');
              }
            }, 520);
          }

          applyHiddenDiff('heroStage', heroStage, false);
          if (!prevHeroVisible) window.__HAKIMI_UNIVERSE_HUB__?.emit('chronicle:hero-visible');
          applyRectDiff('heroStage', heroStage, stageBox);
          applyCssVarDiff('heroStageW', heroStage, '--orb-hero-stage-w', `${stageW}px`);

          syncWorkspacePixelSky(Boolean(lastChatPaneRect || lastRightBoxRect) && !settingsOpen && !hasActiveBrowserHole(), lastChatPaneRect || lastRightBoxRect);
          updateWelcomeAndTerminal(now);
        } else {
          if (!isEmptyScreen) {
            stageDensity = 'normal';
            syncHeroDensityAttrs('normal');
          }
          if (carousel) removeCarousel();
          applyHiddenDiff('heroStage', heroStage, true);
          syncWorkspacePixelSky(Boolean(lastChatPaneRect || lastRightBoxRect) && !settingsOpen && !hasActiveBrowserHole(), lastChatPaneRect || lastRightBoxRect);
          stopWelcomeFrame();
          clearWelcomeGlitch();
          welcomePlaying = false;
          if (safeMode || !isEmptyScreen) {
            terminalSince = undefined;
            terminalFrame = undefined;
            terminalPrevious = undefined;
            terminalTransition = undefined;
            terminalPowerState = 'off';
            const rt = terminalNode;
            if (rt && rt.getAttribute('data-power') !== 'off') {
              rt.setAttribute('data-power', 'off');
            }
          }
          // Wave 20 + Wave 21 P0 #1: Whenever Hero is hidden (any loaded/non-empty conversation), ALWAYS lock top-left avatar synchronously to default
          if (brandCard && (brandCard.getAttribute('data-mood') !== 'default' || brandLoadedUri === null)) {
            syncBrandAvatar('default');
          }
        }
      } else if (!showHero && brandCard && (brandCard.getAttribute('data-mood') !== 'default' || brandLoadedUri === null)) {
        syncBrandAvatar('default');
      }

      // Wave 20 + Wave 21 P0 #6: Suspend 125ms Hero heartbeat & narrow MutationObserver scope when in loaded conversation
      syncHeartbeatLifecycle();
      syncMoodObserverScope();

      lastPolledSidebarRef = sidebar || null;
      lastPolledComposerRef = composer || null;
      scheduleTrackLastSession();
      const toggleExpanded = getSidebarToggleExpandedState();
      const hasInputStatsSig = document.getElementById('agy-input-stats-bar') ? 1 : 0;
      lastPollSignature = `${winW}x${winH}|${probe.hasComposer ? 1 : 0}|${probe.hasMessages ? 1 : 0}|${holeHidden ? 1 : 0}|${effectiveFullAccess ? 1 : 0}|${s.showStatusBar === false ? 0 : 1}|${s.showHero === false ? 0 : 1}|${toggleExpanded}|${hasInputStatsSig}|${locKey}|${selRowKey}`;

      if (accessChanged) {
        syncChromeMood();
      }
    };

    const applyEffectiveMood = (nextMood) => {
      if (currentMood === nextMood) return;
      currentMood = nextMood;
      syncVisuals();
    };

    const evaluateEmptyScreen = () => {
      if (!mounted) return;
      const now = Date.now();
      if (now - lastEmptyEvalAt < EMPTY_THROTTLE_MS) {
        if (!emptyThrottleTimer) {
          emptyThrottleTimer = window.setTimeout(() => {
            emptyThrottleTimer = null;
            evaluateEmptyScreen();
          }, EMPTY_THROTTLE_MS);
        }
        return;
      }
      lastEmptyEvalAt = now;
      const probe = probeScreenState();
      const nextFull = resolveEffectiveFullAccess();
      if (probe.isEmptyScreen !== isEmptyScreen || nextFull !== effectiveFullAccess) {
        layoutAll();
        syncChromeMood();
      }
    };

    const evaluatePassiveMood = () => {
      if (!mounted || moodMode !== 'auto') return;
      if (welcomePlaying && lastHeroVisible) return;

      const now = Date.now();
      if (now - lastEvalAt < MOOD_THROTTLE_MS) {
        if (!throttleTimer) {
          throttleTimer = window.setTimeout(() => {
            throttleTimer = null;
            evaluatePassiveMood();
          }, MOOD_THROTTLE_MS);
        }
        return;
      }
      lastEvalAt = now;

      const hostPageKind = detectHostPageKind();
      currentHostPageKind = hostPageKind;
      if (hostPageKind === 'module' || settingsOpen) {
        wasBusy = false;
        consecutiveErrorCount = 0;
        clearErrorPersona();
        if (currentMood !== 'default') {
          applyEffectiveMood('default');
        } else {
          updateStatusBarTelemetry(now);
        }
        return;
      }

      const prevWasBusy = wasBusy;
      const busyNode = findExternalBusyNode();
      const isBusy = Boolean(busyNode);

      let hasError = false;
      if (!isBusy) {
        const errNode = findExternalErrorNode();
        if (errNode) {
          hasError = true;
        }
      }

      if (isBusy) {
        consecutiveErrorCount = 0;
        clearErrorPersona();
        wasBusy = true;
        cheerfulTimer = clearTimer(cheerfulTimer, false);
        applyEffectiveMood('serious');
        if (!prevWasBusy) updateStatusBarTelemetry(now);
        return;
      }

      if (wasBusy) {
        wasBusy = false;
        consecutiveErrorCount = 0;
        clearErrorPersona();
        cheerfulTimer = clearTimer(cheerfulTimer, false);
        applyEffectiveMood('cheerful');
        updateStatusBarTelemetry(now);
        cheerfulTimer = window.setTimeout(() => {
          cheerfulTimer = null;
          if (mounted && moodMode === 'auto' && currentMood === 'cheerful' && !welcomePlaying) {
            applyEffectiveMood('default');
          }
        }, CHEERFUL_HOLD_MS);
        return;
      }

      if (hasError) {
        consecutiveErrorCount += 1;
        cheerfulTimer = clearTimer(cheerfulTimer, false);
        if (currentMood !== 'error') {
          currentMood = 'error';
          enterErrorPersona(now);
          syncVisuals();
        } else {
          paintErrorPersona(now);
        }
        updateStatusBarTelemetry(now);
        return;
      }

      consecutiveErrorCount = 0;
      const wasErr = currentMood === 'error';
      if (wasErr) {
        clearErrorPersona();
        applyEffectiveMood('default');
        updateStatusBarTelemetry(now);
      } else if (!cheerfulTimer && currentMood !== 'default') {
        applyEffectiveMood('default');
      }
    };

    const tick = () => {
      if (safeMode || !mounted || !skinActive || document.hidden) return;
      perfHeartbeatTickCount += 1;
      if (pulsePhase !== 'idle' || statusBarState !== 'idle') updatePulse();
      const now = Date.now();
      if (layoutDirty && !layoutRaf) {
        layoutAll();
      }
      if (historyLoadingActive) {
        const stillLoading = refreshHistoryLoadingState(now);
        if (!stillLoading) {
          markLayoutDirty(false);
          layoutAll();
          syncChromeMood();
        }
        return;
      }
      if (!lastHeroVisible) {
        const probe = probeScreenState();
        const locChanged = getLocationKey() !== lastLocationKey;
        const hasGreeting = Boolean(!probe.hasMessages && document.querySelector('[data-testid="home-greeting"]'));
        if (probe.isEmptyScreen !== isEmptyScreen || locChanged || hasGreeting) {
          markLayoutDirty(false);
          layoutAll();
          syncChromeMood();
        }
        if (!lastHeroVisible) return;
      }
      checkCruise(now);
      updateWelcomeAndTerminal(now);
    };

    const MOOD_OBS_ATTRS = [
      'aria-label',
      'aria-expanded',
      'data-testid',
      'disabled',
      'data-state',
      'data-quotable',
      'data-agy-has-hole',
      'data-browser-hole',
      'data-permission-mode',
      'data-access-mode',
      'data-sidebar-collapsed',
    ];

    const syncMoodObserverScope = () => {
      if (!moodObs) return;
      const composer = connectedNode(observedInputBox) || connectedNode(observedComposer) || connectedNode(findComposer());
      const loaded = composer && !isEmptyScreen && lastProbeHasMessages && !historyLoadingActive;
      const scope = !skinActive ? 'standby' : loaded ? 'loaded' : 'body';
      const targets = scope === 'body' ? [connectedNode(document.body)] : [
        loaded && skinActive ? composer : null,
        connectedNode(document.querySelector('[data-testid="sidebar-toggle"]')),
        connectedNode(findSidebar()),
        connectedNode(document.querySelector('main')),
      ];
      if (scope === moodObsScope && targets.every((node, i) => node === moodTargets[i])) return;
      moodObs.disconnect();
      moodObsScope = scope;
      moodTargets = targets;
      const [primary, toggle, sidebar, main] = targets;
      if (primary) moodObs.observe(primary, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: scope === 'body' ? MOOD_OBS_ATTRS :
          ['disabled', 'data-testid', 'aria-label', 'data-state', 'data-permission-mode', 'data-access-mode'],
      });
      if (toggle) moodObs.observe(toggle, { attributes: true, attributeFilter: ['aria-expanded'] });
      if (sidebar) moodObs.observe(sidebar, { attributes: true, attributeFilter: ['data-sidebar-collapsed'] });
      if (main) moodObs.observe(main, { attributes: true, attributeFilter: ['data-agy-has-hole', 'data-browser-hole'] });
    };

    const bindDomObservers = () => {
      if (typeof MutationObserver !== 'function') return;
      if (!moodObs && document.body) {
        moodObs = new MutationObserver((records) => {
          try {
            perfObserverCallbackCount += 1;
            const list = Array.isArray(records) ? records : [];
            let hasExternal = list.length === 0;
            let needsLayout = list.length === 0;
            let needsSidebarAnchor = false;
            let needsImmediateLayout = false;
            let needsEmptyCheck = list.length === 0;
            let needsMoodCheck = list.length === 0;

            const loadedConversation = !isEmptyScreen && lastProbeHasMessages && !historyLoadingActive;

            // Wave 20 + Wave 21 P0 #6: In STANDBY mode, ignore all mutations except sidebar collapse / browser-hole attrs
            if (!skinActive) {
              for (let i = 0; i < list.length; i += 1) {
                const rec = list[i];
                const attr = rec && rec.type === 'attributes' ? rec.attributeName : '';
                if (
                  attr === 'aria-expanded' ||
                  attr === 'data-sidebar-collapsed' ||
                  attr === 'data-browser-hole' ||
                  attr === 'data-agy-has-hole'
                ) {
                  markLayoutDirty(attr === 'aria-expanded' || attr === 'data-sidebar-collapsed');
                  scheduleLayout(false);
                  break;
                }
              }
              return;
            }

            for (let i = 0; i < list.length; i += 1) {
              const rec = list[i];
              const tgt = rec && rec.target;
              if (isOrbitalOwnedNode(tgt) || isPluginOverlayNode(tgt)) continue;
              if (
                rec &&
                rec.type === 'attributes' &&
                (tgt === document.body || tgt === document.documentElement) &&
                typeof rec.attributeName === 'string' &&
                (rec.attributeName.startsWith('data-orb-') || rec.attributeName.startsWith('data-agy-'))
              ) {
                continue;
              }
              // Wave 21 P0 #6: Ignore Lexical editor typing churn inside contenteditable so high-speed typing triggers 0 work
              if (
                tgt &&
                tgt.nodeType === 1 &&
                matchClosest(tgt, '[data-lexical-editor], [contenteditable="true"], [aria-label="Message input"], [aria-label="消息输入"]')
              ) {
                continue;
              }
              hasExternal = true;
              const attr = rec && rec.type === 'attributes' ? rec.attributeName : '';
              if (
                attr === 'aria-expanded' ||
                attr === 'data-sidebar-collapsed' ||
                attr === 'data-browser-hole' ||
                attr === 'data-agy-has-hole'
              ) {
                needsLayout = true;
                needsImmediateLayout = true;
                needsSidebarAnchor = attr === 'aria-expanded' || attr === 'data-sidebar-collapsed';
                needsEmptyCheck = true;
                continue;
              }

              // Wave 20 + Wave 21 P0 #6: In a loaded conversation, ONLY structural Composer-column / sidebar changes may dirty layout!
              if (loadedConversation) {
                if (tgt && tgt.nodeType === 1) {
                  const isComposerCol = Boolean(
                    tgt === observedComposerColumn ||
                      tgt === observedInputBox ||
                      matchClosest(tgt, '[data-testid="agent-input-box"]'),
                  );
                  if (isComposerCol) {
                    if (!resizeObs && rec.type === 'childList' && (tgt === observedComposerColumn || tgt === observedInputBox)) {
                      needsLayout = true;
                      needsImmediateLayout = true;
                    }
                    needsMoodCheck = true;
                    continue;
                  }
                  if (isInsideSidebarNav(tgt)) {
                    if (rec.type === 'childList' && tgt === lastPolledSidebarRef) {
                      needsLayout = true;
                      needsSidebarAnchor = true;
                    }
                    continue;
                  }
                  if (rec.type === 'childList' || attr === 'data-state' || attr === 'disabled') {
                    needsMoodCheck = true;
                  }
                }
                continue;
              }

              // Empty composer controls and streamed content can change mood or screen
              // state without moving anything. ResizeObserver owns their geometry.
              if (resizeObs && matchClosest(tgt, '[data-testid="agent-input-box"], .surface-composer, [data-quotable="true"], .markdown-body, [data-testid="planner-response-text"]')) {
                needsEmptyCheck = true;
                needsMoodCheck = true;
                continue;
              }
              // Non-loaded (empty screen / history loading) or structural root change
              needsLayout = true;
              needsEmptyCheck = true;
              needsMoodCheck = true;
              if (isEmptyScreen) {
                needsImmediateLayout = true;
              }
              if (tgt && isInsideSidebarNav(tgt)) {
                needsSidebarAnchor = true;
              }
            }

            if (!hasExternal) return;
            if (needsLayout) {
              markLayoutDirty(needsSidebarAnchor);
              if (needsImmediateLayout) {
                scheduleLayout(needsSidebarAnchor);
              }
            }
            if (needsEmptyCheck) {
              evaluateEmptyScreen();
            }
            if (needsMoodCheck) {
              evaluatePassiveMood();
            }
          } catch (err) {
            stageOrbCatch('moodObs.callback', err);
          }
        });
        syncMoodObserverScope();
      }
      if (!holeObs && document.documentElement) {
        holeObs = new MutationObserver(records => {
          if (records?.some(record => record.attributeName === 'data-agy-motion')) motionHandler?.();
          try {
            scheduleLayout(false);
            evaluateEmptyScreen();
          } catch (err) {
            stageOrbCatch('holeObs.callback', err);
          }
        });
        holeObs.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['data-agy-browser-hole', 'data-agy-motion'],
        });
      }
    };

    // ==================== PUBLIC / DEVTOOLS HELPERS ====================
    const triggerGlitch = (mode = 'slice') => {
      if (!mounted || isReducedMotion() || !heroStage) return false;
      const key = Object.prototype.hasOwnProperty.call(glitches, mode) ? mode : 'slice';
      const now = Date.now();
      if (key === 'slice' || key === 'chroma' || key === 'sync') {
        hydrateGlitchPortraitCopies(key);
      }
      heroStage.setAttribute(`data-glitch-${key}`, 'on');
      glitches[key].until = now + 600;
      glitches[key].next = now + 20000;
      if (key === 'data') {
        glitchSeed = Math.floor(Math.random() * 100);
        paintGlitchText();
      }
      return true;
    };

    const setMood = (mood) => {
      const norm = typeof mood === 'string' ? mood.trim().toLowerCase() : 'auto';
      if (!VALID_MOODS.has(norm)) return getMood();
      cheerfulTimer = clearTimer(cheerfulTimer, false);
      if (norm === 'auto') {
        clearErrorPersona();
        moodMode = 'auto';
        currentMood = 'default';
        wasBusy = false;
        portraitEntry = null;
        syncVisuals();
        evaluatePassiveMood();
      } else {
        moodMode = norm;
        currentMood = norm;
        portraitEntry = null;
        if (norm === 'error') {
          enterErrorPersona(Date.now());
        } else {
          clearErrorPersona();
        }
        syncVisuals();
      }
      return getMood();
    };

    const getMood = () => ({ mode: moodMode, active: currentMood });

    const setAccessMode = (mode) => {
      accessMode = normalizeAccessMode(mode);
      const bridge = getInternalBridge();
      if (bridge && typeof bridge.updateSettings === 'function') {
        bridge.updateSettings({ accessMode });
      } else {
        safeSet(ACCESS_MODE_STORE, accessMode);
        layoutAll();
        syncChromeMood();
      }
      return accessMode;
    };

    const getAccessMode = () => accessMode;

    const toggleAccessMode = () => {
      setAccessMode(effectiveFullAccess ? 'standard' : 'full');
    };

    const openSettings = () => {
      if (!mounted) return false;
      ensureSettingsView();
      removeCarousel();
      settingsOpen = true;
      requestUpdate('status');
      syncTerminalClock(Date.now());
      try { if (document.documentElement) document.documentElement.setAttribute('data-orb-settings-open', '1'); } catch {}
      // Dismiss any active chat text-selection / quote popups so they never float over Settings
      try {
        const popIds = ['hu-cq-sel-pop', 'hu-cq-note-pop', 'hu-cq-card', 'hu-cq-sent-pop'];
        for (let i = 0; i < popIds.length; i += 1) {
          const p = document.getElementById(popIds[i]);
          if (p && p.classList) p.classList.remove('open');
        }
        const sel = window.getSelection ? window.getSelection() : null;
        if (sel && !sel.isCollapsed && typeof sel.removeAllRanges === 'function') sel.removeAllRanges();
      } catch {}
      if (settingsView) {
        settingsView.setAttribute('data-open', '1');
        settingsView.setAttribute('data-entering', '1');
        settingsView.setAttribute('aria-hidden', 'false');
        settingsEnterTimer = clearTimer(settingsEnterTimer, false);
        settingsEnterTimer = window.setTimeout(() => {
          settingsEnterTimer = null;
          if (settingsView) settingsView.removeAttribute('data-entering');
        }, 180);
        const holeNow = Boolean(document.documentElement && document.documentElement.getAttribute('data-agy-browser-hole') === '1');
        if (lastRightBoxRect) {
          syncSettingsViewRect(lastRightBoxRect, holeNow);
        }
        markLayoutDirty(false);
        layoutAll();
        const scrollEl = settingsView.querySelector('.orb-sv-scroll');
        if (scrollEl) {
          scrollEl.scrollTop = 0;
          if (settingsScrollRaf && typeof window.cancelAnimationFrame === 'function') {
            try { window.cancelAnimationFrame(settingsScrollRaf); } catch (err) { stageOrbCatch('openSettings.cancelScrollRaf', err); }
            settingsScrollRaf = 0;
          }
          if (typeof window.requestAnimationFrame === 'function') {
            settingsScrollRaf = window.requestAnimationFrame(() => {
              settingsScrollRaf = 0;
              if (settingsOpen && scrollEl) scrollEl.scrollTop = 0;
              syncTabLens(true);
            });
          } else {
            syncTabLens(true);
          }
        }
      }
      syncChromeMood();
      syncWorkspacePixelSky(false, lastChatPaneRect || lastRightBoxRect);
      syncSettingsPreviewEngines();
      return true;
    };

    const closeSettings = () => {
      settingsOpen = false;
      try { if (document.documentElement) document.documentElement.removeAttribute('data-orb-settings-open'); } catch {}
      settingsEnterTimer = clearTimer(settingsEnterTimer, false);
      if (settingsScrollRaf && typeof window.cancelAnimationFrame === 'function') {
        try { window.cancelAnimationFrame(settingsScrollRaf); } catch (err) { stageOrbCatch('closeSettings.cancelScrollRaf', err); }
      }
      settingsScrollRaf = 0;
      if (settingsView) {
        settingsView.removeAttribute('data-open');
        settingsView.removeAttribute('data-entering');
        settingsView.setAttribute('aria-hidden', 'true');
        applyHiddenDiff('settingsView', settingsView, true);
      }
      markLayoutDirty(false);
      layoutAll();
      if (skinActive && !lastHeroVisible && brandCard && brandCard.getAttribute('data-mood') !== 'default') {
        syncBrandAvatar('default');
      }
      syncSettingsPreviewEngines();
      syncChromeMood();
      syncWorkspacePixelSky(Boolean(lastChatPaneRect || lastRightBoxRect) && !hasActiveBrowserHole(), lastChatPaneRect || lastRightBoxRect);
      return true;
    };

    const toggleSettings = () => (settingsOpen ? closeSettings() : openSettings());

    const onSettingsChange = (nextSettings, changedKeys = [], pickedElement = false) => {
      if (!nextSettings) return;
      if (changedKeys.includes('autoCheckUpdate')) scheduleUpdates();
      craft.sync(skinActive, settingsView, changedKeys, pickedElement);
      accessMode = normalizeAccessMode(nextSettings.accessMode);
      const changedSet = new Set(Array.isArray(changedKeys) ? changedKeys : []);
      if (changedSet.has('toneTemp') || changedSet.has('christmasEgg')) refreshSeasonCopy();
      if (changedSet.has('heroStageMode')) {
        resetHeroSession();
        if (heroStage) heroStage.setAttribute('data-stage-mode', nextSettings.heroStageMode || 'auto');
      }
      if (changedSet.has('terminalRenderer')) {
        syncTerminalRenderer();
        lastAsciiSnapshot = undefined;
      }
      if (['element', 'terminalRenderer', 'pixelPolarity'].some(key => changedSet.has(key))) {
        terminalCanvasRenderer?.reset();
        terminalFrame = terminalPrevious = terminalTransition = undefined;
      }
      if (changedSet.has('guestNetwork')) {
        if (nextSettings.guestNetwork === false) {
          safeRemove(GUEST_STATE_STORE);
          resetGuestStoryProgress();
        }
        shuffleWelcome();
        portraitEntry = null;
      }
      if (changedSet.has('element') || changedSet.has('pixelPolarity')) {
        if (changedSet.has('element')) {
          window.__HAKIMI_UNIVERSE_HUB__?.emit('chronicle:element-change', { element: nextSettings.element });
        }
        if (heroPixelSky && typeof heroPixelSky.refreshColors === 'function') heroPixelSky.refreshColors();
        if (svPreviewSky && typeof svPreviewSky.refreshColors === 'function') svPreviewSky.refreshColors();
        if (svPreviewGlobe && typeof svPreviewGlobe.refreshColors === 'function') svPreviewGlobe.refreshColors();
      }
      if (changedSet.has('pixelSkyMode') || changedSet.has('weatherConsent')) {
        const nextMode = nextSettings.pixelSkyMode === 'auto' && nextSettings.weatherConsent !== true
          ? 'starfield'
          : (nextSettings.pixelSkyMode || 'starfield');
        if (heroPixelSky && typeof heroPixelSky.setMode === 'function') heroPixelSky.setMode(nextMode);
        if (svPreviewSky && typeof svPreviewSky.setMode === 'function') svPreviewSky.setMode(nextMode);
      }
      if (mounted) {
        markLayoutDirty(false);
        layoutAll();
        syncVisuals();
        syncWorkspacePixelSky(Boolean(lastChatPaneRect || lastRightBoxRect) && !settingsOpen && !hasActiveBrowserHole(), lastChatPaneRect || lastRightBoxRect);
        syncSettingsPreviewEngines();
        updateSettingsLiveStageUi();
      }
    };

    const getIsEmptyScreen = () => isEmptyScreen;

    const getDiagnostics = () => {
      const probe = probeScreenState();
      const bridge = getInternalBridge();
      const catchCounts =
        bridge && typeof bridge.getCatchCounts === 'function'
          ? bridge.getCatchCounts()
          : { layout: 0, mount: 0, observer: 0, storage: 0, inject: 0, other: 0 };
      const lastError =
        bridge && typeof bridge.getLastError === 'function' ? bridge.getLastError() : null;
      return {
        version: ORB_STAGE_VERSION,
        mode: skinActive ? 'ONLINE' : 'STANDBY',
        topToolbarBottom: lastTopToolbarBottom,
        rightBoxRect: lastRightBoxRect ? { ...lastRightBoxRect } : null,
        composerFound: probe.hasComposer,
        hasMessages: probe.hasMessages,
        heroVisible: Boolean(!safeMode && mounted && lastHeroVisible && heroStage && heroStage.getAttribute('data-hidden') !== '1'),
        sidebarVisible: Boolean(mounted && lastSidebarVisible),
        brandCardVisible: Boolean(!safeMode && mounted && lastBrandCardVisible && brandCard && brandCard.getAttribute('data-hidden') !== '1'),
        sidebarEntryVisible: Boolean(
          mounted &&
            lastSidebarEntryMounted &&
            sidebarEntry &&
            sidebarEntry.isConnected &&
            sidebarEntry.getAttribute('data-hidden') !== '1',
        ),
        sidebarSettingsEntryMounted: Boolean(
          mounted &&
            lastSidebarEntryMounted &&
            sidebarEntry &&
            sidebarEntry.isConnected &&
            sidebarEntry.getAttribute('data-hidden') !== '1',
        ),
        contextMeterGuardActive: Boolean(mounted && contextMeterGuardActive),
        historyLoading: Boolean(historyLoadingActive),
        settingsOpen: Boolean(settingsOpen),
        diagPanelOpen: Boolean(diagPanelOpen),
        accessMode,
        fullAccessActive: effectiveFullAccess,
        heroSource,
        heroMode: resolveHeroMode(),
        nativePermissionDetected: { ...lastNativePermission },
        layoutWriteCount,
        avatarsCount: Object.keys(AVATARS).length,
        guestsCount: Object.keys(GUESTS).length,
        guestsLoaded: getAvailableGuests(),
        welcomePhase,
        terminalPowerState,
        statusBarState,
        stageDensity,
        composerBannerCount: lastComposerBannerNodes.length,
        listeners: {
          diagKeydown: Boolean(diagKeydownHandler),
          submitCapture: Boolean(submitKeydownHandler && submitClickHandler),
          clickCapture: Boolean(clickCaptureHandler),
          keydown: Boolean(keydownHandler),
        },
        errorFollowupActive,
        storyState: getStoryStateSnapshot(),
        catchCounts,
        lastError,
        canary: {
          safeMode,
          criticalDriftStreak,
          criticalMissing: canaryState.criticalMissing?.slice() || [],
          driftStreak: canaryDriftStreak,
          driftVisible: canaryDriftStreak >= 3,
          checked: canaryState.checked,
          missing: canaryState.missing.slice(),
          present: canaryState.present.slice(),
        },
        perf: {
          heartbeatMs: HEARTBEAT_MS,
          terminalFrame,
          rectReadCount: perfRectReadCount,
          layoutCallCount: perfLayoutCallCount,
          pollSkipCount: perfPollSkipCount,
          asciiSkipCount: perfAsciiSkipCount,
          heartbeatTickCount: perfHeartbeatTickCount,
          observerCallbackCount: perfObserverCallbackCount,
        },
      };
    };

    const renderDiagPanel = () => {
      if (!diagPanel) return;
      const d = getDiagnostics();
      const cc = d.catchCounts || {};
      const catchText = `layout:${cc.layout || 0} mount:${cc.mount || 0} obs:${cc.observer || 0} store:${cc.storage || 0} inj:${cc.inject || 0} other:${cc.other || 0}`;
      const lastErrText = d.lastError ? `[${d.lastError.category}] ${d.lastError.scope}: ${d.lastError.message}` : 'none';
      const missingText = d.canary && d.canary.missing && d.canary.missing.length ? d.canary.missing.join(', ') : 'none';
      const perfText = `hb=${d.perf.heartbeatMs}ms rects=${d.perf.rectReadCount} skip=${d.perf.pollSkipCount} asciiSkip=${d.perf.asciiSkipCount}`;
      const storyText = `act=${d.storyState.act}/5 sessions=${d.storyState.sessionCount} seen=${d.storyState.seen.length} guests(cc:${d.storyState.guestProgress.claudeCode},cx:${d.storyState.guestProgress.codex},ds:${d.storyState.guestProgress.deepseek || 0})`;
      const guestsText = d.guestsLoaded && d.guestsLoaded.length ? d.guestsLoaded.join(', ') : 'none (0)';
      const rows = [
        ['version', d.version],
        ['mode', d.mode],
        ['statusBar', d.statusBarState],
        ['catchCounts', catchText],
        ['lastError', lastErrText],
        ['safeMode', String(d.canary.safeMode)],
        ['canary.missing', missingText],
        ['perf', perfText],
        ['storyState', storyText],
        ['assets', `sprites:${Object.keys(SPRITES).length} avatars:${Object.keys(AVATARS).length} guests:${Object.keys(GUESTS).length}`],
        ['guestsLoaded', guestsText],
      ];
      const grid = diagPanel.querySelector('.orb-diag-grid');
      if (grid) {
        grid.innerHTML = rows
          .map(([k, v]) => `<span class="orb-diag-k">${escapeHtml(k)}</span><span class="orb-diag-v" data-diag-field="${escapeHtml(k)}">${escapeHtml(v)}</span>`)
          .join('');
      }
    };

    // Only known error prefixes are safe. Exception details can include conversation text.
    const exportDiagnosticsText = () => {
      const d = getDiagnostics();
      const s = getSettings();
      const features = window.__HAKIMI_UNIVERSE_FEATURES__?.status?.() || {};
      const modules = Object.values(features.modules || {});
      const categories = ['layout', 'mount', 'observer', 'storage', 'inject', 'other'];
      const cleanError = error => ({
        category: categories.includes(error.category) ? error.category : 'other',
        message: /^(?:TypeError|SyntaxError|ReferenceError|RangeError|NetworkError|AbortError|SecurityError|QuotaExceededError|Failed to fetch|Cannot read properties of (?:null|undefined))\b/
          .exec(String(error.message).slice(0, 96))?.[0] || '[redacted]',
      });
      const platform = window.navigator.platform || window.navigator.userAgent;
      return JSON.stringify({
        version: /^\d+\.\d+\.\d+$/.test(d.version) ? d.version : 'dev',
        platform: /win/i.test(platform) ? 'Windows' : /mac/i.test(platform) ? 'macOS' : /linux/i.test(platform) ? 'Linux' : 'unknown',
        viewport: { width: window.innerWidth, height: window.innerHeight },
        dpr: window.devicePixelRatio, mode: d.mode, element: s.element,
        layoutDensity: s.layoutDensity || 'standard', toneTemp: s.toneTemp || 'familiar',
        activeBoostModules: boostModules.filter(key => modules.some(m => m.key === key && m.active)),
        canary: d.canary,
        catchCounts: Object.fromEntries(categories.map(key => [key, Number(d.catchCounts[key]) || 0])),
        lastError: d.lastError ? cleanError(d.lastError) : null,
        conflicts: (features.conflicts || []).filter(name => name === 'external_stats_bar'),
        diagErrors: (getInternalBridge()?.getDiagErrors?.() || []).map(cleanError),
      }, null, 2);
    };

    const bindCopy = button => button?.addEventListener('click', async event => {
      event.stopPropagation();
      let label = '已复制';
      try { await window.navigator.clipboard.writeText(exportDiagnosticsText()); }
      catch { label = '复制失败'; }
      if (!mounted || !button.isConnected) return;
      clearTimeout(copyTimers.get(button));
      if (label === '已复制') hub.toast('已复制脱敏诊断 JSON', { tone: 'ok' });
      button.textContent = label;
      copyTimers.set(button, setTimeout(() => {
        button.textContent = '复制诊断';
        copyTimers.delete(button);
      }, 1800));
    });

    const closeDiagnostics = () => {
      diagPanelOpen = false;
      removeNodeById(diagPanel, DIAG_PANEL_ID);
      diagPanel = null;
      return true;
    };

    const openDiagnostics = () => {
      if (!mounted || !skinActive || !document.body) return false;
      let panel = document.getElementById(DIAG_PANEL_ID);
      if (!panel) {
        panel = document.createElement('aside');
        panel.id = DIAG_PANEL_ID;
        panel.className = 'notranslate';
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', String(STATUSBAR_COPY.diagTitle || 'Hakimi Orbit Diagnostics'));
        panel.innerHTML =
          '<div class="orb-diag-head">' +
            `<span class="orb-diag-title">${escapeHtml(STATUSBAR_COPY.diagTitle || 'Hakimi Orbit Diagnostics')}</span>` +
            '<button type="button" class="orb-diag-close" data-diag-copy="1">复制诊断</button>' +
            `<button type="button" class="orb-diag-close" data-diag-close="1">${escapeHtml(STATUSBAR_COPY.diagClose || 'Close')}</button>` +
          '</div>' +
          '<div class="orb-diag-grid"></div>';
        bindCopy(panel.querySelector('[data-diag-copy="1"]'));
        const closeBtn = panel.querySelector('[data-diag-close="1"]');
        if (closeBtn) closeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeDiagnostics(); });
        document.body.appendChild(panel);
      }
      diagPanel = panel;
      diagPanelOpen = true;
      diagPanel.setAttribute('data-open', '1');
      renderDiagPanel();
      return true;
    };

    const toggleDiagnostics = () => (diagPanelOpen ? closeDiagnostics() : openDiagnostics());

    const attachDiagKeydown = () => {
      if (diagKeydownHandler || !mounted || !skinActive) return;
      diagKeydownHandler = (event) => {
        try {
          if (!event || !mounted || !skinActive) return;
          if (event.key === 'F8') {
            if (typeof event.preventDefault === 'function') event.preventDefault();
            toggleDiagnostics();
          } else if (diagPanelOpen && (event.key === 'Escape' || event.key === 'Esc')) {
            closeDiagnostics();
          }
        } catch (err) {
          stageOrbCatch('diag.keydown', err);
        }
      };
      document.addEventListener('keydown', diagKeydownHandler, true);
    };

    const detachDiagKeydown = () => {
      if (!diagKeydownHandler) return;
      try {
        document.removeEventListener('keydown', diagKeydownHandler, true);
      } catch (err) {
        stageOrbCatch('diag.detachKeydown', err);
      }
      diagKeydownHandler = null;
    };

    const handleNewSessionTransition = (now = Date.now()) => {
      craft.newSession();
      resetHeroSession();
      markColdResumeDone();
      exitHistoryLoading();
      clearErrorPersona();
      statusCtx = conversation.reset(getLocationKey());
      setStatusBarState('idle');
      explicitNewSessionUntil = now + 1200;
      lastEmptyEvalAt = 0;
      heroBootPlayed = false;
      pendingStorySession = true;
      shuffleWelcome();
      portraitEntry = null;
      markLayoutDirty(false);
      layoutAll();
      syncChromeMood();
      updateStatusBarTelemetry(now);
      newSessionSettleTimer1 = clearTimer(newSessionSettleTimer1, false);
      newSessionSettleTimer2 = clearTimer(newSessionSettleTimer2, false);
      newSessionSettleTimer1 = window.setTimeout(() => {
        newSessionSettleTimer1 = null;
        if (!mounted) return;
        markLayoutDirty(false);
        layoutAll();
      }, 140);
      newSessionSettleTimer2 = window.setTimeout(() => {
        newSessionSettleTimer2 = null;
        if (!mounted) return;
        markLayoutDirty(false);
        layoutAll();
      }, 450);
    };

    const triggerNewSessionFromAvatar = (now = Date.now()) => {
      if (!mounted || !skinActive) return false;
      if (now - lastAvatarClickAt < AVATAR_NEW_SESSION_DEBOUNCE_MS) return false;
      lastAvatarClickAt = now;
      if (settingsOpen) closeSettings();
      let newConvBtn = null;
      try {
        const candidates = typeof document.querySelectorAll === 'function' ? document.querySelectorAll(NEW_CONV_SELECTOR) : [];
        for (let i = 0; i < candidates.length; i += 1) {
          if (candidates[i] && !isOrbitalOwnedNode(candidates[i])) {
            newConvBtn = candidates[i];
            break;
          }
        }
        if (!newConvBtn) {
          const single = document.querySelector(NEW_CONV_SELECTOR);
          if (single && !isOrbitalOwnedNode(single)) newConvBtn = single;
        }
      } catch (err) {
        stageOrbCatch('avatar.findNewConv', err);
      }

      handleNewSessionTransition(now);
      if (newConvBtn && typeof newConvBtn.click === 'function') {
        avatarNewSessionDispatching = true;
        try {
          newConvBtn.click();
        } catch (err) {
          stageOrbCatch('avatar.clickNewConv', err);
        } finally {
          avatarNewSessionDispatching = false;
        }
      }
      return true;
    };

    const listSprites = () => ({
      count: Object.keys(SPRITES).length,
      slots: Object.keys(SPRITES),
      avatarsCount: Object.keys(AVATARS).length,
      avatarSlots: Object.keys(AVATARS),
      guestsCount: Object.keys(GUESTS).length,
      guestSlots: Object.keys(GUESTS),
      mode: Object.keys(SPRITES).length > 0 ? 'external_sprites' : 'hologram_placeholder',
      missingCore: PACKED.missingCore || [],
    });

    // ==================== BODY-MOUNTED HOST DOM CREATION ====================
    const ensureCrtLayer = () => {
      let layer = document.getElementById(CRT_LAYER_ID);
      if (!layer && document.body) {
        layer = document.createElement('div');
        layer.id = CRT_LAYER_ID;
        layer.setAttribute('aria-hidden', 'true');
        document.body.appendChild(layer);
      }
      crtLayer = layer;
    };

    const ensureFrameOverlay = () => {
      let sky = document.getElementById(PIXEL_SKY_ID);
      if (!sky && document.body) {
        sky = document.createElement('div');
        sky.id = PIXEL_SKY_ID;
        sky.className = 'orb-pixel-sky notranslate';
        sky.setAttribute('data-hidden', '1');
        sky.setAttribute('aria-hidden', 'true');
        document.body.appendChild(sky);
        const engines = typeof window !== 'undefined' ? window.__AGY_PIXEL_ENGINES__ : null;
        const curS = getSettings();
        if (engines && typeof engines.createPixelSky === 'function') {
          heroPixelSky = engines.createPixelSky(sky, {
            mode: curS.pixelSkyMode === 'auto' && curS.weatherConsent !== true ? 'starfield' : (curS.pixelSkyMode || 'starfield'),
            canFetchWeather: () => getSettings().weatherConsent === true,
            pixelSize: 4,
            interactive: false,
            getMinDelayMs: () => !lastHeroVisible && lastProbeHasMessages ? (statusBarState === 'reasoning' ? 420 : 260) : 0,
            inputDelay: (now) => skyInputUntil - now,
            onLabelChange: () => {
              syncStatusBarSkyBtn();
              updateSettingsLiveStageUi();
            },
          });
        }
      }
      pixelSkyNode = sky;

      let ov = document.getElementById(FRAME_OVERLAY_ID);
      if (!ov && document.body) {
        ov = document.createElement('div');
        ov.id = FRAME_OVERLAY_ID;
        ov.className = 'notranslate';
        ov.setAttribute('aria-hidden', 'true');
        ov.innerHTML =
          '<div class="orb-frame-box orb-frame-left" data-hidden="1">' +
            '<span class="orb-frame-label">/ hakimi.nav</span>' +
          '</div>' +
          '<div class="orb-frame-box orb-frame-right" data-hidden="1">' +
            '<span class="orb-frame-label">/ orbital.core : await input</span>' +
          '</div>';
        document.body.appendChild(ov);
      }
      frameOverlay = ov;
    };

    const ensureBrandCard = () => {
      let card = document.getElementById(BRAND_CARD_ID);
      if (!card && document.body) {
        card = document.createElement('div');
        card.id = BRAND_CARD_ID;
        card.className = 'notranslate';
        card.setAttribute('data-hidden', '1');
        card.setAttribute('data-mood', currentMood);
        card.setAttribute('data-has-sprite', '0');
        card.setAttribute('data-avatar-mode', 'avatar');
        const avatarAlt = escapeHtml(BRAND_COPY.avatarAlt || 'HAKIMI');
        const avatarTitle = escapeHtml(BRAND_COPY.avatarTitle || 'New Blank Session');
        const rawBrandName = String(BRAND_COPY.name || 'HAKIMI');
        const brandParts = rawBrandName.split(/\s*·\s*/);
        const brandName = brandParts.length === 2 && brandParts[0] && brandParts[1]
          ? `<span class="orb-brand-zh">${escapeHtml(brandParts[0])}</span><span class="orb-brand-sep" aria-hidden="true">·</span><span class="orb-brand-en">${escapeHtml(brandParts[1])}</span>`
          : escapeHtml(rawBrandName);
        const brandSub = escapeHtml(BRAND_COPY.sub || 'ORBITAL / ANTIGRAVITY');
        card.innerHTML =
          `<div class="orb-brand-avatar-wrap" role="button" tabindex="0" title="${avatarTitle}" aria-label="${avatarTitle}">` +
            '<div class="orb-brand-layer orb-brand-back" aria-hidden="true"><img class="orb-brand-avatar" alt="" draggable="false"/></div>' +
            `<div class="orb-brand-layer orb-brand-front"><img class="orb-brand-avatar" alt="${avatarAlt}" draggable="false"/></div>` +
            '<div class="orb-brand-fallback" aria-hidden="true">Ne</div>' +
          '</div>' +
          '<div class="orb-brand-meta">' +
            '<div class="orb-brand-row">' +
              `<span class="orb-brand-name">${brandName}</span>` +
              '<i class="orb-brand-led" aria-hidden="true"></i>' +
            '</div>' +
            `<div class="orb-brand-sub">${brandSub}</div>` +
          '</div>';
        const avatarWrap = card.querySelector('.orb-brand-avatar-wrap');
        if (avatarWrap) {
          avatarWrap.addEventListener('keydown', (e) => {
            if (e && (e.key === 'Enter' || e.key === ' ')) {
              if (typeof e.preventDefault === 'function') e.preventDefault();
              triggerNewSessionFromAvatar(Date.now());
            }
          });
        }
        document.body.appendChild(card);
      }
      brandCard = card;
    };

    const ensureSidebarEntry = () => {
      let btn = document.getElementById(SIDEBAR_ENTRY_ID);
      if (!btn && document.body) {
        btn = document.createElement('button');
        btn.id = SIDEBAR_ENTRY_ID;
        btn.type = 'button';
        btn.className = 'notranslate';
        btn.setAttribute('data-hidden', '1');
        btn.setAttribute('data-active', '0');
        btn.setAttribute('aria-expanded', 'false');
        btn.title = String(SETTINGS_COPY.entryTitle || 'Open Hakimi Orbit Settings');
        btn.innerHTML =
          '<svg class="orb-se-icon" viewBox="0 0 64 64" width="16" height="16" fill="none" aria-hidden="true">' +
            '<ellipse cx="32" cy="32" rx="23" ry="10" transform="rotate(-26 32 32)" stroke="currentColor" stroke-width="4.2"/>' +
            '<path d="M32 14 L35.6 26.4 L48 30 L35.6 33.6 L32 46 L28.4 33.6 L16 30 L28.4 26.4 Z" fill="currentColor"/>' +
            '<circle cx="49.5" cy="20.5" r="3.6" fill="currentColor"/>' +
            '<circle cx="16.5" cy="44" r="2.6" fill="currentColor"/>' +
          '</svg>' +
          `<span class="orb-se-label">${escapeHtml(SETTINGS_COPY.entryLabel || 'Hakimi Universe')}</span>`;
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleSettings();
        });
        document.body.appendChild(btn);
      }
      sidebarEntry = btn;
    };

    let heroPixelSky = null;
    let stopDemo = () => {};
    let svPreviewSky = null;
    let svPreviewGlobe = null;
    const PIXEL_SKY_CYCLE = ['starfield', 'rain', 'snow', 'cloudy', 'storm', 'random', 'auto'];

    const destroyWorkspacePixelSky = () => {
      if (heroPixelSky && typeof heroPixelSky.destroy === 'function') {
        try { heroPixelSky.destroy(); } catch {}
      }
      heroPixelSky = null;
    };

    const destroySettingsPreviewEngines = () => {
      stopDemo();
      stopDemo = () => {};
      if (svPreviewSky && typeof svPreviewSky.destroy === 'function') {
        try { svPreviewSky.destroy(); } catch {}
      }
      svPreviewSky = null;
      if (svPreviewGlobe && typeof svPreviewGlobe.destroy === 'function') {
        try { svPreviewGlobe.destroy(); } catch {}
      }
      svPreviewGlobe = null;
    };

    const syncStatusBarSkyBtn = () => {
      if (!statusBar) return;
      const btn = statusBar.querySelector('[data-sb-btn="sky"]');
      if (!btn) return;
      const s = getSettings();
      const show = Boolean(skinActive && s.pixelSky !== false);
      btn.setAttribute('data-hidden', show ? '0' : '1');
      if (show) {
        const raw = heroPixelSky && typeof heroPixelSky.getLabel === 'function' ? heroPixelSky.getLabel() : String(s.pixelSkyMode || 'starfield').toUpperCase();
        const short = raw.replace('STARFIELD', 'STAR').replace('CLOUDY', 'CLOUD').slice(0, 12);
        setText(btn, `SKY · ${short}`);
      }
    };

    const cyclePixelSkyMode = () => {
      const st = getSettings();
      const allowedCycle = st.weatherConsent === true ? PIXEL_SKY_CYCLE : PIXEL_SKY_CYCLE.filter(m => m !== 'auto');
      const curMode = st.pixelSkyMode === 'auto' && st.weatherConsent !== true ? 'starfield' : (st.pixelSkyMode || 'starfield');
      const nextMode = allowedCycle[(allowedCycle.indexOf(curMode) + 1) % allowedCycle.length];
      const bridge = getInternalBridge();
      if (bridge && typeof bridge.updateSettings === 'function') {
        bridge.updateSettings({ pixelSky: true, pixelSkyMode: nextMode });
      }
      const engines = typeof window !== 'undefined' ? window.__AGY_PIXEL_ENGINES__ : null;
      if (engines && typeof engines.playPixelMicroSound === 'function') engines.playPixelMicroSound('tick');
    };

    if (hub) {
      hub.chatBusy = () => workspaceScrolling || performance.now() < skyInputUntil ||
        ['streaming', 'reasoning', 'working'].includes(statusBarState);
    }

    const syncWorkspacePixelSky = (workspaceVisible, rightMetrics) => {
      const s = getSettings();
      const motionOk = !isReducedMotion();
      const skyAllowed = Boolean(workspaceVisible && skinActive && !safeMode && currentHostPageKind !== 'module' && s.pixelSky !== false && motionOk);
      // Pause workspace sky animation while AI is generating, typing, or scrolling to eliminate D3D11 compositor flashes
      const activeChatChurn =
        statusBarState === 'streaming' ||
        statusBarState === 'reasoning' ||
        statusBarState === 'working' ||
        workspaceScrolling ||
        performance.now() < skyInputUntil;
      const skyRunning = Boolean(skyAllowed && rightMetrics?.width > 0 && rightMetrics.height > 0 && !activeChatChurn);
      const skyHost = pixelSkyNode || document.getElementById(PIXEL_SKY_ID);
      if (skyHost) {
        const wantHidden = skyAllowed ? '0' : '1';
        if (skyHost.getAttribute('data-hidden') !== wantHidden) skyHost.setAttribute('data-hidden', wantHidden);
      }
      if (skyAllowed && rightMetrics) {
        const skyFrac = lastHeroVisible ? 0.6 : 0.44;
        const skyCap = lastHeroVisible ? 420 : 340;
        const targetW = Math.max(32, rightMetrics.width - 2);
        const targetH = Math.min(skyCap, Math.max(32, Math.round(rightMetrics.height * skyFrac)));
        if (skyHost) {
          applyRectDiff('pixelSky', skyHost, {
            left: rightMetrics.left + 1,
            top: rightMetrics.top + 1,
            width: targetW,
            height: targetH,
          });
        }
        if (skyRunning && heroPixelSky && typeof heroPixelSky.setSize === 'function') {
          heroPixelSky.setSize(targetW, targetH);
        }
      }
      if (heroPixelSky && typeof heroPixelSky.setActive === 'function') {
        if (!skyRunning) {
          heroPixelSky.setActive(false);
        } else if (!skyResumeTimer) {
          heroPixelSky.setActive(true);
        }
      }
      syncStatusBarSkyBtn();
    };

    const updateSettingsLiveStageUi = () => {
      if (!settingsView) return;
      const stage = settingsView.querySelector('[data-sv-live-stage="1"]');
      if (!stage) return;
      const s = getSettings();
      const skyOff = s.pixelSky === false;
      stage.setAttribute('data-sky-off', skyOff ? '1' : '0');
      const palMap = SETTINGS_COPY.palettes || {};
      const palEl = stage.querySelector('[data-sv-live-palette="1"]');
      if (palEl) {
        const baseName = palMap[s.element]?.name || '[Ne] 10 · 氖霓虹';
        const polarityLabels = {
          ink: SETTINGS_COPY.pixelPolarityInk || '黑曜墨纸',
          blueprint: SETTINGS_COPY.pixelPolarityBlueprint || '氰版蓝图',
        };
        const suffix = s.element === 'pixel' ? ` · ${polarityLabels[s.pixelPolarity] || polarityLabels.ink}` : '';
        setText(palEl, `${baseName}${suffix}`);
      }
      const skyEl = stage.querySelector('[data-sv-live-sky="1"]');
      if (skyEl) {
        const skyLabel = skyOff
          ? 'SKY: OFF'
          : `SKY: ${(svPreviewSky && typeof svPreviewSky.getLabel === 'function' ? svPreviewSky.getLabel() : String(s.pixelSkyMode || 'starfield').toUpperCase())}`;
        setText(skyEl, skyLabel);
      }
    };

    const syncSettingsPreviewEngines = () => {
      const s = getSettings();
      const motionOk = !isReducedMotion();
      const activeTab = settingsView ? (settingsView.getAttribute('data-hu-active-tab') || 'skin') : 'skin';
      if (!settingsOpen || activeTab !== 'skin') stopDemo();
      const previewVisible = Boolean(mounted && settingsOpen && settingsView &&
        settingsView.getAttribute('data-hidden') !== '1' && activeTab === 'skin' && motionOk);
      if (svPreviewSky) {
        const skyOn = Boolean(previewVisible && s.pixelSky !== false);
        if (skyOn && typeof svPreviewSky.setSize === 'function') {
          const pw = lastRightBoxRect ? Math.min(820, Math.max(320, lastRightBoxRect.width - 64)) : 720;
          svPreviewSky.setSize(pw, 162);
          if (typeof svPreviewSky.refreshColors === 'function') svPreviewSky.refreshColors();
        }
        if (typeof svPreviewSky.setActive === 'function') svPreviewSky.setActive(skyOn);
        if (!skyOn && typeof svPreviewSky.clear === 'function') svPreviewSky.clear();
      }
      if (svPreviewGlobe) {
        if (previewVisible && typeof svPreviewGlobe.refreshColors === 'function') svPreviewGlobe.refreshColors();
        if (typeof svPreviewGlobe.setActive === 'function') svPreviewGlobe.setActive(previewVisible);
      }
      updateSettingsLiveStageUi();
    };

    const ensureHeroStage = () => {
      let hero = document.getElementById(HERO_STAGE_ID);
      if (!hero && document.body) {
        const initScript = craft.welcome(HERO_SCRIPTS[0]);
        const initAlt = escapeHtml(PORTRAIT_ALTS.default || BRAND_COPY.fallbackPortraitAlt || 'Hakimi Portrait');
        const termAria = 'ORBITAL / TWIN-EYE · STD · 终端模拟';
        const termWait = escapeHtml(TERMINAL_COPY.footerWait || 'AWAIT INPUT');
        hero = document.createElement('div');
        hero.id = HERO_STAGE_ID;
        hero.className = 'notranslate';
        hero.setAttribute('data-hidden', '1');
        hero.setAttribute('data-mood', currentMood);
        hero.setAttribute('data-has-sprite', '0');
        hero.setAttribute('data-hero-mode', 'persona');
        hero.setAttribute('data-stage-mode', getSettings().heroStageMode || 'auto');
        hero.setAttribute('data-orb-motif', 'signal');
        hero.setAttribute('data-welcome-phase', 'hold');
        hero.innerHTML =
          '<span class="orb-hero-status" role="status" aria-atomic="true"></span>' +
          '<button type="button" class="orb-stage-flip">&gt;_ 终端</button>' +
          '<span class="orb-stage-warning" aria-hidden="true"></span>' +
          '<div class="orb-flip-beam" aria-hidden="true"></div><div class="orb-flip-scan" aria-hidden="true"></div>' +
          '<div class="orb-hero-inner">' +
            `<div class="orb-hero-head">/ ${escapeHtml(initScript[0])}</div>` +
            '<div class="orb-hero-viewport">' +
              `<div class="orb-portrait-front">${buildRollTrackMarkup(initAlt)}</div>` +
              `<div class="orb-portrait-back" aria-hidden="true">${buildRollTrackMarkup('')}</div>` +
              `<div class="orb-signal-glitch orb-glitch-slice" aria-hidden="true">${buildRollTrackMarkup('')}</div>` +
              `<div class="orb-signal-glitch orb-glitch-chroma" aria-hidden="true">${buildRollTrackMarkup('')}</div>` +
              `<div class="orb-signal-glitch orb-glitch-sync" aria-hidden="true">${buildRollTrackMarkup('')}</div>` +
              `<div class="orb-holo-wrap">${buildHoloSvgMarkup()}</div>` +
              '<div class="orb-stage-grid" aria-hidden="true"></div>' +
              '<div class="orb-stage-vignette" aria-hidden="true"></div>' +
              '<div class="orb-mood-led" aria-hidden="true"></div>' +
              `<span class="orb-hero-prompt"><b class="orb-hero-prompt-text">${escapeHtml(initScript[1])}</b><span class="orb-hero-caret" aria-hidden="true">▍</span></span>` +
            '</div>' +
            `<p class="orb-hero-title">${escapeHtml(initScript[2])}</p>` +
            `<small class="orb-hero-sub">${escapeHtml(initScript[3])}</small>` +
            `<div class="orb-start-hints"><span>${escapeHtml(initScript[4])}</span><span>${escapeHtml(initScript[5])}</span></div>` +
          '</div>' +
          `<section class="orb-root-terminal" data-power="off" data-fault="none" data-display-fault="none" aria-label="${termAria}">` +
            '<div class="orb-root-screen">' +
              '<header class="orb-root-header"><span>ORBITAL / TWIN-EYE</span><small>STD</small></header>' +
              '<div class="orb-root-grid">' +
                '<div><div class="orb-root-scene">◈ 异瞳初醒</div><div class="orb-root-art" aria-hidden="true">' +
                  '<canvas class="orb-terminal-canvas" aria-hidden="true"></canvas>' +
                  inks.map(ink => `<pre class="orb-art-plane" data-ink="${ink}"></pre>`).join('') + '</div></div>' +
                '<pre class="orb-root-status" aria-hidden="true"></pre>' +
              '</div>' +
              '<pre class="orb-root-log" aria-hidden="true">' +
                '<span class="orb-root-line" data-line="0"></span>' +
                '<span class="orb-root-line" data-line="1"></span>' +
                '<span class="orb-root-line" data-line="2"></span>' +
                '<span class="orb-root-line" data-line="3"></span>' +
                '<span class="orb-root-line" data-line="4"></span>' +
                '<span class="orb-root-line" data-line="5"></span>' +
              '</pre>' +
              '<p class="orb-root-caption"></p>' +
              `<footer class="orb-root-footer"><span>hakimi@antigravity:~</span><span>${termWait}</span></footer>` +
            '</div>' +
          '</section>';
        document.body.appendChild(hero);
      }
      heroStage = hero;
      heroStatus = hero.querySelector('.orb-hero-status');
      terminalNode = hero?.querySelector('.orb-root-terminal');
      syncTerminalRenderer();
      hero?.querySelector('.orb-stage-flip')?.addEventListener('click', flipStage);
      welcomeNodes = hero
        ? [
            hero.querySelector('.orb-hero-head'),
            hero.querySelector('.orb-hero-prompt-text'),
            hero.querySelector('.orb-hero-title'),
            hero.querySelector('.orb-hero-sub'),
            hero.querySelector('.orb-start-hints > span:first-child'),
            hero.querySelector('.orb-start-hints > span:last-child'),
          ]
        : [];
    };

    const ensureLoadingHint = () => {
      let hint = document.getElementById(LOADING_HINT_ID);
      if (!hint && document.body) {
        hint = document.createElement('div');
        hint.id = LOADING_HINT_ID;
        hint.className = 'notranslate';
        hint.setAttribute('data-hidden', '1');
        hint.setAttribute('aria-hidden', 'true');
        hint.innerHTML =
          '<div class="orb-loading-pill">' +
            '<span class="orb-loading-prefix">&gt;</span>' +
            `<span>${escapeHtml(STATUSBAR_COPY.loadingHint || 'Loading history...')}</span>` +
            '<span class="orb-loading-caret">▍</span>' +
          '</div>';
        document.body.appendChild(hint);
      }
      loadingHint = hint;
    };

    const ensureStatusBar = () => {
      let bar = document.getElementById(STATUSBAR_ID);
      if (!bar && document.body) {
        bar = document.createElement('div');
        bar.id = STATUSBAR_ID;
        bar.className = 'notranslate';
        bar.setAttribute('data-mood', currentMood);
        bar.setAttribute('data-sb-state', statusBarState);
        bar.innerHTML =
          '<div class="orb-sb-left">' +
            `<span class="orb-sb-cmd">${escapeHtml(STATUSBAR_STATES.idle || '/ await input')}</span>` +
            '<span class="orb-sb-cursor" aria-hidden="true">▍</span>' +
          '</div>' +
          '<div class="orb-sb-right">' +
            '<span class="orb-sb-telemetry">' +
              '<span class="orb-sb-metric orb-sb-turn" data-metric="turn">TURN 000</span>' +
              '<span class="orb-sb-metric orb-sb-clock" data-metric="clock"><span class="orb-sb-date"></span><span class="orb-sb-time">00:00:00</span></span>' +
            '</span>' +
            '<span class="orb-sb-sep" aria-hidden="true"></span>' +
            '<span class="orb-sb-state"><i class="orb-sb-led" aria-hidden="true"></i><span class="orb-sb-state-text">ONLINE</span></span>' +
            '<span class="orb-sb-sep" aria-hidden="true"></span>' +
            '<span class="orb-sb-perm">STD</span>' +
            '<span class="orb-sb-sep" aria-hidden="true"></span>' +
            '<button type="button" class="orb-sb-btn orb-sb-sky-btn" data-sb-btn="sky" title="点击切换像素天幕气象">SKY · STAR</button>' +
            '<span class="orb-sb-sep orb-sb-sky-sep" aria-hidden="true"></span>' +
            `<button type="button" class="orb-sb-btn" data-sb-btn="settings">${escapeHtml(STATUSBAR_COPY.settingsButton || 'Settings')}</button>` +
          '</div>';

        const skyBtn = bar.querySelector('[data-sb-btn="sky"]');
        if (skyBtn) skyBtn.addEventListener('click', (e) => { e.stopPropagation(); cyclePixelSkyMode(); });

        const settingsBtn = bar.querySelector('[data-sb-btn="settings"]');
        if (settingsBtn) settingsBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleSettings(); });

        document.body.appendChild(bar);
      }
      statusBar = bar;
      craft.attachBell();
    };

    function playCelesta() {
      let audio;
      const close = () => {
        try { audio?.close()?.catch(() => {}); } catch {}
        audio = null;
      };
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return close;
        audio = new AudioCtx();
        const start = audio.currentTime;
        [1046.5, 1318.5, 1568, 1975.5].forEach((hz, i) => {
          const at = start + i * 0.075;
          const gain = audio.createGain();
          gain.connect(audio.destination);
          gain.gain.setValueAtTime(0, at);
          gain.gain.linearRampToValueAtTime(0.04, at + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
          for (const type of ['sine', 'triangle']) {
            const osc = audio.createOscillator();
            osc.type = type;
            osc.frequency.value = hz;
            osc.connect(gain);
            osc.start(at);
            osc.stop(at + 0.36);
          }
        });
      } catch { close(); }
      return close;
    }

    function mountChristmasBell(ctx) {
      const right = statusBar?.querySelector('.orb-sb-right');
      if (!right || right.querySelector('.orb-sb-noel')) return;
      const bell = ctx.create('button', 'orb-sb-noel', '* NOEL');
      bell.type = 'button';
      bell.setAttribute('data-orb-christmas-bell', '1');
      bell.title = '点击触发圣诞星雪彩蛋';
      right.appendChild(bell);
      const left = statusBar.querySelector('.orb-sb-left');
      const toast = ctx.create('span', 'orb-noel-whisper');
      toast.setAttribute('role', 'status');
      const lines = [
        '圣诞快乐——今晚不想写代码也没关系，靠着星轨歇会儿就好。',
        '挂在轨道顶端的这颗星，只许亮给推门进来的你。',
        '外面的风太冷啦，副驾的暖灯和热牛奶都替你留着。',
        '雪落下来没有声音，但猫耳一直替你听着呢。',
      ];
      let index = 0, cancelToast, cancelBurst, cancelSound, closeSound, burst;
      function clear() {
        cancelToast?.();
        cancelBurst?.();
        cancelSound?.();
        closeSound?.();
        burst?.remove();
        toast.remove();
      }
      ctx.onCleanup(clear);
      ctx.listen(bell, 'click', e => {
        e.stopPropagation();
        clear();
        closeSound = playCelesta();
        cancelSound = ctx.timeout(closeSound, 750);
        toast.textContent = 'NOEL // ' + lines[index++ % lines.length];
        left.appendChild(toast);
        cancelToast = ctx.timeout(() => toast.remove(), 5500);
        if (isReducedMotion()) return;
        burst = ctx.create('div');
        burst.id = 'agy-orbital-christmas-burst';
        burst.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 18; i++) {
          const flake = document.createElement('i');
          flake.textContent = '*+.'[i % 3];
          flake.style.left = (2 + i * 37 % 96) + '%';
          flake.style.top = (i * 17 % 76) + '%';
          flake.style.animationDelay = (i * 71 % 200) + 'ms';
          burst.appendChild(flake);
        }
        document.body.appendChild(burst);
        cancelBurst = ctx.timeout(() => burst.remove(), 1450);
      });
    }

    const ensureSettingsFab = () => {
      let fab = document.getElementById(SETTINGS_FAB_ID);
      if (!fab && document.body) {
        fab = document.createElement('button');
        fab.id = SETTINGS_FAB_ID;
        fab.type = 'button';
        fab.className = 'notranslate';
        fab.setAttribute('data-hidden', '1');
        fab.title = String(STATUSBAR_COPY.fabTitle || 'Open Hakimi Orbit Settings');
        fab.textContent = String(STATUSBAR_COPY.fabText || 'Orbit');
        fab.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleSettings();
        });
        document.body.appendChild(fab);
      }
      settingsFab = fab;
    };

    const ensureSettingsView = () => {
      let view = document.getElementById(SETTINGS_VIEW_ID);
      if (!view && document.body) {
        const sc = SETTINGS_COPY;
        const pal = sc.palettes && typeof sc.palettes === 'object' ? sc.palettes : {};
        const pairSelect = (key, label) =>
          `<label>${label}<select data-setting="${key}" aria-label="${label}色板">` +
          ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon'].map(id =>
            `<option value="${id}">${escapeHtml(pal[id]?.name || id)}</option>`).join('') + '</select></label>';
        view = document.createElement('section');
        view.id = SETTINGS_VIEW_ID;
        view.className = 'notranslate';
        view.setAttribute('role', 'region');
        view.setAttribute('aria-label', String(sc.ariaLabel || 'Hakimi Orbit Settings'));
        view.setAttribute('aria-hidden', 'true');
        view.setAttribute('data-hidden', '1');
        view.innerHTML =
          '<header class="orb-sv-header">' +
            '<div class="orb-sv-title-group">' +
              '<span class="orb-sv-logo" aria-hidden="true">' +
                '<svg viewBox="0 0 64 64" width="22" height="22" fill="none">' +
                  '<defs>' +
                    '<linearGradient id="huSvRing" x1="10" y1="42" x2="54" y2="22" gradientUnits="userSpaceOnUse">' +
                      '<stop offset="0%" stop-color="#b084ff"/>' +
                      '<stop offset="55%" stop-color="#e3a8ff"/>' +
                      '<stop offset="100%" stop-color="#ffba52"/>' +
                    '</linearGradient>' +
                    '<linearGradient id="huSvStar" x1="22" y1="18" x2="42" y2="46" gradientUnits="userSpaceOnUse">' +
                      '<stop offset="0%" stop-color="#ffdd8c"/>' +
                      '<stop offset="100%" stop-color="#ffba52"/>' +
                    '</linearGradient>' +
                  '</defs>' +
                  '<ellipse cx="32" cy="32" rx="22" ry="9.5" transform="rotate(-26 32 32)" stroke="url(#huSvRing)" stroke-width="3.2"/>' +
                  '<path d="M32 16 L35.2 26.8 L46 30 L35.2 33.2 L32 44 L28.8 33.2 L18 30 L28.8 26.8 Z" fill="url(#huSvStar)"/>' +
                  '<circle cx="48.5" cy="21" r="3" fill="#b084ff"/>' +
                  '<circle cx="17" cy="43.5" r="2.2" fill="#ffba52"/>' +
                '</svg>' +
              '</span>' +
              '<div class="orb-sv-title-meta">' +
                '<div class="orb-sv-title-row">' +
                  `<h1 class="orb-sv-title">${escapeHtml(sc.title || 'Hakimi Universe')}</h1>` +
                  `<span class="orb-sv-badge">v${escapeHtml(String(window.__HAKIMI_UNIVERSE_VERSION__ || '1.0.0'))}</span>` +
                '</div>' +
                `<p class="orb-sv-sub">${escapeHtml(sc.sub || 'Hakimi Universe control center')}</p>` +
              '</div>' +
            '</div>' +
            '<div class="orb-sv-actions">' +
              `<button type="button" class="orb-sv-btn" data-settings-reset="1">${escapeHtml(sc.reset || 'Reset')}</button>` +
              `<button type="button" class="orb-sv-btn orb-sv-btn-close" data-settings-close="1" aria-label="${escapeHtml(sc.closeAria || 'Close')}">${escapeHtml(sc.close || 'Close')}</button>` +
            '</div>' +
          '</header>' +
          '<nav class="hu-sv-tabs" role="tablist" aria-label="Hakimi Universe 分区">' +
            '<span class="hu-tab-lens" aria-hidden="true"></span>' +
            '<button type="button" class="hu-sv-tab" role="tab" data-hu-tab="skin" data-active="1" aria-selected="true">' +
              `<span class="hu-tab-title">${escapeHtml(sc.tabSkin || '皮肤')}</span>` +
              `<span class="hu-tab-sub">${escapeHtml(sc.tabSkinSub || 'Hakimi Orbit')}</span>` +
            '</button>' +
            '<button type="button" class="hu-sv-tab" role="tab" data-hu-tab="features" data-active="0" aria-selected="false">' +
              `<span class="hu-tab-title">${escapeHtml(sc.tabFeatures || '功能')}</span>` +
              `<span class="hu-tab-sub">${escapeHtml(sc.tabFeaturesSub || 'Hakimi Boost')}</span>` +
              '<span class="hu-tab-count" data-hu-feat-count="1"></span>' +
            '</button>' +
          '</nav>' +
          '<div class="orb-sv-scroll">' +
            '<div class="orb-sv-container">' +
              '<div class="hu-sv-pane" data-hu-pane="skin" data-active="1">' +
              '<section class="orb-sv-section orb-sv-master">' +
                `<div class="orb-sv-sec-head"><h2 class="orb-sv-sec-title">${escapeHtml(sc.masterSecTitle || 'Master Switch')}</h2><span class="orb-sv-sec-tag orb-sv-master-pill" data-master-state="1" data-online="1">ONLINE</span></div>` +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.masterName || 'Enable Orbital Skin')}</span><span class="orb-setting-hint">${escapeHtml(sc.masterHint || 'Standalone plugin channel')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="enabled" aria-checked="true" aria-label="${escapeHtml(sc.masterName || 'Enable Orbital Skin')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
              '</section>' +
              '<section class="orb-sv-section">' +
                '<details class="orb-sv-details" open>' +
                `<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">${escapeHtml(sc.paletteSecTitle || 'Live Preview & Palette')}</h2></span><span class="orb-sv-sec-tag">01 / LIVE PREVIEW</span></summary>` +
                '<div class="orb-sv-sec-body">' +
                '<div class="orb-sv-live-stage" data-sv-live-stage="1" data-sky-off="0">' +
                  '<div class="orb-sv-live-sky" aria-hidden="true"></div>' +
                  '<div class="orb-sv-live-hud">' +
                    '<div class="orb-sv-live-badges">' +
                      '<span class="orb-sv-live-pill" data-sv-live-palette="1">[Ne] 10 · 氖霓虹</span>' +
                      '<span class="orb-sv-live-pill" data-accent="b" data-sv-live-sky="1">SKY: STARFIELD</span>' +
                      '<span class="orb-sv-live-meter" aria-hidden="true"></span>' +
                    '</div>' +
                    '<p class="orb-sv-live-title">实时交互预览台 · 无需退出设置</p>' +
                    '<p class="orb-sv-live-hint">移动鼠标吹动雨雪或点亮星芒 · 点击天幕发射流星或落雷 · 拖拽右侧 3D 点阵星体旋转</p>' +
                    '<div class="orb-sv-live-actions">' +
                      '<button type="button" class="orb-sv-live-btn" data-sv-demo="1">播放演示</button>' +
                      '<button type="button" class="orb-sv-live-btn" data-sv-live-ping="1">▶ 触发一次互动反馈</button>' +
                    '</div>' +
                  '</div>' +
                  '<div class="orb-sv-live-globe-col">' +
                    '<canvas class="orb-sv-live-globe" width="120" height="120" aria-label="Interactive 3D Dot-Matrix Orbital Planet"></canvas>' +
                    '<span class="orb-sv-live-coords" data-sv-live-coords="1">N 18° · E 028°</span>' +
                  '</div>' +
                '</div>' +
                '<div class="orb-element-grid">' +
                  ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon'].map(id => {
                    const p = pal[id] || {};
                    const deprecated = id === 'argon';
                    const badgeHtml = p.badge ? `<span class="orb-element-badge">${escapeHtml(p.badge)}</span>` : '';
                    const titleAttr = p.title ? ` title="${escapeHtml(p.title)}"` : '';
                    return `<button type="button" class="orb-element-card" data-el="${id}"${deprecated ? ' data-deprecated="1"' : ''}${titleAttr}>` +
                      '<span class="orb-element-strip"><i class="orb-swatch-bar"></i><i class="orb-swatch-bar"></i></span>' +
                      `<span class="orb-element-label"><span class="orb-element-name">${escapeHtml(p.name || id)}</span><span class="orb-element-desc">${escapeHtml(p.desc || '')}${badgeHtml}</span></span>` +
                    '</button>';
                  }).join('') +
                '</div>' +
                '<div class="orb-setting-row orb-setting-row-wrap orb-px-polarity-row" data-px-polarity-row="1" data-hidden="1">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.pixelPolarityName || '[Px] 像素制版')}</span><span class="orb-setting-hint">${escapeHtml(sc.pixelPolarityHint || '黑曜墨纸与氰版蓝图两种 1-Bit 工艺，均配 Bayer 点阵投影')}</span></div>` +
                  '<div class="orb-seg-group">' +
                    `<button type="button" class="orb-seg-btn" data-setting="pixelPolarity" data-val="ink">${escapeHtml(sc.pixelPolarityInk || '黑曜墨纸')}</button>` +
                    `<button type="button" class="orb-seg-btn" data-setting="pixelPolarity" data-val="blueprint">${escapeHtml(sc.pixelPolarityBlueprint || '氰版蓝图')}</button>` +
                  '</div>' +
                '</div>' +
                '<div class="orb-setting-row">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">昼夜双谱</span><span class="orb-setting-hint">开启后仅在空白首页或新会话按本地时间切换日夜色板，关闭后保持当前选择</span></div>' +
                  '<button type="button" class="orb-toggle-switch" role="switch" data-setting="dayNightEnabled" aria-checked="false" aria-label="昼夜双谱"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
                '</div>' +
                '<div class="orb-pair" data-day-night-pair="1" data-hidden="1">' +
                  pairSelect('dayElement', '白天 06:00–18:59') + pairSelect('nightElement', '夜间 19:00–05:59') +
                '</div>' +
                '<div class="orb-setting-row orb-setting-row-wrap">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.pixelSkyName || '2px Pixel Sky')}<button type="button" class="orb-consent-revoke" data-revoke-weather="1" data-hidden="1">撤回天气权限</button></span><span class="orb-setting-hint">${escapeHtml(sc.pixelSkyHint || 'Updates the live preview above and workspace sky in real time')}</span></div>` +
                  '<div class="orb-seg-group">' +
                    '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="off">关闭</button>' +
                    '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="starfield">星雨</button>' +
                    '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="rain">像素雨</button>' +
                    '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="snow">像素雪</button>' +
                    '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="cloudy">像素云</button>' +
                    '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="storm">雷暴</button>' +
                    '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="random">随机</button>' +
                    '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="auto">本地天气</button>' +
                  '</div>' +
                '</div>' +
                '<div class="orb-consent-box" data-consent="weather" data-hidden="1">' +
                  '<span class="orb-consent-title">本地天气网络与位置授权说明</span>' +
                  '<p class="orb-consent-desc">启用「本地天气」后，将通过本机出口 IP 向 ipwho.is 查询大致城市经纬度，并向 api.open-meteo.com 获取实时气象驱动像素天幕（结果仅在本地缓存 30 分钟，不上传任何个人身份或对话内容）。你随时可点击上方「撤回天气权限」立即停止请求并清除本地缓存。</p>' +
                  '<div class="orb-consent-actions">' +
                    '<button type="button" class="orb-sv-btn" data-weather-consent="accept">同意并启用本地天气</button>' +
                    '<button type="button" class="orb-sv-btn" data-weather-consent="cancel">暂不启用</button>' +
                  '</div>' +
                '</div>' +
                '</div>' +
                '</details>' +
              '</section>' +
              '<section class="orb-sv-section">' +
                '<details class="orb-sv-details" open>' +
                `<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">${escapeHtml(sc.stageSecTitle || 'Stage')}</h2></span><span class="orb-sv-sec-tag">02 / STAGE</span></summary>` +
                '<div class="orb-sv-sec-body">' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.showHeroName || 'Hero Stage')}</span><span class="orb-setting-hint">${escapeHtml(sc.showHeroHint || 'Show mascot stage on empty sessions')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="showHero" aria-checked="true" aria-label="${escapeHtml(sc.showHeroName || 'Hero Stage')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.guestNetworkName || 'Guest Network')}</span><span class="orb-setting-hint" data-guest-hint="1">${escapeHtml(sc.guestNetworkDefaultHint || 'Claude Code / Codex guest visits')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="guestNetwork" aria-checked="true" aria-label="${escapeHtml(sc.guestNetworkName || 'Guest Network')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.showStatusBarName || 'Status Bar')}</span><span class="orb-setting-hint">${escapeHtml(sc.showStatusBarHint || 'Show bottom TUI status bar')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="showStatusBar" aria-checked="true" aria-label="${escapeHtml(sc.showStatusBarName || 'Status Bar')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.resumeLastSessionName || 'Resume Last Session')}</span><span class="orb-setting-hint">${escapeHtml(sc.resumeLastSessionHint || 'Auto-resume last conversation on cold start')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="resumeLastSession" aria-checked="true" aria-label="${escapeHtml(sc.resumeLastSessionName || 'Resume Last Session')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                [
                  ['layoutDensity', '布局密度', '仅调整侧栏行高、消息间距与阅读宽度，字号保持不变', [['compact', '紧凑'], ['standard', '标准'], ['spacious', '宽松']]],
                  ['toneTemp', '语气温度', '仅调整首页欢迎语与终端字幕，按钮与错误提示保持客观', [['minimal', '清淡极客'], ['familiar', '熟悉默认'], ['intimate', '黑糖私藏']]],
                  ['heroStageMode', sc.heroStageModeName || '首页双生舞台', sc.heroStageModeHint || '双生巡航首屏展示随机立绘，空闲 45 秒自动切入异瞳终端且左上角可手动翻面；选「仅立绘」或「仅终端」则锁定单一舞台', [['auto', '双生巡航'], ['persona', '仅立绘'], ['terminal', '仅终端']]],
                  ['terminalRenderer', sc.terminalRendererName || '终端渲染', sc.terminalRendererHint || '双层点阵 Canvas 以硬件点阵与原生高分标注实时演核算力星图；可随时切回经典 5 层 ASCII 字符终端', [['canvas', '点阵终端'], ['ascii', '经典字符']]],
                ].map(([key, label, hint, choices]) =>
                  `<div class="orb-setting-row orb-setting-row-wrap"><div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(label)}</span><span class="orb-setting-hint">${escapeHtml(hint)}</span></div><div class="orb-seg-group">` +
                  choices.map(([value, name]) => `<button type="button" class="orb-seg-btn" data-setting="${key}" data-val="${value}">${name}</button>`).join('') +
                  '</div></div>'
                ).join('') +
                '<div class="orb-setting-row orb-setting-row-wrap">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.accessModeName || 'Access Mode')}</span><span class="orb-setting-hint" data-perm-hint="1">${escapeHtml(sc.accessModeDefaultHint || 'Sync with native permission')}</span></div>` +
                  '<div class="orb-seg-group">' +
                    `<button type="button" class="orb-seg-btn" data-setting="accessMode" data-val="auto">${escapeHtml(sc.accessAuto || 'Auto')}</button>` +
                    `<button type="button" class="orb-seg-btn" data-setting="accessMode" data-val="standard">${escapeHtml(sc.accessStd || 'Standard')}</button>` +
                    `<button type="button" class="orb-seg-btn" data-setting="accessMode" data-val="full">${escapeHtml(sc.accessFull || '强制 Turbo')}</button>` +
                  '</div>' +
                '</div>' +
                '</div>' +
                '</details>' +
              '</section>' +
              '<section class="orb-sv-section">' +
                '<details class="orb-sv-details orb-adv-lab" open>' +
                '<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">进阶实验舱</h2></span><span class="orb-sv-sec-tag">03 / LAB</span></summary>' +
                '<div class="orb-sv-sec-body">' +
                '<div class="orb-setting-row orb-setting-row-wrap">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">圣诞星轨彩蛋</span><span class="orb-setting-hint">12 月 24–26 日自动开启点阵雪幕、星愿铃音与节日台词；可随时常开或关闭</span></div>' +
                  '<div class="orb-seg-group">' +
                    '<button type="button" class="orb-seg-btn" data-setting="christmasEgg" data-val="auto">自动</button>' +
                    '<button type="button" class="orb-seg-btn" data-setting="christmasEgg" data-val="on">常开</button>' +
                    '<button type="button" class="orb-seg-btn" data-setting="christmasEgg" data-val="off">关闭</button>' +
                  '</div></div>' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.crtScanlinesName || 'Scanlines')}</span><span class="orb-setting-hint">${escapeHtml(sc.crtScanlinesHint || 'Subtle CRT scanlines')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="crtScanlines" aria-checked="true" aria-label="${escapeHtml(sc.crtScanlinesName || 'Scanlines')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.crtEnhancedName || 'Enhanced Glow')}</span><span class="orb-setting-hint">${escapeHtml(sc.crtEnhancedHint || 'CRT border glow')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="crtEnhanced" aria-checked="false" aria-label="${escapeHtml(sc.crtEnhancedName || 'Enhanced Glow')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.liquidGlassName || 'Liquid Glass (Beta)')}</span><span class="orb-setting-hint">${escapeHtml(sc.liquidGlassHint || 'Optical lens slider, gliding tabs and spring switches')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="liquidGlass" aria-checked="false" aria-label="${escapeHtml(sc.liquidGlassName || 'Liquid Glass (Beta)')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row orb-setting-row-wrap">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.bootIntroName || 'Boot Ignition Intro')}</span><span class="orb-setting-hint">${escapeHtml(sc.bootIntroHint || 'Choose between 4.2s CRT 5-act sequence or 3D Dot-Matrix Planet sequence (click or Esc to skip)')}</span></div>` +
                  '<div class="orb-boot-controls">' +
                    '<div class="orb-seg-group">' +
                      '<button type="button" class="orb-seg-btn" data-setting="bootIntroStyle" data-val="crt">4.2s CRT</button>' +
                      '<button type="button" class="orb-seg-btn" data-setting="bootIntroStyle" data-val="pixel-globe">3D 点阵</button>' +
                    '</div>' +
                    `<button type="button" class="orb-sv-btn orb-sv-btn-sm" data-orb-preview-boot="1">${escapeHtml(sc.bootIntroPreview || 'Preview')}</button>` +
                    `<button type="button" class="orb-toggle-switch" role="switch" data-setting="bootIntro" aria-checked="true" aria-label="${escapeHtml(sc.bootIntroName || 'Boot Ignition Intro')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                  '</div>' +
                '</div>' +
                '</div>' +
                '</details>' +
              '</section>' +
              '<section class="orb-sv-section">' +
                '<details class="orb-sv-details" open>' +
                `<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">${escapeHtml(sc.assetsSecTitle || '归档、更新与系统诊断')}</h2></span><span class="orb-sv-sec-tag">04 / SYSTEM</span></summary>` +
                '<div class="orb-sv-sec-body">' +
                '<div class="orb-setting-row">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">已归档对话</span><span class="orb-setting-hint" data-archived-hint="1">一键查看、直达或恢复被归档的历史会话</span></div>' +
                  '<button type="button" class="orb-sv-btn" data-settings-archived-toggle="1">查看已归档</button>' +
                  '<button type="button" class="orb-sv-btn" data-settings-archived-search="1" title="打开宿主搜索面板">宿主搜索</button>' +
                '</div>' +
                '<div class="orb-archived-panel" data-archived-panel="1" data-hidden="1">' +
                  '<div class="orb-archived-bar">' +
                    '<input type="search" class="orb-archived-filter" data-archived-filter="1" placeholder="筛选归档标题…" autocomplete="off" />' +
                    '<span class="orb-archived-count" data-archived-count="1">共 0 条</span>' +
                    '<button type="button" class="orb-sv-btn orb-sv-btn-sm" data-archived-refresh="1">刷新</button>' +
                  '</div>' +
                  '<div class="orb-archived-list" data-archived-list="1"></div>' +
                '</div>' +
                '<div class="orb-setting-row">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">版本更新</span><span class="orb-setting-hint" data-update-hint="1">当前 v' + escapeHtml(ORB_STAGE_VERSION) + ' · 点击检查 GitHub 最新版本</span></div>' +
                  '<button type="button" class="orb-sv-btn" data-settings-check-update="1">检查更新</button>' +
                  '<button type="button" class="orb-sv-btn" data-settings-apply-update="1" data-hidden="1">立即更新</button>' +
                '</div>' +
                '<div class="orb-setting-row">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">自动检查更新</span><span class="orb-setting-hint">每 12 小时向 GitHub Releases 检查一次新版本（仅提醒，不自动下载）</span></div>' +
                  '<button type="button" class="orb-toggle-switch" role="switch" data-setting="autoCheckUpdate" aria-checked="false" aria-label="自动检查更新"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
                '</div>' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.diagRowName || 'Diagnostics')}</span><span class="orb-setting-hint">${escapeHtml(sc.diagRowHint || 'Toggle diagnostics overlay (F8)')}</span></div>` +
                  '<button type="button" class="orb-sv-btn" data-settings-copy-diag="1">复制诊断</button>' +
                  `<button type="button" class="orb-sv-btn" data-settings-diag="1" data-canary-drift="0">${escapeHtml(STATUSBAR_COPY.diagOpenButton || 'Diagnostics (F8)')}</button>` +
                '</div>' +
                '</div>' +
                '</details>' +
              '</section>' +
              '</div>' +
              '<div class="hu-sv-pane" data-hu-pane="features" data-active="0">' +
                '<section class="orb-sv-section">' +
                  '<details class="orb-sv-details" open>' +
                  `<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">${escapeHtml(sc.featInteractionSecTitle || '交互与体验增强')}</h2></span><span class="orb-sv-sec-tag orb-sv-master-pill" data-hu-feat-status="1" data-online="1"></span></summary>` +
                  '<div class="orb-sv-sec-body">' +
                  '<div class="orb-setting-row">' +
                    `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.featModelPickerName || 'Codex 分类模型选择器')}</span><span class="orb-setting-hint">${escapeHtml(sc.featModelPickerHint || 'Gemini / 其他模型双分类 + 药丸思考滑条与编排器三级联动')}</span></div>` +
                    `<button type="button" class="orb-toggle-switch" role="switch" data-setting="featModelPicker" aria-checked="true" aria-label="${escapeHtml(sc.featModelPickerName || 'Codex 分类模型选择器')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                  '</div>' +
                  '<div class="orb-setting-row">' +
                    `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.featCodexQuoteName || 'Codex 划词多条批注')}</span><span class="orb-setting-hint">${escapeHtml(sc.featCodexQuoteHint || '划词添加可选评论，归入输入框上方胶囊与悬浮多行卡片，不与正文并列')}</span></div>` +
                    `<button type="button" class="orb-toggle-switch" role="switch" data-setting="featCodexQuote" aria-checked="true" aria-label="${escapeHtml(sc.featCodexQuoteName || 'Codex 划词多条批注')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                  '</div>' +
                  '<div class="orb-setting-row">' +
                    `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.featMediaModalFixName || '图片预览关闭按钮避让')}</span><span class="orb-setting-hint">${escapeHtml(sc.featMediaModalFixHint || '将图片预览右上角操作条下移避开 Windows 标题栏并放大点击热区')}</span></div>` +
                    `<button type="button" class="orb-toggle-switch" role="switch" data-setting="featMediaModalFix" aria-checked="true" aria-label="${escapeHtml(sc.featMediaModalFixName || '图片预览关闭按钮避让')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                  '</div>' +
                  '<div class="orb-setting-row">' +
                    `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.featFileCtxName || '聊天文件右键本地增强')}</span><span class="orb-setting-hint">${escapeHtml(sc.featFileCtxHint || '右键交付文件链接或卡片直达文件夹 / 用默认程序打开 / 选择打开方式')}</span></div>` +
                    `<button type="button" class="orb-toggle-switch" role="switch" data-setting="featFileCtx" aria-checked="true" aria-label="${escapeHtml(sc.featFileCtxName || '聊天文件右键本地增强')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                  '</div>' +
                  '<div class="orb-setting-row orb-setting-row-wrap">' +
                    '<div class="orb-setting-info"><span class="orb-setting-name">星图指令舱</span><span class="orb-setting-hint">按热键呼出指令舱与本地 Prompt 片段（保留原生 Ctrl+K，输入法与审批弹窗期间不响应）</span></div>' +
                    '<div class="orb-inline-controls">' +
                      '<div class="orb-seg-group">' +
                        '<button type="button" class="orb-seg-btn" data-setting="commandDeckHotkey" data-val="Alt+K">Alt+K</button>' +
                        '<button type="button" class="orb-seg-btn" data-setting="commandDeckHotkey" data-val="Ctrl+Shift+K">Ctrl+Shift+K</button>' +
                        '<button type="button" class="orb-seg-btn" data-setting="commandDeckHotkey" data-val="Alt+P">Alt+P</button>' +
                      '</div>' +
                      '<button type="button" class="orb-toggle-switch" role="switch" data-setting="featCommandDeck" aria-checked="true" aria-label="星图指令舱"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
                    '</div>' +
                  '</div>' +
                  '</div>' +
                  '</details>' +
                '</section>' +
                '<section class="orb-sv-section">' +
                  '<details class="orb-sv-details" open>' +
                  `<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">${escapeHtml(sc.featTelemetrySecTitle || '状态与上下文监测')}</h2></span><span class="orb-sv-sec-tag">02 / TELEMETRY</span></summary>` +
                  '<div class="orb-sv-sec-body">' +
                  '<div class="orb-setting-row">' +
                    `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.featStatsBarName || '输入栏上下文统计条')}</span><span class="orb-setting-hint">${escapeHtml(sc.featStatsBarHint || '输入框下方紧凑显示轮次、速度、总 Token、缓存命中率与上下文占用')}</span></div>` +
                    `<button type="button" class="orb-toggle-switch" role="switch" data-setting="featStatsBar" aria-checked="true" aria-label="${escapeHtml(sc.featStatsBarName || '输入栏上下文统计条')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                  '</div>' +
                  '<div class="orb-setting-row">' +
                    '<div class="orb-setting-info"><span class="orb-setting-name">宇宙航行日志<button type="button" class="orb-consent-revoke" data-revoke-chronicle="1" data-hidden="1">撤回日志授权</button></span><span class="orb-setting-hint">仅在本机记录活跃日期、工作区数量与成就（首次需同意隐私说明，可随时撤回并清空）</span></div>' +
                    '<button type="button" data-chronicle-open>打开航行日志</button>' +
                    '<button type="button" class="orb-toggle-switch" role="switch" data-setting="featChronicle" aria-label="宇宙航行日志" aria-checked="true"><span class="orb-toggle-thumb"></span></button>' +
                  '</div>' +
                  '</div>' +
                  '</details>' +
                '</section>' +
              '</div>' +
            '</div>' +
          '</div>';

        view.querySelector('[data-chronicle-open]')?.addEventListener('click', () => window.__HAKIMI_UNIVERSE_HUB__?.emit('chronicle:open'));
        const revokeChronBtn = view.querySelector('[data-revoke-chronicle="1"]');
        revokeChronBtn?.addEventListener('click', (e) => {
          e.stopPropagation();
          if (revokeChronBtn.getAttribute('data-armed') !== '1') {
            revokeChronBtn.setAttribute('data-armed', '1');
            setText(revokeChronBtn, '再次点击撤回并清空');
            revokeChronArmTimer = clearTimer(revokeChronArmTimer, false);
            revokeChronArmTimer = window.setTimeout(() => {
              revokeChronArmTimer = null;
              if (revokeChronBtn) {
                revokeChronBtn.removeAttribute('data-armed');
                setText(revokeChronBtn, '撤回日志授权');
              }
            }, 4000);
            return;
          }
          revokeChronArmTimer = clearTimer(revokeChronArmTimer, false);
          revokeChronBtn.removeAttribute('data-armed');
          setText(revokeChronBtn, '撤回日志授权');
          markChronicleDeletePending(true);
          getInternalBridge()?.updateSettings?.({ chronicleConsent: false });
          if (getSettings().featChronicle) {
            window.__HAKIMI_UNIVERSE_HUB__?.emit('chronicle:revoke');
          } else {
            chronicleFallbackDeleteDelay = 0;
            void runChronicleFallbackDelete();
          }
        });
        view.querySelector('[data-revoke-weather="1"]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          const bridge = getInternalBridge();
          const cur = getSettings();
          if (bridge && typeof bridge.updateSettings === 'function') {
            bridge.updateSettings({
              weatherConsent: false,
              ...(cur.pixelSkyMode === 'auto' ? { pixelSkyMode: 'starfield' } : {}),
            });
          }
          const box = view.querySelector('[data-consent="weather"]');
          if (box) box.setAttribute('data-hidden', '1');
        });
        view.querySelector('[data-weather-consent="accept"]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          const bridge = getInternalBridge();
          const box = view.querySelector('[data-consent="weather"]');
          if (box) box.setAttribute('data-hidden', '1');
          if (bridge && typeof bridge.updateSettings === 'function') {
            bridge.updateSettings({ weatherConsent: true, pixelSky: true, pixelSkyMode: 'auto' });
          }
          const engines = typeof window !== 'undefined' ? window.__AGY_PIXEL_ENGINES__ : null;
          if (svPreviewSky && typeof svPreviewSky.triggerBurst === 'function') svPreviewSky.triggerBurst(0.55, 0.36);
          if (engines && typeof engines.playPixelMicroSound === 'function') engines.playPixelMicroSound('tick');
        });
        view.querySelector('[data-weather-consent="cancel"]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          const box = view.querySelector('[data-consent="weather"]');
          if (box) box.setAttribute('data-hidden', '1');
        });
        const switchUniverseTab = (tabId) => {
          const targetTab = tabId === 'features' ? 'features' : 'skin';
          view.setAttribute('data-hu-active-tab', targetTab);
          const tabBtns = view.querySelectorAll('.hu-sv-tab[data-hu-tab]');
          for (let i = 0; i < tabBtns.length; i += 1) {
            const on = tabBtns[i].getAttribute('data-hu-tab') === targetTab;
            tabBtns[i].setAttribute('data-active', on ? '1' : '0');
            tabBtns[i].setAttribute('aria-selected', on ? 'true' : 'false');
          }
          const panes = view.querySelectorAll('.hu-sv-pane[data-hu-pane]');
          for (let i = 0; i < panes.length; i += 1) {
            const on = panes[i].getAttribute('data-hu-pane') === targetTab;
            panes[i].setAttribute('data-active', on ? '1' : '0');
          }
          const scrollEl = view.querySelector('.orb-sv-scroll');
          if (scrollEl) scrollEl.scrollTop = 0;
          syncTabLens(false);
          syncSettingsPreviewEngines();
        };
        view.setAttribute('data-hu-active-tab', 'skin');
        const tabBtns = view.querySelectorAll('.hu-sv-tab[data-hu-tab]');
        for (let i = 0; i < tabBtns.length; i += 1) {
          tabBtns[i].addEventListener('click', (e) => {
            e.stopPropagation();
            switchUniverseTab(tabBtns[i].getAttribute('data-hu-tab'));
          });
        }

        const closeBtn = view.querySelector('[data-settings-close="1"]');
        if (closeBtn) closeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeSettings(); });

        bindCopy(view.querySelector('[data-settings-copy-diag="1"]'));
        bindArchivedControls(view);
        bindUpdateButtons(view);
        const diagBtn = view.querySelector('[data-settings-diag="1"]');
        if (diagBtn) diagBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleDiagnostics(); });

        const elCards = view.querySelectorAll('.orb-element-card');
        for (let i = 0; i < elCards.length; i += 1) {
          elCards[i].addEventListener('click', (e) => {
            e.stopPropagation();
            const val = elCards[i].getAttribute('data-el');
            const bridge = getInternalBridge();
            if (bridge && typeof bridge.updateSettings === 'function') {
              bridge.updateSettings({ element: val });
            }
          });
        }

        const toggles = view.querySelectorAll('.orb-toggle-switch[data-setting]');
        for (let i = 0; i < toggles.length; i += 1) {
          toggles[i].addEventListener('click', (e) => {
            e.stopPropagation();
            const btn = toggles[i];
            const key = btn.getAttribute('data-setting');
            const cur = getSettings();
            const bridge = getInternalBridge();
            btn.classList.add('is-flipping');
            if (btn._huFlipTimer) window.clearTimeout(btn._huFlipTimer);
            btn._huFlipTimer = window.setTimeout(() => {
              btn._huFlipTimer = 0;
              btn.classList.remove('is-flipping');
            }, 260);
            if (bridge && typeof bridge.updateSettings === 'function') {
              bridge.updateSettings({ [key]: !cur[key] });
              if (key === 'liquidGlass') {
                if (glassRaf !== null) window.cancelAnimationFrame(glassRaf);
                glassRaf = window.requestAnimationFrame(() => {
                  glassRaf = null;
                  syncTabLens(true);
                });
              }
            }
          });
        }

        const segBtns = view.querySelectorAll('.orb-seg-btn[data-setting]');
        for (let i = 0; i < segBtns.length; i += 1) {
          segBtns[i].addEventListener('click', (e) => {
            e.stopPropagation();
            const key = segBtns[i].getAttribute('data-setting');
            const val = segBtns[i].getAttribute('data-val');
            const bridge = getInternalBridge();
            if (!key || !bridge || typeof bridge.updateSettings !== 'function') return;
            const engines = typeof window !== 'undefined' ? window.__AGY_PIXEL_ENGINES__ : null;
            if (key === 'pixelSkyCombined') {
              const consentBox = view.querySelector('[data-consent="weather"]');
              if (val === 'auto' && getSettings().weatherConsent !== true) {
                if (consentBox) consentBox.setAttribute('data-hidden', '0');
                return;
              }
              if (consentBox) consentBox.setAttribute('data-hidden', '1');
              if (val === 'off') {
                bridge.updateSettings({ pixelSky: false });
              } else {
                const alreadyRandom = val === 'random' && getSettings().pixelSky !== false && getSettings().pixelSkyMode === 'random';
                bridge.updateSettings({ pixelSky: true, pixelSkyMode: val });
                if (alreadyRandom) {
                  const rolled = svPreviewSky && typeof svPreviewSky.rerollRandom === 'function' ? svPreviewSky.rerollRandom() : '';
                  if (heroPixelSky && typeof heroPixelSky.rerollRandom === 'function') heroPixelSky.rerollRandom(rolled);
                } else if (val === 'random' && svPreviewSky && heroPixelSky && typeof svPreviewSky.getEffectiveMode === 'function' && typeof heroPixelSky.rerollRandom === 'function') {
                  heroPixelSky.rerollRandom(svPreviewSky.getEffectiveMode());
                }
                if (svPreviewSky && typeof svPreviewSky.triggerBurst === 'function') {
                  svPreviewSky.triggerBurst(0.55, 0.36);
                }
                if (engines && typeof engines.playPixelMicroSound === 'function') {
                  engines.playPixelMicroSound(val === 'storm' ? 'bolt' : 'tick');
                }
              }
            } else {
              bridge.updateSettings({ [key]: val });
            }
          });
        }

        const selects = view.querySelectorAll('select[data-setting]');
        for (let i = 0; i < selects.length; i += 1) {
          selects[i].addEventListener('change', () => {
            const key = selects[i].getAttribute('data-setting');
            const bridge = getInternalBridge();
            if (key && bridge && typeof bridge.updateSettings === 'function') {
              bridge.updateSettings({ [key]: selects[i].value });
            }
          });
        }

        const liveStageEl = view.querySelector('[data-sv-live-stage="1"]');
        const demo = view.querySelector('[data-sv-demo="1"]');
        const label = view.querySelector('.orb-sv-live-title');
        const original = label?.textContent;
        let demoTimer = null;
        const stopLiveDemo = () => {
          if (demoTimer === null) return;
          window.clearInterval(demoTimer);
          demoTimer = null;
          setText(demo, '播放演示');
          setText(label, original);
          liveStageEl.removeAttribute('data-demo');
        };
        demo?.addEventListener('click', e => {
          e.stopPropagation();
          stopDemo = stopLiveDemo;
          if (demoTimer !== null) return stopDemo();
          const phases = ['待命', '思考', '执行', '输出', '完成'];
          let i = 0;
          const advance = () => {
            const phase = phases[i++ % phases.length];
            setText(label, '实时交互预览台 · ' + phase);
            liveStageEl.setAttribute('data-demo', phase);
            if (phase === '完成' && !isReducedMotion()) svPreviewGlobe?.ping?.();
          };
          setText(demo, '停止演示');
          advance();
          demoTimer = window.setInterval(advance, 1500);
        });
        view.addEventListener('click', e => { if (e.target !== demo) stopDemo(); }, true);
        liveStageEl?.addEventListener('pointerdown', e => { if (e.target !== demo) stopDemo(); });
        const liveSkyHost = view.querySelector('.orb-sv-live-sky');
        const liveGlobeCanvas = view.querySelector('.orb-sv-live-globe');
        const liveCoordsEl = view.querySelector('[data-sv-live-coords="1"]');
        const livePingBtn = view.querySelector('[data-sv-live-ping="1"]');
        const engines = typeof window !== 'undefined' ? window.__AGY_PIXEL_ENGINES__ : null;
        if (engines && liveSkyHost && typeof engines.createPixelSky === 'function') {
          const curS = getSettings();
          svPreviewSky = engines.createPixelSky(liveSkyHost, {
            mode: curS.pixelSkyMode === 'auto' && curS.weatherConsent !== true ? 'starfield' : (curS.pixelSkyMode || 'starfield'),
            canFetchWeather: () => getSettings().weatherConsent === true,
            pixelSize: 2,
            interactive: true,
            onLabelChange: () => updateSettingsLiveStageUi(),
          });
        }
        if (engines && liveGlobeCanvas && typeof engines.createPixelOrbitalGlobe === 'function') {
          svPreviewGlobe = engines.createPixelOrbitalGlobe(liveGlobeCanvas, {
            size: 120,
            spinSpeed: 14,
            interactive: true,
            onViewChange: (lat, lon) => {
              if (!liveCoordsEl) return;
              const ns = lat >= 0 ? 'N' : 'S';
              const ew = lon >= 0 ? 'E' : 'W';
              const latStr = String(Math.round(Math.abs(lat))).padStart(2, '0');
              const lonStr = String(Math.round(Math.abs(lon))).padStart(3, '0');
              setText(liveCoordsEl, `${ns} ${latStr}° · ${ew} ${lonStr}°`);
            },
            onPing: () => {
              if (engines && typeof engines.playPixelMicroSound === 'function') engines.playPixelMicroSound('ping');
            },
          });
        }
        if (liveStageEl) {
          liveStageEl.addEventListener('pointermove', (e) => {
            if (!svPreviewSky || typeof svPreviewSky.setPointer !== 'function') return;
            const rect = readRect(liveStageEl);
            if (!rect || rect.width <= 0 || rect.height <= 0) return;
            const nx = (e.clientX - rect.left) / rect.width;
            const ny = (e.clientY - rect.top) / rect.height;
            svPreviewSky.setPointer(nx, ny, true);
          });
          liveStageEl.addEventListener('pointerleave', () => {
            if (svPreviewSky && typeof svPreviewSky.setPointer === 'function') svPreviewSky.setPointer(0.5, 0.5, false);
          });
          liveStageEl.addEventListener('click', (e) => {
            if (e.target && typeof e.target.closest === 'function' && (e.target.closest('canvas.orb-sv-live-globe') || e.target.closest('button'))) return;
            const rect = readRect(liveStageEl);
            const nx = rect && rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
            const ny = rect && rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.4;
            if (svPreviewSky && typeof svPreviewSky.triggerBurst === 'function') svPreviewSky.triggerBurst(nx, ny);
            if (svPreviewGlobe && typeof svPreviewGlobe.ping === 'function') svPreviewGlobe.ping();
            if (engines && typeof engines.playPixelMicroSound === 'function') {
              const cur = getSettings();
              engines.playPixelMicroSound(cur.pixelSkyMode === 'storm' ? 'bolt' : 'ping');
            }
          });
        }
        if (livePingBtn) {
          livePingBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            stopDemo();
            const cur = getSettings();
            if (cur.pixelSky === false) {
              const bridge = getInternalBridge();
              if (bridge && typeof bridge.updateSettings === 'function') bridge.updateSettings({ pixelSky: true });
            }
            if (svPreviewSky && typeof svPreviewSky.triggerBurst === 'function') svPreviewSky.triggerBurst(0.46, 0.34);
            if (svPreviewGlobe && typeof svPreviewGlobe.ping === 'function') svPreviewGlobe.ping();
            if (engines && typeof engines.playPixelMicroSound === 'function') {
              engines.playPixelMicroSound(cur.pixelSkyMode === 'storm' ? 'bolt' : 'ping');
            }
          });
        }

        const previewBootBtn = view.querySelector('[data-orb-preview-boot="1"]');
        if (previewBootBtn) {
          previewBootBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            stopDemo();
            playBootIntro(true);
          });
        }

        const resetBtn = view.querySelector('[data-settings-reset="1"]');
        if (resetBtn) {
          resetBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const bridge = getInternalBridge();
            const activeTab = view.getAttribute('data-hu-active-tab') || 'skin';
            if (activeTab === 'features' && bridge && typeof bridge.resetFeatureSettings === 'function') {
              bridge.resetFeatureSettings();
            } else if (bridge && typeof bridge.resetSkinSettings === 'function') {
              bridge.resetSkinSettings();
            } else if (bridge && typeof bridge.resetSettings === 'function') {
              bridge.resetSettings();
            } else return;
            hub.toast('已恢复默认设置', { tone: 'info' });
          });
        }

        document.body.appendChild(view);
      }
      settingsView = view;
      syncSettingsViewUi();
      syncCanaryBadge();
    };

    const removeNodeById = (ref, id) => {
      const node = ref || document.getElementById(id);
      if (node && node.parentNode) {
        node.parentNode.removeChild(node);
      }
    };

    const stopHeroTimers = () => {
      flipAnimTimer = clearTimer(flipAnimTimer, false);
      heroStage?.removeAttribute('data-flipping');
      heroBootTimer = clearTimer(heroBootTimer, false);
      heroStage?.removeAttribute('data-hero-boot');
      stopWelcomeFrame();
      stopTransitionRaf();
      stopHeartbeatTimer();
    };

    const teardownSkinOverlayNodes = () => {
      cssVarCache.clear();
      skyResumeTimer = clearTimer(skyResumeTimer, false);
      skyInputUntil = 0;
      stopDemo();
      stopDemo = () => {};
      stopHeroTimers();
      detachDiagKeydown();
      closeDiagnostics();
      clearErrorPersona();
      clearWelcomeGlitch();
      welcomePlaying = false;
      removeCarousel();
      lastHeroVisible = false;
      lastBrandCardVisible = false;
      effectiveFullAccess = false;
      terminalSince = undefined;
      terminalFrame = undefined;
      terminalPrevious = undefined;
      terminalTransition = undefined;
      lastAsciiSnapshot = null;
      terminalCanvasRenderer?.reset();
      terminalPowerState = 'off';
      stopChromeDecodes(true);
      pulsePhase = 'idle';
      stageDensity = 'normal';
      lastComposerBannerNodes = [];
      if (heroStage) {
        heroStage.removeAttribute('data-stage-compact');
        heroStage.removeAttribute('data-stage-tight');
      }
      setBrandGap(0);
      setConvTopInset(0);
      setHtmlEmptyAttr(false);
      setAccessDomAttr(false);
      setWaitDomAttr('');
      try {
        if (document.documentElement) document.documentElement.removeAttribute('data-orb-browser-hole');
      } catch (err) {
        stageOrbCatch('clearBrowserHoleAttr', err);
      }
      clearContextMeterGuard();
      removeNodeById(frameOverlay, FRAME_OVERLAY_ID);
      frameOverlay = null;
      removeNodeById(pixelSkyNode, PIXEL_SKY_ID);
      pixelSkyNode = null;
      removeNodeById(crtLayer, CRT_LAYER_ID);
      crtLayer = null;
      removeNodeById(brandCard, BRAND_CARD_ID);
      brandCard = null;
      brandLoadedUri = null;
      brandScan = false;
      destroyWorkspacePixelSky();
      removeNodeById(heroStage, HERO_STAGE_ID);
      heroStatus = null;
      terminalCanvasRenderer?.dispose();
      terminalCanvasRenderer = null;
      terminalNode = null;
      heroStage = null;
      portraitKey = null;
      portraitEntry = null;
      portraitScan = false;
      lastPortraitResolved = null;
      glitchHydratedKey = '';
      welcomeNodes = [];
      removeNodeById(loadingHint, LOADING_HINT_ID);
      loadingHint = null;
      removeNodeById(statusBar, STATUSBAR_ID);
      statusBar = null;
      removeNodeById(settingsFab, SETTINGS_FAB_ID);
      settingsFab = null;
      stopBootIntro(true);
      geomCache.delete('leftBox');
      geomCache.delete('rightBox');
      geomCache.delete('pixelSky');
      geomCache.delete('brandCard');
      geomCache.delete('heroStage');
      geomCache.delete('loadingHint');
    };

    let bootIntroNode = null;
    let bootIntroLockTimer = null;
    let bootIntroExitTimer = null;
    let bootIntroRemoveTimer = null;
    let bootIntroReadyTimer = null;
    let bootIntroAudioCtx = null;
    let bootIntroAudioMaster = null;

    const stopBootAudio = (immediate = false) => {
      const ctx = bootIntroAudioCtx;
      const master = bootIntroAudioMaster;
      if (!ctx) {
        bootIntroAudioMaster = null;
        return;
      }
      if (immediate) {
        bootIntroAudioCtx = null;
        bootIntroAudioMaster = null;
        try {
          if (master && master.gain && typeof ctx.currentTime === 'number') {
            master.gain.cancelScheduledValues(ctx.currentTime);
            master.gain.setValueAtTime(0.0001, ctx.currentTime);
          }
        } catch {}
        try {
          const p = ctx.close();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch {}
        return;
      }
      try {
        if (master && master.gain && typeof ctx.currentTime === 'number') {
          const now = ctx.currentTime;
          master.gain.cancelScheduledValues(now);
          const curVal = Math.max(0.0001, Number(master.gain.value) || 0.0001);
          master.gain.setValueAtTime(curVal, now);
          master.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        }
      } catch {}
    };

    const playBootAudioChord = () => {
      stopBootAudio(true);
      try {
        const AudioCtx = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) || null;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        if (!ctx || typeof ctx.createGain !== 'function' || typeof ctx.createOscillator !== 'function') return;
        bootIntroAudioCtx = ctx;

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, ctx.currentTime);
        master.connect(ctx.destination);
        bootIntroAudioMaster = master;

        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          const p = ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }

        const t0 = ctx.currentTime + 0.02;
        master.gain.setValueAtTime(0.0001, t0);
        master.gain.exponentialRampToValueAtTime(0.85, t0 + 0.55);
        master.gain.setValueAtTime(0.85, t0 + 3.45);
        master.gain.exponentialRampToValueAtTime(0.0001, t0 + 4.32);

        const subOsc = ctx.createOscillator();
        const subFilter = ctx.createBiquadFilter();
        const subGain = ctx.createGain();
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(65.41, t0);
        subOsc.frequency.exponentialRampToValueAtTime(98.0, t0 + 0.72);
        subFilter.type = 'lowpass';
        subFilter.frequency.setValueAtTime(160, t0);
        subFilter.frequency.exponentialRampToValueAtTime(420, t0 + 0.78);
        subFilter.frequency.exponentialRampToValueAtTime(180, t0 + 3.6);
        subGain.gain.setValueAtTime(0.0001, t0);
        subGain.gain.exponentialRampToValueAtTime(0.055, t0 + 0.58);
        subGain.gain.setValueAtTime(0.05, t0 + 2.6);
        subGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.9);
        subOsc.connect(subFilter);
        subFilter.connect(subGain);
        subGain.connect(master);
        subOsc.start(t0);
        subOsc.stop(t0 + 4.0);

        const schedulePing = (offsetSec, freq, peak, dur) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t0 + offsetSec);
          gain.gain.setValueAtTime(0.0001, t0 + offsetSec);
          gain.gain.exponentialRampToValueAtTime(peak, t0 + offsetSec + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offsetSec + dur);
          osc.connect(gain);
          gain.connect(master);
          osc.start(t0 + offsetSec);
          osc.stop(t0 + offsetSec + dur + 0.02);
        };

        schedulePing(0.14, 1318.51, 0.012, 0.14);
        schedulePing(0.38, 1567.98, 0.014, 0.16);

        const padFilter = ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(280, t0 + 0.62);
        padFilter.frequency.exponentialRampToValueAtTime(2100, t0 + 1.38);
        padFilter.frequency.exponentialRampToValueAtTime(920, t0 + 3.35);
        padFilter.Q.setValueAtTime(1.4, t0 + 0.62);
        padFilter.connect(master);

        const chordVoices = [
          { freq: 146.83, detune: -3, peak: 0.024, type: 'sawtooth' },
          { freq: 196.0, detune: 2.5, peak: 0.022, type: 'triangle' },
          { freq: 246.94, detune: -2, peak: 0.02, type: 'sine' },
          { freq: 293.66, detune: 3.5, peak: 0.018, type: 'triangle' },
          { freq: 369.99, detune: -1.5, peak: 0.016, type: 'sine' },
          { freq: 440.0, detune: 2, peak: 0.014, type: 'sine' },
        ];
        for (const v of chordVoices) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = v.type;
          osc.frequency.setValueAtTime(v.freq, t0 + 0.64);
          osc.detune.setValueAtTime(v.detune, t0 + 0.64);
          gain.gain.setValueAtTime(0.0001, t0 + 0.64);
          gain.gain.exponentialRampToValueAtTime(v.peak, t0 + 1.18);
          gain.gain.setValueAtTime(v.peak * 0.82, t0 + 3.15);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 4.18);
          osc.connect(gain);
          gain.connect(padFilter);
          osc.start(t0 + 0.64);
          osc.stop(t0 + 4.25);
        }

        schedulePing(1.48, 587.33, 0.013, 0.11);
        schedulePing(1.94, 739.99, 0.014, 0.11);
        schedulePing(2.4, 880.0, 0.015, 0.13);

        schedulePing(3.35, 587.33, 0.026, 0.78);
        schedulePing(3.36, 880.0, 0.022, 0.82);
        schedulePing(3.38, 1174.66, 0.018, 0.86);
      } catch {
        stopBootAudio(true);
      }
    };

    let bootPixelSky = null;
    let bootPixelGlobe = null;
    let bootPixelPingTimer = null;

    const destroyBootPixelEngines = () => {
      if (bootPixelPingTimer) {
        try { window.clearTimeout(bootPixelPingTimer); } catch {}
        bootPixelPingTimer = null;
      }
      if (bootPixelSky && typeof bootPixelSky.destroy === 'function') {
        try { bootPixelSky.destroy(); } catch {}
      }
      bootPixelSky = null;
      if (bootPixelGlobe && typeof bootPixelGlobe.destroy === 'function') {
        try { bootPixelGlobe.destroy(); } catch {}
      }
      bootPixelGlobe = null;
    };

    const stopBootIntro = (immediate = false) => {
      if (bootIntroLockTimer) {
        try { window.clearTimeout(bootIntroLockTimer); } catch {}
        bootIntroLockTimer = null;
      }
      if (bootIntroExitTimer) {
        try { window.clearTimeout(bootIntroExitTimer); } catch {}
        bootIntroExitTimer = null;
      }
      if (bootIntroReadyTimer) {
        try { window.clearTimeout(bootIntroReadyTimer); } catch {}
        bootIntroReadyTimer = null;
      }
      if (bootIntroRemoveTimer) {
        try { window.clearTimeout(bootIntroRemoveTimer); } catch {}
        bootIntroRemoveTimer = null;
      }
      stopBootAudio(immediate);
      const node = bootIntroNode || document.getElementById(BOOT_INTRO_ID);
      if (!node) {
        destroyBootPixelEngines();
        bootIntroNode = null;
        if (immediate) stopBootAudio(true);
        return;
      }
      if (immediate) {
        destroyBootPixelEngines();
        try { if (node.parentNode) node.parentNode.removeChild(node); } catch {}
        bootIntroNode = null;
        return;
      }
      if (node.getAttribute('data-phase') !== 'exit') {
        node.setAttribute('data-phase', 'exit');
      }
      bootIntroRemoveTimer = window.setTimeout(() => {
        bootIntroRemoveTimer = null;
        destroyBootPixelEngines();
        stopBootAudio(true);
        const cur = bootIntroNode || document.getElementById(BOOT_INTRO_ID);
        if (cur && cur.parentNode) {
          try { cur.parentNode.removeChild(cur); } catch {}
        }
        bootIntroNode = null;
      }, 440);
    };

    const isHostWorkspaceHydrated = () => {
      const hasSidebar = Boolean(document.querySelector('div[role="navigation"], [data-testid="new-conversation-button"]'));
      const hasMainOrComposer = Boolean(document.querySelector('.surface-composer, [data-testid="agent-input-box"], main'));
      return hasSidebar && hasMainOrComposer;
    };

    const playBootIntro = (force = false) => {
      if (!mounted || !document.body) return false;
      const s = getSettings();
      if (!force) {
        if (!skinActive || s.bootIntro === false) return false;
        if (isReducedMotion() || document.hidden || hasActiveBrowserHole()) return false;
        try {
          if (window.__HU_BOOT_INTRO_DONE__ === true) return false;
          if (typeof window.sessionStorage !== 'undefined' && window.sessionStorage.getItem(BOOT_INTRO_SESSION_KEY) === '1') {
            return false;
          }
        } catch {}
      }

      stopBootIntro(true);
      try {
        window.__HU_BOOT_INTRO_DONE__ = true;
        if (typeof window.sessionStorage !== 'undefined') {
          window.sessionStorage.setItem(BOOT_INTRO_SESSION_KEY, '1');
        }
      } catch {}

      const elemMap = {
        neon: 'NEON // ELECTRO',
        helium: 'HELIUM // SOLAR',
        hydrogen: 'HYDROGEN // DENDRO',
        carbon: 'CARBON // PYRO',
        pixel: 'PIXEL // 1-BIT DITHER',
        argon: 'ARGON // HYDRO',
      };
      const elemTag = elemMap[s.element] || 'NEON // ELECTRO';
      const boostKeys = boostModules;
      const armedCount = boostKeys.reduce((acc, k) => acc + (s[k] !== false ? 1 : 0), 0);
      const ver = String((typeof window !== 'undefined' && window.__HAKIMI_UNIVERSE_VERSION__) || ORB_STAGE_VERSION);
      const usePixelBoot = s.bootIntroStyle === 'pixel-globe';

      const overlay = document.createElement('div');
      overlay.id = BOOT_INTRO_ID;
      overlay.className = 'notranslate';
      overlay.setAttribute('role', 'status');
      overlay.setAttribute('aria-label', 'Hakimi Universe Boot Sequence');
      overlay.setAttribute('data-phase', 'ignite');
      overlay.setAttribute('data-boot-style', usePixelBoot ? 'pixel-globe' : 'crt');

      if (usePixelBoot) {
        overlay.innerHTML =
          '<div class="orb-px-boot-sky" aria-hidden="true"></div>' +
          '<div class="orb-px-boot-window">' +
            '<div class="orb-px-boot-bar-head">' +
              '<span class="orb-px-boot-dot" aria-hidden="true"></span>' +
              '<span>ORBITAL_1BIT.SYS</span>' +
              '<span class="orb-px-boot-stripes" aria-hidden="true"></span>' +
              `<span data-boot-hud-status="1">${escapeHtml(elemTag.split(' ')[0])}</span>` +
            '</div>' +
            '<div class="orb-px-boot-body">' +
              '<canvas class="orb-px-boot-globe" width="204" height="204" aria-hidden="true"></canvas>' +
              '<div class="orb-px-boot-title-row">' +
                '<span class="orb-px-boot-title">HAKIMI UNIVERSE</span>' +
                `<span class="orb-px-boot-ver">v${escapeHtml(ver)}</span>` +
              '</div>' +
              '<div class="orb-px-boot-log">' +
                '<div class="orb-px-boot-line-1">&gt; [01] 2PX BAYER DITHER ENGINE ...... OK</div>' +
                `<div class="orb-px-boot-line-2">&gt; [02] PALETTE // ${escapeHtml(elemTag)}</div>` +
                `<div class="orb-px-boot-line-3" data-boot-ready-line="1">&gt; [03] ${armedCount}/${boostKeys.length} BOOST MODULES ........ ARMED</div>` +
              '</div>' +
              '<div class="orb-px-boot-meter" aria-hidden="true"><div class="orb-px-boot-meter-fill"></div></div>' +
            '</div>' +
            '<div class="orb-px-boot-footer">' +
              '<span class="orb-px-boot-ready" data-boot-px-ready="1">ORBITAL SYNCING…</span>' +
              '<span>CLICK / ESC TO SKIP</span>' +
            '</div>' +
          '</div>';
      } else {
        overlay.innerHTML =
        '<div class="orb-boot-grid-wrap" aria-hidden="true"><div class="orb-boot-grid"></div></div>' +
        '<div class="orb-boot-scan" aria-hidden="true"></div>' +
        '<div class="orb-boot-prelude" aria-hidden="true">' +
          '<div class="orb-boot-cross-h"></div>' +
          '<div class="orb-boot-cross-v"></div>' +
          '<div class="orb-boot-prelude-ring"></div>' +
          '<div class="orb-boot-prelude-tag">ORBITAL LINK // CALIBRATING 00.00</div>' +
        '</div>' +
        '<div class="orb-boot-beam" aria-hidden="true"></div>' +
        '<div class="orb-boot-iris" aria-hidden="true"></div>' +
        '<div class="orb-boot-exit-ring" aria-hidden="true"></div>' +
        '<div class="orb-boot-core">' +
          '<div class="orb-boot-laser-sweep" aria-hidden="true"></div>' +
          '<div class="orb-boot-hud-top" aria-hidden="true">' +
            '<span>SYS // ORBITAL_OS</span>' +
            '<span class="orb-boot-hud-status" data-boot-hud-status="1">IGNITION SEQ // 144HZ</span>' +
          '</div>' +
          '<div class="orb-boot-emblem" aria-hidden="true">' +
            '<div class="orb-boot-ring-wave orb-boot-ring-wave-1"></div>' +
            '<div class="orb-boot-ring-wave orb-boot-ring-wave-2"></div>' +
            '<div class="orb-boot-ring-wave orb-boot-ring-wave-3"></div>' +
            '<svg class="orb-boot-gyro-outer" viewBox="0 0 164 164" width="164" height="164" fill="none">' +
              '<circle cx="82" cy="82" r="76" stroke="currentColor" stroke-width="1" stroke-dasharray="3 7" opacity="0.42"/>' +
              '<path d="M82 6 A76 76 0 0 1 136 28" stroke="var(--orb-corner-a, #b084ff)" stroke-width="1.8" stroke-linecap="round"/>' +
              '<path d="M82 158 A76 76 0 0 1 28 136" stroke="var(--orb-corner-b, #ffba52)" stroke-width="1.8" stroke-linecap="round"/>' +
            '</svg>' +
            '<svg class="orb-boot-gyro-inner" viewBox="0 0 124 124" width="124" height="124" fill="none">' +
              '<circle cx="62" cy="62" r="56" stroke="currentColor" stroke-width="1" stroke-dasharray="18 10 4 10" opacity="0.5"/>' +
              '<circle cx="62" cy="6" r="2.2" fill="var(--orb-corner-b, #ffba52)"/>' +
              '<circle cx="62" cy="118" r="2.2" fill="var(--orb-corner-a, #b084ff)"/>' +
            '</svg>' +
            '<svg class="orb-boot-svg" viewBox="0 0 64 64" width="84" height="84" fill="none">' +
              '<defs>' +
                '<linearGradient id="huBootRing" x1="10" y1="42" x2="54" y2="22" gradientUnits="userSpaceOnUse">' +
                  '<stop offset="0%" stop-color="#b084ff"/>' +
                  '<stop offset="55%" stop-color="#e3a8ff"/>' +
                  '<stop offset="100%" stop-color="#ffba52"/>' +
                '</linearGradient>' +
                '<linearGradient id="huBootStar" x1="22" y1="18" x2="42" y2="46" gradientUnits="userSpaceOnUse">' +
                  '<stop offset="0%" stop-color="#fff4cf"/>' +
                  '<stop offset="50%" stop-color="#ffd27d"/>' +
                  '<stop offset="100%" stop-color="#ffba52"/>' +
                '</linearGradient>' +
              '</defs>' +
              '<ellipse class="orb-boot-ellipse-draw" cx="32" cy="32" rx="22" ry="9.5" transform="rotate(-26 32 32)" stroke="url(#huBootRing)" stroke-width="3"/>' +
              '<path class="orb-boot-star-core" d="M32 14 L35.6 26.4 L48 30 L35.6 33.6 L32 46 L28.4 33.6 L16 30 L28.4 26.4 Z" fill="url(#huBootStar)"/>' +
              '<circle cx="48.5" cy="21" r="3.1" fill="#b084ff"/>' +
              '<circle cx="17" cy="43.5" r="2.4" fill="#ffba52"/>' +
            '</svg>' +
          '</div>' +
          '<div class="orb-boot-title-row">' +
            '<span class="orb-boot-title" data-text="HAKIMI UNIVERSE">HAKIMI UNIVERSE</span>' +
            `<span class="orb-boot-ver">v${escapeHtml(ver)}</span>` +
          '</div>' +
          '<div class="orb-boot-lines">' +
            '<div class="orb-boot-line orb-boot-line-1"><span class="orb-boot-ok">[01]</span> ZERO-ASAR CDP BRIDGE ........ LINKED</div>' +
            `<div class="orb-boot-line orb-boot-line-2"><span class="orb-boot-ok">[02]</span> ORBITAL PALETTE // ${escapeHtml(elemTag)}</div>` +
            `<div class="orb-boot-line orb-boot-line-3" data-boot-ready-line="1"><span class="orb-boot-ok">[03]</span> ${armedCount}/${boostKeys.length} BOOST MODULES ........ ARMED</div>` +
          '</div>' +
          '<div class="orb-boot-progress-track" aria-hidden="true"><div class="orb-boot-progress-fill"></div></div>' +
          '<div class="orb-boot-ready-tag" aria-hidden="true">ORBITAL READY // ALL SYSTEMS NOMINAL</div>' +
          '<div class="orb-boot-skip">CLICK OR ESC TO SKIP</div>' +
        '</div>';
      }

      overlay.addEventListener('click', (e) => {
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        stopBootIntro(false);
      });

      document.body.appendChild(overlay);
      bootIntroNode = overlay;

      if (usePixelBoot) {
        const engines = typeof window !== 'undefined' ? window.__AGY_PIXEL_ENGINES__ : null;
        const skyEl = overlay.querySelector('.orb-px-boot-sky');
        const globeEl = overlay.querySelector('.orb-px-boot-globe');
        if (engines && skyEl && typeof engines.createPixelSky === 'function') {
          bootPixelSky = engines.createPixelSky(skyEl, { mode: s.pixelSkyMode === 'auto' ? 'starfield' : (s.pixelSkyMode || 'starfield') });
          if (bootPixelSky) bootPixelSky.setActive(true);
        }
        if (engines && globeEl && typeof engines.createPixelOrbitalGlobe === 'function') {
          bootPixelGlobe = engines.createPixelOrbitalGlobe(globeEl, { size: 204, spinSpeed: 38, interactive: false });
          if (bootPixelGlobe) {
            bootPixelGlobe.setActive(true);
            bootPixelGlobe.ping();
            bootPixelPingTimer = window.setTimeout(() => {
              bootPixelPingTimer = null;
              if (bootPixelGlobe) bootPixelGlobe.ping();
            }, 1450);
          }
        }
      }

      if (!isReducedMotion()) {
        playBootAudioChord();
      }

      const startedAt = Date.now();
      const LOCK_AT_MS = usePixelBoot ? 2950 : 3350;
      const MIN_SHOW_MS = usePixelBoot ? 3850 : 4180;
      const MAX_COLD_WAIT_MS = 5600;

      bootIntroLockTimer = window.setTimeout(() => {
        bootIntroLockTimer = null;
        if (!bootIntroNode || bootIntroNode !== overlay) return;
        if (overlay.getAttribute('data-phase') === 'ignite') {
          overlay.setAttribute('data-phase', 'lock');
          const hudStatus = overlay.querySelector('[data-boot-hud-status="1"]');
          if (hudStatus) hudStatus.textContent = 'LOCKED // ALL NOMINAL';
          const pxReady = overlay.querySelector('[data-boot-px-ready="1"]');
          if (pxReady) pxReady.textContent = 'ORBITAL READY // 1-BIT NOMINAL';
          if (bootPixelGlobe && typeof bootPixelGlobe.ping === 'function') bootPixelGlobe.ping();
        }
      }, LOCK_AT_MS);

      const checkReadyAndExit = () => {
        bootIntroReadyTimer = null;
        if (!bootIntroNode || bootIntroNode !== overlay) return;
        const elapsed = Date.now() - startedAt;
        if (force || isHostWorkspaceHydrated() || elapsed >= MAX_COLD_WAIT_MS) {
          stopBootIntro(false);
          return;
        }
        const readyLine = overlay.querySelector('[data-boot-ready-line="1"]');
        if (readyLine && !readyLine.getAttribute('data-waiting')) {
          readyLine.setAttribute('data-waiting', '1');
          readyLine.innerHTML = '<span class="orb-boot-wait">[..]</span> SYNCING ANTIGRAVITY WORKSPACE...';
        }
        bootIntroReadyTimer = window.setTimeout(checkReadyAndExit, 140);
      };

      bootIntroExitTimer = window.setTimeout(() => {
        bootIntroExitTimer = null;
        checkReadyAndExit();
      }, MIN_SHOW_MS);
      return true;
    };

    const mount = (opts) => {
      if (!document.body) return;
      const wantSkin = !(opts && opts.skinActive === false);
      resources.setSkinActive(wantSkin);
      if (!wantSkin) hub.clearToasts();
      if (!wantSkin) cancelArtwork();
      if (mounted) {
        if (wantSkin === skinActive) return;
        skinActive = wantSkin;
        scheduleUpdates();
        craft.sync(skinActive, settingsView);
        if (!skinActive) {
          teardownSkinOverlayNodes();
          markLayoutDirty(false);
          layoutAll();
          syncSettingsViewUi();
          syncChromeMood();
        } else {
          storyState = loadStoryState();
          shuffleWelcome();
          ensureFrameOverlay();
          ensureCrtLayer();
          ensureBrandCard();
          ensureHeroStage();
          ensureLoadingHint();
          ensureStatusBar();
          ensureSettingsFab();
          attachDiagKeydown();
          updateStatusBarTelemetry();
          markLayoutDirty(false);
          layoutAll();
          syncHeartbeatLifecycle();
          syncVisuals();
          syncChromeMood();
        }
        return;
      }
      mounted = true;
      skinActive = wantSkin;
      try {
      scheduleUpdates();
      offBridgeUpdate = window.__HAKIMI_UNIVERSE_HUB__?.on('bridge:updated', () => {
        if (!mounted) return;
        if (isChronicleDeletePending() && !getSettings().featChronicle) {
          chronicleFallbackDeleteDelay = 0;
          chronicleFallbackDeleteTimer = clearTimer(chronicleFallbackDeleteTimer, false);
          void runChronicleFallbackDelete();
        }
        if (!skinActive) return;
        cancelArtwork();
        resources.clear();
        if (brandCard) syncBrandAvatar(brandCard.getAttribute('data-avatar-key') || 'default', brandCard.getAttribute('data-mood'));
        if (lastPortraitResolved && heroStage) {
          if (lastHeroVisible && heroStage.getAttribute('data-hero-mode') !== 'terminal') loadPortrait(lastPortraitResolved);
          else {
            portraitKey = null;
            lastPortraitResolved = null;
            heroStage.setAttribute('data-has-sprite', '0');
          }
        }
      });
      if (isChronicleDeletePending() && !getSettings().featChronicle) {
        void runChronicleFallbackDelete();
      }
      storyState = loadStoryState();
      portraitKey = null;
      portraitEntry = null;
      portraitScan = false;
      lastPortraitResolved = null;
      glitchHydratedKey = '';
      brandLoadedUri = null;
      brandScan = false;
      welcomePlaying = false;
      welcomePhase = 'hold';
      historyLoadingActive = false;
      historyLoadingStartedAt = 0;
      historyLoadingUntil = 0;
      explicitNewSessionUntil = 0;
      lastProbeHasMessages = false;
      lastLocationKey = getLocationKey();
      lastSelectedRowKey = getSelectedHistoryRowKey();
      settingsOpen = false;
      diagPanelOpen = false;
      geomCache.clear();
      cssVarCache.clear();
      layoutWriteCount = 0;
      layoutDirty = true;
      sidebarAnchorDirty = true;
      cachedAnchorSidebar = null;
      cachedAnchorResult = { anchor: null, sectionHeader: null, topNavContainer: null };
      syncedSidebarMetricsAnchor = null;
      syncedSidebarMetricsKey = '';
      lastPollSignature = '';
      moodTargets = [];
      messageAnchor = null;
      lastPolledSidebarRef = null;
      lastPolledComposerRef = null;
      perfRectReadCount = 0;
      perfLayoutCallCount = 0;
      perfPollSkipCount = 0;
      perfAsciiSkipCount = 0;
      perfHeartbeatTickCount = 0;
      perfObserverCallbackCount = 0;
      lastHeroDisplayMood = 'default';
      warnedCanaries.clear();
      resetCanary();
      canaryState = { checked: false, missing: [], present: [] };
      heroBootPlayed = false;
      resetHeroSession();
      accessMode = normalizeAccessMode(getSettings().accessMode);
      terminalSince = undefined;
      terminalFrame = undefined;
      terminalPrevious = undefined;
      terminalTransition = undefined;
      lastAsciiSnapshot = null;
      terminalCanvasRenderer?.reset();
      terminalPowerState = 'off';
      lastAvatarClickAt = 0;
      statusCtx = conversation.reset(getLocationKey());
      statusBarState = 'idle';
      stageDensity = 'normal';
      lastComposerBannerNodes = [];
      consecutiveErrorCount = 0;
      clearErrorPersona();

      // Clean any stale or hot-reloaded Orbital host nodes so hot-reload NEVER leaves orphans or unwired buttons
      const allHostIds = [
        FRAME_OVERLAY_ID,
        PIXEL_SKY_ID,
        CRT_LAYER_ID,
        BRAND_CARD_ID,
        SIDEBAR_ENTRY_ID,
        HERO_STAGE_ID,
        LOADING_HINT_ID,
        STATUSBAR_ID,
        SETTINGS_FAB_ID,
        SETTINGS_VIEW_ID,
        DIAG_PANEL_ID,
        LEGACY_SETTINGS_DRAWER_ID,
        'agy-orbital-stage-host',
        'agy-orbital-settings-backdrop',
      ];
      for (let i = 0; i < allHostIds.length; i += 1) {
        removeNodeById(null, allHostIds[i]);
      }
      try {
        document.documentElement.style.removeProperty('--orb-stage-reserve-h');
        document.documentElement.style.removeProperty('--orb-sidebar-top-offset');
        document.documentElement.style.removeProperty('--orb-conv-top-inset');
        document.documentElement.style.removeProperty('--orb-projects-pad-top');
        document.documentElement.style.removeProperty('--orb-projects-pull');
      } catch (err) {
        stageOrbCatch('mount.clearLegacyVars', err);
      }

      ensureSidebarEntry();
      ensureSettingsView();
      craft.sync(skinActive, settingsView);
      if (skinActive) {
        pendingStorySession = probeScreenState().isEmptyScreen;
        shuffleWelcome();
        ensureFrameOverlay();
        ensureCrtLayer();
        ensureBrandCard();
        ensureHeroStage();
        ensureLoadingHint();
        ensureStatusBar();
        ensureSettingsFab();
      }

      if (typeof ResizeObserver === 'function') {
        const observedSizes = new WeakMap();
        resizeObs = new ResizeObserver((entries) => {
          try {
            const changes = entries.filter(({ target, contentRect }) => {
              if (!contentRect) return true;
              const { width, height } = contentRect;
              const previous = observedSizes.get(target);
              observedSizes.set(target, { width, height });
              // The chat column grows with streamed text. Only its width positions the pane.
              return !previous || previous.width !== width ||
                (target !== observedComposerColumn && previous.height !== height);
            });
            if (!changes.length) return;
            const sidebarChanged = changes.some(({ target }) =>
              target === observedTopNavContainer || target === observedSidebar || target === observedSidebarEntryAnchor);
            scheduleLayout(sidebarChanged);
          } catch (err) { stageOrbCatch('resizeObs.callback', err); }
        });
        if (document.documentElement) {
          try { resizeObs.observe(document.documentElement); } catch (err) { stageOrbCatch('resizeObs.observeRoot', err); }
        }
      }

      resizeHandler = () => {
        try { scheduleLayout(true); } catch (err) { stageOrbCatch('window.resize', err); }
      };
      window.addEventListener('resize', resizeHandler);

      document.addEventListener('focusin', onComposerActivity, true);
      document.addEventListener('input', onComposerActivity, true);
      visibilityHandler = () => {
        idleSince = Date.now();
        syncTerminalClock(idleSince);
        try {
          clearWelcomeGlitch();
          stopWelcomeFrame();
          stopChromeDecodes(false);
          welcomePlaying = false;
          if (!document.hidden) {
            tick();
            updateStatusBarTelemetry(Date.now());
            syncWorkspacePixelSky(Boolean(lastChatPaneRect || lastRightBoxRect) && !settingsOpen && !hasActiveBrowserHole(), lastChatPaneRect || lastRightBoxRect);
            syncSettingsPreviewEngines();
          }
        } catch (err) {
          stageOrbCatch('document.visibilitychange', err);
        }
      };
      document.addEventListener('visibilitychange', visibilityHandler);

      // First-class page navigation helper: ONLY dismiss #agy-orbital-settings-view when clicking an actual
      // main-pane navigation destination (never on Account switcher, Settings modal, topbar menus, folder toggles, or statusbar!)
      const isSettingsNavExitTarget = (target) => {
        if (!target) return false;
        if (
          matchClosest(target, '[data-testid="agy-account-switcher-trigger"]') ||
          matchClosest(target, '[data-testid="project-header"]') ||
          matchClosest(target, COLLAPSE_SELECTOR)
        ) {
          return false;
        }
        if (
          matchClosest(target, '[data-testid="new-conversation-button"]') ||
          matchClosest(target, '[data-testid="automations-button"]') ||
          matchClosest(target, '[data-testid="plugins-button"]') ||
          matchClosest(target, '[data-testid="agy-management-trigger"]') ||
          matchClosest(target, '[data-testid="conversation-row-sidebar"]')
        ) {
          return true;
        }
        const navLink = matchClosest(target, 'div[role="navigation"] a[href]');
        if (navLink && !isOrbitalOwnedNode(navLink)) {
          const href = String(navLink.getAttribute('href') || '');
          if (href.startsWith('/')) return true;
        }
        return false;
      };

      // Read-only capture-phase click delegate: click-outside diag + explicit nav exit for settings + A1 avatar new session + history/new-conv
      clickCaptureHandler = (event) => {
        try {
          const target = event && event.target;
          if (!target) return;

          if (diagPanelOpen) {
            const inDiag = Boolean(diagPanel && matchClosest(target, `#${DIAG_PANEL_ID}`));
            const onDiagTrigger = Boolean(matchClosest(target, '[data-settings-diag="1"]'));
            if (!inDiag && !onDiagTrigger) {
              closeDiagnostics();
            }
          }

          if (settingsOpen && isSettingsNavExitTarget(target)) {
            closeSettings();
          }

          // A1: Never intercept sidebar collapse toggle button
          const sidebarToggleHit = matchClosest(target, COLLAPSE_SELECTOR);
          if (sidebarToggleHit && !isOrbitalOwnedNode(sidebarToggleHit)) {
            markLayoutDirty(true);
            scheduleLayout(true);
            sidebarToggleTimer1 = clearTimer(sidebarToggleTimer1, false);
            sidebarToggleTimer2 = clearTimer(sidebarToggleTimer2, false);
            sidebarToggleTimer1 = window.setTimeout(() => {
              sidebarToggleTimer1 = null;
              if (!mounted) return;
              markLayoutDirty(true);
              layoutAll();
            }, 80);
            sidebarToggleTimer2 = window.setTimeout(() => {
              sidebarToggleTimer2 = null;
              if (!mounted) return;
              markLayoutDirty(true);
              layoutAll();
            }, 480);
            return;
          }

          // A1: Click top-left Hakimi avatar -> create blank new session in current workspace (300ms debounce)
          const avatarHit = matchClosest(target, `#${BRAND_CARD_ID} .orb-brand-avatar-wrap`);
          if (skinActive && (avatarHit || matchClosest(target, '#agy-orbital-hero-stage .orb-hero-viewport'))) {
            window.__HAKIMI_UNIVERSE_HUB__?.emit('chronicle:interaction');
          }
          if (avatarHit && skinActive) {
            if (typeof event.preventDefault === 'function') event.preventDefault();
            if (typeof event.stopPropagation === 'function') event.stopPropagation();
            triggerNewSessionFromAvatar(Date.now());
            return;
          }

          if (isOrbitalOwnedNode(target)) return;

          // Native Radix permission menu item click: re-evaluate native permission shortly after React commits
          const menuHit = matchClosest(target, '[role="menuitem"], [role="option"], [role="menuitemradio"]');
          if (menuHit) {
            permRecheckTimer = clearTimer(permRecheckTimer, false);
            permRecheckTimer = window.setTimeout(() => {
              permRecheckTimer = null;
              if (!mounted) return;
              const nextFull = resolveEffectiveFullAccess();
              if (nextFull !== effectiveFullAccess) {
                markLayoutDirty(false);
                layoutAll();
                syncChromeMood();
              }
            }, 60);
          }

          const newConvHit = matchClosest(target, NEW_CONV_SELECTOR);
          if (newConvHit) {
            if (avatarNewSessionDispatching) return;
            handleNewSessionTransition(Date.now());
            return;
          }
          const historyRowHit = matchClosest(
            target,
            'div[data-testid="conversation-row-sidebar"], [data-testid="conversation-row-sidebar"], div[role="navigation"] a[href*="conversation"]',
          );
          if (historyRowHit) {
            enterHistoryLoading(Date.now(), HISTORY_LOADING_GUARD_MS);
            markLayoutDirty(false);
            layoutAll();
            syncChromeMood();
          }
        } catch (err) {
          stageOrbCatch('clickCaptureHandler', err);
        }
      };
      document.addEventListener('click', clickCaptureHandler, true);

      // Dismiss settings view immediately on capture pointerdown ONLY for explicit navigation destinations
      // (allows Account popup, Settings modal, topbar menus, and folder toggles to float cleanly on top!)
      pointerDownCaptureHandler = (event) => {
        try {
          const target = event && event.target;
          if (
            !coldAuxCollapseCancelled &&
            target &&
            matchClosest(target, '[data-testid="toggle-aux-sidebar"], [data-side-panel-body], [data-side-panel-strip="true"]')
          ) {
            markColdAuxCollapseDone();
          }
          if (!settingsOpen) return;
          if (isSettingsNavExitTarget(target)) {
            closeSettings();
          }
        } catch (err) {
          stageOrbCatch('pointerDownCaptureHandler', err);
        }
      };
      document.addEventListener('pointerdown', pointerDownCaptureHandler, true);

      windowFocusHandler = () => {
        lastWindowFocusAt = Date.now();
      };
      window.addEventListener('focus', windowFocusHandler);

      scrollPauseHandler = () => {
        if (!skinActive || settingsOpen || !heroPixelSky) return;
        if (!workspaceScrolling) {
          workspaceScrolling = true;
          if (typeof heroPixelSky.setActive === 'function') heroPixelSky.setActive(false);
        }
        scrollPauseTimer = clearTimer(scrollPauseTimer, false);
        scrollPauseTimer = window.setTimeout(() => {
          scrollPauseTimer = null;
          workspaceScrolling = false;
          if (!mounted) return;
          syncWorkspacePixelSky(Boolean(lastChatPaneRect || lastRightBoxRect) && !settingsOpen && !hasActiveBrowserHole(), lastChatPaneRect || lastRightBoxRect);
        }, 650);
      };
      document.addEventListener('input', deferSkyInput, true);
      document.addEventListener('scroll', scrollPauseHandler, { capture: true, passive: true });

      keydownHandler = (event) => {
        const activatingFlip = (event.key === 'Enter' || event.key === ' ') && matchClosest(event.target, '.orb-stage-flip');
        if (!activatingFlip) wakeHero();
        try {
          if (bootIntroNode && event && (event.key === 'Escape' || event.key === 'Esc' || event.key === ' ' || event.key === 'Enter')) {
            if (typeof event.preventDefault === 'function') event.preventDefault();
            if (typeof event.stopPropagation === 'function') event.stopPropagation();
            stopBootIntro(false);
            return;
          }
          if (settingsOpen && event && (event.key === 'Escape' || event.key === 'Esc')) {
            // Guard against stray Escape events emitted when external screenshot overlays return focus
            if (event.repeat || Date.now() - lastWindowFocusAt < 500) return;
            // Yield Escape to any native floating menu or modal above Hakimi Universe first
            const hasTopPopup = Boolean(
              hasBlockingHostModal() ||
              document.querySelector('[role="menu"]:not(.hu-mp-mlist):not(.hu-mp-orch-list), [data-radix-menu-content]'),
            );
            if (!hasTopPopup) {
              closeSettings();
            }
          }
        } catch (err) {
          stageOrbCatch('keydownHandler', err);
        }
      };
      document.addEventListener('keydown', keydownHandler, true);
      if (skinActive) attachDiagKeydown();
      // Only the presentation follows the skin switch. Signal tracking serves Boost in standby.
      attachSubmitListeners();
      offRouteChange = hub.on('route:changed', () => {
        resetStatusNodes();
        updateStatusBarTelemetry();
      });

      // Wave 14: Catch CSS transition completion on sidebar collapse/expand & composer top toolbar reveal with zero idle polling cost
      transitionEndHandler = (event) => {
        try {
          if (!mounted) return;
          const target = event && event.target;
          if (!target || target.nodeType !== 1 || isOrbitalOwnedNode(target) || isPluginOverlayNode(target)) return;
          // Color, opacity and hover effects never move layout anchors.
          if (event.propertyName && !/^(width|height|max-width|max-height|flex-basis|transform|left|right|top|bottom)$/.test(event.propertyName)) return;
          if (resizeObs && event.propertyName && event.propertyName !== 'transform') return;
          if (event.propertyName === 'transform' && target !== observedSidebar && target !== observedSidebarSplitPane &&
              target !== observedComposer && target !== observedComposerToolbar) return;
          const sidebarTransition = matchClosest(target, '[data-testid="sidebar-split"] > div:first-child, div[role="navigation"]');
          if (sidebarTransition || matchClosest(target, '[data-testid="agent-input-box"], .surface-composer')) {
            scheduleLayout(Boolean(sidebarTransition));
          }
        } catch (err) {
          stageOrbCatch('transitionEndHandler', err);
        }
      };
      document.addEventListener('transitionend', transitionEndHandler, true);

      motionHandler = () => {
        try {
          if (isReducedMotion()) {
            stopWelcomeFrame();
            stopTransitionRaf();
            clearWelcomeGlitch();
            welcomePlaying = false;
          }
          terminalFrame = terminalPrevious = terminalTransition = undefined;
          terminalCanvasRenderer?.reset();
          removeCarousel();
          syncCarousel();
          scheduleLayout(false);
          wakeHero();
          tick();
        } catch (err) { stageOrbCatch('motion.change', err); }
      };
      if (typeof window.matchMedia === 'function') {
        try {
          motionQuery ??= window.matchMedia('(prefers-reduced-motion: reduce)');
          if (motionQuery && typeof motionQuery.addEventListener === 'function') {
            motionQuery.addEventListener('change', motionHandler);
          }
        } catch (err) {
          stageOrbCatch('matchMedia.init', err);
        }
      }

      bindDomObservers();
      layoutAll();
      syncVisuals();
      evaluatePassiveMood();
      coldResumeCancelled = false;
      attemptColdResume(0);
      coldAuxCollapseCancelled = false;
      attemptColdEmptyAuxCollapse(0);

      startClockTimer();
      if (skinActive) {
        syncHeartbeatLifecycle();
        playBootIntro(false);
      }
      pollTimer = window.setInterval(() => {
        try {
          if (!mounted || document.hidden) return;
          bindDomObservers();
          const s = getSettings();
          const winW = window.innerWidth || 1280;
          const winH = window.innerHeight || 800;
          const sidebar = findSidebar();
          const probe = probeScreenState();
          const nextFull = resolveEffectiveFullAccess();
          const locKey = getLocationKey();
          const selRowKey = getSelectedHistoryRowKey();
          const toggleExpanded = getSidebarToggleExpandedState();
          const hostThemeSig = document.documentElement ? (document.documentElement.getAttribute('data-agy-theme') || '') : '';
          const hasInputStatsSig = document.getElementById('agy-input-stats-bar') ? 1 : 0;
          const sig = skinActive
            ? `${winW}x${winH}|${probe.hasComposer ? 1 : 0}|${probe.hasMessages ? 1 : 0}|${probe.isHole ? 1 : 0}|${nextFull ? 1 : 0}|${s.showStatusBar === false ? 0 : 1}|${s.showHero === false ? 0 : 1}|${toggleExpanded}|${hasInputStatsSig}|${locKey}|${selRowKey}`
            : `standby|${winW}x${winH}|${probe.isHole ? 1 : 0}|${toggleExpanded}|${hostThemeSig}|${locKey}|${selRowKey}`;
          const refsChanged = sidebar !== lastPolledSidebarRef || probe.composer !== lastPolledComposerRef;
          // A stationary host can lose an anchor without changing its screen signature.
          const criticalChanged = CANARY_ANCHORS.some(({ name, selector }) =>
            (name === 'sidebar' || name === 'rightPaneZ0') &&
            hasAnchor({ name, selector }) !== canaryState.present.includes(name));
          if (layoutDirty || refsChanged || sig !== lastPollSignature || criticalChanged || (criticalDriftStreak && !safeMode)) {
            if (refsChanged) sidebarAnchorDirty = true;
            layoutAll();
          } else {
            perfPollSkipCount += 1;
          }
          if (skinActive && (isEmptyScreen || !lastProbeHasMessages)) {
            evaluatePassiveMood();
          }
        } catch (err) {
          stageOrbCatch('pollTimer', err);
        }
      }, 1800);
      } catch (err) {
        mounted = false;
        try { unmount(); } catch {}
        throw err;
      }
    };

    const unmount = () => {
      cancelSettingsWork();
      archivedItems = [];
      stopHeroTimers();
      window.__AGY_PIXEL_ENGINES__?.cancelWeather?.();
      window.__AGY_PIXEL_ENGINES__?.disposeAudio?.();
      revokeChronArmTimer = clearTimer(revokeChronArmTimer, false);
      for (const btn of settingsView?.querySelectorAll('.orb-toggle-switch') || []) {
        if (btn._huFlipTimer) btn._huFlipTimer = clearTimer(btn._huFlipTimer, false);
      }
      hub.clearToasts();
      craft.stop();
      offRouteChange?.();
      offRouteChange = null;
      offBridgeUpdate?.();
      offBridgeUpdate = null;
      cancelArtwork();
      resources.setSkinActive(false);
      resetStatusNodes();
      statusView = statusComposer = null;
      document.removeEventListener('input', deferSkyInput, true);
      skyResumeTimer = clearTimer(skyResumeTimer, false);
      skyInputUntil = 0;
      mounted = false;
      scheduleUpdates();
      updateSequence++;
      updateBusy = false;
      isEmptyScreen = false;
      effectiveFullAccess = false;
      lastRightBoxRect = null;
      removeCarousel();
      lastHeroVisible = false;
      lastSidebarVisible = false;
      lastBrandCardVisible = false;
      lastSidebarEntryMounted = false;
      contextMeterGuardActive = false;
      portraitKey = null;
      portraitEntry = null;
      brandLoadedUri = null;
      welcomePlaying = false;
      welcomePhase = 'hold';
      historyLoadingActive = false;
      historyLoadingStartedAt = 0;
      historyLoadingUntil = 0;
      explicitNewSessionUntil = 0;
      lastProbeHasMessages = false;
      lastLocationKey = '';
      lastSelectedRowKey = '';
      settingsOpen = false;
      heroBootPlayed = false;
      geomCache.clear();
      cssVarCache.clear();
      layoutWriteCount = 0;
      layoutDirty = true;
      sidebarAnchorDirty = true;
      cachedAnchorSidebar = null;
      cachedAnchorResult = { anchor: null, sectionHeader: null, topNavContainer: null };
      syncedSidebarMetricsAnchor = null;
      syncedSidebarMetricsKey = '';
      lastPollSignature = '';
      moodTargets = [];
      messageAnchor = null;
      lastPolledSidebarRef = null;
      lastPolledComposerRef = null;
      warnedCanaries.clear();
      resetCanary();
      canaryState = { checked: false, missing: [], present: [] };
      lastNativePermission = { detected: false, tier: 'unknown', label: '', source: 'none' };
      terminalSince = undefined;
      terminalFrame = undefined;
      terminalPrevious = undefined;
      terminalTransition = undefined;
      terminalCanvasRenderer?.reset();
      terminalPowerState = 'off';

      if (layoutRaf && typeof window.cancelAnimationFrame === 'function') {
        try { window.cancelAnimationFrame(layoutRaf); } catch (err) { stageOrbCatch('unmount.cancelLayoutRaf', err); }
      }
      layoutRaf = 0;
      if (settingsScrollRaf && typeof window.cancelAnimationFrame === 'function') {
        try { window.cancelAnimationFrame(settingsScrollRaf); } catch (err) { stageOrbCatch('unmount.cancelSettingsScrollRaf', err); }
      }
      settingsScrollRaf = 0;

      destroyWorkspacePixelSky();
      destroySettingsPreviewEngines();
      stopBootIntro(true);
      clearErrorPersona();
      clearWelcomeGlitch();
      stopClockTimer();
      detachDiagKeydown();
      detachSubmitListeners();
      closeDiagnostics();
      statusCtx = CORE.createStatusContext('');
      statusBarState = 'idle';
      stageDensity = 'normal';
      lastComposerBannerNodes = [];
      settingsEnterTimer = clearTimer(settingsEnterTimer, false);
      scrollPauseTimer = clearTimer(scrollPauseTimer, false);
      workspaceScrolling = false;
      pollTimer = clearTimer(pollTimer, true);
      cheerfulTimer = clearTimer(cheerfulTimer, false);
      throttleTimer = clearTimer(throttleTimer, false);
      emptyThrottleTimer = clearTimer(emptyThrottleTimer, false);
      historyGuardTimer = clearTimer(historyGuardTimer, false);
      permRecheckTimer = clearTimer(permRecheckTimer, false);
      sidebarToggleTimer1 = clearTimer(sidebarToggleTimer1, false);
      sidebarToggleTimer2 = clearTimer(sidebarToggleTimer2, false);
      newSessionSettleTimer1 = clearTimer(newSessionSettleTimer1, false);
      newSessionSettleTimer2 = clearTimer(newSessionSettleTimer2, false);
      lastSessionSaveTimer = clearTimer(lastSessionSaveTimer, false);
      coldResumeTimer = clearTimer(coldResumeTimer, false);
      coldResumeCancelled = false;
      coldAuxCollapseTimer = clearTimer(coldAuxCollapseTimer, false);
      coldAuxCollapseCancelled = false;

      if (resizeObs) {
        try { resizeObs.disconnect(); } catch (err) { stageOrbCatch('unmount.resizeObs', err); }
        resizeObs = null;
      }
      observedSidebar = null;
      observedSidebarSplitPane = null;
      observedSidebarEntryAnchor = null;
      observedComposer = null;
      observedInputBox = null;
      observedComposerToolbar = null;
      observedComposerColumn = null;

      bindSidebarScrollListener(null);
      clearSidebarEntrySpacer();
      clearContextMeterGuard();

      if (composerPermObs) {
        try { composerPermObs.disconnect(); } catch (err) { stageOrbCatch('unmount.composerPermObs', err); }
        composerPermObs = null;
      }
      permObservedComposer = null;

      if (moodObs) {
        try { moodObs.disconnect(); } catch (err) { stageOrbCatch('unmount.moodObs', err); }
        moodObs = null;
      }
      moodObsScope = 'none';
      if (topNavObs) {
        try { topNavObs.disconnect(); } catch (err) { stageOrbCatch('unmount.topNavObs', err); }
        topNavObs = null;
      }
      observedTopNavContainer = null;
      if (holeObs) {
        try { holeObs.disconnect(); } catch (err) { stageOrbCatch('unmount.holeObs', err); }
        holeObs = null;
      }

      if (resizeHandler) {
        try { window.removeEventListener('resize', resizeHandler); } catch (err) { stageOrbCatch('unmount.resizeHandler', err); }
        resizeHandler = null;
      }
      if (windowFocusHandler) {
        try { window.removeEventListener('focus', windowFocusHandler); } catch (err) { stageOrbCatch('unmount.windowFocusHandler', err); }
        windowFocusHandler = null;
      }
      if (scrollPauseHandler) {
        try { document.removeEventListener('scroll', scrollPauseHandler, true); } catch (err) { stageOrbCatch('unmount.scrollPauseHandler', err); }
        scrollPauseHandler = null;
      }
      document.removeEventListener('focusin', onComposerActivity, true);
      document.removeEventListener('input', onComposerActivity, true);
      heroStage?.querySelector('.orb-stage-flip')?.removeEventListener('click', flipStage);
      if (visibilityHandler) {
        try { document.removeEventListener('visibilitychange', visibilityHandler); } catch (err) { stageOrbCatch('unmount.visibilityHandler', err); }
        visibilityHandler = null;
      }
      if (clickCaptureHandler) {
        try { document.removeEventListener('click', clickCaptureHandler, true); } catch (err) { stageOrbCatch('unmount.clickCaptureHandler', err); }
        clickCaptureHandler = null;
      }
      if (pointerDownCaptureHandler) {
        try { document.removeEventListener('pointerdown', pointerDownCaptureHandler, true); } catch (err) { stageOrbCatch('unmount.pointerDownCaptureHandler', err); }
        pointerDownCaptureHandler = null;
      }
      if (keydownHandler) {
        try { document.removeEventListener('keydown', keydownHandler, true); } catch (err) { stageOrbCatch('unmount.keydownHandler', err); }
        keydownHandler = null;
      }
      if (transitionEndHandler) {
        try { document.removeEventListener('transitionend', transitionEndHandler, true); } catch (err) { stageOrbCatch('unmount.transitionEndHandler', err); }
        transitionEndHandler = null;
      }
      if (motionQuery && motionHandler && typeof motionQuery.removeEventListener === 'function') {
        try { motionQuery.removeEventListener('change', motionHandler); } catch (err) { stageOrbCatch('unmount.motionQuery', err); }
      }
      motionQuery = null;
      motionHandler = null;

      stopChromeDecodes(true);
      statusBlockedKind = 'none';
      lastPortraitResolved = null;
      glitchHydratedKey = '';
      setBrandGap(0);
      setConvTopInset(0);
      setHtmlEmptyAttr(false);
      setAccessDomAttr(false);
      setWaitDomAttr('');
      try {
        if (document.documentElement) {
          document.documentElement.removeAttribute('data-orb-browser-hole');
          document.documentElement.removeAttribute('data-orb-settings-open');
        }
      } catch (err) {
        stageOrbCatch('clearBrowserHoleAttr', err);
      }
      try {
        document.documentElement.style.removeProperty('--orb-stage-reserve-h');
        document.documentElement.style.removeProperty('--orb-sidebar-top-offset');
        document.documentElement.style.removeProperty('--orb-conv-top-inset');
        document.documentElement.style.removeProperty('--orb-projects-pad-top');
        document.documentElement.style.removeProperty('--orb-projects-pull');
      } catch (err) {
        stageOrbCatch('unmount.clearVars', err);
      }

      removeNodeById(frameOverlay, FRAME_OVERLAY_ID);
      frameOverlay = null;
      removeNodeById(pixelSkyNode, PIXEL_SKY_ID);
      pixelSkyNode = null;
      removeNodeById(brandCard, BRAND_CARD_ID);
      brandCard = null;
      removeNodeById(sidebarEntry, SIDEBAR_ENTRY_ID);
      sidebarEntry = null;
      removeNodeById(heroStage, HERO_STAGE_ID);
      heroStatus = null;
      terminalCanvasRenderer?.dispose();
      terminalCanvasRenderer = null;
      terminalNode = null;
      heroStage = null;
      welcomeNodes = [];
      removeNodeById(loadingHint, LOADING_HINT_ID);
      loadingHint = null;
      removeNodeById(statusBar, STATUSBAR_ID);
      statusBar = null;
      removeNodeById(settingsFab, SETTINGS_FAB_ID);
      settingsFab = null;
      removeNodeById(settingsView, SETTINGS_VIEW_ID);
      settingsView = null;
      removeNodeById(diagPanel, DIAG_PANEL_ID);
      diagPanel = null;
      removeNodeById(null, LEGACY_SETTINGS_DRAWER_ID);
      removeNodeById(null, 'agy-orbital-settings-backdrop');
      removeNodeById(crtLayer, CRT_LAYER_ID);
      crtLayer = null;
      removeNodeById(bootIntroNode, BOOT_INTRO_ID);
      bootIntroNode = null;
      removeNodeById(null, 'agy-orbital-stage-host');
    };

    const controller = {
      mount,
      unmount,
      playBootIntro,
      stopBootIntro,
      setMood,
      getMood,
      setAccessMode,
      getAccessMode,
      openSettings,
      closeSettings,
      openDiagnostics,
      closeDiagnostics,
      toggleDiagnostics,
      onSettingsChange,
      getIsEmptyScreen,
      getDiagnostics,
      exportDiagnosticsText,
      getStoryState: getStoryStateSnapshot,
      getStatusBarState() {
        return statusBarState;
      },
      triggerGlitch,
      listSprites,
      repairSidebarEntry() {
        if (!mounted || !document.body) return false;
        if (!document.getElementById(SIDEBAR_ENTRY_ID)) {
          // Reattach the original button with its listener and measured styles.
          if (sidebarEntry) {
            sidebarEntry.id = SIDEBAR_ENTRY_ID;
            document.body.appendChild(sidebarEntry);
          } else {
            geomCache.delete('sidebarEntry');
            ensureSidebarEntry();
          }
          markLayoutDirty(true);
          layoutAll();
          syncSettingsViewUi();
        }
        return Boolean(sidebarEntry?.isConnected);
      },
      layoutAll,
      attemptColdResume,
      onElementChange() {
        syncChromeMood();
      },
      onCrtChange() {
        syncChromeMood();
      },
      isMounted() {
        return mounted;
      },
    };

    if (
      window.__AGY_ORBITAL_INTERNAL__ &&
      typeof window.__AGY_ORBITAL_INTERNAL__.registerStage === 'function'
    ) {
      window.__AGY_ORBITAL_INTERNAL__.registerStage(controller);
    }
  } catch (err) {
    stageOrbCatch('bootstrap', err);
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn('[orbital] stage bootstrap error:', err);
    }
  }
})();
