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

    // @subsystem terminal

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
    let windowFocused;
    const isForegroundActive = () => !document.hidden && windowFocused;
    let lastWindowFocusAt = 0;
    let skyInputUntil = 0;
    let skyResumeTimer = null;
    const deferSkyInput = () => {
      if (!isForegroundActive()) return;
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
      if (terminalCanvasRenderer) {
        renderVoyage.release();
        if (painters.delete(terminalNode)) {
          for (const plane of terminalNode.querySelectorAll('.orb-art-plane')) plane.textContent = '';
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

    const scheduleUpdates = (delay = 6000) => {
      window.clearTimeout(updateTimer);
      updateTimer = 0;
      if (!mounted || !skinActive || getSettings().autoCheckUpdate !== true) return;
      updateTimer = window.setTimeout(async () => {
        updateTimer = 0;
        if (!mounted || !skinActive || getSettings().autoCheckUpdate !== true) return;
        if (settingsUi) await settingsUi.requestUpdate('check', false);
        else {
          try {
            await fetchUpdate('check', false);
          } catch (err) { stageOrbCatch('autoUpdate', err); }
        }
        scheduleUpdates(12 * 3600 * 1000);
      }, delay);
    };

    const fetchUpdate = async (action, force, version) => {
      const installing = action === 'apply';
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
      if (action === 'check' && !force && mounted && skinActive && !settingsOpen && result.ok && result.updateAvailable)
        hub.toast('发现新版本 v' + result.latestVersion, { tone: 'info' });
      return result;
    };

    let chronicleFallbackDeleteTimer = null;
    let chronicleFallbackDeleteDelay = 0;
    let chronicleFallbackDeleteBusy = false;
    let chronicleFallbackDeletePending = false;
    const CHRONICLE_DELETE_PENDING_KEY = 'hu-chronicle-deletion-pending';
    const isChronicleDeletePending = () => {
      if (getSettings().chronicleConsent === true) return false;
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
    let offDeletionState, fallbackController, fallbackDeadline;
    const resetChronicleFallback = () => {
      chronicleFallbackDeleteTimer = clearTimer(chronicleFallbackDeleteTimer, false);
      chronicleFallbackDeleteDelay = 0;
      fallbackDeadline = clearTimer(fallbackDeadline, false);
      fallbackController?.abort();
      fallbackController = null;
      chronicleFallbackDeleteBusy = false;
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
      // Controller identity also invalidates late completions from an older revocation.
      const controller = fallbackController = new AbortController();
      const { signal } = controller;
      fallbackDeadline = window.setTimeout(() => controller.abort(), 6000);
      try {
        const aborted = new Promise((_, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        });
        const request = async () => {
          const res = await fetch(base + '/api/chronicle', {
            method: 'DELETE', headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal,
          });
          return res.ok && (await res.json())?.ok === true;
        };
        const reqPromise = request();
        reqPromise.catch(() => {});
        const ok = await Promise.race([reqPromise, aborted]);
        if (ok && controller === fallbackController && !signal.aborted) {
          markChronicleDeletePending(false);
          resetChronicleFallback();
        }
      } catch {
        // A failed or timed-out request keeps the durable pending marker.
      } finally {
        if (controller === fallbackController) {
          fallbackDeadline = clearTimer(fallbackDeadline, false);
          fallbackController = null;
          chronicleFallbackDeleteBusy = false;
          scheduleNext();
        }
      }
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
    let lastTerminalSnapshot = null;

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
    const heroInView = () => lastHeroVisible && !settingsOpen && isForegroundActive() &&
      heroStage?.isConnected && (writingLayout || (heroStage.getClientRects?.()?.length ?? 1) > 0);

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
        !isForegroundActive() ||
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
        if (!mounted || !skinActive || el.isConnected === false || isReducedMotion() || !isForegroundActive()) {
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
      if (!isForegroundActive() || settingsOpen || !lastHeroVisible) {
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

    const boostModules = ['featModelPicker', 'featCodexQuote', 'featFileCtx', 'featStatsBar', 'featChronicle',
      'featCommandDeck', 'featOrbitalWorkbench', 'featOrbitalFeel', 'featOrbitalPulse'];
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
      if (!mounted || !welcomePlaying || !isForegroundActive() || !heroStage || !heroStage.isConnected) return;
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
      if (!isEmptyScreen || settingsOpen || !isForegroundActive() || isReducedMotion()) {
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
      if (!heroStage || !lastHeroVisible || !skinActive || settingsOpen || !isForegroundActive() || heroStage.getAttribute('data-hidden') === '1' ||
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
      if (safeMode || !mounted || !heroStage || !lastHeroVisible || !isForegroundActive() || settingsOpen) {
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
          if (!writingLayout) void heroStage.offsetWidth;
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
          lastTerminalSnapshot = null;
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
            lastTerminalSnapshot = null;
            scene = orbitalTerminalScene(0, terminalSeed);
          }
          const canTransition = !reduced && scene.fault === 'none' && scene.power === 'on';
          if (!canTransition || !scene.art) {
            terminalTransition = undefined;
          } else if (terminalPrevious && terminalPrevious.fault === 'none' && terminalPrevious.title !== scene.title) {
            terminalTransition = {
              from: terminalPrevious.art,
              since: now,
              style: pickTerminalTransitionFx(terminalSeed, scene.index, Math.floor(elapsed / 8000)),
            };
          }
          terminalPrevious = scene.art ? scene : undefined;
          if (terminalTransition) {
            const progress = (now - terminalTransition.since) / 1000;
            scene = {
              ...scene,
              art: transition(terminalTransition.from, scene.art, progress, terminalTransition.style),
            };
            if (progress >= 1) terminalTransition = undefined;
          }

          const powerAttr = reduced ? 'on' : scene.power;
          if (terminalPowerState !== powerAttr || lastTerminalSnapshot?.title !== scene.title) {
            setText(heroStatus, powerAttr === 'starting' ? '终端启动中' : '终端 · ' + scene.title);
          }
          terminalPowerState = powerAttr;
          if (terminalCanvasRenderer) {
            const {element, pixelPolarity} = getSettings();
            terminalCanvasRenderer.render({
              sceneIndex: scene.index, elapsed: now - terminalSince, seed: terminalSeed,
              element, pixelPolarity, reduced, power: powerAttr, fault: scene.fault, title: scene.title,
            });
          }
          const artTransitionAttr = terminalTransition ? terminalTransition.style : 'none';
          const logSig = scene.fault === 'none' ? scene.logs : JSON.stringify(scene.logs);
          const prevSnap = lastTerminalSnapshot;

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
            if (scene.art && (!prevSnap || prevSnap.art !== scene.art)) {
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

            lastTerminalSnapshot = {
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
      lastTerminalSnapshot = null;
      terminalCanvasRenderer?.reset();
      terminalPowerState = 'off';
      if (rootTerminal && rootTerminal.getAttribute('data-power') !== 'off') rootTerminal.setAttribute('data-power', 'off');

      if (currentMood === 'error') {
        setText(heroStatus, '信号异常');
        paintErrorPersona(now);
        return;
      }

      const playing = !reduced;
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
    const syncSettingsViewUi = () => settingsUi?.syncSettingsViewUi();
    const syncSettingsPreviewEngines = () => settingsUi?.syncSettingsPreviewEngines();
    const updateSettingsLiveStageUi = () => settingsUi?.updateSettingsLiveStageUi();

    // @subsystem telemetry-observer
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

        // Virtualized rows can be outside the rendered window. Retry without losing the saved path.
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

    // @subsystem status-signals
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
      const steps = skinActive ? countConversationTurns() : hub.getConvRounds() || 0;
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

    const refreshToneCopy = () => {
      terminalCanvasRenderer?.reset();
      stopWelcomeFrame();
      clearWelcomeGlitch();
      welcomePlaying = false;
      terminalFrame = lastTerminalSnapshot = undefined;
      if (heroStage && currentMood !== 'error') paintWelcome(welcomeIndex);
      updateWelcomeAndTerminal(Date.now());
    };

    const startClockTimer = () => {
      if (clockTimer || !mounted || !skinActive || !isForegroundActive()) return;
      updateStatusBarTelemetry(Date.now());
      clockTimer = window.setInterval(() => {
        try {
          if (!mounted || !isForegroundActive()) return;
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
      if (!isForegroundActive()) {
        stopHeroTimers();
        clearWelcomeGlitch();
        welcomePlaying = false;
        return;
      }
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
      if (!mounted || layoutRaf || !isForegroundActive()) return;
      if (typeof window.requestAnimationFrame === 'function') {
        layoutRaf = window.requestAnimationFrame(() => {
          layoutRaf = 0;
          if (mounted && layoutDirty && isForegroundActive()) layoutAll();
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
    // @subsystem layout-engine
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
      if (!mounted || !skinActive || moodMode !== 'auto') return;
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
      if (safeMode || !mounted || !skinActive || !isForegroundActive()) return;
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

    let lastMainNode, lastSidebarNode, lastComposerNode;
    const syncMoodObserverScope = () => {
      if (!moodObs) return;
      const composer = connectedNode(observedInputBox) || connectedNode(observedComposer) || connectedNode(findComposer());
      const loaded = composer && !isEmptyScreen && lastProbeHasMessages && !historyLoadingActive;
      const scope = !skinActive ? 'standby' : loaded ? 'loaded' : 'body';
      const mainNode = document.querySelector('main');
      const sidebarNode = findSidebar();
      const composerNode = findComposer();
      const targets = scope === 'body' ? [connectedNode(document.body)] : [
        loaded && skinActive ? composer : null,
        connectedNode(findPrimarySidebarToggle()),
        connectedNode(sidebarNode),
        connectedNode(mainNode),
      ];
      const sameRoots = mainNode === lastMainNode && sidebarNode === lastSidebarNode && composerNode === lastComposerNode;
      if (sameRoots && scope === moodObsScope && targets.every((node, i) => node === moodTargets[i])) return;
      moodObs.disconnect();
      lastMainNode = mainNode;
      lastSidebarNode = sidebarNode;
      lastComposerNode = composerNode;
      // Watch ancestors shallowly so replacing a whole React branch is visible
      // even when the scoped observer was attached to the removed node.
      const parents = new Set();
      for (let node of [mainNode, sidebarNode, composerNode]) {
        while (node?.parentElement) {
          node = node.parentElement;
          parents.add(node);
          if (node === document.body) break;
        }
      }
      if (scope !== 'body') {
        parents.add(document.body);
        for (const parent of parents) moodObs.observe(parent, { childList: true });
      }
      moodObsScope = scope;
      moodTargets = targets;
      const [primary, toggle, sidebar, main] = targets;
      if (primary) moodObs.observe(primary, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: scope === 'body' ? MOOD_OBS_ATTRS :
          ['disabled', 'data-testid', 'aria-label', 'data-state', 'data-permission-mode', 'data-access-mode'],
      });
      if (toggle) moodObs.observe(toggle, { attributes: true, attributeFilter: ['aria-expanded'] });
      if (sidebar) moodObs.observe(sidebar, { childList: parents.has(sidebar), attributes: true, attributeFilter: ['data-sidebar-collapsed'] });
      if (main) moodObs.observe(main, { childList: parents.has(main), attributes: true, attributeFilter: ['data-agy-has-hole', 'data-browser-hole'] });
    };

    const bindDomObservers = () => {
      if (typeof MutationObserver !== 'function') return;
      if (!moodObs && document.body) {
        moodObs = new MutationObserver((records) => {
          try {
            perfObserverCallbackCount += 1;
            const list = Array.isArray(records) ? records : [];
            if (list.some(rec => rec.type === 'childList') &&
                (lastMainNode !== document.querySelector('main') || lastSidebarNode !== findSidebar() ||
                 lastComposerNode !== findComposer())) {
              resetStatusNodes();
              syncMoodObserverScope();
              markLayoutDirty(true);
              scheduleLayout(false);
              return;
            }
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
      if (!mounted || !isForegroundActive() || isReducedMotion() || !heroStage) return false;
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

    const { loadChunk, unloadChunkCss, teardownChunks } = createChunkLoader();
    let settingsUi, diagnosticsUi, bootUi;
    // Coalesce activation as well as downloads: a repeated shortcut must not
    // construct two dialogs, issue two status requests or restart a cold boot.
    const opening = new Map();
    const diagnosticsRequested = () => diagPanelOpen || opening.has('diagnostics');
    const settingsRequested = () => settingsOpen || opening.has('settings');
    const showChunk = (name, activate) => {
      if (opening.has(name)) return opening.get(name);
      const fail = err => {
        if (err?.name !== 'AbortError') {
          unloadChunkCss(name);
          if (mounted) stageOrbCatch('chunk.' + name, err);
        }
        return false;
      };
      try {
        const loaded = loadChunk(name, chunkContext());
        if (!loaded?.then) return activate(loaded);
        const request = loaded.then(ui => {
          if (opening.get(name) === request) return activate(ui);
          if (!opening.has(name)) unloadChunkCss(name);
          return false;
        }).catch(fail).finally(() => {
          if (opening.get(name) === request) opening.delete(name);
        });
        opening.set(name, request);
        return request;
      } catch (err) { return fail(err); }
    };
    const chunkContext = () => ({
      fetchUpdate, ORB_STAGE_VERSION, SETTINGS_VIEW_ID, hub, clearTimer, closeSettings, escapeHtml,
      getSettings, craft, boostModules, setText, SETTINGS_COPY, getAvailableGuests, GUEST_CATALOG,
      isReducedMotion, isForegroundActive, STATUSBAR_COPY, markChronicleDeletePending, getInternalBridge,
      runChronicleFallbackDelete, bindCopy, toggleDiagnostics, readRect, playBootIntro, syncCanaryBadge,
      getDiagnostics, SPRITES, AVATARS, GUESTS, DIAG_PANEL_ID, closeDiagnostics,
      BOOT_INTRO_ID, BOOT_INTRO_SESSION_KEY, unloadChunkCss,
      get mounted() { return mounted; },
      get skinActive() { return skinActive; },
      get settingsOpen() { return settingsOpen; },
      get lastNativePermission() { return lastNativePermission; },
      get lastRightBoxRect() { return lastRightBoxRect; },
      get heroPixelSky() { return heroPixelSky; },
      set settingsView(value) { settingsView = value; },
      set chronicleFallbackDeleteDelay(value) { chronicleFallbackDeleteDelay = value; },
      get diagPanel() { return diagPanel; },
      set diagPanel(value) { diagPanel = value; },
      set diagPanelOpen(value) { diagPanelOpen = value; },
      get bootIntroNode() { return bootIntroNode; },
      set bootIntroNode(value) { bootIntroNode = value; },
    });

    const openSettings = () => mounted && showChunk('settings', showSettings);
    const showSettings = ui => {
      if (!mounted) return false;
      settingsUi = ui;
      ui.ensureSettingsView();
      removeCarousel();
      settingsOpen = true;
      ui.requestUpdate('status');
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
              ui.syncTabLens(true);
            });
          } else {
            ui.syncTabLens(true);
          }
        }
      }
      syncChromeMood();
      syncWorkspacePixelSky(false, lastChatPaneRect || lastRightBoxRect);
      syncSettingsPreviewEngines();
      return true;
    };

    const closeSettings = () => {
      opening.delete('settings');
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

    const toggleSettings = () => (settingsRequested() ? closeSettings() : openSettings());

    const onSettingsChange = (nextSettings, changedKeys = [], pickedElement = false) => {
      if (!nextSettings) return;
      if (changedKeys.includes('chronicleConsent') && nextSettings.chronicleConsent === true) {
        resetChronicleFallback();
        markChronicleDeletePending(false);
      }
      if (changedKeys.includes('featChronicle')) {
        resetChronicleFallback();
        if (!nextSettings.featChronicle && isChronicleDeletePending()) void runChronicleFallbackDelete();
      }
      if (changedKeys.includes('autoCheckUpdate')) scheduleUpdates();
      craft.sync(skinActive, settingsView, changedKeys, pickedElement);
      accessMode = normalizeAccessMode(nextSettings.accessMode);
      const changedSet = new Set(Array.isArray(changedKeys) ? changedKeys : []);
      if (changedSet.has('toneTemp')) refreshToneCopy();
      if (changedSet.has('heroStageMode')) {
        resetHeroSession();
        if (heroStage) heroStage.setAttribute('data-stage-mode', nextSettings.heroStageMode || 'auto');
      }
      if (changedSet.has('terminalRenderer')) {
        syncTerminalRenderer();
        lastTerminalSnapshot = undefined;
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
        settingsUi?.refreshColors();
      }
      if (changedSet.has('pixelSkyMode') || changedSet.has('weatherConsent')) {
        const nextMode = nextSettings.pixelSkyMode === 'auto' && nextSettings.weatherConsent !== true
          ? 'starfield'
          : (nextSettings.pixelSkyMode || 'starfield');
        if (heroPixelSky && typeof heroPixelSky.setMode === 'function') heroPixelSky.setMode(nextMode);
        settingsUi?.setMode(nextMode);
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
        version: /^\d+\.\d+\.\d+(?:\.\d+)?(?:-(?:alpha|beta|rc)\.\d+)?$/i.test(d.version) ? d.version : 'dev',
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
      opening.delete('diagnostics');
      diagPanelOpen = false;
      removeNodeById(diagPanel, DIAG_PANEL_ID);
      diagPanel = null;
      return true;
    };

    const openDiagnostics = () => mounted && skinActive && showChunk('diagnostics', ui => {
      diagnosticsUi = ui;
      return ui.openDiagnostics();
    });

    const toggleDiagnostics = () => (diagnosticsRequested() ? closeDiagnostics() : openDiagnostics());

    const attachDiagKeydown = () => {
      if (diagKeydownHandler || !mounted || !skinActive) return;
      diagKeydownHandler = (event) => {
        try {
          if (!event || !mounted || !skinActive) return;
          if (event.key === 'F8') {
            if (typeof event.preventDefault === 'function') event.preventDefault();
            toggleDiagnostics();
          } else if (diagnosticsRequested() && (event.key === 'Escape' || event.key === 'Esc')) {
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
      if (settingsRequested()) closeSettings();
      if (diagnosticsRequested()) closeDiagnostics();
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
    const PIXEL_SKY_CYCLE = ['starfield', 'rain', 'snow', 'cloudy', 'storm', 'random', 'auto'];

    const destroyWorkspacePixelSky = () => {
      if (heroPixelSky && typeof heroPixelSky.destroy === 'function') {
        try { heroPixelSky.destroy(); } catch {}
      }
      heroPixelSky = null;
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
      const skyRunning = Boolean(skyAllowed && isForegroundActive() && rightMetrics?.width > 0 && rightMetrics.height > 0 && !activeChatChurn);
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
    };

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
      settingsUi?.stopDemo();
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
      lastTerminalSnapshot = null;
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
    const stopBootIntro = immediate => {
      opening.delete('boot-intro');
      bootUi?.stopBootIntro(immediate);
    };
    const canPlayAutoBoot = () => {
      if (!mounted || !skinActive || getSettings().bootIntro === false ||
          !isForegroundActive() || isReducedMotion() || hasActiveBrowserHole()) return false;
      if (window.__HU_BOOT_INTRO_DONE__ === true) return false;
      try { return window.sessionStorage?.getItem(BOOT_INTRO_SESSION_KEY) !== '1'; }
      catch { return true; }
    };
    const playBootIntro = (force = false) => {
      if (!mounted || !document.body || (!force && !canPlayAutoBoot())) return false;
      return showChunk('boot-intro', ui => {
        bootUi = ui;
        if (isForegroundActive() && (force || canPlayAutoBoot()) && ui.playBootIntro(force)) return true;
        if (!bootIntroNode) unloadChunkCss('boot-intro');
        return false;
      });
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
          stopClockTimer();
          resetStatusNodes();
          statusView = statusComposer = null;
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
          startClockTimer();
          markLayoutDirty(false);
          layoutAll();
          syncHeartbeatLifecycle();
          syncVisuals();
          syncChromeMood();
        }
        return;
      }
      mounted = true;
      windowFocused = typeof document.hasFocus === 'function' ? document.hasFocus() !== false : true;
      skinActive = wantSkin;
      try {
      scheduleUpdates();
      offDeletionState = window.__HAKIMI_UNIVERSE_HUB__?.on('chronicle:deletion-state', ({ pending }) => {
        chronicleFallbackDeletePending = pending;
        if (!pending) resetChronicleFallback();
      });
      offBridgeUpdate = window.__HAKIMI_UNIVERSE_HUB__?.on('bridge:updated', () => {
        void getInternalBridge()?.flushConsent?.();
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
      lastTerminalSnapshot = null;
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
      // A covered Electron window can remain visible. Handle either event order once.
      let foreground = isForegroundActive();
      visibilityHandler = ({ type }) => {
        if (type === 'focus') lastWindowFocusAt = Date.now();
        windowFocused = type === 'visibilitychange' ? document.hasFocus?.() ?? windowFocused : type === 'focus';
        if (foreground === isForegroundActive()) return;
        foreground = isForegroundActive();
        try {
          idleSince = Date.now();
          syncTerminalClock(idleSince);
          if (foreground) {
            startClockTimer();
            startPollTimer();
            scheduleLayout(true);
          } else {
            heroPixelSky?.setActive(false);
            stopClockTimer();
            pollTimer = clearTimer(pollTimer, true);
            if (layoutRaf) window.cancelAnimationFrame?.(layoutRaf);
            layoutRaf = 0;
            stopChromeDecodes(false);
            if (bootIntroNode) stopBootIntro(true);
            updatePulse();
          }
          syncHeartbeatLifecycle();
          syncSettingsPreviewEngines();
        } catch (err) {
          stageOrbCatch('window.activity', err);
        }
      };
      window.addEventListener('focus', visibilityHandler);
      window.addEventListener('blur', visibilityHandler);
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

          if (diagnosticsRequested()) {
            const inDiag = Boolean(diagPanel && matchClosest(target, `#${DIAG_PANEL_ID}`));
            const onDiagTrigger = Boolean(matchClosest(target, '[data-settings-diag="1"]'));
            if (!inDiag && !onDiagTrigger) {
              closeDiagnostics();
            }
          }

          if (settingsRequested() && isSettingsNavExitTarget(target)) {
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
          if (!settingsRequested()) return;
          if (isSettingsNavExitTarget(target)) {
            closeSettings();
          }
        } catch (err) {
          stageOrbCatch('pointerDownCaptureHandler', err);
        }
      };
      document.addEventListener('pointerdown', pointerDownCaptureHandler, true);

      scrollPauseHandler = () => {
        if (!skinActive || settingsOpen || !heroPixelSky || !isForegroundActive()) return;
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
          const escape = event.key === 'Escape' || event.key === 'Esc';
          const skipIntro = escape || event.key === ' ' || event.key === 'Enter';
          if (skipIntro) opening.delete('boot-intro');
          if (skipIntro && bootIntroNode?.isConnected && !bootIntroNode.hidden &&
              bootIntroNode.getAttribute('data-phase') !== 'exit' && !document.hidden) {
            if (typeof event.preventDefault === 'function') event.preventDefault();
            if (typeof event.stopPropagation === 'function') event.stopPropagation();
            stopBootIntro(false);
            return;
          }
          if (settingsRequested() && escape) {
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
      // Boost keeps submission events in standby without polling the skin status DOM.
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
      startPollTimer();
      } catch (err) {
        mounted = false;
        try { unmount(); } catch {}
        throw err;
      }
    };

    const startPollTimer = () => {
      if (pollTimer || !mounted || !isForegroundActive()) return;
      pollTimer = window.setInterval(() => {
        try {
          if (!mounted || !isForegroundActive()) return;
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
          const refsChanged = lastMainNode !== document.querySelector('main') || sidebar !== lastPolledSidebarRef || probe.composer !== lastPolledComposerRef;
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
    };

    const unmount = () => {
      settingsUi?.cancelSettingsWork();
      resetChronicleFallback();
      stopHeroTimers();
      window.__AGY_PIXEL_ENGINES__?.cancelWeather?.();
      window.__AGY_PIXEL_ENGINES__?.disposeAudio?.();
      for (const btn of settingsView?.querySelectorAll('.orb-toggle-switch') || []) {
        if (btn._huFlipTimer) btn._huFlipTimer = clearTimer(btn._huFlipTimer, false);
      }
      hub.clearToasts();
      craft.stop();
      offRouteChange?.();
      offRouteChange = null;
      offDeletionState?.();
      offDeletionState = null;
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
      settingsUi?.destroySettingsPreviewEngines();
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
      lastMainNode = lastSidebarNode = lastComposerNode = null;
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
      if (scrollPauseHandler) {
        try { document.removeEventListener('scroll', scrollPauseHandler, true); } catch (err) { stageOrbCatch('unmount.scrollPauseHandler', err); }
        scrollPauseHandler = null;
      }
      document.removeEventListener('focusin', onComposerActivity, true);
      document.removeEventListener('input', onComposerActivity, true);
      heroStage?.querySelector('.orb-stage-flip')?.removeEventListener('click', flipStage);
      if (visibilityHandler) {
        window.removeEventListener('focus', visibilityHandler);
        window.removeEventListener('blur', visibilityHandler);
        document.removeEventListener('visibilitychange', visibilityHandler);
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
      opening.clear();
      teardownChunks();
      renderVoyage.release();
      settingsUi = diagnosticsUi = bootUi = undefined;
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
