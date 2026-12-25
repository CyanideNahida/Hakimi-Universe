// Hakimi Universe — Dual-Resolution Heterochromia Dot-Matrix Terminal Engine
// Pass 1: Coarse phosphor raster + 0.01ms phosphor-trail persistence + 4x4 Bayer dithering
// Pass 2: Hard-edge upscale + 1px physical LED cell grid + native-DPR sharp typography

function terminalPhosphor(bg, primary, accent, gridLine = 'rgba(0,0,0,.24)') {
  const ramp = (s) => s.split(' ').map((hex) => hex.match(/../g).map((v) => parseInt(v, 16)));
  return {
    bg,
    gridLine,
    primary: ramp(primary),
    accent: ramp(accent),
    label: '#' + primary.slice(-6),
    labelDim: '#' + primary.slice(-13, -7),
    labelAccent: '#' + accent.slice(-6),
  };
}

export const TERMINAL_PALETTES = {
  neon: terminalPhosphor('#100B21', '382760 7751BD B699FF EDE4FF', '613721 BC7125 FFB53D FFE49A'),
  helium: terminalPhosphor('#180D15', '5E2B42 A84E74 FF9EC2 FFE4EE', '6E4826 B87F46 FFD89B FFF4DC'),
  hydrogen: terminalPhosphor('#101920', '344756 758D9E B8CEDD F4FBFF', '104D66 1887AF 50D5FF AFFAFF'),
  carbon: terminalPhosphor('#1B100C', '633319 AA5421 FBA541 FFD576', '714722 D9944B FFDC92 FFF9DF'),
  pixel: terminalPhosphor('#000000', '000000 000000 FFFFFF FFFFFF', '000000 000000 FFFFFF FFFFFF'),
  argon: terminalPhosphor('#071333', '163D79 326FD0 74B5FF CDEAFF', '46379A 8866EE CCABFF F7EFFF'),
  blueprint: terminalPhosphor('#091D38', '144276 267CC0 67CCFF FFFFFF', '387AC0 78C2FF C2E8FF FFFFFF'),
};

export const LEAP_ATLAS_SPEC = {
  columns: 8,
  rows: 8,
  frames: 64,
  frameWidth: 216,
  frameHeight: 78,
};

export function resolveTerminalPalette(element, pixelPolarity, opts = {}) {
  const key = element === 'pixel' && pixelPolarity === 'blueprint' ? 'blueprint' : element;
  const p = Object.hasOwn(TERMINAL_PALETTES, key) ? TERMINAL_PALETTES[key] : TERMINAL_PALETTES.neon;
  if (!opts.turboClassic || p === TERMINAL_PALETTES.pixel || p === TERMINAL_PALETTES.blueprint) return p;
  const primary = p.primary.slice();
  primary[3] = primary[3].map((v, i) => Math.round(0.72 * v + 0.28 * [255, 68, 108][i]));
  return { ...p, primary };
}

export function computeLayoutTier(w, h) {
  return w < 240 || h < 110 ? 'micro' : w < 360 ? 'narrow' : 'full';
}

export function selectHandoffMode(seed, sceneIndex) {
  return ['decode', 'shift', 'scan'][((seed + sceneIndex) >>> 0) % 3];
}

const terminalBayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function quantizeTerminal(value, x, y, mono = false) {
  const v = Math.max(0, Math.min(1, value));
  const threshold = (terminalBayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  return mono ? (v >= threshold ? 3 : 0) : Math.floor(3 * v + 1 - threshold);
}

// Smooth steady cadence for the 64-frame Orbital Sprint atlas (~4.8s seamless 4-stride loop).
export function leapAtlasFrameIndex(elapsedMs = 0, cycleMs = 5200) {
  const u = (((elapsedMs % cycleMs) + cycleMs) % cycleMs) / cycleMs;
  return Math.min(LEAP_ATLAS_SPEC.frames - 1, Math.floor(u * LEAP_ATLAS_SPEC.frames));
}

const terminalScenes = [
  ['TWIN-EYE', 'HETEROCHROMIA / AWAKEN'],
  ['GRAVITY PAW', 'IMPULSE → STARDUST'],
  ['ORBITAL WARP', 'COCKPIT / HYPER-JUMP'],
  ['ORBITAL SPRINT', 'STRIDE · CADENCE · HOME'],
  ['STAR-ATTN', 'Q·Kᵀ / √d → Σ'],
  ['CHRONICLE', 'COSINE RADAR / TOP-3'],
  ['COLLAPSE', 'EXPAND → PRUNE → EMIT'],
];

function hash01(n) {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
}

export function computeOrbitalSceneModel(sceneIndex, elapsedMs = 0, seed = 0) {
  const idx = ((sceneIndex % 7) + 7) % 7;
  const t = elapsedMs / 1000 + ((seed >>> 0) % 997) / 37;
  const [name, formula] = terminalScenes[idx];
  const model = { sceneIndex: idx, name, formula, t, elapsedMs, phase: (t * 0.58) % 1 };
  const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const top = (a, n) =>
    a
      .map((_, i) => i)
      .sort((i, j) => a[j] - a[i])
      .slice(0, n);
  const softmax = (a) => {
    const e = a.map((x) => Math.exp(x)),
      sum = e.reduce((s, v) => s + v, 0);
    return e.map((x) => x / sum);
  };

  switch (idx) {
    case 0: {
      // Expressive blinking/glancing/winking heterochromia cat eyes
      const cyc = (t % 8.4) / 8.4;
      let leftOpen = 1,
        rightOpen = 1;
      if (cyc < 0.08) leftOpen = rightOpen = cyc / 0.08;
      else if (cyc > 0.34 && cyc < 0.39) leftOpen = rightOpen = Math.abs((cyc - 0.365) / 0.025);
      else if (cyc > 0.41 && cyc < 0.45) leftOpen = rightOpen = Math.abs((cyc - 0.43) / 0.02);
      else if (cyc > 0.72 && cyc < 0.86) rightOpen = Math.max(0.08, 1 - Math.sin(((cyc - 0.72) / 0.14) * Math.PI));
      const glance = Math.sin(t * 0.85) * 0.65;
      const earTwitch = Math.sin(t * 3.1) * Math.pow(Math.max(0, Math.sin(t * 0.7)), 4);
      const pulse = 0.5 + 0.5 * Math.cos(3.2 * t);
      return { ...model, leftOpen, rightOpen, glance, earTwitch, pulse };
    }
    case 1: {
      // Cute 4-toe-bean paw swatting an orbiting 4-point star crystal
      const cyc = (t * 0.42) % 1;
      // 0..0.42 approach & rise, 0.42..0.52 swat impact, 0.52..1.0 spark burst & recoil
      const swat = cyc < 0.42 ? Math.pow(cyc / 0.42, 1.8) : cyc < 0.54 ? 1 : Math.max(0, 1 - (cyc - 0.54) / 0.34);
      const hitAge = cyc >= 0.44 ? (cyc - 0.44) / 0.56 : -1;
      const starX = cyc < 0.44 ? 22 + (cyc / 0.44) * 34 : 56 + (cyc - 0.44) * 58;
      const starY = cyc < 0.44 ? 36 - Math.sin((cyc / 0.44) * Math.PI) * 14 : 30 - (cyc - 0.44) * 22;
      return { ...model, cyc, swat, hitAge, starX, starY };
    }
    case 2: {
      // First-person cat-ear cockpit hyperspace warp
      const warpSpeed = 0.72 + 0.28 * Math.sin(t * 0.9);
      const roll = Math.sin(t * 0.55) * 0.14;
      const pitch = Math.cos(t * 0.42) * 5.5;
      const planetX = 78 - ((t * 3.2) % 28);
      const planetY = 34 + Math.sin(t * 0.5) * 4;
      return { ...model, warpSpeed, roll, pitch, planetX, planetY };
    }
    case 3: {
      // 64-frame baked Orbital Sprint telemetry synced to frame index
      const frameIndex = leapAtlasFrameIndex(elapsedMs);
      const u = frameIndex / LEAP_ATLAS_SPEC.frames;
      const bounding = u >= 0.46 && u <= 0.74;
      const bu = bounding ? (u - 0.46) / 0.28 : 0;
      const arc = bounding ? 4 * bu * (1 - bu) : 0;
      const pace = (6.2 + 1.4 * Math.sin(u * Math.PI * 8) + 1.8 * arc).toFixed(1);
      return { ...model, frameIndex, u, bounding, arc, pace };
    }
    case 4: {
      // High-density Heterochromia Causal Self-Attention
      const vectors = (k) => seq(6, (i) => seq(4, (j) => Math.sin(t + k + i * 1.3 + j * 2)));
      const Q = vectors(0),
        K = vectors(0.8),
        V = vectors(2);
      const weights = Q.map((q, i) => softmax(K.slice(0, i + 1).map((k) => dot(q, k) / 2)));
      const context = weights.map((w) =>
        seq(4, (j) =>
          dot(
            w,
            V.map((v) => v[j]),
          ),
        ),
      );
      return { ...model, Q, K, V, weights, context, row: Math.floor(t * 2) % 6 };
    }
    case 5: {
      // High-density Chronicle Radar Vector Memory Retrieval
      const probe = (t * 0.72) % 8;
      const scores = seq(8, (i) => Math.cos(((i - probe) * Math.PI) / 4));
      return { ...model, probe, scores, active: top(scores, 3) };
    }
    case 6: {
      // High-density Beam Collapse Constellation Tree
      const levels = [[0]];
      for (let depth = 1; depth <= 3; depth++) {
        levels.push(
          levels.at(-1).flatMap((s, i) => {
            const p = 0.5 + 0.38 * Math.sin(t + depth * 2 + i * 3);
            return [s + Math.log(p), s + Math.log(1 - p)];
          }),
        );
      }
      const winner = top(levels[3], 1)[0];
      return { ...model, levels, path: levels.map((_, d) => winner >> (3 - d)) };
    }
  }
}

function drawTerminalPlot(samples, cols, rows, pitch, tier, m, labels, atlasState) {
  const full = tier === 'full',
    micro = tier === 'micro';
  const margin = Math.ceil((micro ? 11 : 15) / pitch);
  const w = cols - 5,
    h = rows - 2 * margin - 1;
  const X = (x) => 2 + (w * x) / 100,
    Y = (y) => margin + (h * y) / 100;

  const label = (x, y, text, role = 'label', align = 'center') => {
    labels.push({ x: X(x) + 0.5, y: Y(y) + 0.5, text, role, align });
  };

  // Max-blend sample write so overlapping shapes and sparkles stay luminous and never punch black holes
  const point = (x, y, v) => {
    const ix = Math.round(x),
      iy = Math.round(y);
    if (ix < 0 || ix >= cols || iy < 0 || iy >= rows) return;
    const mag = Math.min(127, Math.round(Math.abs(v) * 127));
    if (!mag) return;
    const idx = iy * cols + ix;
    const cur = samples[idx];
    const curMag = cur & 127;
    if (mag >= curMag || (v < 0 && !(cur & 128) && mag > curMag * 0.65)) {
      samples[idx] = mag | (v < 0 ? 128 : 0);
    }
  };

  const line = (x, y, u, z, v, dashed = false) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(w * (u - x)), Math.abs(h * (z - y))) / 100));
    for (let i = 0; i <= n; i++) {
      if (!dashed || i % 4 < 2) point(X(x + ((u - x) * i) / n), Y(y + ((z - y) * i) / n), v);
    }
  };

  const rawLine = (x0, y0, x1, y1, v) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) point(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, v);
  };

  const disc = (cx, cy, rx, ry, v, hollow = false) => {
    const x0 = Math.max(0, Math.floor(cx - rx - 1)),
      x1 = Math.min(cols - 1, Math.ceil(cx + rx + 1));
    const y0 = Math.max(0, Math.floor(cy - ry - 1)),
      y1 = Math.min(rows - 1, Math.ceil(cy + ry + 1));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const d = Math.hypot((px - cx) / (rx || 1), (py - cy) / (ry || 1));
        if (hollow) {
          if (Math.abs(d - 1) * Math.max(rx, ry) < 0.85) point(px, py, v);
        } else if (d <= 1) {
          point(px, py, v * (1 - 0.55 * d * d));
        }
      }
    }
  };

  const star4 = (cx, cy, rad, v, rot = 0) => {
    const r = Math.ceil(rad + 1);
    const ca = Math.cos(rot),
      sa = Math.sin(rot);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const rx = dx * ca + dy * sa,
          ry = -dx * sa + dy * ca;
        const d = Math.pow(Math.abs(rx) / rad + 1e-4, 0.45) + Math.pow(Math.abs(ry) / rad + 1e-4, 0.45);
        if (d < 1.05) point(cx + dx, cy + dy, v * (1 - d * 0.55));
      }
    }
  };

  const box = (x, y, a, b, v, fill = false) => {
    if (fill) {
      for (let j = Math.round(Y(y)); j <= Math.round(Y(y + b)); j++)
        for (let i = Math.round(X(x)); i <= Math.round(X(x + a)); i++) point(i, j, v);
    } else {
      line(x, y, x + a, y, v);
      line(x, y + b, x + a, y + b, v);
      line(x, y, x, y + b, v);
      line(x + a, y, x + a, y + b, v);
    }
  };

  const packet = (x, y, u, z, p) => {
    for (const [q, v] of [
      [p - 0.16, 0.38],
      [p - 0.08, 0.72],
      [p, -1],
    ]) {
      const f = (q + 1) % 1;
      point(X(x + (u - x) * f), Y(y + (z - y) * f), v);
    }
  };

  // Atmospheric starfield + tactical corner HUD brackets & side vernier ticks
  const drawAtmosphere = (starCount, withRadar = false) => {
    for (let i = 0; i < starCount; i++) {
      const sx = hash01(i * 19 + 3) * (cols - 4) + 2;
      const sy = margin + hash01(i * 31 + 7) * (h - 2);
      const tw = 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(m.t * (1.2 + (i % 5) * 0.4) + i * 2.7));
      if (tw > 0.34) point(sx, sy, i % 7 === 0 ? -tw * 0.85 : tw * 0.65);
    }
    // Tactical corner brackets
    const bx = 4,
      by = 7;
    line(0, 0, bx, 0, 0.45);
    line(0, 0, 0, by, 0.45);
    line(100 - bx, 0, 100, 0, 0.45);
    line(100, 0, 100, by, 0.45);
    line(0, 100, bx, 100, 0.45);
    line(0, 100 - by, 0, 100, 0.45);
    line(100 - bx, 100, 100, 100, 0.45);
    line(100, 100 - by, 100, 100, 0.45);
    if (!micro) {
      // Left/right vernier calibration ticks
      for (let i = -4; i <= 4; i++) {
        const yy = 50 + i * 10;
        const len = i === 0 ? 2.4 : i % 2 === 0 ? 1.5 : 0.9;
        const val = i === 0 ? -0.7 : 0.3;
        line(0.5, yy, 0.5 + len, yy, val);
        line(99.5, yy, 99.5 - len, yy, val);
      }
    }
    if (withRadar && !micro) {
      const rcx = X(50),
        rcy = Y(50);
      const rr = Math.min(w, h) * 0.42;
      disc(rcx, rcy, rr, rr * 0.72, 0.16, true);
      disc(rcx, rcy, rr * 0.55, rr * 0.4, 0.13, true);
      const ang = m.t * 0.65;
      rawLine(rcx, rcy, rcx + Math.cos(ang) * rr, rcy + Math.sin(ang) * rr * 0.72, 0.24);
    }
  };

  const { t, phase } = m;
  let readout = '';

  switch (m.sceneIndex) {
    // =========================================================================
    // 0: 异瞳初醒 (TWIN-EYE AWAKEN) — Expressive blinking heterochromia close-up
    // =========================================================================
    case 0: {
      drawAtmosphere(30, false);
      const cx = X(50),
        cy = Y(52);
      const unit = Math.min(w * 0.011, h * 0.018);

      // Soft curved planetary horizon glow along the bottom rim
      for (let px = 2; px < cols - 2; px++) {
        const dx = (px - cx) / (cols * 0.62);
        const hy = Y(89) + dx * dx * (h * 0.22);
        if (hy < rows - margin) {
          point(px, hy, 0.52);
          point(px, hy + 1, 0.24);
        }
      }

      // Sculpted silhouette of Hakimi's pointed cat ears + crown arc
      const headR = unit * 24;
      const headCy = cy + unit * 2;
      const twitch = m.earTwitch * unit * 2.2;
      // Crown curve between ears
      for (let a = -0.68; a <= 0.68; a += 0.03) {
        const ex = cx + Math.sin(a) * headR * 1.15;
        const ey = headCy - Math.cos(a) * headR * 0.78;
        point(ex, ey, 0.62);
        point(ex, ey + 1, 0.3);
      }
      // Left & right pointed cat ears with inner ear highlight
      for (const side of [-1, 1]) {
        const baseOut = [cx + side * headR * 1.05, headCy - headR * 0.36];
        const baseIn = [cx + side * headR * 0.42, headCy - headR * 0.74];
        const tip = [cx + side * headR * 1.24 + side * twitch, headCy - headR * 1.48 - Math.abs(twitch) * 0.4];
        rawLine(baseOut[0], baseOut[1], tip[0], tip[1], 0.92);
        rawLine(baseIn[0], baseIn[1], tip[0], tip[1], 0.85);
        // Inner soft dither ear triangle
        const inTip = [
          (baseOut[0] + baseIn[0]) * 0.5 + (tip[0] - (baseOut[0] + baseIn[0]) * 0.5) * 0.66,
          (baseOut[1] + baseIn[1]) * 0.5 + (tip[1] - (baseOut[1] + baseIn[1]) * 0.5) * 0.66,
        ];
        rawLine(baseOut[0] - side * 2, baseOut[1] - 1, inTip[0], inTip[1], side > 0 ? -0.42 : 0.42);
        rawLine(baseIn[0] + side * 1.5, baseIn[1] + 1, inTip[0], inTip[1], side > 0 ? -0.42 : 0.42);
        // Flowing zero-G side hair ribbons billowing gently
        for (let s = 0; s < 22; s++) {
          const u = s / 21;
          const hx = baseOut[0] + side * (u * unit * 11 + Math.sin(t * 1.6 + u * 3.8 + side) * unit * 2.4);
          const hy = baseOut[1] + u * headR * 1.35;
          point(hx, hy, 0.55 * (1 - 0.5 * u));
          point(hx + side * 1.6, hy + 1, 0.28 * (1 - 0.5 * u));
        }
      }

      // Twin expressive almond heterochromia cat eyes!
      // Left eye = primary phosphor (violet/ice), Right eye = accent phosphor (gold/cyan)
      const eyeSep = headR * 0.58;
      const eyeRx = Math.max(4.5, unit * 8.2);
      const eyeRy = Math.max(3.2, unit * 5.6);
      const glancePx = m.glance * eyeRx * 0.34;
      for (const [side, open, sign] of [
        [-1, m.leftOpen, 1],
        [1, m.rightOpen, -1],
      ]) {
        const ex = cx + side * eyeSep;
        const ey = headCy + unit * 0.6;
        const curRy = Math.max(0.7, eyeRy * open);
        // Upper & lower curved eyelashes
        for (let k = -16; k <= 16; k++) {
          const u = k / 16;
          const x = ex + u * eyeRx;
          const arch = Math.cos(u * Math.PI * 0.5);
          const yTop = ey - arch * curRy * 1.08;
          const yBot = ey + arch * curRy * 0.82;
          point(x, yTop, sign * 0.96);
          if (open > 0.16) point(x, yBot, sign * 0.52);
          // Luminous iris fill inside open eye
          if (open > 0.22) {
            const ix = x - (ex + glancePx);
            for (let py = Math.ceil(yTop + 1); py <= Math.floor(yBot - 1); py++) {
              const iy = py - ey;
              const ir = Math.hypot(ix / (eyeRx * 0.58), iy / (eyeRy * 0.85));
              if (ir < 1.0) {
                // Vertical feline slit pupil in center of iris
                const inPupil = Math.abs(ix) < eyeRx * 0.14 && Math.abs(iy) < curRy * 0.68;
                if (!inPupil) {
                  const rimGlow = 0.42 + 0.58 * (0.4 + 0.6 * Math.pow(ir, 0.7));
                  point(x, py, sign * rimGlow);
                }
              }
            }
          }
        }
        // Crisp specular catchlight star inside each iris!
        if (open > 0.3) {
          point(ex + glancePx - eyeRx * 0.22, ey - curRy * 0.26, sign * 1.0);
          point(ex + glancePx - eyeRx * 0.22 + 1, ey - curRy * 0.26, sign * 0.95);
          point(ex + glancePx + eyeRx * 0.24, ey + curRy * 0.24, sign * 0.72);
        }
      }

      // Tiny cute cat nose + ":3" whisper beneath eyes
      point(cx, headCy + unit * 6.8, -0.75);
      // Floating spinning 4-point Hakimi star crystal + concentric radar pulse
      const stX = cx + headR * 1.55,
        stY = headCy - headR * 0.65 + Math.sin(t * 2.2) * unit * 2.4;
      if (stX < cols - 6) {
        star4(stX, stY, Math.max(3, unit * (4.2 + 1.4 * m.pulse)), -0.96, t * 0.9);
        const pr = ((t * 11) % 18) + 4;
        disc(stX, stY, pr, pr * 0.85, -0.35 * (1 - pr / 22), true);
      }
      readout = m.rightOpen < 0.45 ? 'WINK · SYNC' : 'IRIS LOCK · ' + Math.round(m.pulse * 100) + '%';
      break;
    }

    // =========================================================================
    // 1: 猫爪引力井 (GRAVITY PAW) — Soft glowing paw batting an orbiting star
    // =========================================================================
    case 1: {
      drawAtmosphere(28, false);
      const sx = X(m.starX),
        sy = Y(m.starY);
      const unit = Math.min(w * 0.011, h * 0.018);

      // Subtle dashed orbital track curving across the upper sky
      for (let i = 0; i <= 48; i++) {
        if (i % 3 === 0) {
          const u = i / 48;
          point(X(14 + u * 72), Y(40 - Math.sin(u * Math.PI) * 18), 0.24);
        }
      }

      // Orbiting 4-point star crystal (or post-impact scattering sparks + gravity rings!)
      if (m.hitAge < 0) {
        star4(sx, sy, Math.max(4, unit * 5.8), -1.0, t * 1.4);
        disc(sx, sy, unit * 7, unit * 7, 0.35, true);
      } else {
        // Impact burst: 3 expanding gravity-well rings + 22 ballistic stardust sparks!
        const ix = X(56),
          iy = Y(30);
        for (let r = 0; r < 3; r++) {
          const age = m.hitAge - r * 0.14;
          if (age > 0 && age < 0.85) {
            const rad = 3 + age * Math.min(w, h) * 0.58;
            disc(ix, iy, rad, rad * 0.72, (r === 0 ? -0.9 : 0.65) * (1 - age / 0.85), true);
          }
        }
        for (let p = 0; p < 22; p++) {
          const ang = (p / 22) * Math.PI * 2 + hash01(p * 17) * 0.25;
          const spd = (0.45 + hash01(p * 29) * 0.85) * unit * 34;
          const px = ix + Math.cos(ang) * spd * m.hitAge;
          const py = iy + Math.sin(ang) * spd * m.hitAge + m.hitAge * m.hitAge * unit * 16;
          const fade = Math.max(0, 1 - m.hitAge * 1.05);
          if (fade > 0.08) point(px, py, (p % 2 === 0 ? -1 : 0.9) * fade);
        }
        // Deflected crystal spinning off to upper right
        if (sx < cols - 4 && sy > margin) star4(sx, sy, Math.max(3, unit * 4.5), -0.95, t * 5.0);
      }

      // Sculpted cute dot-matrix cat paw reaching up from lower-center!
      const pawCx = X(46 + m.swat * 9);
      const pawCy = Y(96 - m.swat * 50);
      const pawR = Math.max(5.5, unit * 9.5);
      // Forearm extending down to bottom edge
      for (let k = 0; k <= 20; k++) {
        const u = k / 20;
        const ax = pawCx - u * unit * 8;
        const ay = pawCy + u * (rows - pawCy + 4);
        disc(ax, ay, pawR * (0.82 + 0.18 * u), pawR * 0.55, 0.52);
      }
      // Rounded paw silhouette
      disc(pawCx, pawCy, pawR * 1.15, pawR * 0.95, 0.78);
      // Glowing main metacarpal pad (accent phosphor!)
      disc(pawCx, pawCy + pawR * 0.22, pawR * 0.52, pawR * 0.36, -0.92);
      // 4 adorable glowing toe beans fanned along the top arc of the paw!
      for (const [ox, oy] of [
        [-0.78, -0.34],
        [-0.28, -0.64],
        [0.28, -0.64],
        [0.78, -0.34],
      ]) {
        disc(pawCx + ox * pawR, pawCy + oy * pawR, pawR * 0.26, pawR * 0.24, -0.98);
      }
      readout = m.hitAge >= 0 ? 'IMPULSE · BURST' : 'TRACKING · ' + Math.round(m.swat * 100) + '%';
      break;
    }

    // =========================================================================
    // 2: 环形猫舱 (ORBITAL WARP) — First-person 3D hyperspace cat-ear cockpit
    // =========================================================================
    case 2: {
      const vx = X(50 + Math.sin(t * 0.4) * 5);
      const vy = Y(48 + Math.cos(t * 0.35) * 4);
      const maxR = Math.hypot(w * 0.65, h * 0.65);

      // 56 radial 3D hyperspace warp stars (phosphor persistence draws silky radial trails!)
      for (let i = 0; i < 56; i++) {
        const ang = hash01(i * 41 + 11) * Math.PI * 2;
        const speed = 0.35 + hash01(i * 53 + 7) * 0.85;
        const z = (t * speed * m.warpSpeed + hash01(i * 17 + 3)) % 1;
        const r0 = Math.pow(z, 2.3) * maxR;
        const r1 = Math.pow(Math.min(1, z + 0.055 * m.warpSpeed), 2.3) * maxR;
        const sx0 = vx + Math.cos(ang) * r0,
          sy0 = vy + Math.sin(ang) * r0 * 0.62;
        const sx1 = vx + Math.cos(ang) * r1,
          sy1 = vy + Math.sin(ang) * r1 * 0.62;
        const bright = Math.min(1, 0.25 + z * 0.95);
        rawLine(sx0, sy0, sx1, sy1, i % 5 === 0 && z > 0.55 ? -bright : bright);
      }

      // 3D Bayer-shaded ringed planet drifting across the starboard viewport!
      const px = X(m.planetX),
        py = Y(m.planetY);
      const pr = Math.max(4, Math.min(w, h) * 0.14);
      for (let dy = -Math.ceil(pr); dy <= Math.ceil(pr); dy++) {
        for (let dx = -Math.ceil(pr); dx <= Math.ceil(pr); dx++) {
          const d2 = (dx * dx + dy * dy) / (pr * pr);
          if (d2 <= 1) {
            const nz = Math.sqrt(1 - d2);
            const shade = Math.max(0.14, 0.22 + 0.65 * nz - 0.35 * (dx / pr) - 0.25 * (dy / pr));
            point(px + dx, py + dy, shade);
          }
        }
      }
      // Tilted glowing planetary ring (occluded behind upper half)
      for (let a = 0; a < Math.PI * 2; a += 0.04) {
        const rx = Math.cos(a) * pr * 1.95;
        const ry = Math.sin(a) * pr * 0.42 + rx * 0.22;
        if (Math.sin(a) > 0 || rx * rx + ry * ry > pr * pr) {
          point(px + rx, py + ry, Math.sin(a) > 0 ? -0.92 : 0.38);
        }
      }

      // Stylized Cat-Ear Starship Cockpit Canopy frame at top & lower dashboard rim
      line(0, 20, 12, 8, 0.72);
      line(12, 8, 18, 2, 0.85); // Left cat-ear canopy peak
      line(18, 2, 26, 12, 0.72);
      line(26, 12, 74, 12, 0.45);
      line(74, 12, 82, 2, 0.72);
      line(82, 2, 88, 8, 0.85); // Right cat-ear canopy peak
      line(88, 8, 100, 20, 0.72);
      // Center avionics pitch-ladder & glowing diamond reticle
      if (!micro) {
        const ca = Math.cos(m.roll),
          sa = Math.sin(m.roll);
        for (const off of [-14, 0, 14]) {
          const ly = vy + off * 0.55 + m.pitch * 0.4;
          const span = off === 0 ? 11 : 6;
          for (const s of [-1, 1]) {
            rawLine(
              vx + s * 4 * ca - (ly - vy) * sa,
              ly + s * 4 * sa,
              vx + s * (4 + span) * ca - (ly - vy) * sa,
              ly + s * (4 + span) * sa,
              off === 0 ? -0.78 : 0.4,
            );
          }
        }
        star4(vx, vy, 3.2, -0.95, m.roll);
      }
      readout = 'WARP ' + (m.warpSpeed * 9.8).toFixed(1) + 'c';
      break;
    }

    // =========================================================================
    // 3: 星图归巢 (ORBITAL SPRINT) — 64-Frame Full-Bleed Cosmic Cat Sprint Atlas!
    // =========================================================================
    case 3: {
      const atlasData = atlasState?.getFramePixels?.(m.frameIndex);
      if (atlasData) {
        const { frameWidth: aw, frameHeight: ah } = LEAP_ATLAS_SPEC;
        const plotTop = margin;
        const plotH = Math.max(1, rows - 2 * margin);
        const plotW = cols;
        // Full-width edge-to-edge sampling so the curved orbital bridge spans 100% cleanly without side letterbox gaps
        for (let dy = 0; dy < plotH; dy++) {
          const sy = Math.min(ah - 1, Math.floor((dy * ah) / plotH));
          const sRow = sy * aw;
          const dRow = (plotTop + dy) * cols;
          for (let dx = 0; dx < plotW; dx++) {
            const sx = Math.min(aw - 1, Math.floor((dx * aw) / plotW));
            const p = (sRow + sx) * 4;
            const r = atlasData[p];
            const g = atlasData[p + 1];
            const useAcc = g > r * 0.65 && g > 14;
            const val = useAcc ? g : r;
            if (val > 10) {
              const mag = Math.min(127, val >> 1);
              samples[dRow + dx] = mag | (useAcc ? 128 : 0);
            }
          }
        }
        // Subtle corner HUD brackets only
        line(0, 0, 4, 0, 0.36);
        line(0, 0, 0, 6, 0.36);
        line(96, 0, 100, 0, 0.36);
        line(100, 0, 100, 6, 0.36);
      } else {
        // Instant procedural fallback (headless tests / before WebP decodes)
        drawAtmosphere(24, false);
        disc(X(82), Y(22), 5, 5, 0.9);
        for (let px = 2; px < cols - 2; px++) {
          const u = (px - cols * 0.5) / (cols * 0.5);
          const ty = Y(78) + u * u * (h * 0.1);
          point(px, ty, 0.78);
          point(px, ty + 2, 0.34);
        }
        const cx = X(46 + Math.sin(t * 2) * 5),
          cy = Y(62 - m.arc * 28);
        disc(cx, cy, 4.5, 2.5, 0.88);
        star4(cx + 8, cy - 3, 3.2, -0.95, t);
      }
      readout = m.bounding ? 'BOUND · APEX' : 'PACE ' + m.pace + ' m/s';
      break;
    }

    // =========================================================================
    // 4: 注意力星图 (STAR-ATTN) — High-density sci-fi radar + Bezier attention arcs
    // =========================================================================
    case 4: {
      drawAtmosphere(18, true);
      // Left Q/K/V spectral oscilloscope bays
      [m.Q, m.K, m.V].forEach((a, k) => {
        const yBase = 10 + k * 28;
        if (!micro) {
          box(3, yBase, 24, 22, 0.34);
          label(7, yBase + 11, 'QKV'[k], k === 0 ? 'labelAccent' : 'label');
        }
        a[m.row].forEach((v, i) => {
          const bh = Math.max(2, (v + 1) * 8);
          box(11 + 4 * i, yBase + 19 - bh, 2.5, bh, i === m.row % 4 ? -0.9 : 0.68, true);
        });
      });
      // Center causal lower-triangular heatmap with scanning row bar
      box(32, 6, 34, 88, 0.32);
      m.weights.forEach((row, i) => {
        if (i === m.row) line(33, 14 + 14 * i, 65, 14 + 14 * i, -0.35, true);
        row.forEach((v, j) => {
          box(35 + 5 * j, 9 + 14 * i, 3.4, 10, (i === m.row ? -1 : 1) * Math.sqrt(v), true);
          if (i === m.row) {
            for (let a = 0; a <= 1; a += 0.015) {
              const bx = 66 + 17 * a;
              const by = (14 + 14 * i) * (1 - a) + 50 * a - (j - 2) * 40 * a * (1 - a);
              point(X(bx), Y(by), a < 0.45 ? 0.82 : -0.92);
            }
            packet(66, 14 + 14 * i, 83, 50, (phase + j * 0.22) % 1);
          }
        });
      });
      // Right pulsing Σ core orb inside chamfered module
      box(83, 30, 14, 40, -0.74);
      disc(X(90), Y(50), Math.max(3, w * 0.045), Math.max(3, h * 0.14), -0.45, true);
      label(90, 50, 'Σ', 'labelAccent');
      readout = 'Σ ' + m.context[m.row][0].toFixed(3);
      break;
    }

    // =========================================================================
    // 5: 星轨记忆检索 (CHRONICLE RADAR) — Rotating radar + 8-bin constellation hits
    // =========================================================================
    case 5: {
      drawAtmosphere(22, true);
      // Baseline + subtle horizontal reference grid
      line(4, 49, 96, 49, 0.46);
      line(4, 24, 96, 24, 0.16, true);
      line(4, 74, 96, 74, 0.16, true);
      const hitPts = [];
      m.scores.forEach((v, i) => {
        const x = 6 + 11.4 * i,
          on = m.active.includes(i);
        const topY = 49 - Math.max(0, v) * 32;
        box(x, topY, 7.6, Math.abs(v) * 32, on ? -0.95 : 0.54, true);
        if (on) {
          hitPts.push([x + 3.8, Math.min(44, topY - 4)]);
          star4(X(x + 3.8), Y(Math.min(44, topY - 4)), 2.8, -1.0, t + i);
          if (!micro) label(x + 3.8, 86, v.toFixed(2), 'labelAccent');
        }
      });
      // Constellation link arcs connecting the Top-3 matched memory stars
      for (let i = 0; i < hitPts.length - 1; i++) {
        line(hitPts[i][0], hitPts[i][1], hitPts[i + 1][0], hitPts[i + 1][1], -0.48, true);
      }
      // Sweeping vertical laser probe + glowing probe head
      const px = 6 + m.probe * 11.4;
      line(px, 6, px, 79, 0.96);
      star4(X(px), Y(49), 3.2, -1.0, t * 2);
      readout = 'MEM #' + m.active[0] + ' · ' + m.scores[m.active[0]].toFixed(2);
      break;
    }

    // =========================================================================
    // 6: 解码分支树 (BEAM COLLAPSE) — Curved Bezier constellation + starburst nodes
    // =========================================================================
    case 6: {
      drawAtmosphere(22, true);
      // Root starburst hub on left
      star4(X(6), Y(50), 3.8, -1.0, t * 1.1);
      m.levels.forEach((level, d) =>
        level.forEach((s, i) => {
          if (!d) return;
          const x0 = 6 + 26 * (d - 1),
            x1 = 6 + 26 * d;
          const y0 = 8 + (84 * ((i >> 1) + 0.5) * 2) / level.length;
          const y1 = 8 + (84 * (i + 0.5)) / level.length;
          const on = m.path[d] === i;
          // Smooth S-curve Bezier branch
          const steps = 24;
          for (let k = 0; k <= steps; k++) {
            if (!on && k % 2 !== 0) continue;
            const u = k / steps;
            const smooth = u * u * (3 - 2 * u);
            point(X(x0 + (x1 - x0) * u), Y(y0 + (y1 - y0) * smooth), on ? -0.94 : 0.42);
          }
          if (on) {
            packet(x0, y0, x1, y1, (phase + d * 0.25) % 1);
            star4(X(x1), Y(y1), d === 3 ? 3.8 : 2.6, -1.0, t * 1.4 + d);
          } else {
            point(X(x1), Y(y1), 0.78);
            point(X(x1) + 1, Y(y1), 0.42);
            point(X(x1) - 1, Y(y1), 0.42);
          }
          if (!micro && d === 3 && (on || (full && h * pitch >= 120))) {
            label(98, y1, s.toFixed(2), on ? 'labelAccent' : 'labelDim', 'right');
          }
        }),
      );
      readout = 'EMIT logP ' + m.levels[3][m.path[3]].toFixed(2);
      break;
    }
  }

  labels.push(
    { x: 2, y: margin / 2, text: m.name, role: 'labelAccent', align: 'left' },
    {
      x: cols / 2,
      y: rows - margin / 2,
      text: micro && m.sceneIndex === 6 ? 'BEAM EMIT' : m.formula,
      role: 'labelDim',
      align: 'center',
    },
  );
  if (readout) labels.push({ x: cols - 2, y: margin / 2, text: readout, role: 'label', align: 'right' });
}

