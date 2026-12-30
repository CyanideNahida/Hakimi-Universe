import fs from 'node:fs';
import path from 'node:path';
import { crc32, inflateSync } from 'node:zlib';

function paeth(a, b, c) {
  const p = a + b - c;
  const x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c);
  return x <= y && x <= z ? a : y <= z ? b : c;
}

export function decodePngRgba(buffer) {
  const png = Buffer.from(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (png.toString('hex', 0, 8) !== '89504e470d0a1a0a') throw Error('Invalid PNG signature');
  const chunks = [];
  let width, height, channels, ended = false;
  for (let pos = 8; pos + 12 <= png.length;) {
    const size = png.readUInt32BE(pos);
    const type = png.toString('latin1', pos + 4, pos + 8);
    const end = pos + 8 + size;
    if (end + 4 > png.length || crc32(png.subarray(pos + 4, end)) !== png.readUInt32BE(end)) {
      throw Error('Corrupt PNG chunk ' + type);
    }
    const data = png.subarray(pos + 8, end);
    if (type === 'IHDR') {
      if (pos !== 8 || size !== 13 || data[8] !== 8 || ![2, 6].includes(data[9]) ||
          data[10] || data[11] || data[12]) throw Error('Expected non-interlaced 8-bit RGB or RGBA PNG');
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      channels = data[9] === 2 ? 3 : 4;
    } else if (type === 'IDAT') chunks.push(data);
    else if (type === 'IEND') {
      ended = size === 0;
      break;
    }
    pos = end + 4;
  }
  if (!ended || !chunks.length || !width || !height || width * height > 64 * 1024 ** 2) {
    throw Error('Incomplete or oversized PNG');
  }
  const stride = width * channels;
  const length = (stride + 1) * height;
  const raw = inflateSync(Buffer.concat(chunks), { maxOutputLength: length });
  if (raw.length !== length) throw Error('Truncated PNG scanlines');
  const rgba = Buffer.alloc(width * height * 4, 255);
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    const filter = raw[row];
    if (filter > 4) throw Error('Invalid PNG filter');
    for (let x = 0; x < stride; x++) {
      const i = row + 1 + x;
      const a = x >= channels ? raw[i - channels] : 0;
      const b = y ? raw[i - stride - 1] : 0;
      const c = y && x >= channels ? raw[i - stride - 1 - channels] : 0;
      raw[i] += filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b :
        filter === 3 ? (a + b) >> 1 : paeth(a, b, c);
      rgba[(y * width + Math.floor(x / channels)) * 4 + x % channels] = raw[i];
    }
  }
  return { rgba, width, height };
}

export function computeDHash(rgba, width, height) {
  if (![width, height].every(n => Number.isInteger(n) && n > 0) || rgba.length !== width * height * 4) {
    throw Error('Invalid RGBA dimensions');
  }
  // Average each cell, repeating pixels for images smaller than the grid.
  let bits = 0n;
  for (let y = 0; y < 8; y++) {
    const top = Math.floor(y * height / 8);
    const bottom = Math.max(top + 1, Math.floor((y + 1) * height / 8));
    let previous;
    for (let x = 0; x < 9; x++) {
      const left = Math.floor(x * width / 9);
      const right = Math.max(left + 1, Math.floor((x + 1) * width / 9));
      let sum = 0;
      for (let j = top; j < bottom; j++) {
        for (let k = left; k < right; k++) {
          const i = 4 * (j * width + k);
          sum += 2126 * rgba[i] + 7152 * rgba[i + 1] + 722 * rgba[i + 2];
        }
      }
      const mean = sum / ((bottom - top) * (right - left) * 10000);
      if (x) bits = (bits << 1n) | BigInt(previous > mean);
      previous = mean;
    }
  }
  return bits.toString(16).padStart(16, '0');
}

function validateHash(hash) {
  if (typeof hash !== 'string' || !/^[0-9a-f]{16}$/i.test(hash)) throw Error('Invalid 64-bit hash');
}

