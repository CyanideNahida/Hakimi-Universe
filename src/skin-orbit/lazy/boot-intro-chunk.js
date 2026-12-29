(function createBootIntro(state) {
  const {
    BOOT_INTRO_ID, BOOT_INTRO_SESSION_KEY, boostModules, ORB_STAGE_VERSION,
    escapeHtml, isReducedMotion, getSettings, unloadChunkCss,
  } = state;

  let bootIntroLockTimer = null;
  let bootIntroExitTimer = null;
  let bootIntroRemoveTimer = null;
  let bootIntroReadyTimer = null;
  let bootIntroAudioCtx = null;
  let bootIntroAudioMaster = null;

  const stopBootAudio = (immediate = false, restarting = false) => {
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

  const stopBootIntro = (immediate = false, restarting = false) => {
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
    const node = state.bootIntroNode || document.getElementById(BOOT_INTRO_ID);
    if (!node) {
      destroyBootPixelEngines();
      state.bootIntroNode = null;
      if (!restarting) unloadChunkCss('boot-intro');
      if (immediate) stopBootAudio(true);
      return;
    }
    if (immediate) {
      destroyBootPixelEngines();
      try { if (node.parentNode) node.parentNode.removeChild(node); } catch {}
      state.bootIntroNode = null;
      if (!restarting) unloadChunkCss('boot-intro');
      return;
    }
    if (node.getAttribute('data-phase') !== 'exit') {
      node.setAttribute('data-phase', 'exit');
    }
    bootIntroRemoveTimer = window.setTimeout(() => {
      bootIntroRemoveTimer = null;
      destroyBootPixelEngines();
      stopBootAudio(true);
      const cur = state.bootIntroNode || document.getElementById(BOOT_INTRO_ID);
      if (cur && cur.parentNode) {
        try { cur.parentNode.removeChild(cur); } catch {}
      }
      state.bootIntroNode = null;
      if (!restarting) unloadChunkCss('boot-intro');
    }, 440);
  };

  const isHostWorkspaceHydrated = () => {
    const hasSidebar = Boolean(document.querySelector('div[role="navigation"], [data-testid="new-conversation-button"]'));
    const hasMainOrComposer = Boolean(document.querySelector('.surface-composer, [data-testid="agent-input-box"], main'));
    return hasSidebar && hasMainOrComposer;
  };


  const playBootIntro = (force = false) => {
    if (!state.mounted || !document.body) return false;
    const s = getSettings();

    stopBootIntro(true, true);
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
    state.bootIntroNode = overlay;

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
      if (!state.bootIntroNode || state.bootIntroNode !== overlay) return;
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
      if (!state.bootIntroNode || state.bootIntroNode !== overlay) return;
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

  return { playBootIntro, stopBootIntro };
})
