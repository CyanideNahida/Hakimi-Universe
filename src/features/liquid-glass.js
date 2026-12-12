// Liquid Glass Canary Engine (liquidGlass Beta)
// Zero-dependency Chromium SVG Snell-law optical refraction + RGB chromatic dispersion + pointer caustics + velocity spring + sweep wave.
// Strictly Free-at-Rest: 0 RAF / 0 timers when idle; cleanly mounts/unmounts on liquidGlass toggle.
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;

  const SVG_ID = 'hu-liquid-svg-defs';
  const SWEEP_ID = 'hu-lg-sweep-wave';
  let mounted = false;
  let moveRaf = 0;
  let lastPointerEvt = null;
  let lastTrackedEl = null;
  let activeDragRail = null;
  let lastDragX = 0;
  let lastDragTs = 0;
  let velDecayTimer = 0;

  // Compute true rounded-rectangle Signed Distance Field convex-bevel normal map -> RGBA PNG Data URL
  function buildBevelDisplacementMap(width, height, radiusRatio, bevelRatio) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      const img = ctx.createImageData(width, height);
      const data = img.data;
      const minDim = Math.min(width, height);
      const r = minDim * radiusRatio;
      const bevel = Math.max(2, minDim * bevelRatio);
      const hx = width * 0.5 - r;
      const hy = height * 0.5 - r;

      for (let y = 0; y < height; y += 1) {
        const py = y + 0.5 - height * 0.5;
        const ay = Math.abs(py) - hy;
        for (let x = 0; x < width; x += 1) {
          const px = x + 0.5 - width * 0.5;
          const ax = Math.abs(px) - hx;

          // Rounded rect SDF (negative inside, 0 at border)
          const ox = Math.max(ax, 0);
          const oy = Math.max(ay, 0);
          const outside = Math.hypot(ox, oy);
          const inside = Math.min(Math.max(ax, ay), 0);
          const sd = outside + inside - r;

          let nx = 0;
          let ny = 0;

          if (sd < 0) {
            const depth = -sd;
            if (depth < bevel) {
              // Outward unit normal of the rounded-rect SDF
              let gx = 0;
              let gy = 0;
              if (ox > 0 || oy > 0) {
                const len = Math.max(1e-5, outside);
                gx = (px >= 0 ? ox : -ox) / len;
                gy = (py >= 0 ? oy : -oy) / len;
              } else if (ax > ay) {
                gx = px >= 0 ? 1 : -1;
              } else {
                gy = py >= 0 ? 1 : -1;
              }
              // Smooth Snell convex lens slope: steep at rim, smoothly 0 into optical flat interior
              const t = 1 - depth / bevel;
              const profile = Math.pow(t, 1.55) * (1 - 0.18 * t * t);
              nx = gx * profile;
              ny = gy * profile;
            }
          }

          const idx = (y * width + x) * 4;
          data[idx] = Math.max(0, Math.min(255, Math.round(128 + nx * 127)));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + ny * 127)));
          data[idx + 2] = 128;
          data[idx + 3] = 255;
        }
      }

      ctx.putImageData(img, 0, 0);
      return canvas.toDataURL('image/png');
    } catch {
      return '';
    }
  }

  function ensureSvgFilters() {
    if (!document.body || document.getElementById(SVG_ID)) return;
    const lensMap = buildBevelDisplacementMap(128, 64, 0.48, 0.44);
    const panelMap = buildBevelDisplacementMap(160, 120, 0.16, 0.17);
    if (!lensMap || !panelMap) return;

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.id = SVG_ID;
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;opacity:0;overflow:hidden;';

    // Filter 1 (#hu-lg-lens): high-refraction pill/knob lens with RGB chromatic prism dispersion
    // Filter 2 (#hu-lg-panel): wide popover rim refraction with zero center blur & subtle RGB edge dispersion
    svg.innerHTML =
      '<defs>' +
        '<filter id="hu-lg-lens" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">' +
          `<feImage href="${lensMap}" preserveAspectRatio="none" result="lensMap"/>` +
          '<feDisplacementMap in="SourceGraphic" in2="lensMap" scale="19" xChannelSelector="R" yChannelSelector="G" result="dispR"/>' +
          '<feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="onlyR"/>' +
          '<feDisplacementMap in="SourceGraphic" in2="lensMap" scale="15" xChannelSelector="R" yChannelSelector="G" result="dispG"/>' +
          '<feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="onlyG"/>' +
          '<feDisplacementMap in="SourceGraphic" in2="lensMap" scale="11" xChannelSelector="R" yChannelSelector="G" result="dispB"/>' +
          '<feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="onlyB"/>' +
          '<feBlend in="onlyR" in2="onlyG" mode="screen" result="rg"/>' +
          '<feBlend in="rg" in2="onlyB" mode="screen" result="rgb"/>' +
          '<feComponentTransfer in="rgb"><feFuncA type="discrete" tableValues="1"/></feComponentTransfer>' +
        '</filter>' +
        '<filter id="hu-lg-panel" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">' +
          `<feImage href="${panelMap}" preserveAspectRatio="none" result="panelMap"/>` +
          '<feDisplacementMap in="SourceGraphic" in2="panelMap" scale="12" xChannelSelector="R" yChannelSelector="G" result="pR"/>' +
          '<feColorMatrix in="pR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="pOnlyR"/>' +
          '<feDisplacementMap in="SourceGraphic" in2="panelMap" scale="9.5" xChannelSelector="R" yChannelSelector="G" result="pG"/>' +
          '<feColorMatrix in="pG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="pOnlyG"/>' +
          '<feDisplacementMap in="SourceGraphic" in2="panelMap" scale="7" xChannelSelector="R" yChannelSelector="G" result="pB"/>' +
          '<feColorMatrix in="pB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="pOnlyB"/>' +
          '<feBlend in="pOnlyR" in2="pOnlyG" mode="screen" result="pRG"/>' +
          '<feBlend in="pRG" in2="pOnlyB" mode="screen" result="pRGB"/>' +
          '<feComponentTransfer in="pRGB"><feFuncA type="discrete" tableValues="1"/></feComponentTransfer>' +
        '</filter>' +
      '</defs>';

    document.body.appendChild(svg);
  }

  function removeSvgFilters() {
    const svg = document.getElementById(SVG_ID);
    if (svg && svg.parentNode) svg.parentNode.removeChild(svg);
    const wave = document.getElementById(SWEEP_ID);
    if (wave && wave.parentNode) wave.parentNode.removeChild(wave);
  }

  const CAUSTIC_SEL = [
    '#hu-model-picker',
    '#agy-input-stats-popover',
    '#agy-orbital-settings-view .orb-element-card',
    '#agy-orbital-settings-view .hu-sv-tab',
    '#agy-orbital-settings-view .orb-sv-section',
    '[data-testid="model-selector-trigger"]',
  ].join(', ');

  function flushPointerMove() {
    moveRaf = 0;
    const e = lastPointerEvt;
    lastPointerEvt = null;
    if (!mounted || !e) return;

    // 1. Velocity-aware liquid stretch & tilt while dragging the Reasoning Effort lens
    if (activeDragRail && activeDragRail.classList.contains('dragging')) {
      const now = performance.now();
      const dt = Math.max(8, now - lastDragTs);
      const vx = (e.clientX - lastDragX) / dt; // px/ms
      lastDragX = e.clientX;
      lastDragTs = now;
      const speed = Math.min(1.6, Math.abs(vx));
      const stretch = 1 + speed * 0.24;
      const tilt = Math.max(-7, Math.min(7, vx * 4.5));
      activeDragRail.style.setProperty('--hu-lg-stretch', stretch.toFixed(3));
      activeDragRail.style.setProperty('--hu-lg-tilt', `${tilt.toFixed(2)}deg`);
      if (velDecayTimer) window.clearTimeout(velDecayTimer);
      velDecayTimer = window.setTimeout(() => {
        velDecayTimer = 0;
        if (activeDragRail) {
          activeDragRail.style.setProperty('--hu-lg-stretch', '1');
          activeDragRail.style.setProperty('--hu-lg-tilt', '0deg');
        }
      }, 90);
    }

    // 2. Pointer-tracking live specular caustic & micro 3D tilt on glass surfaces
    const target = e.target instanceof Element ? e.target.closest(CAUSTIC_SEL) : null;
    if (lastTrackedEl && lastTrackedEl !== target) {
      lastTrackedEl.style.removeProperty('--lg-rx');
      lastTrackedEl.style.removeProperty('--lg-ry');
      lastTrackedEl.removeAttribute('data-lg-hover');
      lastTrackedEl = null;
    }
    if (!target) return;
    const rc = target.getBoundingClientRect();
    if (rc.width <= 0 || rc.height <= 0) return;
    const rx = Math.max(0, Math.min(1, (e.clientX - rc.left) / rc.width));
    const ry = Math.max(0, Math.min(1, (e.clientY - rc.top) / rc.height));
    target.style.setProperty('--lg-mx', `${(rx * 100).toFixed(1)}%`);
    target.style.setProperty('--lg-my', `${(ry * 100).toFixed(1)}%`);
    target.setAttribute('data-lg-hover', '1');
    if (target.classList.contains('orb-element-card')) {
      target.style.setProperty('--lg-rx', `${((0.5 - ry) * 7).toFixed(2)}deg`);
      target.style.setProperty('--lg-ry', `${((rx - 0.5) * 9).toFixed(2)}deg`);
    }
    lastTrackedEl = target;
  }

  const onPointerMove = (e) => {
    if (!mounted) return;
    lastPointerEvt = e;
    if (!moveRaf) {
      moveRaf = window.requestAnimationFrame(flushPointerMove);
    }
  };

  const onPointerDown = (e) => {
    if (!mounted) return;
    const rail = e.target instanceof Element ? e.target.closest('#hu-model-picker .hu-mp-rail') : null;
    if (rail) {
      activeDragRail = rail;
      lastDragX = e.clientX;
      lastDragTs = performance.now();
      rail.style.setProperty('--hu-lg-stretch', '1.08');
      rail.style.setProperty('--hu-lg-tilt', '0deg');
    }
  };

  const resetDrag = () => {
    if (velDecayTimer) { window.clearTimeout(velDecayTimer); velDecayTimer = 0; }
    if (activeDragRail) {
      activeDragRail.style.removeProperty('--hu-lg-stretch');
      activeDragRail.style.removeProperty('--hu-lg-tilt');
      activeDragRail = null;
    }
  };

  function triggerChromaticSweep(hostEl, accentColor) {
    if (!mounted || !hostEl) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const old = document.getElementById(SWEEP_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    const wave = document.createElement('div');
    wave.id = SWEEP_ID;
    wave.setAttribute('aria-hidden', 'true');
    if (accentColor) wave.style.setProperty('--hu-sweep-accent', accentColor);
    hostEl.appendChild(wave);
    wave.addEventListener('animationend', () => {
      if (wave.parentNode) wave.parentNode.removeChild(wave);
    }, { once: true });
    window.setTimeout(() => {
      if (wave.parentNode) wave.parentNode.removeChild(wave);
    }, 620);
  }

  const PALETTE_SWEEP_COLORS = {
    neon: 'rgba(176, 132, 255, 0.34)',
    argon: 'rgba(92, 225, 230, 0.34)',
    hydrogen: 'rgba(178, 230, 255, 0.34)',
    carbon: 'rgba(255, 178, 72, 0.34)',
    pixel: 'rgba(240, 240, 240, 0.28)',
  };

  const onClick = (e) => {
    if (!mounted || !(e.target instanceof Element)) return;
    const card = e.target.closest('#agy-orbital-settings-view .orb-element-card[data-el]');
    if (card) {
      const view = document.getElementById('agy-orbital-settings-view');
      const elKey = card.getAttribute('data-el') || 'neon';
      triggerChromaticSweep(view, PALETTE_SWEEP_COLORS[elKey] || PALETTE_SWEEP_COLORS.neon);
      return;
    }
    const tab = e.target.closest('#agy-orbital-settings-view .hu-sv-tab[data-hu-tab]');
    if (tab && tab.getAttribute('data-active') !== '1') {
      const view = document.getElementById('agy-orbital-settings-view');
      triggerChromaticSweep(view, 'rgba(255, 186, 82, 0.24)');
    }
  };

  hub.registerModule('liquidGlass', {
    key: 'liquidGlass',
    defaultOff: true,
    mount() {
      if (mounted) return;
      mounted = true;
      ensureSvgFilters();
      document.addEventListener('pointermove', onPointerMove, { passive: true });
      document.addEventListener('pointerdown', onPointerDown, true);
      document.addEventListener('pointerup', resetDrag, true);
      document.addEventListener('pointercancel', resetDrag, true);
      document.addEventListener('click', onClick, true);
    },
    unmount() {
      mounted = false;
      if (moveRaf) { window.cancelAnimationFrame(moveRaf); moveRaf = 0; }
      resetDrag();
      if (lastTrackedEl) {
        lastTrackedEl.style.removeProperty('--lg-rx');
        lastTrackedEl.style.removeProperty('--lg-ry');
        lastTrackedEl.removeAttribute('data-lg-hover');
        lastTrackedEl = null;
      }
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('pointerup', resetDrag, true);
      document.removeEventListener('pointercancel', resetDrag, true);
      document.removeEventListener('click', onClick, true);
      removeSvgFilters();
    },
  });
})();