function drawNoel(samples, cols, rows, pitch, tier, t, labels) {
  const margin = Math.ceil((tier === 'micro' ? 11 : 15) / pitch);
  const span = rows - 2 * margin;
  for (let i = 0; i < 20; i++) {
    const x = Math.floor(cols * ((i * 0.618034 + 0.03) % 1));
    const y = margin + Math.floor((i * 13.7 + t * (1.5 + i % 4 * 0.35)) % span);
    const k = y * cols + x;
    if ((samples[k] & 127) < 65) samples[k] = i % 4 ? 68 : 128 + Math.round(83 + 18 * Math.sin(t * 2 + i));
  }
  const top = margin / 2;
  // Keep the scene title and formula ahead of the stamp in the collision pass.
  const readout = labels.find(l => l.align === 'right' && l.y === top);
  if (readout) readout.y += margin;
  labels.push({ x: cols - 2, y: top, text: 'NOEL.ORBIT', role: 'labelAccent', align: 'right' });
  if (tier === 'micro') return;
  const root = (rows - margin - 2) * cols + cols - 9;
  const widths = [0, 0, 4, 3, 2, 3, 2, 1, 2, 1, 0];
  for (let y = 0; y < widths.length; y++) {
    for (let x = -widths[y]; x <= widths[y]; x++) samples[root - y * cols + x] = 109;
  }
  const star = root - 13 * cols;
  samples[star] = 255;
  for (const offset of [-cols, -1, 1, cols]) samples[star + offset] = 128 + Math.round(98 + 22 * Math.cos(t * 2));
}