export function hammingDistance(hashA, hashB) {
  validateHash(hashA);
  validateHash(hashB);
  let diff = BigInt('0x' + hashA) ^ BigInt('0x' + hashB);
  let count = 0;
  while (diff) {
    diff &= diff - 1n;
    count++;
  }
  return count;
}

function validateThreshold(n) {
  if (!Number.isInteger(n) || n < 0 || n > 64) throw Error('Threshold must be an integer from 0 to 64');
}

export function compareHashSets(baseline, current, maxDistance = 8) {
  validateThreshold(maxDistance);
  const names = new Set();
  for (const set of [baseline, current]) {
    if (!set || typeof set !== 'object' || Array.isArray(set)) throw Error('Expected a hash map');
    for (const [name, hash] of Object.entries(set)) {
      validateHash(hash);
      names.add(name);
    }
  }
  const entries = [...names].sort().map(name => {
    const a = Object.hasOwn(baseline, name) ? baseline[name] : null;
    const b = Object.hasOwn(current, name) ? current[name] : null;
    const distance = a && b ? hammingDistance(a, b) : null;
    return { name, baseline: a, current: b, distance, pass: distance !== null && distance <= maxDistance };
  });
  return { ok: entries.length > 0 && entries.every(e => e.pass), maxDistance, entries };
}

function hashPng(buffer) {
  const { rgba, width, height } = decodePngRgba(buffer);
  return computeDHash(rgba, width, height);
}

async function debuggerUrl() {
  const home = process.env.USERPROFILE || process.env.HOME;
  const config = process.platform === 'win32' ? process.env.APPDATA :
    process.platform === 'darwin' ? path.join(home, 'Library', 'Application Support') :
      process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  const file = [
    process.env.ANTIGRAVITY_DEVTOOLS_PORT_FILE,
    path.join(config, 'Antigravity', 'DevToolsActivePort'),
    path.join(home, '.gemini', 'antigravity', 'DevToolsActivePort'),
  ].find(f => f && fs.existsSync(f));
  if (!file) throw Error('Antigravity DevToolsActivePort not found');
  const port = Number(fs.readFileSync(file, 'utf8').split('\n')[0]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid DevTools port');
  const host = '127.0.0.1:' + port;
  const res = await fetch('http://' + host + '/json/list', { redirect: 'error', signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw Error('DevTools HTTP ' + res.status);
  const page = (await res.json()).find(t => t.type === 'page' && /^https?:\/\/(localhost|127\.0\.0\.1)[:/]/i.test(t.url));
  if (!page) throw Error('No local Antigravity page');
  const url = new URL(page.webSocketDebuggerUrl);
  if (url.protocol !== 'ws:' || url.host !== host) throw Error('Unexpected debugger endpoint');
  return url.href;
}

// CDP requests are sequential. Ignore events and late replies from timed-out calls.
function exchange(ws, request) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(Error('CDP timeout')), 10000);
    function finish(error, result) {
      clearTimeout(timer);
      ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
      if (error) reject(error);
      else resolve(result);
    }
    ws.onerror = ws.onclose = () => finish(Error('CDP connection lost'));
    if (!request) {
      ws.onopen = () => finish();
      return;
    }
    ws.onmessage = event => {
      const msg = JSON.parse(event.data);
      if (msg.id === request.id) finish(msg.error && Error(msg.error.message), msg.result);
    };
    ws.send(JSON.stringify(request));
  });
}

