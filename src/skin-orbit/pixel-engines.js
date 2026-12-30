// Hakimi Universe — Zero-Dependency 2px Pixel Sky & 3D Dot-Matrix Orbital Planet Engines
// Inspired by xinrui-z.github.io (2px unified pixel grid, 4x4 Bayer ordered dithering,
// low-overhead Uint32Array rasterizer, 10fps/30fps adaptive frame throttling, zero leak).
(() => {
  'use strict';

  const PX = 2;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const RAD = Math.PI / 180;
  const LITTLE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);

  const packRgba = (r, g, b, a = 255) =>
    (LITTLE ? ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)
            : ((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)) >>> 0;

  const parseHexColor = (str, fallbackHex = '#b084ff', alpha = 255) => {
    const raw = String(str || '').trim();
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw);
    if (!m) {
      const fb = /^#([0-9a-f]{6})$/i.exec(fallbackHex);
      if (!fb) return packRgba(240, 240, 240, alpha);
      const n = parseInt(fb[1], 16);
      return packRgba((n >> 16) & 255, (n >> 8) & 255, n & 255, alpha);
    }
    const hex = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    const n = parseInt(hex, 16);
    return packRgba((n >> 16) & 255, (n >> 8) & 255, n & 255, alpha);
  };

  const isPixel1BitMode = () => {
    try {
      const h = document.documentElement && document.documentElement.getAttribute('data-orbital-element');
      const b = document.body && document.body.getAttribute('data-orbital-element');
      return h === 'pixel' || b === 'pixel';
    } catch {
      return false;
    }
  };

  const getPixelPolarity = () => {
    try {
      const p = (document.documentElement && document.documentElement.getAttribute('data-orb-px-polarity'))
        || (document.body && document.body.getAttribute('data-orb-px-polarity'))
        || 'ink';
      return p === 'blueprint' ? p : 'ink';
    } catch {
      return 'ink';
    }
  };

  const pixelPalettes = {
    ink: {
      cornerA: '#f0f0f0', cornerB: '#ffffff', stroke: '#6c6c74', paper: '#0c0c0e',
      wPure: packRgba(255, 255, 255, 245),
      wInk: packRgba(240, 240, 240, 232),
      wMid: packRgba(184, 184, 184, 195),
      wDim: packRgba(122, 122, 122, 150),
      wFaint: packRgba(84, 84, 84, 115),
    },
    blueprint: {
      cornerA: '#f2f8ff', cornerB: '#ffffff', stroke: '#6d99d1', paper: '#0d2447',
      wPure: packRgba(255, 255, 255, 245),
      wInk: packRgba(234, 245, 255, 232),
      wMid: packRgba(174, 210, 248, 195),
      wDim: packRgba(114, 160, 216, 150),
      wFaint: packRgba(82, 126, 184, 118),
    },
  };

  const resolvePaletteColors = (el) => {
    if (isPixel1BitMode()) return pixelPalettes[getPixelPolarity()];
    const cs = el && typeof window.getComputedStyle === 'function' ? window.getComputedStyle(el) : null;
    const cornerA = (cs && cs.getPropertyValue('--orb-corner-a').trim()) || '#b084ff';
    const cornerB = (cs && cs.getPropertyValue('--orb-corner-b').trim()) || '#ffba52';
    const stroke = (cs && cs.getPropertyValue('--orb-stroke').trim()) || '#5b4991';
    const paper = (cs && cs.getPropertyValue('--orb-bg-base').trim()) || '#090816';
    return { cornerA, cornerB, stroke, paper };
  };

  const mapWmoToSkyMode = (code) => {
    const c = Number(code);
    if (!Number.isFinite(c)) return 'starfield';
    if (c >= 95) return 'storm';
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
    if (c >= 2 && c <= 48) return 'cloudy';
    return 'starfield';
  };

  const WEATHER_CACHE_KEY = 'hu-pixel-weather:v1';
  const WEATHER_TTL_MS = 30 * 60 * 1000;
  const LOCAL_SKY_MODES = ['starfield', 'rain', 'snow', 'cloudy', 'storm'];
  const SHORT_SKY_NAMES = { starfield: 'STAR', rain: 'RAIN', snow: 'SNOW', cloudy: 'CLOUD', storm: 'STORM' };
  const NEUTRAL_CLIMATE = Object.freeze({ densityScale: 1, speedScale: 1, windBias: 0, fxPace: 1 });
  const rollMicroClimate = () => ({
    densityScale: rand(0.74, 1.36),
    speedScale: rand(0.82, 1.28),
    windBias: rand(-0.14, 0.14),
    fxPace: rand(0.65, 1.35),
  });
  const refillRandomBag = (exclude = '') => {
    const bag = LOCAL_SKY_MODES.slice();
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (exclude && bag.length > 1 && bag[0] === exclude) {
      const swap = 1 + Math.floor(Math.random() * (bag.length - 1));
      [bag[0], bag[swap]] = [bag[swap], bag[0]];
    }
    return bag;
  };

  let weatherGeneration = 0;
  let weatherRequest = null;
  const cancelWeather = () => {
    weatherGeneration++;
    const pending = weatherRequest;
    weatherRequest = null;
    if (pending) {
      window.clearTimeout(pending.timer);
      pending.ctrl.abort();
    }
  };

  const clearWeatherCache = () => {
    cancelWeather();
    try {
      if (typeof window.localStorage !== 'undefined') {
        window.localStorage.removeItem(WEATHER_CACHE_KEY);
      }
    } catch {}
  };

  const fallbackWeather = { mode: 'starfield', label: 'STARFIELD' };
  const resolveLiveWeatherMode = async (consent = () => window.__AGY_ORBITAL__?.getSettings()?.weatherConsent === true) => {
    if (!consent()) return fallbackWeather;
    if (weatherRequest) return weatherRequest.promise;
    try {
      const cachedRaw = typeof window.localStorage !== 'undefined' ? window.localStorage.getItem(WEATHER_CACHE_KEY) : null;
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed && typeof parsed.mode === 'string' && Date.now() - Number(parsed.ts || 0) < WEATHER_TTL_MS) {
          return { mode: parsed.mode, label: parsed.label || parsed.mode.toUpperCase() };
        }
      }
    } catch {}

    if (typeof window.fetch !== 'function' || typeof AbortController !== 'function') return fallbackWeather;
    const ctrl = new AbortController();
    const generation = weatherGeneration;
    const valid = () => generation === weatherGeneration && !ctrl.signal.aborted && consent();
    const timer = window.setTimeout(() => ctrl.abort(), 3500);
    const promise = fetchWeather(ctrl.signal, valid).finally(() => {
      window.clearTimeout(timer);
      if (weatherRequest?.ctrl === ctrl) weatherRequest = null;
    });
    weatherRequest = { ctrl, timer, promise };
    return promise;
  };

  const fetchWeather = async (signal, valid) => {
    try {
      let lat = 39.9042;
      let lon = 116.4074;
      try {
        const geoRes = await window.fetch('https://ipwho.is/?fields=latitude,longitude,success', { signal });
        if (!valid()) return fallbackWeather;
        if (geoRes && geoRes.ok) {
          const geo = await geoRes.json();
          if (!valid()) return fallbackWeather;
          if (geo && geo.success && Number.isFinite(geo.latitude) && Number.isFinite(geo.longitude)) {
            lat = geo.latitude;
            lon = geo.longitude;
          }
        }
      } catch {}
      if (!valid()) return fallbackWeather;
      const wxRes = await window.fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=weather_code,temperature_2m`,
        { signal },
      );
      if (!valid()) return fallbackWeather;
      if (wxRes && wxRes.ok) {
        const wx = await wxRes.json();
        if (!valid()) return fallbackWeather;
        const code = wx && wx.current ? wx.current.weather_code : 0;
        const temp = wx && wx.current && Number.isFinite(wx.current.temperature_2m) ? `${Math.round(wx.current.temperature_2m)}C` : '';
        const mode = mapWmoToSkyMode(code);
        const label = temp ? `${mode.toUpperCase()} ${temp}` : mode.toUpperCase();
        try {
          if (typeof window.localStorage !== 'undefined') {
            window.localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ mode, label, ts: Date.now() }));
          }
        } catch {}
        return { mode, label };
      }
    } catch {}
    return fallbackWeather;
  };

  /* ==================== 1. 2px PIXEL SKY ENGINE (Bayer 4x4 Dither Fade) ==================== */
  function makeCloudSprite() {
    const w = Math.round(rand(26, 62));
    const h = Math.round(w * 0.34) + 4;
    const n = 3 + Math.floor(Math.random() * 3);
    const puffs = [];
    for (let i = 0; i < n; i += 1) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      const r = h * (0.3 + Math.random() * 0.12) * (1.22 - Math.abs(k - 0.5) * 0.85);
      const cx = r + (w - 2 * r) * k + rand(-2, 2);
      puffs.push([cx, h - r * 0.8, r]);
    }
    const baseTop = Math.round(h * 0.56);
    const left = puffs[0][0];
    const right = puffs[n - 1][0];
    const inside = (x, y) =>
      x >= 0 &&
      y >= 0 &&
      x < w &&
      y < h - 1 &&
      ((y >= baseTop && x + 0.5 >= left && x + 0.5 <= right) ||
        puffs.some(([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r));
    const mask = new Uint8Array(w * h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        mask[y * w + x] = edge ? 2 : 1;
      }
    }
    return { w, h, mask };
  }

  // Observe the host too: a fixed-size canvas can outlive a collapsed preview.
  // Wait for initial size delivery instead of polling layout from a draw timer.
  function watchSurface(canvas, host, start, stop) {
    const targets = new Set([canvas, host]);
    const pending = new Set(targets);
    let inView = true;
    const ready = () => inView && !pending.size;
    const sync = () => ready() ? start() : stop();
    const sizes = typeof ResizeObserver === 'function' && new ResizeObserver(entries => {
      for (const { target, contentRect } of entries) {
        if (contentRect.width && contentRect.height) pending.delete(target);
        else pending.add(target);
      }
      sync();
    });
    if (sizes) {
      for (const target of targets) sizes.observe(target);
    } else {
      pending.clear();
    }
    const visibility = typeof IntersectionObserver === 'function' && new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      inView = entry.isIntersecting && entry.boundingClientRect.width > 0 && entry.boundingClientRect.height > 0;
      sync();
    });
    if (visibility) visibility.observe(canvas);
    return {
      ready,
      destroy() {
        if (sizes) sizes.disconnect();
        if (visibility) visibility.disconnect();
      },
    };
  }

  function createPixelSky(host, opts = {}) {
    if (!host || typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    let ctx = null;
    try { ctx = canvas.getContext('2d'); } catch { ctx = null; }
    if (!ctx) return { setActive() {}, setMode() {}, refreshColors() {}, setPointer() {}, triggerBurst() {}, clear() {}, setSize() {}, getLabel: () => 'STARFIELD', destroy() { try { if (canvas.parentNode) canvas.parentNode.removeChild(canvas); } catch {} } };

    const cellPx = Math.max(2, Math.round(Number(opts.pixelSize) || PX));
    const isInteractive = opts.interactive === true;
    const FADE_ROWS = cellPx >= 3 ? 30 : 44;
    let W = 0;
    let H = 0;
    let img = null;
    let buf = null;
    let cut = null;
    let needsResize = true;
    let active = false;
    let mode = opts.mode || 'starfield';
    let effectiveMode = mode === 'auto' ? 'starfield' : mode;
    let modeLabel = effectiveMode.toUpperCase();
    let randomBag = [];
    let climate = { ...NEUTRAL_CLIMATE };
    let nextRandomShiftAt = 0;
    let timerId = 0;
    let lastDraw = 0;
    let time = 0;
    let stars = [];
    let meteors = [];
    let drops = [];
    let flakes = [];
    let clouds = [];
    let bolt = null;
    let nextBolt = 0;
    let nextMeteor = 0;
    let pointer = { x: 0.5, y: 0.5, active: false };
    let bursts = [];
    let weatherPal = {};

    const readColors = () => {
      if (isPixel1BitMode()) {
        // Strict 1-Bit / plate-aware monochrome palettes for [Px]
        const { wPure, wInk, wMid, wDim, wFaint } = pixelPalettes[getPixelPolarity()];
        weatherPal = {
          starGold: wPure,
          starWhite: wInk,
          starBlue: wMid,
          starFaint: wFaint,
          rainNear: wInk,
          rainMid: wMid,
          rainFar: wDim,
          snowNear: wPure,
          snowMid: wInk,
          snowFar: wMid,
          cloudTop: wPure,
          cloudRim: wInk,
          cloudEdge: wMid,
          cloudFill: wDim,
          stormNear: wInk,
          stormFar: wDim,
          boltCore: wPure,
          boltWhite: wPure,
          boltGlow: wMid,
          burstHot: wPure,
          burstCool: wMid,
        };
        return;
      }
      const cs = window.getComputedStyle?.(host);
      const token = name => cs?.getPropertyValue(name).trim();
      const primary = token('--orb-sky-primary') || token('--orb-purple');
      const secondary = token('--orb-sky-secondary') || token('--orb-neon-gold');
      const star = token('--orb-sky-star') || secondary;
      weatherPal = {
        starGold: parseHexColor(secondary, '#FFD16A', 240),
        starWhite: parseHexColor(star, '#F5F1FF', 232),
        starBlue: parseHexColor(primary, '#C199FF', 225),
        starFaint: parseHexColor(primary, '#C199FF', 130),
        rainNear: packRgba(94, 224, 255, 226),
        rainMid: packRgba(59, 158, 255, 195),
        rainFar: packRgba(38, 88, 158, 130),
        snowNear: packRgba(245, 251, 255, 240),
        snowMid: packRgba(156, 227, 255, 205),
        snowFar: packRgba(101, 142, 201, 145),
        cloudTop: packRgba(255, 240, 200, 225),
        cloudRim: packRgba(170, 212, 255, 210),
        cloudEdge: packRgba(110, 161, 219, 195),
        cloudFill: packRgba(67, 107, 158, 145),
        stormNear: packRgba(77, 168, 255, 224),
        stormFar: packRgba(40, 79, 140, 138),
        boltCore: packRgba(255, 230, 77, 255),
        boltWhite: packRgba(255, 255, 255, 255),
        boltGlow: parseHexColor(primary, '#C199FF', 200),
        burstCool: parseHexColor(primary, '#C199FF', 220),
        burstHot: parseHexColor(secondary, '#FFD16A', 245),
      };
    };

    const populate = () => {
      stars = [];
      meteors = [];
      drops = [];
      flakes = [];
      clouds = [];
      bolt = null;
      if (!W || !H) return;
      const area = (W * H) / 1000;

      if (effectiveMode === 'starfield') {
        const nStars = Math.min(260, Math.max(22, Math.round(area * 0.28 * climate.densityScale)));
        for (let i = 0; i < nStars; i += 1) {
          stars.push({
            x: Math.floor(rand(0, W)),
            y: Math.floor(rand(0, H * 0.88)),
            big: Math.random() < 0.16 * climate.densityScale,
            gold: Math.random() < 0.28,
            w: rand(0.6, 1.9) * climate.speedScale,
            p: rand(0, Math.PI * 2),
          });
        }
        nextMeteor = performance.now() + rand(1500, 4000) / climate.fxPace;
      } else if (effectiveMode === 'cloudy') {
        const nClouds = Math.max(3, Math.min(10, Math.round((W / 110) * climate.densityScale)));
        for (let i = 0; i < nClouds; i += 1) {
          const sp = makeCloudSprite();
          clouds.push({
            ...sp,
            x: (i + rand(0.05, 0.85)) * ((W + sp.w) / nClouds) - sp.w,
            y: Math.round(rand(4, Math.max(8, H * 0.48 - sp.h))),
            v: rand(1.2, 2.8) * climate.speedScale * (climate.windBias < -0.06 ? -1 : 1),
          });
        }
      } else if (effectiveMode === 'rain' || effectiveMode === 'storm') {
        const density = (effectiveMode === 'storm' ? 0.65 : 0.42) * climate.densityScale;
        const nDrops = Math.min(440, Math.max(26, Math.round(area * density)));
        for (let i = 0; i < nDrops; i += 1) {
          const near = i % 5 < 2;
          drops.push({
            x: rand(-24, W + 24),
            y: rand(-12, H),
            len: near ? 7 : 4,
            v: (near ? rand(230, 300) : rand(150, 200)) * climate.speedScale,
            near,
          });
        }
        nextBolt = performance.now() + rand(1600, 4400) / climate.fxPace;
      } else if (effectiveMode === 'snow') {
        const nFlakes = Math.min(340, Math.max(22, Math.round(area * 0.34 * climate.densityScale)));
        for (let i = 0; i < nFlakes; i += 1) {
          const near = i % 3 === 0;
          flakes.push({
            x: rand(0, W),
            y: rand(0, H),
            v: (near ? rand(20, 30) : rand(10, 16)) * climate.speedScale,
            amp: rand(1.2, near ? 4.2 : 2.4),
            w: rand(0.7, 1.5),
            p: rand(0, Math.PI * 2),
            near,
            big: near && Math.random() < 0.35,
          });
        }
      }
    };

    const resize = () => {
      if (!needsResize && W > 0 && H > 0) return true;
      const rect = host.getBoundingClientRect ? host.getBoundingClientRect() : { width: 0, height: 0 };
      const w = Math.floor((rect.width || 0) / cellPx);
      const h = Math.floor((rect.height || 0) / cellPx);
      if (w < 8 || h < 8) return false;
      needsResize = false;
      if (w === W && h === H) return true;
      W = w;
      H = h;
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = `${W * cellPx}px`;
      canvas.style.height = `${H * cellPx}px`;
      img = ctx.createImageData(W, H);
      buf = new Uint32Array(img.data.buffer);
      cut = new Uint8Array(H);
      const fadeLen = Math.min(FADE_ROWS, Math.max(12, Math.floor(H * 0.42)));
      for (let y = 0; y < H; y += 1) {
        cut[y] = Math.round(clamp((y - (H - fadeLen)) / fadeLen, 0, 1) * 16);
      }
      populate();
      return true;
    };

    const put = (x, y, col) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      if (cut[y] > 0 && BAYER[(x & 3) + ((y & 3) << 2)] < cut[y]) return;
      buf[y * W + x] = col;
    };

    const spawnBolt = (now, targetX) => {
      const pts = [];
      let x = Number.isFinite(targetX)
        ? Math.round(clamp(targetX, 4, Math.max(4, W - 5)))
        : Math.round(rand(W * 0.16, W * 0.84));
      let y = 0;
      const endY = Math.round(rand(H * 0.54, H * 0.92));
      while (y < endY) {
        pts.push(x, y);
        y += 1;
        if (Math.random() < 0.42) x += Math.random() < 0.5 ? -1 : 1;
      }
      bolt = { pts, until: now + 180 };
      nextBolt = now + rand(2800, 6400);
    };

    const draw = (now, dt) => {
      if (!buf) return;
      buf.fill(0);
      time += dt;
      const ptrWind = pointer.active ? (pointer.x - 0.5) * 0.46 : 0;
      const ptrPx = pointer.active ? Math.round(pointer.x * W) : -999;
      const ptrPy = pointer.active ? Math.round(pointer.y * H) : -999;

      if (effectiveMode === 'starfield') {
        for (let i = 0; i < stars.length; i += 1) {
          const s = stars[i];
          const tw = 0.5 + 0.5 * Math.sin(time * s.w + s.p);
          const nearPtr = pointer.active && (s.x - ptrPx) * (s.x - ptrPx) + (s.y - ptrPy) * (s.y - ptrPy) < 260;
          if (!nearPtr && tw < 0.22) continue;
          const c = nearPtr || s.gold ? weatherPal.starGold : (tw > 0.72 ? weatherPal.starWhite : weatherPal.starBlue);
          put(s.x, s.y, c);
          if ((s.big && tw > 0.68) || nearPtr) {
            const arm = nearPtr ? weatherPal.starWhite : weatherPal.starFaint;
            put(s.x - 1, s.y, arm);
            put(s.x + 1, s.y, arm);
            put(s.x, s.y - 1, arm);
            put(s.x, s.y + 1, arm);
          }
        }
        if (now >= nextMeteor && meteors.length < 3) {
          meteors.push({
            x: rand(W * 0.2, W * 0.95),
            y: rand(2, H * 0.28),
            vx: -rand(90, 145),
            vy: rand(42, 72),
            life: 0,
            maxLife: rand(0.45, 0.75),
          });
          nextMeteor = now + rand(2600, 6200);
        }
        for (let i = meteors.length - 1; i >= 0; i -= 1) {
          const m = meteors[i];
          m.life += dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.life >= m.maxLife || m.x < -12 || m.y > H) {
            meteors.splice(i, 1);
            continue;
          }
          for (let k = 0; k < 8; k += 1) {
            const px = Math.round(m.x - m.vx * (k * 0.008));
            const py = Math.round(m.y - m.vy * (k * 0.008));
            put(px, py, k < 2 ? weatherPal.starGold : (k < 5 ? weatherPal.starWhite : weatherPal.starBlue));
          }
        }
      } else if (effectiveMode === 'cloudy') {
        const cloudBoost = pointer.active ? (pointer.x - 0.5) * 14 : 0;
        for (let i = 0; i < clouds.length; i += 1) {
          const cl = clouds[i];
          cl.x += (cl.v + cloudBoost) * dt;
          if (cl.x > W + 8) cl.x = -cl.w - 4;
          if (cl.x < -cl.w - 8) cl.x = W + 4;
          const ox = Math.round(cl.x);
          const oy = Math.round(cl.y);
          const topBand = Math.max(2, Math.floor(cl.h * 0.35));
          for (let y = 0; y < cl.h; y += 1) {
            for (let x = 0; x < cl.w; x += 1) {
              const v = cl.mask[y * cl.w + x];
              if (!v) continue;
              if (v === 2) {
                put(ox + x, oy + y, y < topBand ? weatherPal.cloudTop : (y < cl.h * 0.7 ? weatherPal.cloudRim : weatherPal.cloudEdge));
              } else if (((ox + x + oy + y) & 1) === 0) {
                put(ox + x, oy + y, y < topBand ? weatherPal.cloudRim : weatherPal.cloudFill);
              }
            }
          }
        }
      } else if (effectiveMode === 'rain' || effectiveMode === 'storm') {
        const isStorm = effectiveMode === 'storm';
        const slant = (isStorm ? -0.26 : -0.14) + climate.windBias + ptrWind;
        for (let i = 0; i < drops.length; i += 1) {
          const d = drops[i];
          d.y += d.v * dt;
          d.x += d.v * slant * dt;
          if (d.y - d.len > H || d.x < -28 || d.x > W + 28) {
            d.y = -rand(2, 24);
            d.x = rand(-18, W + 28);
          }
          const col = isStorm
            ? (d.near ? weatherPal.stormNear : weatherPal.stormFar)
            : (d.near ? weatherPal.rainNear : ((i & 1) === 0 ? weatherPal.rainMid : weatherPal.rainFar));
          for (let k = 0; k < d.len; k += 1) {
            put(Math.round(d.x - slant * k), Math.round(d.y - k), col);
          }
        }
        if (isStorm) {
          if (!bolt && now >= nextBolt) spawnBolt(now);
          if (bolt) {
            if (now <= bolt.until) {
              for (let i = 0; i < bolt.pts.length; i += 2) {
                const bx = bolt.pts[i];
                const by = bolt.pts[i + 1];
                put(bx - 1, by, weatherPal.boltGlow);
                put(bx, by, weatherPal.boltCore);
                put(bx + 1, by, weatherPal.boltWhite);
              }
            } else {
              bolt = null;
            }
          }
        }
      } else if (effectiveMode === 'snow') {
        for (let i = 0; i < flakes.length; i += 1) {
          const f = flakes[i];
          f.y += f.v * dt;
          if (climate.windBias) f.x += climate.windBias * 28 * dt;
          if (pointer.active) f.x += ptrWind * 36 * dt;
          if (f.y > H + 4) {
            f.y = -rand(2, 16);
            f.x = rand(0, W);
          }
          if (f.x < -4) f.x = W + 2;
          if (f.x > W + 4) f.x = -2;
          const fx = Math.round(f.x + Math.sin(time * f.w + f.p) * f.amp);
          const fy = Math.round(f.y);
          const col = f.near ? weatherPal.snowNear : ((i & 1) === 0 ? weatherPal.snowMid : weatherPal.snowFar);
          put(fx, fy, col);
          if (f.big) {
            put(fx + 1, fy, weatherPal.snowNear);
            put(fx, fy + 1, weatherPal.snowMid);
          }
        }
      }

      // Interactive pixel bursts (click ripples / sparks)
      for (let i = bursts.length - 1; i >= 0; i -= 1) {
        const b = bursts[i];
        b.age += dt;
        if (b.age >= b.maxAge) {
          bursts.splice(i, 1);
          continue;
        }
        const r = Math.max(2, Math.round((b.age / b.maxAge) * b.maxR));
        const col = b.age < b.maxAge * 0.55 ? weatherPal.burstHot : weatherPal.burstCool;
        for (let a = 0; a < 12; a += 1) {
          const ang = (a / 12) * Math.PI * 2;
          put(Math.round(b.x + Math.cos(ang) * r), Math.round(b.y + Math.sin(ang) * r), col);
        }
      }

      ctx.putImageData(img, 0, 0);
    };

    const getStepDelayMs = () => {
      if (isInteractive && (pointer.active || bursts.length > 0)) return 42;
      if (effectiveMode === 'rain' || effectiveMode === 'snow' || effectiveMode === 'storm') return isInteractive ? 54 : 80;
      if (meteors.length > 0) return 60;
      return isInteractive ? 110 : 130;
    };

    const scheduleNext = (delayMs) => {
      if (!active || timerId || typeof window.setTimeout !== 'function') return;
      timerId = window.setTimeout(tick, isInteractive ? delayMs : Math.max(50, delayMs));
    };

    const tick = () => {
      timerId = 0;
      if (!active || document.hidden) { lastDraw = 0; return; }
      const inputDelay = opts.inputDelay?.(performance.now()) || 0;
      if (inputDelay > 0) {
        scheduleNext(Math.ceil(inputDelay));
        return;
      }
      if (!resize()) return;
      if (mode === 'random' && nextRandomShiftAt && Date.now() >= nextRandomShiftAt) {
        applyRandomSky();
      }
      const now = performance.now();
      const dt = lastDraw ? Math.min(0.12, (now - lastDraw) / 1000) : 0.05;
      lastDraw = now;
      draw(now, dt);
      const floor = effectiveMode === 'starfield' && !isInteractive && !meteors.length ? opts.getMinDelayMs?.() : 0;
      scheduleNext(Math.max(getStepDelayMs(), floor || 0));
    };

    const stop = () => {
      if (timerId && typeof window.clearTimeout === 'function') {
        try { window.clearTimeout(timerId); } catch {}
      }
      timerId = 0;
      lastDraw = 0;
    };

    const start = () => {
      if (!active || timerId || document.hidden || !surface.ready() || typeof window.setTimeout !== 'function') return;
      // Discard transient effects and move expired deadlines beyond the first frame.
      bolt = null;
      meteors.length = bursts.length = 0;
      if (nextMeteor && nextMeteor <= performance.now() + 250) nextMeteor = performance.now() + rand(1500, 4000) / climate.fxPace;
      if (nextBolt && nextBolt <= performance.now() + 250) nextBolt = performance.now() + rand(1600, 4400) / climate.fxPace;
      if (nextRandomShiftAt && nextRandomShiftAt <= Date.now() + 250) nextRandomShiftAt = Date.now() + Math.round(rand(120000, 240000));
      readColors();
      scheduleNext(16);
    };

    const surface = watchSurface(canvas, host, start, stop);
    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else if (active && !timerId) {
        start();
      }
    };
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', onVisibility);
    }

    const applyRandomSky = (forcedMode = '') => {
      if (forcedMode && LOCAL_SKY_MODES.includes(forcedMode)) {
        effectiveMode = forcedMode;
        randomBag = randomBag.filter((m) => m !== forcedMode);
      } else {
        if (!randomBag.length) randomBag = refillRandomBag(effectiveMode);
        effectiveMode = randomBag.shift() || 'starfield';
      }
      climate = rollMicroClimate();
      nextRandomShiftAt = Date.now() + Math.round(rand(120000, 240000));
      modeLabel = `RND · ${SHORT_SKY_NAMES[effectiveMode] || effectiveMode.toUpperCase()}`;
      populate();
      if (typeof opts.onLabelChange === 'function') opts.onLabelChange(modeLabel);
      return effectiveMode;
    };

    const setMode = (nextMode) => {
      readColors();
      mode = nextMode || 'starfield';
      if (mode === 'random') {
        applyRandomSky();
        return;
      }
      climate = { ...NEUTRAL_CLIMATE };
      nextRandomShiftAt = 0;
      if (mode === 'auto') {
        if (typeof opts.canFetchWeather === 'function' && !opts.canFetchWeather()) {
          mode = 'starfield';
          effectiveMode = 'starfield';
          modeLabel = 'STARFIELD';
          populate();
          if (typeof opts.onLabelChange === 'function') opts.onLabelChange(modeLabel);
          return;
        }
        effectiveMode = 'starfield';
        modeLabel = 'AUTO…';
        populate();
        const generation = weatherGeneration;
        resolveLiveWeatherMode(opts.canFetchWeather).then((res) => {
          if (mode !== 'auto' || generation !== weatherGeneration || opts.canFetchWeather?.() === false) return;
          effectiveMode = res.mode || 'starfield';
          modeLabel = res.label || effectiveMode.toUpperCase();
          populate();
          if (typeof opts.onLabelChange === 'function') opts.onLabelChange(modeLabel);
        });
      } else {
        effectiveMode = mode;
        modeLabel = effectiveMode.toUpperCase();
        populate();
        if (typeof opts.onLabelChange === 'function') opts.onLabelChange(modeLabel);
      }
    };

    readColors();
    setMode(mode);

    return {
      setActive(on) {
        const want = Boolean(on);
        if (want === active) {
          if (active && !timerId && !document.hidden) start();
          return;
        }
        active = want;
        if (active) start();
        else stop();
      },
      setMode,
      rerollRandom(forcedMode = '') {
        if (mode !== 'random') return effectiveMode;
        readColors();
        return applyRandomSky(forcedMode);
      },
      getEffectiveMode: () => effectiveMode,
      refreshColors() {
        if (!active || document.hidden || !surface.ready()) return;
        readColors();
        if (resize()) draw(performance.now(), 0);
      },
      refreshSize() {
        needsResize = true;
      },
      setSize(cssW, cssH) {
        const w = Math.floor((Number(cssW) || 0) / cellPx);
        const h = Math.floor((Number(cssH) || 0) / cellPx);
        if (w < 8 || h < 8) return;
        needsResize = false;
        if (w === W && h === H) return;
        W = w;
        H = h;
        canvas.width = W;
        canvas.height = H;
        canvas.style.width = `${W * cellPx}px`;
        canvas.style.height = `${H * cellPx}px`;
        img = ctx.createImageData(W, H);
        buf = new Uint32Array(img.data.buffer);
        cut = new Uint8Array(H);
        const fadeLen = Math.min(Math.max(8, H - 4), Math.max(FADE_ROWS, Math.floor(H * 0.56)));
        for (let y = 0; y < H; y += 1) {
          cut[y] = Math.round(clamp((y - (H - fadeLen)) / fadeLen, 0, 1) * 16);
        }
        populate();
      },
      setPointer(nx, ny, on) {
        pointer.active = Boolean(on);
        if (pointer.active) {
          pointer.x = clamp(Number(nx) || 0.5, 0, 1);
          pointer.y = clamp(Number(ny) || 0.5, 0, 1);
        }
      },
      triggerBurst(nx, ny) {
        if (!W || !H) return;
        const bx = clamp(Math.round((Number(nx) || 0.5) * W), 2, Math.max(2, W - 3));
        const by = clamp(Math.round((Number(ny) || 0.4) * H), 2, Math.max(2, H - 3));
        if (effectiveMode === 'storm') {
          spawnBolt(performance.now(), bx);
        } else if (effectiveMode === 'starfield') {
          meteors.push({
            x: bx,
            y: Math.min(by, Math.round(H * 0.55)),
            vx: bx > W * 0.5 ? -rand(115, 165) : rand(115, 165),
            vy: rand(46, 78),
            life: 0,
            maxLife: rand(0.45, 0.72),
          });
        }
        bursts.push({ x: bx, y: by, age: 0, maxAge: 0.42, maxR: 16 });
      },
      clear() {
        if (active && !document.hidden && buf && img) {
          buf.fill(0);
          try { ctx.putImageData(img, 0, 0); } catch {}
        }
      },
      getLabel() {
        return modeLabel;
      },
      destroy() {
        mode = 'off';
        active = false;
        surface.destroy();
        stop();
        if (typeof document.removeEventListener === 'function') {
          try { document.removeEventListener('visibilitychange', onVisibility); } catch {}
        }
        try { canvas.width = 0; canvas.height = 0; } catch {}
        try { if (canvas.parentNode) canvas.parentNode.removeChild(canvas); } catch {}
      },
    };
  }

  /* ==================== 2. 3D DOT-MATRIX ORBITAL PLANET ENGINE ==================== */
  // Procedurally packs an orbital star-continent dot cloud + tilted 3D planetary ring (0 external data)
  function buildOrbitalSphereDots() {
    const out = [];
    const step = 6;
    for (let lat = -78; lat <= 78; lat += step) {
      const s = Math.sin(lat * RAD);
      const c = Math.cos(lat * RAD);
      const count = Math.max(4, Math.round((360 / step) * c));
      for (let j = 0; j < count; j += 1) {
        const lon = (-180 + (j + 0.5) * (360 / count)) * RAD;
        // Procedural continents + equatorial orbital bands
        const v1 = Math.sin(lon * 2.0 + lat * 0.045) * Math.cos(lat * 0.055);
        const v2 = Math.cos(lon * 3.0 - lat * 0.07) * 0.6 + Math.sin(lon * 5.0 + lat * 0.09) * 0.35;
        if (v1 + v2 > 0.24) {
          out.push(s, c, lon);
        }
      }
    }
    return new Float32Array(out);
  }

  function buildGraticuleDots() {
    const out = [];
    const add = (lat, lon) => out.push(Math.sin(lat * RAD), Math.cos(lat * RAD), lon * RAD);
    for (let lat = -60; lat <= 60; lat += 30) {
      for (let lon = -180; lon < 180; lon += 8) add(lat, lon);
    }
    for (let lon = -180; lon < 180; lon += 45) {
      for (let lat = -75; lat <= 75; lat += 8) if (lat % 30 !== 0) add(lat, lon);
    }
    return new Float32Array(out);
  }

  const SPHERE_DOTS = buildOrbitalSphereDots();
  const GRATICULE_DOTS = buildGraticuleDots();
  const BEACONS = [
    { key: 'NEON', lat: 24, lon: 116 },
    { key: 'ORBIT', lat: -18, lon: -42 },
    { key: 'STAR', lat: 46, lon: -112 },
  ].map((b) => ({ ...b, sp: Math.sin(b.lat * RAD), cp: Math.cos(b.lat * RAD), lam: b.lon * RAD }));

  function createPixelOrbitalGlobe(canvas, opts = {}) {
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    let ctx = null;
    try { ctx = canvas.getContext('2d'); } catch { ctx = null; }
    if (!ctx) return { setActive() {}, ping() {}, refreshColors() {}, destroy() {} };

    const SPIN_DEG_PER_SEC = Number(opts.spinSpeed || 14);
    const interactive = opts.interactive !== false;
    const view = { lon: Number(opts.initialLon || 28), lat: Number(opts.initialLat || 18) };
    let active = false;
    let timerId = 0;
    let lastTick = 0;
    let drag = null;
    let velocityLon = 0;
    let W = 0;
    let H = 0;
    let U = 2;
    let R = 0;
    let cx = 0;
    let cy = 0;
    let needsResize = true;
    let rim = [];
    let pings = [];
    let pal = { ink: '#b084ff', accent: '#ffba52', muted: '#5b4991', paper: '#090816' };

    const snap = (v) => Math.round(v / U) * U;

    const readColors = () => {
      const p = resolvePaletteColors(canvas);
      pal = { ink: p.cornerA, accent: p.cornerB, muted: p.stroke, paper: p.paper };
    };

    const FADE = 0.32;
    const resize = () => {
      if (!needsResize && R > 0) return true;
      const cw = Math.round(Number(opts.size || canvas.width || 120));
      const ch = Math.round(Number(opts.size || canvas.height || 120));
      if (cw < 24 || ch < 24) return false;
      needsResize = false;
      // 1x native pixel buffer on image-rendering: pixelated cuts fillRect work by 75%
      if (cw === W && ch === H && R > 0) return true;
      canvas.width = cw;
      canvas.height = ch;
      W = cw;
      H = ch;
      U = PX;
      R = Math.floor((Math.min(W, H) * 0.34) / U) * U;
      cx = snap(W / 2);
      cy = snap(H / 2);
      const seen = new Set();
      rim = [];
      const steps = Math.max(64, Math.ceil((2 * Math.PI * R) / U) * 2);
      for (let k = 0; k < steps; k += 1) {
        const a = (k / steps) * Math.PI * 2;
        const x = cx + snap(R * Math.cos(a));
        const y = cy + snap(R * Math.sin(a));
        const id = `${x},${y}`;
        if (!seen.has(id)) { seen.add(id); rim.push(x, y); }
      }
      return true;
    };

    const drawBox = (l, t, w) => {
      ctx.fillRect(l, t, w, U);
      ctx.fillRect(l, t + w - U, w, U);
      ctx.fillRect(l, t, U, w);
      ctx.fillRect(l + w - U, t, U, w);
    };

    const drawRingHalf = (front, lon0) => {
      const tilt = -22 * RAD;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const rx = R * 1.46;
      const ry = R * 0.44;
      const segs = 76;
      ctx.fillStyle = front ? pal.accent : pal.muted;
      for (let i = 0; i < segs; i += 1) {
        const a = (i / segs) * Math.PI * 2 + lon0 * 0.4;
        const z = Math.sin(a);
        if (front ? z < 0 : z >= 0) continue;
        const lx = Math.cos(a) * rx;
        const ly = z * ry;
        const px = cx + snap(lx * cosT - ly * sinT);
        const py = cy + snap(lx * sinT + ly * cosT);
        // Back half hidden behind sphere body
        if (!front && (px - cx) * (px - cx) + (py - cy) * (py - cy) < (R - U) * (R - U)) continue;
        if (!front && BAYER[((px / U) & 3) + (((py / U) & 3) << 2)] < 6) continue;
        ctx.fillRect(px, py, U, U);
      }
    };

    const draw = (now) => {
      ctx.clearRect(0, 0, W, H);
      if (R <= 0) return;
      const lon0 = view.lon * RAD;
      const sl0 = Math.sin(view.lat * RAD);
      const cl0 = Math.cos(view.lat * RAD);
      const project = (sp, cp, lam) => {
        const d = lam - lon0;
        const cd = Math.cos(d);
        return [cx + snap(R * cp * Math.sin(d)), cy - snap(R * (cl0 * sp - sl0 * cp * cd)), sl0 * sp + cl0 * cp * cd];
      };
      const dithered = (x, y, z) => z < FADE && BAYER[((x / U) & 3) + (((y / U) & 3) << 2)] >= (z / FADE) * 16;

      // 1. Back half of tilted orbital ring
      drawRingHalf(false, lon0);

      // 2. Sphere graticule guide dots
      ctx.fillStyle = pal.muted;
      for (let k = 0; k < GRATICULE_DOTS.length; k += 3) {
        const [x, y, z] = project(GRATICULE_DOTS[k], GRATICULE_DOTS[k + 1], GRATICULE_DOTS[k + 2]);
        if (z > 0.08 && !dithered(x, y, z)) ctx.fillRect(x, y, U, U);
      }

      // 3. Procedural orbital landmass dots (2x2 near center, 1x1 + Bayer dither near horizon)
      ctx.fillStyle = pal.ink;
      for (let k = 0; k < SPHERE_DOTS.length; k += 3) {
        const [x, y, z] = project(SPHERE_DOTS[k], SPHERE_DOTS[k + 1], SPHERE_DOTS[k + 2]);
        if (z <= 0 || dithered(x, y, z)) continue;
        if (z > 0.58) ctx.fillRect(x - U, y - U, U * 2, U * 2);
        else ctx.fillRect(x, y, U, U);
      }

      // 4. Crisp 1-pixel sphere rim
      ctx.fillStyle = pal.ink;
      for (let k = 0; k < rim.length; k += 2) ctx.fillRect(rim[k], rim[k + 1], U, U);

      // 5. Blinking orbital beacons + square Ping rings
      const blinkOn = Math.floor(now / 520) % 2 === 0;
      for (let i = 0; i < BEACONS.length; i += 1) {
        const b = BEACONS[i];
        const [x, y, z] = project(b.sp, b.cp, b.lam);
        if (z <= 0.1) continue;
        ctx.fillStyle = pal.paper;
        ctx.fillRect(x - U * 2, y - U * 2, U * 5, U * 5);
        ctx.fillStyle = pal.accent;
        drawBox(x - U, y - U, U * 3);
        if (blinkOn) ctx.fillRect(x, y, U, U);
      }

      // Square stepped Ping shockwaves
      pings = pings.filter((p) => now - p.t < 1100);
      ctx.fillStyle = pal.accent;
      for (let i = 0; i < pings.length; i += 1) {
        const g = pings[i];
        const step = Math.floor(((now - g.t) / 1100) * 6);
        const half = (3 + step * 3) * U;
        drawBox(cx - half, cy - half, half * 2 + U);
      }

      // 6. Front half of tilted orbital ring
      drawRingHalf(true, lon0);
    };

    let lastCoordEmit = 0;
    const emitViewCoords = (force) => {
      if (typeof opts.onViewChange !== 'function') return;
      const now = performance.now();
      if (!force && now - lastCoordEmit < 140) return;
      lastCoordEmit = now;
      opts.onViewChange(view.lat, view.lon);
    };

    const scheduleGlobe = (delayMs) => {
      if (!active || timerId || typeof window.setTimeout !== 'function') return;
      timerId = window.setTimeout(tick, delayMs);
    };

    const tick = () => {
      timerId = 0;
      if (!active || document.hidden) { lastTick = 0; return; }
      if (!resize()) return;
      const now = performance.now();
      const dt = lastTick ? Math.min(0.12, (now - lastTick) / 1000) : 0;
      lastTick = now;
      if (!drag) {
        view.lon = ((view.lon + SPIN_DEG_PER_SEC * dt + velocityLon * dt + 540) % 360) - 180;
        velocityLon *= Math.pow(0.08, dt);
      }
      draw(now);
      emitViewCoords(false);
      const fast = Boolean(drag || Math.abs(velocityLon) > 4 || pings.length > 0);
      scheduleGlobe(fast ? 33 : 72);
    };

    const stop = () => {
      if (timerId && typeof window.clearTimeout === 'function') {
        try { window.clearTimeout(timerId); } catch {}
      }
      timerId = 0;
      lastTick = 0;
      drag = null;
      velocityLon = pings.length = 0;
    };

    const start = () => {
      if (!active || timerId || document.hidden || !surface.ready() || typeof window.setTimeout !== 'function') return;
      readColors();
      scheduleGlobe(16);
    };

    const surface = watchSurface(canvas, canvas, start, stop);
    const onGlobeVisibility = () => {
      if (document.hidden) {
        stop();
      } else if (active && !timerId) {
        start();
      }
    };
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', onGlobeVisibility);
    }

    const onDown = (e) => {
      if (!interactive) return;
      drag = { x: e.clientX, y: e.clientY, lon: view.lon, lat: view.lat, moved: false };
      velocityLon = 0;
      try { if (typeof canvas.setPointerCapture === 'function') canvas.setPointerCapture(e.pointerId); } catch {}
    };
    const onMove = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      const nextLon = drag.lon - dx * 0.72;
      velocityLon = (nextLon - view.lon) * 14;
      view.lon = ((nextLon + 540) % 360) - 180;
      view.lat = clamp(drag.lat + dy * 0.55, -55, 55);
      emitViewCoords(true);
    };
    const onUp = () => {
      if (drag && !drag.moved) {
        pings.push({ t: performance.now() });
        if (typeof opts.onPing === 'function') opts.onPing();
      }
      drag = null;
    };

    if (interactive && typeof canvas.addEventListener === 'function') {
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
    }

    readColors();

    return {
      setActive(on) {
        const want = Boolean(on);
        if (want === active) {
          if (active && !timerId && !document.hidden) start();
          return;
        }
        active = want;
        if (active) start();
        else stop();
      },
      ping() {
        pings.push({ t: performance.now() });
      },
      refreshColors() {
        if (!active || document.hidden || !surface.ready()) return;
        readColors();
        if (resize()) draw(performance.now());
      },
      destroy() {
        active = false;
        surface.destroy();
        stop();
        if (typeof document.removeEventListener === 'function') {
          try { document.removeEventListener('visibilitychange', onGlobeVisibility); } catch {}
        }
        if (interactive && typeof canvas.removeEventListener === 'function') {
          canvas.removeEventListener('pointerdown', onDown);
          canvas.removeEventListener('pointermove', onMove);
          canvas.removeEventListener('pointerup', onUp);
          canvas.removeEventListener('pointercancel', onUp);
        }
        try { canvas.width = 0; canvas.height = 0; } catch {}
      },
    };
  }

  let microAudioCtx = null;
  const disposeAudio = () => {
    const ctx = microAudioCtx;
    microAudioCtx = null;
    try {
      if (ctx && ctx.state !== 'closed') ctx.close()?.catch(() => {});
    } catch {}
  };
  function playPixelMicroSound(kind = 'tick') {
    try {
      const AudioCtx = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) || null;
      if (!AudioCtx) return;
      if (!microAudioCtx || microAudioCtx.state === 'closed') microAudioCtx = new AudioCtx();
      const ctx = microAudioCtx;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      if (kind === 'ping') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, t0);
        osc.frequency.exponentialRampToValueAtTime(1320, t0 + 0.075);
        gain.gain.setValueAtTime(0.032, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.15);
      } else if (kind === 'bolt') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(260, t0);
        osc.frequency.exponentialRampToValueAtTime(92, t0 + 0.12);
        gain.gain.setValueAtTime(0.028, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.14);
      } else {
        osc.type = 'square';
        osc.frequency.setValueAtTime(640, t0);
        osc.frequency.exponentialRampToValueAtTime(960, t0 + 0.035);
        gain.gain.setValueAtTime(0.018, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.06);
      }
    } catch {}
  }

  if (typeof window !== 'undefined') {
    window.__AGY_PIXEL_ENGINES__?.cancelWeather?.();
    window.__AGY_PIXEL_ENGINES__?.disposeAudio?.();
    window.__AGY_PIXEL_ENGINES__ = {
      cancelWeather,
      disposeAudio,
      createPixelSky,
      createPixelOrbitalGlobe,
      resolveLiveWeatherMode,
      clearWeatherCache,
      playPixelMicroSound,
    };
  }
})();