// Build ordered-dither lookup once per palette (native-endian RGBA word per cell x sample).
function phosphorTable(p) {
  const bytes = new Uint8ClampedArray(16 * 256 * 4);
  const bg = p.bg
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
  for (let cell = 0; cell < 16; cell++)
    for (let i = 0; i < 256; i++) {
      const level = quantizeTerminal((i & 127) / 127, cell & 3, cell >> 2, p === TERMINAL_PALETTES.pixel);
      const rgb = i ? (i & 128 ? p.accent : p.primary)[level] : bg;
      bytes.set([...rgb, 255], 4 * (cell * 256 + i));
    }
  return new Uint32Array(bytes.buffer);
}

function compositeHandoff(ctx, previous, mode, progress, seed) {
  const { width, height } = previous;
  const nx = mode === 'scan' ? 1 : mode === 'shift' ? 64 : 40;
  const ny = mode === 'scan' ? 20 : mode === 'shift' ? 1 : 14;
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      let hash = Math.imul(seed ^ (j * nx + i), 0x45d9f3b);
      hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
      const rank = mode === 'decode' ? (hash >>> 0) / 4294967296 : mode === 'shift' ? i / nx : j / ny;
      if (rank < progress) continue;
      const x = Math.round((width * i) / nx),
        y = Math.round((height * j) / ny);
      const w = Math.round((width * (i + 1)) / nx) - x,
        h = Math.round((height * (j + 1)) / ny) - y;
      if (w && h) ctx.drawImage(previous, x, y, w, h, x, y, w, h);
    }
}