async function liveHashes() {
  const ws = new WebSocket(await debuggerUrl());
  let id = 0;
  const call = (method, params) => exchange(ws, { id: ++id, method, params });
  async function evaluate(fn, arg = null) {
    const expression = '(' + fn.toString() + ')(' + JSON.stringify(arg) + ')';
    const reply = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception?.description || 'Scene evaluation failed');
    return reply.result.value;
  }
  try {
    await exchange(ws);
    const saved = await evaluate(() => {
      if (document.hidden) throw Error('Restore the Antigravity window before live capture');
      if (!window.__AGY_ORBITAL__ || !window.getSelection().isCollapsed) {
        throw Error('Activate Orbit and clear any text selection first');
      }
      const view = document.getElementById('agy-orbital-settings-view');
      return {
        open: view?.dataset.open === '1',
        tab: view?.dataset.huActiveTab || 'skin',
        scroll: view?.querySelector('.orb-sv-scroll')?.scrollTop || 0,
      };
    });
    const hashes = {};
    try {
      for (const [tab, name] of [['skin', 'settings-orbit.png'], ['features', 'settings-boost.png']]) {
        await evaluate(async tab => {
          let view = document.getElementById('agy-orbital-settings-view');
          if (!view || view.dataset.open !== '1') {
            const opened = await Promise.resolve(window.__AGY_ORBITAL__.openSettings());
            if (!opened) throw Error('Failed to open lazy settings chunk');
            view = document.getElementById('agy-orbital-settings-view');
          }
          if (!view) throw Error('Settings view missing after lazy load');
          view.querySelector('[data-hu-tab="' + tab + '"]')?.click();
        }, tab);
        await new Promise(resolve => setTimeout(resolve, 500));
        const clip = await evaluate(tab => {
          const view = document.getElementById('agy-orbital-settings-view');
          if (!view) throw Error('Settings scene unavailable');
          const { x, y, width, height } = view.getBoundingClientRect();
          if (!width || !height || view.dataset.hidden === '1' || view.dataset.huActiveTab !== tab) {
            throw Error('Settings scene unavailable');
          }
          return { x: x + scrollX, y: y + scrollY, width, height, scale: 1 };
        }, tab);
        const shot = await call('Page.captureScreenshot', { format: 'png', clip });
        hashes[name] = hashPng(Buffer.from(shot.data, 'base64'));
      }
    } finally {
      await evaluate(saved => {
        const view = document.getElementById('agy-orbital-settings-view');
        try {
          if (view && saved.tab) view.querySelector('[data-hu-tab="' + saved.tab + '"]')?.click();
          const scroller = view?.querySelector('.orb-sv-scroll');
          if (scroller) scroller.scrollTop = saved.scroll || 0;
        } finally {
          if (!saved.open) window.__AGY_ORBITAL__?.closeSettings?.();
        }
      }, saved);
    }
    return hashes;
  } finally {
    ws.close();
  }
}

async function main(args) {
  let dir, baseline, live = false, record = false, threshold = 8;
  while (args.length) {
    const flag = args.shift();
    if (flag === '--live') live = true;
    else if (flag === '--record') record = true;
    else if (flag === '--check-dir') dir = args.shift();
    else if (flag === '--baseline') baseline = args.shift();
    else if (flag === '--threshold') threshold = Number(args.shift());
    else throw Error('Unknown option ' + flag);
  }
  if (!baseline || Boolean(dir) === live || /\.png$/i.test(baseline)) {
    throw Error('Use (--check-dir DIR | --live) --baseline FILE.json [--record] [--threshold 0..64]');
  }
  validateThreshold(threshold);
  const expected = record ? null : JSON.parse(fs.readFileSync(baseline, 'utf8'));
  const hashes = live ? await liveHashes() : Object.fromEntries(fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile() && /\.png$/i.test(entry.name))
    .map(({ name }) => [name, hashPng(fs.readFileSync(path.join(dir, name)))]));
  if (!Object.keys(hashes).length) throw Error('No PNGs found');
  if (record) {
    fs.writeFileSync(baseline, JSON.stringify(hashes, null, 2) + '\n');
    console.log('Recorded', Object.keys(hashes).length, 'hashes');
  } else {
    const report = compareHashSets(expected, hashes, threshold);
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try {
    await main(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