function createLeapAtlasDecoder(doc, { atlasUrl, loadAtlas, onAtlasFailed }) {
  const ImageCtor = doc?.defaultView?.Image;
  if (!ImageCtor || (!atlasUrl && !loadAtlas)) return { getFramePixels: () => null, dispose: () => {} };

  const tile = doc.createElement('canvas');
  tile.width = LEAP_ATLAS_SPEC.frameWidth;
  tile.height = LEAP_ATLAS_SPEC.frameHeight;
  const tctx = tile.getContext?.('2d', { willReadFrequently: true });
  if (!tctx?.drawImage || !tctx?.getImageData) return { getFramePixels: () => null, dispose: () => {} };

  let ready = false;
  let cachedFrame = -1;
  let cachedData = null;
  const img = new ImageCtor();
  let disposed = false;
  let loading = false;
  let retryAt = 0;
  const unavailable = () => {
    ready = loading = false;
    retryAt = Date.now() + 15000;
  };
  const decodeFailed = () => {
    if (disposed) return;
    onAtlasFailed?.();
    unavailable();
  };
  img.onload = () => {
    if (disposed) return;
    loading = false;
    ready =
      img.naturalWidth === LEAP_ATLAS_SPEC.columns * LEAP_ATLAS_SPEC.frameWidth &&
      img.naturalHeight === LEAP_ATLAS_SPEC.rows * LEAP_ATLAS_SPEC.frameHeight;
    if (!ready) decodeFailed();
  };
  img.onerror = decodeFailed;

  // Decode only when the leap scene is drawn. The procedural renderer stays
  // available while loading or when an offline bridge or image policy blocks it.
  async function request() {
    loading = true;
    try {
      const url = atlasUrl || await loadAtlas();
      if (disposed) return;
      if (url) img.src = url;
      else unavailable();
    } catch {
      unavailable();
    }
  }

  return {
    getFramePixels(fi) {
      if (!ready) {
        if (!disposed && !loading && Date.now() >= retryAt) void request();
        return null;
      }
      if (fi === cachedFrame && cachedData) return cachedData;
      const c = fi % LEAP_ATLAS_SPEC.columns;
      const r = Math.floor(fi / LEAP_ATLAS_SPEC.columns);
      const { frameWidth: fw, frameHeight: fh } = LEAP_ATLAS_SPEC;
      try {
        tctx.drawImage(img, c * fw, r * fh, fw, fh, 0, 0, fw, fh);
        cachedData = tctx.getImageData(0, 0, fw, fh).data;
      } catch {
        unavailable();
        return null;
      }
      cachedFrame = fi;
      return cachedData;
    },
    dispose() {
      disposed = true;
      img.onload = img.onerror = null;
      img.removeAttribute?.('src');
      ready = false;
      cachedData = null;
      cachedFrame = -1;
      tile.width = 0;
    },
  };
}

export function createOrbitalTerminalCanvasRenderer(canvas, opts = {}) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) return null;
  const makeCanvas = () => canvas.ownerDocument.createElement('canvas');
  const picture = makeCanvas(),
    previous = makeCanvas();
  const coarse = picture.getContext('2d'),
    snapshot = previous.getContext('2d');
  if (!coarse?.createImageData || !snapshot) return null;

  const atlasState = createLeapAtlasDecoder(canvas.ownerDocument, opts);

  let samples,
    persist,
    image,
    pixels,
    palette,
    table,
    paletteKey,
    last,
    handoff,
    disposed = false;

  function clearPersist() {
    if (persist) persist.fill(0);
  }
  function reset() {
    last = handoff = undefined;
    clearPersist();
    if (previous.width) previous.width = 0;
  }
  function dispose() {
    reset();
    disposed = true;
    atlasState.dispose();
    picture.width = 0;
    image = pixels = samples = persist = table = null;
  }

  function render({
    sceneIndex = 0,
    elapsed = 0,
    seed = 0,
    element = 'neon',
    pixelPolarity = 'ink',
    turboClassic = false,
    reduced = false,
    christmas = false,
    power = 'on',
    fault = 'none',
  }) {
    if (disposed) return;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height || power === 'off') {
      reset();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const dpr = Math.min(2, canvas.ownerDocument.defaultView?.devicePixelRatio || 1);
    const W = Math.round(width * dpr),
      H = Math.round(height * dpr);
    const pitch = width >= 480 && (height >= 180 || width > 500) ? 3 : 2;
    const cols = Math.max(1, Math.floor(width / pitch)),
      rows = Math.max(1, Math.floor(height / pitch));
    const tier = computeLayoutTier(width, height);
    const key = [element, pixelPolarity, turboClassic].join('/');
    if (key !== paletteKey) {
      reset();
      paletteKey = key;
      palette = resolveTerminalPalette(element, pixelPolarity, { turboClassic });
      table = phosphorTable(palette);
    }
    if (canvas.width !== W || canvas.height !== H) {
      reset();
      canvas.width = W;
      canvas.height = H;
    }
    if (!image || picture.width !== cols || picture.height !== rows) {
      picture.width = cols;
      picture.height = rows;
      samples = new Uint8Array(cols * rows);
      persist = new Uint8Array(cols * rows);
      image = coarse.createImageData(cols, rows);
      pixels = new Uint32Array(image.data.buffer);
    }
    const idx = ((sceneIndex % 7) + 7) % 7;
    if (reduced || fault !== 'none' || power !== 'on') reset();
    else {
      if (last !== undefined && last !== idx) {
        previous.width = W;
        previous.height = H;
        snapshot.drawImage(canvas, 0, 0);
        handoff = { start: elapsed, mode: selectHandoffMode(seed, idx) };
        clearPersist();
      }
      last = idx;
    }

    // 0.01ms Phosphor Afterglow Persistence for dynamic procedural cinematics & radar HUDs
    // (skip on baked Star-Sea Leap atlas or reduced-motion so crisp waves never smear)
    const usePersist = !reduced && idx !== 3 && fault === 'none' && power === 'on';
    if (usePersist) {
      const decay = idx === 2 ? 176 : 150; // Longer silky warp trails in Hyperspace scene
      for (let i = 0; i < samples.length; i++) {
        const prev = persist[i];
        if (!prev) {
          samples[i] = 0;
          continue;
        }
        const mag = ((prev & 127) * decay) >> 8;
        // Decaying golden/accent afterglow cools gently into primary phosphor once below 44
        samples[i] = mag > 8 ? mag | (mag > 44 ? prev & 128 : 0) : 0;
      }
    } else {
      samples.fill(0);
    }

    const labels = [];
    const model = computeOrbitalSceneModel(idx, reduced ? 0 : elapsed, seed);
    if (width >= 72 && height >= 48) drawTerminalPlot(samples, cols, rows, pitch, tier, model, labels, atlasState);
    else labels.push({ x: cols / 2, y: rows / 2, text: model.name, role: 'label', align: 'center' });

    if (usePersist) persist.set(samples);
    // Seasonal dots never enter the phosphor persistence buffer.
    if (christmas && power === 'on' && fault === 'none' && width >= 72 && height >= 48) {
      drawNoel(samples, cols, rows, pitch, tier, model.t, labels);
    }

    for (let y = 0, i = 0; y < rows; y++) {
      const row = (y & 3) << 10;
      for (let x = 0; x < cols; x++, i++) {
        pixels[i] = table[row | ((x & 3) << 8) | samples[i]];
      }
    }
    coarse.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(picture, 0, 0, W, H);
    if (pitch >= 3) {
      ctx.fillStyle = palette.gridLine;
      for (let x = 1; x < cols; x++) ctx.fillRect(Math.round((x * W) / cols), 0, 1, H);
      for (let y = 1; y < rows; y++) ctx.fillRect(0, Math.round((y * H) / rows), W, 1);
    }
    const size = tier === 'micro' ? 9 : tier === 'narrow' ? 10 : Math.min(13, Math.floor(height / 11));
    ctx.font = '600 ' + Math.round(size * dpr) + 'px Consolas, "Liberation Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.direction = 'ltr';
    const occupied = [];
    for (const { x, y, text, align, role } of labels) {
      const px = Math.round((x * W) / cols),
        py = Math.round((y * H) / rows);
      const length = ctx.measureText(text).width;
      const start = align === 'left' ? px : align === 'right' ? px - length : px - length / 2;
      if (start < 0 || start + length > W || py < (size * dpr) / 2 || py + (size * dpr) / 2 > H) continue;
      if (
        occupied.some(
          (b) => Math.abs(py - b.y) < size * dpr && start < b.end + dpr && start + length > b.start - dpr,
        )
      )
        continue;
      occupied.push({ start, end: start + length, y: py });
      ctx.fillStyle = palette[role];
      ctx.textAlign = align;
      ctx.fillText(text, px, py);
    }
    if (handoff) {
      const progress = (elapsed - handoff.start) / 850;
      if (progress >= 1 || progress < 0) {
        handoff = undefined;
        previous.width = 0;
      } else compositeHandoff(ctx, previous, handoff.mode, progress, seed);
    }
  }
  return { render, reset, dispose };
}
