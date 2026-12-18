#!/usr/bin/env node
// Hakimi Universe — Unified Zero-ASAR CDP + Local Microservice Daemon (v1.0.0)
// Pure Node ESM (0 external npm dependencies).
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { getConversationStats } from './telemetry.mjs';
import { handleLocalOpenPayload } from './local-open.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..', '..');
const PLUGIN_ID = 'hakimi-universe';
const LOG_PREFIX = '[hakimi-universe-daemon]';
const COLD_POLL_INTERVAL_MS = 350;
const COLD_BURST_WINDOW_MS = 15000;
const POLL_INTERVAL_MS = 2500;
const STEADY_POLL_INTERVAL_MS = 12000;
const STATE_BINDING_NAME = '__agyOrbitalPersistState';

export const VALID_SETTINGS_KEYS = [
  // Skin: Hakimi Orbit
  'enabled',
  'element',
  'pixelPolarity',
  'showHero',
  'guestNetwork',
  'showStatusBar',
  'motion',
  'resumeLastSession',
  'accessMode',
  'fullAccessTint',
  'heroStageMode',
  'terminalRenderer',
  'crtScanlines',
  'crtEnhanced',
  'liquidGlass',
  'bootIntro',
  'bootIntroStyle',
  'pixelSky',
  'pixelSkyMode',
  'weatherConsent',
  // Independent feature settings
  'featModelPicker',
  'featCodexQuote',
  'featMediaModalFix',
  'featFileCtx',
  'featStatsBar',
  'featChronicle',
  'chronicleConsent',
  'statsCapMode',
];

export function resolveStateFilePath(overridePath = null) {
  if (overridePath) return path.resolve(overridePath);
  if (process.env.HAKIMI_UNIVERSE_STATE_FILE) {
    return path.resolve(process.env.HAKIMI_UNIVERSE_STATE_FILE);
  }
  return path.join(os.homedir(), '.gemini', 'antigravity', 'hakimi-universe', 'state.json');
}

function resolveLegacyOrbitStatePath() {
  return path.join(os.homedir(), '.gemini', 'antigravity', 'orbital-terminal', 'state.json');
}

function sanitizeLastSession(raw) {
  if (raw === null) return null;
  if (!raw || typeof raw !== 'object') return undefined;
  const p = typeof raw.path === 'string' ? raw.path.trim() : '';
  if (!/^\/c\/[A-Za-z0-9_-]{4,}/i.test(p)) return undefined;
  const title = typeof raw.title === 'string' ? raw.title.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
  const ts = Number(raw.updatedAt);
  return {
    path: p.slice(0, 260),
    title,
    updatedAt: Number.isFinite(ts) && ts > 0 ? ts : Date.now(),
  };
}

const VALID_EFFORT_VALUE_RX = /^(Off|None|Minimal|Low|Medium|High|X-?High|Ex\s*High|Extra\s*High|Max|Ultra)$/i;

export function assertWebSocketSupport(wsCtor = globalThis.WebSocket, nodeVersion = process.versions.node) {
  if (typeof wsCtor !== 'function') {
    throw new Error(
      `Global WebSocket is unavailable in Node.js ${nodeVersion || 'unknown'}. ` +
      'Hakimi Universe requires Node.js >=22.4.0 (stable native WebSocket) or Node 20 launched with --experimental-websocket.',
    );
  }
  return wsCtor;
}

export function sanitizeModelEffortMemory(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= 64) break;
    const key = String(k || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 120);
    const val = String(v || '').replace(/\s+/g, ' ').trim();
    if (key && VALID_EFFORT_VALUE_RX.test(val)) {
      out[key] = val;
      count += 1;
    }
  }
  return out;
}

function sanitizeMemoryTimestamps(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= 64) break;
    const key = String(k || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 120);
    const ts = Number(v);
    if (key && Number.isFinite(ts) && ts > 0) {
      out[key] = ts;
      count += 1;
    }
  }
  return out;
}

export function sanitizeDiskSettings(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  let hasAny = false;
  for (const key of VALID_SETTINGS_KEYS) {
    if (Object.prototype.hasOwnProperty.call(raw, key) && raw[key] !== undefined) {
      let value = raw[key];
      if (key === 'element' && !elements.includes(value)) value = 'neon';
      if (key === 'pixelPolarity' && value !== 'blueprint') value = 'ink';
      if (key === 'fullAccessTint' && value !== 'classic') value = 'border';
      if (key === 'terminalRenderer' && value !== 'ascii') value = 'canvas';
      if (key === 'heroStageMode' && !['persona', 'terminal'].includes(value)) value = 'auto';
      if (key === 'weatherConsent' || key === 'chronicleConsent') value = value === true;
      out[key] = value;
      hasAny = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(raw, 'lastSession')) {
    const ls = sanitizeLastSession(raw.lastSession);
    if (ls !== undefined) {
      out.lastSession = ls;
      hasAny = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(raw, 'modelEffortMemory')) {
    const mem = sanitizeModelEffortMemory(raw.modelEffortMemory);
    if (mem !== undefined) {
      out.modelEffortMemory = mem;
      hasAny = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(raw, '_memoryTimestamps')) {
    const memTs = sanitizeMemoryTimestamps(raw._memoryTimestamps);
    if (memTs !== undefined && Object.keys(memTs).length > 0) {
      out._memoryTimestamps = memTs;
    }
  }
  if (!hasAny) return null;
  out.statsCapMode = out.statsCapMode === 'physical' ? 'physical' : 'compact';
  const ts = Number(raw._updatedAt);
  out._updatedAt = Number.isFinite(ts) && ts > 0 ? ts : Date.now();
  return out;
}

const savedStateMetaByPath = new Map();

export function resetSavedStateMetaCache() {
  savedStateMetaByPath.clear();
}

function readRawDiskJson(filePath, io = fs) {
  try {
    if (io.existsSync(filePath)) {
      const parsed = JSON.parse(io.readFileSync(filePath, 'utf8'));
      return parsed && typeof parsed === 'object' ? parsed : null;
    }
  } catch {}
  return null;
}

function buildStateCoreJson(obj) {
  const core = {};
  for (const key of VALID_SETTINGS_KEYS) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) core[key] = obj[key];
  }
  if (Object.prototype.hasOwnProperty.call(obj, 'lastSession')) {
    core.lastSession = obj.lastSession;
  }
  if (Object.prototype.hasOwnProperty.call(obj, 'modelEffortMemory')) {
    core.modelEffortMemory = obj.modelEffortMemory;
  }
  return JSON.stringify(core);
}

function writeDiskStateAtomic(filePath, payload, io = fs) {
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}`;
  try {
    io.mkdirSync(path.dirname(filePath), { recursive: true });
    io.writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    io.renameSync(tmpPath, filePath);
    return { ok: true };
  } catch (err) {
    try {
      if (io.existsSync(tmpPath)) io.unlinkSync(tmpPath);
    } catch {}
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

export function saveDiskStateDetailed(raw, overridePath = null, io = fs) {
  const sanitized = sanitizeDiskSettings(raw);
  if (!sanitized) return { ok: false, status: 'invalid' };
  const filePath = resolveStateFilePath(overridePath);

  const existingRaw = readRawDiskJson(filePath, io);
  const existingSanitized = existingRaw ? sanitizeDiskSettings(existingRaw) : null;
  if (!Object.hasOwn(raw, 'statsCapMode') && existingSanitized) {
    sanitized.statsCapMode = existingSanitized.statsCapMode;
  }
  const existingUpdatedAt = existingSanitized && Number.isFinite(existingSanitized._updatedAt)
    ? existingSanitized._updatedAt
    : 0;
  const prevMeta = savedStateMetaByPath.get(filePath);
  const baselineUpdatedAt = Math.max(prevMeta ? prevMeta.updatedAt : 0, existingUpdatedAt);

  if (baselineUpdatedAt > 0 && sanitized._updatedAt < baselineUpdatedAt) {
    return { ok: false, status: 'stale', state: existingSanitized || undefined };
  }

  // Preserve existing disk modelEffortMemory & per-key timestamps when callers save skin/feature settings without them
  if (!Object.prototype.hasOwnProperty.call(sanitized, 'modelEffortMemory') && existingSanitized) {
    if (existingSanitized.modelEffortMemory && Object.keys(existingSanitized.modelEffortMemory).length > 0) {
      sanitized.modelEffortMemory = existingSanitized.modelEffortMemory;
    }
  }
  if (!Object.prototype.hasOwnProperty.call(sanitized, '_memoryTimestamps') && existingSanitized && existingSanitized._memoryTimestamps) {
    sanitized._memoryTimestamps = existingSanitized._memoryTimestamps;
  }
  // Preserve lastSession if omitted (explicit lastSession: null clears it!)
  if (!Object.prototype.hasOwnProperty.call(sanitized, 'lastSession') && existingSanitized && Object.prototype.hasOwnProperty.call(existingSanitized, 'lastSession')) {
    sanitized.lastSession = existingSanitized.lastSession;
  }

  const coreJson = buildStateCoreJson(sanitized);
  const existingCoreJson = existingSanitized ? buildStateCoreJson(existingSanitized) : null;
  if (
    existingCoreJson !== null &&
    coreJson === existingCoreJson &&
    io.existsSync(filePath)
  ) {
    savedStateMetaByPath.set(filePath, { coreJson, updatedAt: Math.max(baselineUpdatedAt, sanitized._updatedAt) });
    return { ok: true, status: 'unchanged', state: sanitized };
  }

  const written = writeDiskStateAtomic(filePath, sanitized, io);
  if (!written.ok) {
    return { ok: false, status: 'io_error', error: written.error, state: existingSanitized || undefined };
  }
  savedStateMetaByPath.set(filePath, { coreJson, updatedAt: sanitized._updatedAt });
  return { ok: true, status: 'saved', state: sanitized };
}

export function saveDiskState(raw, overridePath = null) {
  return saveDiskStateDetailed(raw, overridePath).status === 'saved';
}

export function saveModelEffortMemoryToDiskDetailed(memoryObj, overridePath = null, opts = {}) {
  const cleanMem = sanitizeModelEffortMemory(memoryObj);
  if (!cleanMem || Object.keys(cleanMem).length === 0) {
    return { ok: false, status: 'invalid', memory: {} };
  }
  const io = opts.io || fs;
  const filePath = resolveStateFilePath(overridePath);
  const existingRaw = readRawDiskJson(filePath, io);
  const existing = (existingRaw && sanitizeDiskSettings(existingRaw)) || {};
  const existingMem = { ...(existing.modelEffortMemory || {}) };
  const existingTs = { ...(existing._memoryTimestamps || {}) };

  const incomingTs = Number.isFinite(Number(opts.updatedAt)) && Number(opts.updatedAt) > 0
    ? Number(opts.updatedAt)
    : Date.now();

  const mergedMem = { ...existingMem };
  const mergedTs = { ...existingTs };
  let appliedAny = false;
  let skippedStale = false;
  for (const [k, v] of Object.entries(cleanMem)) {
    const prevKeyTs = Number(existingTs[k]) || 0;
    if (prevKeyTs > 0 && incomingTs < prevKeyTs) {
      skippedStale = true;
      continue;
    }
    if (mergedMem[k] !== v) {
      mergedMem[k] = v;
      appliedAny = true;
    }
    if (incomingTs >= prevKeyTs) {
      mergedTs[k] = incomingTs;
    }
  }

  if (!appliedAny && io.existsSync(filePath)) {
    return {
      ok: !skippedStale,
      status: skippedStale ? 'stale' : 'unchanged',
      memory: mergedMem,
    };
  }

  // Keep existing skin/feature _updatedAt untouched so model memory writes never reject valid skin updates!
  const preservedSkinTs = Number.isFinite(existing._updatedAt) && existing._updatedAt > 0
    ? existing._updatedAt
    : incomingTs;
  const merged = {
    ...existing,
    modelEffortMemory: mergedMem,
    _memoryTimestamps: mergedTs,
    _updatedAt: preservedSkinTs,
  };
  const written = writeDiskStateAtomic(filePath, merged, io);
  if (!written.ok) {
    return { ok: false, status: 'io_error', error: written.error, memory: existingMem };
  }
  const coreJson = buildStateCoreJson(merged);
  savedStateMetaByPath.set(filePath, { coreJson, updatedAt: preservedSkinTs });
  return { ok: true, status: 'saved', memory: mergedMem };
}

export function saveModelEffortMemoryToDisk(memoryObj, overridePath = null) {
  const res = saveModelEffortMemoryToDiskDetailed(memoryObj, overridePath);
  return res.ok ? res.memory : null;
}

export function handleBindingPersistPayload(payload, overridePath = null, io = fs) {
  if (!payload || typeof payload !== 'object') return { ok: false, status: 'invalid' };
  const hasSkinOrSessionKey =
    Object.prototype.hasOwnProperty.call(payload, 'lastSession') ||
    VALID_SETTINGS_KEYS.some((k) => Object.prototype.hasOwnProperty.call(payload, k));
  if (!hasSkinOrSessionKey && Object.prototype.hasOwnProperty.call(payload, 'modelEffortMemory')) {
    return saveModelEffortMemoryToDiskDetailed(payload.modelEffortMemory, overridePath, {
      updatedAt: payload._updatedAt,
      io,
    });
  }
  return saveDiskStateDetailed(payload, overridePath, io);
}

export function loadDiskState(overridePath = null, legacyOrbitOverride = null) {
  const filePath = resolveStateFilePath(overridePath);
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const sanitized = sanitizeDiskSettings(parsed);
      if (sanitized) return sanitized;
    }
  } catch {}

  const legacyPath = legacyOrbitOverride || (!overridePath && !process.env.HAKIMI_UNIVERSE_STATE_FILE ? resolveLegacyOrbitStatePath() : null);
  if (legacyPath) {
    try {
      if (fs.existsSync(legacyPath)) {
        const parsed = JSON.parse(fs.readFileSync(legacyPath, 'utf8'));
        const sanitized = sanitizeDiskSettings({
          ...parsed,
          featModelPicker: true,
          featCodexQuote: true,
          featMediaModalFix: true,
          featFileCtx: true,
          featStatsBar: true,
          featChronicle: true,
          _updatedAt: Number(parsed?._updatedAt) || Date.now(),
        });
        if (sanitized) {
          saveDiskState(sanitized, overridePath);
          return sanitized;
        }
      }
    } catch {}
  }
  return null;
}

function readJsonBody(req, maxBytes = 65536) {
  return new Promise((resolve) => {
    const chunks = [];
    let len = 0;
    req.on('data', (chunk) => {
      len += chunk.length;
      if (len <= maxBytes) chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function isValidApiToken(reqToken, expectedToken) {
  if (typeof reqToken !== 'string' || typeof expectedToken !== 'string') return false;
  const a = Buffer.from(reqToken, 'utf8');
  const b = Buffer.from(expectedToken, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const badges = ['first_ignition', 'element_collector', 'minimalist', 'big_bang', 'lost_civilization', 'fourth_wall'];
const elements = ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon'];
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
const day = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s) ? s : '';
const shortLabel = s => typeof s === 'string' && !/[/\\:@<>{}\x00-\x1f]/.test(s)
  ? Array.from(s.replace(/[^\p{L}\p{N} ._-]/gu, '').trim()).slice(0, 32).join('') : '';

export function sanitizeChronicleState(raw = {}) {
  const r = raw || {};
  const projects = {};
  const achievements = {};
  for (const [id, p] of Object.entries(r.projects || {})) {
    if (!/^ws_[0-9a-f]{8}$/.test(id) || !p || typeof p !== 'object') continue;
    projects[id] = {
      alias: shortLabel(p.alias), labelHint: shortLabel(p.labelHint),
      firstDate: day(p.firstDate), lastDate: day(p.lastDate),
      activeDays: count(p.activeDays), revivedCount: count(p.revivedCount),
    };
    if (Object.keys(projects).length === 64) break;
  }
  for (const id of badges) {
    const at = r.achievements?.[id]?.unlockedAt;
    if (count(at) && at <= 8640000000000000) achievements[id] = { unlockedAt: at };
    else if (typeof at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(at) && Number.isFinite(Date.parse(at))) {
      achievements[id] = { unlockedAt: at };
    }
  }
  return {
    version: 1, paused: r.paused === true, firstSeenDate: day(r.firstSeenDate),
    activeDates: [...new Set(Array.isArray(r.activeDates) ? r.activeDates.filter(day) : [])].sort().slice(-400),
    projects, elementsSeen: elements.filter(el => Array.isArray(r.elementsSeen) && r.elementsSeen.includes(el)),
    compactionsSeen: count(r.compactionsSeen), interactionsCount: count(r.interactionsCount), achievements,
  };
}

function chroniclePath(file) {
  const target = file || path.join(path.dirname(resolveStateFilePath()), 'chronicle.json');
  if (path.basename(target) !== 'chronicle.json') throw new Error('Invalid chronicle path');
  return target;
}

export function loadChronicleState(file, io = fs) {
  try {
    const state = sanitizeChronicleState(JSON.parse(io.readFileSync(chroniclePath(file), 'utf8')));
    return { ok: true, state };
  } catch (err) {
    if (err.code === 'ENOENT') return { ok: true, state: sanitizeChronicleState() };
    return { ok: false, status: 'io_error' };
  }
}

export function saveChronicleState(raw, file, io = fs) {
  const state = sanitizeChronicleState(raw);
  if (!writeDiskStateAtomic(chroniclePath(file), state, io).ok) return { ok: false, status: 'io_error' };
  return { ok: true, status: 'saved', state };
}

export function clearChronicleState(file, io = fs) {
  return saveChronicleState({}, file, io);
}

let cachedFirstRunDate;

export function detectAntigravityFirstRunDate(options = {}) {
  const useCache = arguments.length === 0;
  if (useCache && cachedFirstRunDate !== undefined) return cachedFirstRunDate;
  const {
    io = fs, homeDir = os.homedir(), platform = process.platform,
    appData = process.env.APPDATA, xdgConfigHome = process.env.XDG_CONFIG_HOME,
    nowMs = Date.now(),
  } = options;
  const root = path.join(homeDir, '.gemini', 'antigravity');
  const brain = path.join(root, 'brain');
  const config = platform === 'win32' ? appData || path.join(homeDir, 'AppData', 'Roaming')
    : platform === 'darwin' ? path.join(homeDir, 'Library', 'Application Support')
    : xdgConfigHome || path.join(homeDir, '.config');
  const profile = path.join(config, 'Antigravity');
  const candidates = options.candidates ?? [
    root, brain, profile, path.join(profile, 'Local State'), path.join(profile, 'Preferences'),
  ];
  const valid = ms => Number.isFinite(ms) && ms >= Date.UTC(2024, 0, 1) && ms <= nowMs + 86400000;
  let earliest = Infinity;
  function inspect(file, directoryOnly = false) {
    try {
      const stat = io.statSync(file);
      if (directoryOnly && !stat.isDirectory()) return;
      const ms = valid(stat.birthtimeMs) ? stat.birthtimeMs : stat.mtimeMs;
      if (valid(ms)) earliest = Math.min(earliest, ms);
      return stat;
    } catch { /* Missing or inaccessible metadata. */ }
  }
  for (const file of candidates) {
    const stat = inspect(file);
    if (file !== brain || !stat || stat.isDirectory?.() === false) continue;
    try {
      for (const name of io.readdirSync(brain).slice(0, 500)) {
        inspect(path.join(brain, name), true);
      }
    } catch { /* Directory listing is optional. */ }
  }
  const d = new Date(earliest);
  const result = earliest === Infinity ? '' : [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');
  if (useCache) cachedFirstRunDate = result;
  return result;
}

let cachedActivityMeta = { ts: 0, meta: null };

export function detectAntigravityActivityMeta(options = {}) {
  const useCache = arguments.length === 0;
  const nowMs = options.nowMs ?? Date.now();
  if (useCache && nowMs - cachedActivityMeta.ts < 60000 && cachedActivityMeta.meta) {
    return cachedActivityMeta.meta;
  }
  const { io = fs, homeDir = os.homedir(), brainDir } = options;
  const brain = brainDir || path.join(homeDir, '.gemini', 'antigravity', 'brain');
  const valid = ms => Number.isFinite(ms) && ms >= Date.UTC(2024, 0, 1) && ms <= nowMs + 86400000;
  const fmtDay = ms => {
    const d = new Date(ms);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  };
  const curMonth = fmtDay(nowMs).slice(0, 7);
  const dates = new Set();
  const hourCounts = new Array(24).fill(0);
  let totalConvs = 0;
  let monthConvs = 0;
  let monthLateNight = 0;
  try {
    for (const name of io.readdirSync(brain).slice(0, 500)) {
      const dir = path.join(brain, name);
      let st;
      try {
        st = io.statSync(dir);
        if (!st.isDirectory()) continue;
      } catch { continue; }
      totalConvs += 1;
      const stampList = [];
      if (valid(st.birthtimeMs)) stampList.push(st.birthtimeMs);
      if (valid(st.mtimeMs)) stampList.push(st.mtimeMs);
      let latestMs = valid(st.mtimeMs) ? st.mtimeMs : (valid(st.birthtimeMs) ? st.birthtimeMs : 0);
      try {
        const tp = path.join(dir, '.system_generated', 'logs', 'transcript.jsonl');
        const ts = io.statSync(tp);
        if (valid(ts.birthtimeMs)) stampList.push(ts.birthtimeMs);
        if (valid(ts.mtimeMs)) {
          stampList.push(ts.mtimeMs);
          if (ts.mtimeMs > latestMs) latestMs = ts.mtimeMs;
        }
      } catch { /* Transcript log is optional. */ }
      let inMonth = false;
      for (const ms of stampList) {
        const dk = fmtDay(ms);
        dates.add(dk);
        if (dk.startsWith(curMonth)) inMonth = true;
      }
      if (inMonth) monthConvs += 1;
      if (latestMs) {
        const h = new Date(latestMs).getHours();
        hourCounts[h] += 1;
        if (inMonth && (h >= 23 || h < 5)) monthLateNight += 1;
      }
    }
  } catch { /* Missing or inaccessible brain directory. */ }
  let peakWindow = '';
  let bestSum = 0;
  let bestStart = 0;
  for (let s = 0; s < 24; s += 1) {
    const sum = hourCounts[s] + hourCounts[(s + 1) % 24] + hourCounts[(s + 2) % 24] + hourCounts[(s + 3) % 24];
    if (sum > bestSum) {
      bestSum = sum;
      bestStart = s;
    }
  }
  if (bestSum > 0) {
    const pad = h => String(h).padStart(2, '0') + ':00';
    const endH = (bestStart + 4) % 24;
    peakWindow = `${pad(bestStart)}–${endH === 0 ? '24:00' : pad(endH)}`;
  }
  const meta = {
    activeDates: [...dates].sort().slice(-400),
    totalConvs,
    monthConvs,
    peakWindow,
    monthLateNight,
  };
  if (useCache) cachedActivityMeta = { ts: nowMs, meta };
  return meta;
}

export function detectAntigravityActiveDates(options = {}) {
  return detectAntigravityActivityMeta(options).activeDates;
}

export function startUnifiedBridgeServer(options = {}) {
  const instanceNonce = options.nonce || crypto.randomBytes(12).toString('hex');
  const statePathOverride = options.stateFile || null;
  const brainDirOverride = options.brainDir || null;
  return new Promise((resolve) => {
    const token = crypto.randomBytes(16).toString('hex');
    const server = http.createServer(async (req, res) => {
      const origin = String(req.headers.origin || '');
      const trusted = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin);
      res.setHeader('Vary', 'Origin');
      if (req.headers.origin !== undefined && !trusted) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ ok: false, error: 'forbidden_origin' }));
      }
      if (trusted) res.setHeader('Access-Control-Allow-Origin', origin);
      const u = new URL(req.url || '/', 'http://127.0.0.1');
      if (u.pathname === '/api/chronicle') {
        const send = (status, result) => {
          res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' });
          res.end(JSON.stringify(result));
        };
        if (!trusted) return send(403, { ok: false });
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, If-Match');
          return send(204, {});
        }
        if (!isValidApiToken(req.headers.authorization, 'Bearer ' + token)) return send(403, { ok: false });
        if (!['GET', 'POST', 'DELETE'].includes(req.method)) return send(405, { ok: false });
        const hostFirstRunDate = day(options.hostFirstRunDate ?? detectAntigravityFirstRunDate());
        const scannedMeta = detectAntigravityActivityMeta(brainDirOverride ? { brainDir: brainDirOverride } : undefined);
        const rawHostActiveDates = Array.isArray(options.hostActiveDates)
          ? options.hostActiveDates
          : scannedMeta.activeDates;
        const hostActiveDates = [...new Set(rawHostActiveDates.filter(day))].sort().slice(-400);
        const hostActivity = options.hostActivity && typeof options.hostActivity === 'object'
          ? options.hostActivity
          : {
              totalConvs: scannedMeta.totalConvs,
              monthConvs: scannedMeta.monthConvs,
              peakWindow: scannedMeta.peakWindow,
              monthLateNight: scannedMeta.monthLateNight,
            };
        const respond = (status, data) => send(status, { ...data, hostFirstRunDate, hostActiveDates, hostActivity });
        const file = path.join(path.dirname(resolveStateFilePath(statePathOverride)), 'chronicle.json');
        const body = req.method === 'POST' ? await readJsonBody(req) : null;
        // Read after the await so a different window's pause or reset wins.
        let result = req.method === 'DELETE' ? clearChronicleState(file) : loadChronicleState(file);
        const revision = state => crypto.createHash('sha256').update(JSON.stringify(state)).digest('hex');
        if (result.ok && req.method === 'POST') {
          if (!body || typeof body !== 'object' || typeof body.paused !== 'boolean') return respond(400, { ok: false });
          if (result.state.paused) {
            if (body.paused === false && Object.keys(body).length === 1) {
              result = saveChronicleState({ ...result.state, paused: false }, file);
            } else result.status = 'paused';
          } else if (req.headers['if-match'] && req.headers['if-match'] !== revision(result.state)) {
            return respond(409, { ...result, ok: false, revision: revision(result.state) });
          } else {
            result = saveChronicleState({ ...result.state, ...body }, file);
          }
        }
        if (result.ok) result.revision = revision(result.state);
        return respond(result.ok ? 200 : 500, result);
      }

      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Orbital-Token, X-Universe-Token');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (req.method === 'GET' && (u.pathname === '/health' || u.pathname === '/healthz')) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        const health = { ok: true, plugin: PLUGIN_ID };
        if (isValidApiToken(req.headers['x-daemon-nonce'], instanceNonce)) {
          health.verified = true;
          health.pid = process.pid;
        }
        res.end(JSON.stringify(health));
        return;
      }

      if (req.method === 'GET' && (u.pathname === '/stats' || u.pathname === '/api/model-memory')) {
        const reqToken = req.headers['x-universe-token'] || req.headers['x-orbital-token'];
        if (!isValidApiToken(reqToken, token)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ ok: false, error: 'forbidden' }));
        }
      }

      if (req.method === 'GET' && u.pathname === '/stats') {
        const convId = String(u.searchParams.get('convId') || '').trim();
        const payload = await getConversationStats(convId, brainDirOverride);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(payload));
        return;
      }

      if (req.method === 'POST' && u.pathname === '/api/local-open') {
        const reqToken = req.headers['x-universe-token'] || req.headers['x-orbital-token'];
        if (!isValidApiToken(reqToken, token)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'forbidden' }));
          return;
        }
        const body = await readJsonBody(req);
        const { status, payload } = await handleLocalOpenPayload(body, { brainDir: brainDirOverride });
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(payload));
        return;
      }

      if (req.method === 'GET' && u.pathname === '/api/model-memory') {
        const disk = loadDiskState(statePathOverride);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, memory: (disk && disk.modelEffortMemory) || {} }));
        return;
      }

      if (req.method === 'POST' && u.pathname === '/api/model-memory') {
        const reqToken = req.headers['x-universe-token'] || req.headers['x-orbital-token'];
        if (!isValidApiToken(reqToken, token)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'forbidden' }));
          return;
        }
        const body = await readJsonBody(req, 32768);
        const memPayload = body && typeof body.memory === 'object' ? body.memory : body;
        const result = saveModelEffortMemoryToDiskDetailed(memPayload, statePathOverride, {
          updatedAt: body && body._updatedAt,
        });
        const httpStatus = result.status === 'io_error' ? 500 : result.status === 'invalid' ? 400 : 200;
        res.writeHead(httpStatus, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({
          ok: result.ok,
          status: result.status,
          ...(result.error ? { error: result.error } : {}),
          memory: result.memory || {},
        }));
        return;
      }

      if (req.method === 'POST' && u.pathname === '/settings') {
        const reqToken = req.headers['x-universe-token'] || req.headers['x-orbital-token'];
        if (!isValidApiToken(reqToken, token)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'forbidden' }));
          return;
        }
        const parsed = await readJsonBody(req, 32768);
        const result = saveDiskStateDetailed(parsed, statePathOverride);
        const httpStatus = result.status === 'io_error' ? 500 : result.status === 'invalid' ? 400 : 200;
        res.writeHead(httpStatus, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({
          ok: result.status === 'saved' || result.status === 'unchanged',
          saved: result.status === 'saved',
          status: result.status,
          ...(result.error ? { error: result.error } : {}),
        }));
        return;
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'not_found' }));
    });

    server.on('error', () => resolve(null));
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        try { server.close(); } catch {}
        resolve(null);
        return;
      }
      const baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve({
        port: addr.port,
        nonce: instanceNonce,
        baseUrl,
        url: `${baseUrl}/settings`,
        token,
        close: () => {
          try { server.close(); } catch {}
        },
      });
    });
  });
}

function resolvePortFileCandidates() {
  const home = os.homedir();
  const candidates = [];
  if (process.env.ANTIGRAVITY_DEVTOOLS_PORT_FILE) {
    candidates.push(process.env.ANTIGRAVITY_DEVTOOLS_PORT_FILE);
  }
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    candidates.push(path.join(appData, 'Antigravity', 'DevToolsActivePort'));
  } else if (process.platform === 'darwin') {
    candidates.push(path.join(home, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort'));
  } else {
    const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    candidates.push(path.join(xdg, 'Antigravity', 'DevToolsActivePort'));
  }
  candidates.push(path.join(home, '.gemini', 'antigravity', 'DevToolsActivePort'));
  return candidates;
}

function discoverActivePort() {
  for (const filePath of resolvePortFileCandidates()) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const lines = fs.readFileSync(filePath, 'utf8').trim().split(/\r?\n/);
      const port = Number(lines[0]);
      if (Number.isInteger(port) && port > 0 && port < 65536) {
        return { port, filePath };
      }
    } catch {}
  }
  return null;
}

function isPluginEnabledInHostConfig() {
  try {
    const cfgPath = path.join(os.homedir(), '.gemini', 'config', 'config.json');
    if (!fs.existsSync(cfgPath)) return true;
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8').replace(/^\uFEFF/, ''));
    const entry = cfg?.plugins?.[PLUGIN_ID];
    if (entry && entry.enabled === false) return false;
    return true;
  } catch {
    return true;
  }
}

function isEligibleHubTarget(target) {
  if (!target || target.type !== 'page' || !target.webSocketDebuggerUrl) return false;
  const url = String(target.url || '');
  if (!url || url.startsWith('devtools://') || url.startsWith('chrome-extension://') || url.startsWith('about:')) {
    return false;
  }
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(url);
}

let cachedBundle = null;
let cachedMtimeKey = '';

function loadBundles() {
  const bundleDir = path.join(PLUGIN_ROOT, 'bundle');
  const skinCssPath = path.join(bundleDir, 'orbit-skin.css');
  const featCssPath = path.join(bundleDir, 'universe-features.css');
  const jsPath = path.join(bundleDir, 'universe-bundle.js');
  const metaPath = path.join(bundleDir, 'meta.json');
  const s1 = fs.statSync(skinCssPath);
  const s2 = fs.statSync(featCssPath);
  const s3 = fs.statSync(jsPath);
  const mtimeKey = `${s1.mtimeMs}:${s1.size}|${s2.mtimeMs}:${s2.size}|${s3.mtimeMs}:${s3.size}`;
  if (cachedBundle && cachedMtimeKey === mtimeKey) return cachedBundle;

  let version = '1.0.0';
  let metaSkinHash = '';
  let metaFeatHash = '';
  let metaJsHash = '';
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (meta && meta.version) version = String(meta.version);
    if (meta && typeof meta.skinCssHash === 'string') metaSkinHash = meta.skinCssHash;
    if (meta && typeof meta.featCssHash === 'string') metaFeatHash = meta.featCssHash;
    if (meta && typeof meta.jsHash === 'string') metaJsHash = meta.jsHash;
  } catch {}

  let skinCssHash = metaSkinHash;
  let featCssHash = metaFeatHash;
  let jsHash = metaJsHash;
  if (!skinCssHash || !featCssHash || !jsHash) {
    const skinCss = fs.readFileSync(skinCssPath, 'utf8');
    const featCss = fs.readFileSync(featCssPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');
    skinCssHash = crypto.createHash('sha256').update(skinCss).digest('hex').slice(0, 16);
    featCssHash = crypto.createHash('sha256').update(featCss).digest('hex').slice(0, 16);
    jsHash = crypto.createHash('sha256').update(js).digest('hex').slice(0, 16);
  }
  const hash = crypto
    .createHash('sha256')
    .update(skinCssHash)
    .update('\n')
    .update(featCssHash)
    .update('\n')
    .update(jsHash)
    .digest('hex')
    .slice(0, 16);
  // Keep only lightweight metadata in daemon RAM; read 6.5MB+ payload lazily ONLY when injection is needed.
  cachedBundle = {
    version,
    hash,
    skinCssHash,
    featCssHash,
    jsHash,
    readSkinCss: () => fs.readFileSync(skinCssPath, 'utf8'),
    readFeatCss: () => fs.readFileSync(featCssPath, 'utf8'),
    readJs: () => fs.readFileSync(jsPath, 'utf8'),
  };
  cachedMtimeKey = mtimeKey;
  return cachedBundle;
}

export async function withCdpPage(wsUrl, fn, timeoutMs = 8000, WebSocketCtor = globalThis.WebSocket) {
  const WsClass = assertWebSocketSupport(WebSocketCtor);
  const ws = new WsClass(wsUrl);
  let nextId = 1;
  const pending = new Map();
  let abortedErr = null;
  let openSettled = false;
  let openResolve = null;
  let openReject = null;

  const abortAll = (err) => {
    const reason = err instanceof Error ? err : new Error(String(err || 'CDP connection aborted'));
    if (!abortedErr) abortedErr = reason;
    if (!openSettled && openReject) {
      openSettled = true;
      const rej = openReject;
      openResolve = null;
      openReject = null;
      rej(abortedErr);
    }
    if (pending.size > 0) {
      const items = [...pending.values()];
      pending.clear();
      for (const { reject } of items) {
        reject(abortedErr);
      }
    }
    try { ws.close(); } catch {}
  };

  const onOpen = () => {
    if (openSettled) return;
    openSettled = true;
    const res = openResolve;
    openResolve = null;
    openReject = null;
    if (res) res();
  };
  const onError = (e) => {
    abortAll((e && e.error) || new Error('WebSocket error'));
  };
  const onClose = () => {
    abortAll(new Error('CDP connection closed'));
  };
  const onMessage = (ev) => {
    if (abortedErr) return;
    try {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      }
    } catch {}
  };

  ws.addEventListener('open', onOpen, { once: true });
  ws.addEventListener('error', onError);
  ws.addEventListener('close', onClose);
  ws.addEventListener('message', onMessage);

  const timer = setTimeout(() => {
    abortAll(new Error(`CDP request timed out after ${timeoutMs}ms`));
  }, timeoutMs);

  try {
    await new Promise((resolve, reject) => {
      if (abortedErr) {
        reject(abortedErr);
        return;
      }
      openResolve = resolve;
      openReject = reject;
    });

    const evalJs = (expression) => {
      if (abortedErr) return Promise.reject(abortedErr);
      const id = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        try {
          ws.send(
            JSON.stringify({
              id,
              method: 'Runtime.evaluate',
              params: { expression, awaitPromise: true, returnByValue: true },
            }),
          );
        } catch (sendErr) {
          pending.delete(id);
          reject(sendErr);
        }
      }).then((r) => {
        if (r && r.exceptionDetails) {
          throw new Error(r.exceptionDetails.text || 'Runtime.evaluate exception');
        }
        return r?.result?.value;
      });
    };

    return await fn(evalJs);
  } finally {
    clearTimeout(timer);
    try { ws.removeEventListener('open', onOpen); } catch {}
    try { ws.removeEventListener('error', onError); } catch {}
    try { ws.removeEventListener('close', onClose); } catch {}
    try { ws.removeEventListener('message', onMessage); } catch {}
    abortAll(new Error('CDP connection closed'));
  }
}

async function injectIntoTarget(target, bundle, bridge = null) {
  return withCdpPage(target.webSocketDebuggerUrl, async (evalJs) => {
    const probe = await evalJs(`(() => {
      if (!document.head || !document.body) return { ready: false };
      const st = document.getElementById('agy-orbital-css');
      const fst = document.getElementById('hakimi-universe-features-css');
      const api = window.__AGY_ORBITAL__;
      const hasSidebarEntry = Boolean(document.getElementById('agy-orbital-sidebar-entry'));
      let lastHeadStyle = document.head.lastElementChild;
      while (lastHeadStyle && lastHeadStyle.localName !== 'style') {
        lastHeadStyle = lastHeadStyle.previousElementSibling;
      }
      return {
        ready: true,
        skinCssHash: st ? st.getAttribute('data-orb-css-hash') : null,
        featCssHash: fst ? fst.getAttribute('data-hu-css-hash') : null,
        jsHash: window.__HAKIMI_UNIVERSE_JS_HASH__ || null,
        cssIsLast: Boolean(st && (lastHeadStyle === st || lastHeadStyle === fst)),
        standalone: Boolean(window.__AGY_ORBITAL_STANDALONE__),
        version: window.__HAKIMI_UNIVERSE_VERSION__ || null,
        hasSidebarEntry,
        settings: api && typeof api.getSettings === 'function' ? api.getSettings() : null,
        lastSession: api && typeof api.getLastSession === 'function' ? api.getLastSession() : undefined,
        settingsRev: Number(window.__AGY_ORBITAL_SETTINGS_REV__ || 0),
        settingsUpdatedAt: Number(window.__AGY_ORBITAL_SETTINGS_UPDATED_AT__ || 0),
        apiBase: window.__HAKIMI_UNIVERSE_API_BASE__ || null,
        apiToken: window.__HAKIMI_UNIVERSE_API_TOKEN__ || null,
      };
    })()`);

    if (!probe || !probe.ready) return { action: 'skipped_not_ready' };

    const diskSettings = loadDiskState();
    if (probe.settings && (probe.settingsRev > 0 || !diskSettings)) {
      const merged = {
        ...probe.settings,
        _updatedAt: probe.settingsUpdatedAt || Date.now(),
      };
      if (probe.lastSession !== undefined) {
        merged.lastSession = probe.lastSession;
      } else if (diskSettings && Object.prototype.hasOwnProperty.call(diskSettings, 'lastSession')) {
        merged.lastSession = diskSettings.lastSession;
      }
      saveDiskState(merged);
    }

    const jsIntact =
      probe.standalone &&
      probe.jsHash === bundle.jsHash &&
      probe.version === bundle.version &&
      probe.hasSidebarEntry;
    const cssIntact = probe.skinCssHash === bundle.skinCssHash && probe.featCssHash === bundle.featCssHash;

    if (jsIntact && bridge && (probe.apiBase !== bridge.baseUrl || probe.apiToken !== bridge.token)) {
      await evalJs(`((baseUrl, syncUrl, token) => {
        window.__HAKIMI_UNIVERSE_API_BASE__ = baseUrl;
        window.__HAKIMI_UNIVERSE_API_TOKEN__ = token;
        window.__AGY_ORBITAL_SYNC_URL__ = syncUrl;
        window.__AGY_ORBITAL_SYNC_TOKEN__ = token;
        try { window.__HAKIMI_UNIVERSE_HUB__?.emit('bridge:updated', { baseUrl }); } catch {}
      })(${JSON.stringify(bridge.baseUrl)}, ${JSON.stringify(bridge.url)}, ${JSON.stringify(bridge.token)})`);
    }

    const isStandbyNow = Boolean(probe.settings && probe.settings.enabled === false);
    if (jsIntact && cssIntact) {
      return { action: 'intact', version: probe.version };
    }

    if (jsIntact && !cssIntact) {
      const skinCssText = typeof bundle.readSkinCss === 'function' ? bundle.readSkinCss() : bundle.skinCss;
      const featCssText = typeof bundle.readFeatCss === 'function' ? bundle.readFeatCss() : bundle.featCss;
      const cssOnly = await evalJs(`((skinCss, featCss, version, hash, skinCssHash, featCssHash, keepDisabled) => {
        let st = document.getElementById('agy-orbital-css');
        const stNew = !st;
        if (!st) { st = document.createElement('style'); st.id = 'agy-orbital-css'; }
        if (st.getAttribute('data-orb-css-hash') !== skinCssHash) {
          st.textContent = skinCss;
          st.setAttribute('data-orb-version', version);
          st.setAttribute('data-orb-hash', hash);
          st.setAttribute('data-orb-css-hash', skinCssHash);
        }
        if (stNew || !st.isConnected) document.head.appendChild(st);
        if (keepDisabled) st.disabled = true;

        let fst = document.getElementById('hakimi-universe-features-css');
        const fstNew = !fst;
        if (!fst) { fst = document.createElement('style'); fst.id = 'hakimi-universe-features-css'; }
        if (fst.getAttribute('data-hu-css-hash') !== featCssHash) {
          fst.textContent = featCss;
          fst.setAttribute('data-hu-css-hash', featCssHash);
        }
        fst.disabled = false;
        if (fstNew || !fst.isConnected) document.head.appendChild(fst);

        window.__AGY_ORBITAL_BUNDLE_HASH__ = hash;
        return { cssUpdated: true, version };
      })(${JSON.stringify(skinCssText)}, ${JSON.stringify(featCssText)}, ${JSON.stringify(bundle.version)}, ${JSON.stringify(bundle.hash)}, ${JSON.stringify(bundle.skinCssHash)}, ${JSON.stringify(bundle.featCssHash)}, ${JSON.stringify(isStandbyNow)})`);
      return { action: 'css_synced', ...cssOnly };
    }

    const latestDiskSettings = loadDiskState();
    const skinCssText = typeof bundle.readSkinCss === 'function' ? bundle.readSkinCss() : bundle.skinCss;
    const featCssText = typeof bundle.readFeatCss === 'function' ? bundle.readFeatCss() : bundle.featCss;
    const jsTextPayload = typeof bundle.readJs === 'function' ? bundle.readJs() : bundle.js;
    const res = await evalJs(`((skinCss, featCss, jsText, version, hash, skinCssHash, featCssHash, jsHash, diskSettings, baseUrl, syncUrl, syncToken) => {
      // Tear down any legacy standalone input-stats-bar if still mounted
      if (window.__AGY_INPUT_STATS_BAR__ && typeof window.__AGY_INPUT_STATS_BAR__.dispose === 'function') {
        try { window.__AGY_INPUT_STATS_BAR__.dispose(); } catch {}
      }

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

      if (diskSettings && typeof diskSettings === 'object') {
        window.__AGY_ORBITAL_DISK_SETTINGS__ = diskSettings;
      }
      if (baseUrl && syncToken) {
        window.__HAKIMI_UNIVERSE_API_BASE__ = baseUrl;
        window.__HAKIMI_UNIVERSE_API_TOKEN__ = syncToken;
        window.__AGY_ORBITAL_SYNC_URL__ = syncUrl;
        window.__AGY_ORBITAL_SYNC_TOKEN__ = syncToken;
      }
      window.__AGY_ORBITAL_STANDALONE__ = true;
      window.__AGY_ORBITAL_BUNDLE_HASH__ = hash;
      window.__AGY_ORBITAL_JS_HASH__ = jsHash;
      window.__HAKIMI_UNIVERSE_JS_HASH__ = jsHash;
      window.__HAKIMI_UNIVERSE_VERSION__ = version;

      (0, eval)(jsText);
      const status = window.__AGY_ORBITAL__ && typeof window.__AGY_ORBITAL__.status === 'function'
        ? window.__AGY_ORBITAL__.status()
        : null;
      return {
        injected: true,
        version,
        standalone: status ? status.standalone : null,
        enabled: status ? status.enabled : null,
        settings: status ? status.settings : null,
        hostCount: document.querySelectorAll('[id^="agy-orbital"], [id^="hu-"]').length,
      };
    })(${JSON.stringify(skinCssText)}, ${JSON.stringify(featCssText)}, ${JSON.stringify(jsTextPayload)}, ${JSON.stringify(bundle.version)}, ${JSON.stringify(bundle.hash)}, ${JSON.stringify(bundle.skinCssHash)}, ${JSON.stringify(bundle.featCssHash)}, ${JSON.stringify(bundle.jsHash)}, ${JSON.stringify(latestDiskSettings)}, ${JSON.stringify(bridge ? bridge.baseUrl : null)}, ${JSON.stringify(bridge ? bridge.url : null)}, ${JSON.stringify(bridge ? bridge.token : null)})`);

    if (!latestDiskSettings && res && res.settings) {
      saveDiskState({ ...res.settings, _updatedAt: Date.now() });
    }
    return { action: 'injected', ...res };
  });
}

const bindingWatchers = new Map();

function ensureBindingWatcher(target) {
  if (!target || !target.id || !target.webSocketDebuggerUrl) return;
  const existing = bindingWatchers.get(target.id);
  if (existing && existing.wsUrl === target.webSocketDebuggerUrl && existing.ws.readyState <= 1) return;
  if (existing) {
    try { existing.ws.close(); } catch {}
    bindingWatchers.delete(target.id);
  }
  try {
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    const entry = { ws, wsUrl: target.webSocketDebuggerUrl };
    bindingWatchers.set(target.id, entry);
    let nextId = 1;
    ws.addEventListener('open', () => {
      try {
        ws.send(JSON.stringify({ id: nextId++, method: 'Runtime.enable', params: {} }));
        ws.send(JSON.stringify({ id: nextId++, method: 'Runtime.addBinding', params: { name: STATE_BINDING_NAME } }));
      } catch {}
    }, { once: true });
    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.method === 'Runtime.bindingCalled' && msg.params && msg.params.name === STATE_BINDING_NAME) {
          const payload = JSON.parse(String(msg.params.payload || '{}'));
          handleBindingPersistPayload(payload);
        }
      } catch {}
    });
    const cleanup = () => {
      if (bindingWatchers.get(target.id) === entry) bindingWatchers.delete(target.id);
    };
    ws.addEventListener('close', cleanup, { once: true });
    ws.addEventListener('error', cleanup, { once: true });
  } catch {}
}

function closeAllBindingWatchers() {
  for (const { ws } of bindingWatchers.values()) {
    try { ws.close(); } catch {}
  }
  bindingWatchers.clear();
}

async function teardownTarget(target) {
  return withCdpPage(target.webSocketDebuggerUrl, async (evalJs) => {
    return evalJs(`(() => {
      if (window.__HAKIMI_UNIVERSE_FEATURES__ && typeof window.__HAKIMI_UNIVERSE_FEATURES__.teardown === 'function') {
        try { window.__HAKIMI_UNIVERSE_FEATURES__.teardown(); } catch {}
      }
      if (window.__AGY_ORBITAL__ && typeof window.__AGY_ORBITAL__.teardownStandalone === 'function') {
        try { window.__AGY_ORBITAL__.teardownStandalone(); } catch {}
      }
      const st = document.getElementById('agy-orbital-css');
      if (st && st.parentNode) st.parentNode.removeChild(st);
      const fst = document.getElementById('hakimi-universe-features-css');
      if (fst && fst.parentNode) fst.parentNode.removeChild(fst);
      const stStandby = document.head && document.head.querySelector('style[data-orb-standby-css="1"]');
      if (stStandby && stStandby.parentNode) stStandby.parentNode.removeChild(stStandby);
      delete window.__AGY_ORBITAL_BUNDLE_HASH__;
      delete window.__HAKIMI_UNIVERSE_JS_HASH__;
      delete window.__HAKIMI_UNIVERSE_VERSION__;
      return {
        tornDown: true,
        remainingNodes: document.querySelectorAll('[id^="agy-orbital"], [id^="hu-"]').length,
      };
    })()`);
  });
}

async function fetchEligibleTargets() {
  const discovered = discoverActivePort();
  if (!discovered) return { port: null, targets: [] };
  try {
    const res = await fetch(`http://127.0.0.1:${discovered.port}/json/list`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return { port: discovered.port, targets: [] };
    const list = await res.json();
    return {
      port: discovered.port,
      targets: Array.isArray(list) ? list.filter(isEligibleHubTarget) : [],
    };
  } catch {
    return { port: discovered.port, targets: [] };
  }
}

function probeExistingDaemonHealth(port, expectedPid, expectedNonce) {
  if (!Number.isInteger(port) || port <= 0 || !expectedNonce) return Promise.resolve(false);
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/health', headers: { 'X-Daemon-Nonce': expectedNonce }, timeout: 450 }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        resolve(false);
        return;
      }
      let body = '';
      res.on('data', (chunk) => { if (body.length < 2048) body += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          resolve(Boolean(parsed && parsed.ok === true && parsed.plugin === PLUGIN_ID && parsed.verified === true && Number(parsed.pid) === expectedPid));
        } catch {
          resolve(false);
        }
      });
    });
    req.on('timeout', () => { try { req.destroy(); } catch {} resolve(false); });
    req.on('error', () => resolve(false));
  });
}

function parsePidLockRecord(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        return { pid: Number(parsed.pid), port: Number(parsed.port), nonce: typeof parsed.nonce === 'string' ? parsed.nonce : '' };
      }
    } catch { return null; }
  }
  const legacyPid = Number(trimmed);
  return Number.isInteger(legacyPid) && legacyPid > 0 ? { pid: legacyPid, port: 0, nonce: '' } : null;
}

async function acquirePidLock(bridge = null) {
  const dataDir = path.join(os.homedir(), '.gemini', 'antigravity', 'sidecar_data', PLUGIN_ID);
  fs.mkdirSync(dataDir, { recursive: true });
  const pidFile = path.join(dataDir, 'daemon.pid');
  try {
    if (fs.existsSync(pidFile)) {
      const rec = parsePidLockRecord(fs.readFileSync(pidFile, 'utf8'));
      if (rec && Number.isInteger(rec.pid) && rec.pid > 0 && rec.pid !== process.pid) {
        let pidAlive = false;
        try { process.kill(rec.pid, 0); pidAlive = true; } catch { pidAlive = false; }
        if (pidAlive && rec.port > 0 && rec.nonce) {
          const verified = await probeExistingDaemonHealth(rec.port, rec.pid, rec.nonce);
          if (verified) return { acquired: false, pidFile, existingPid: rec.pid };
        }
      }
    }
    const payload = JSON.stringify({
      pid: process.pid,
      port: bridge && Number.isInteger(bridge.port) ? bridge.port : 0,
      nonce: bridge && typeof bridge.nonce === 'string' ? bridge.nonce : '',
      startedAt: Date.now(),
    });
    fs.writeFileSync(pidFile, payload, 'utf8');
    return { acquired: true, pidFile };
  } catch {
    return { acquired: true, pidFile };
  }
}

function releasePidLock(pidFile) {
  try {
    if (pidFile && fs.existsSync(pidFile)) {
      const rec = parsePidLockRecord(fs.readFileSync(pidFile, 'utf8'));
      if (rec && rec.pid === process.pid) fs.unlinkSync(pidFile);
    }
  } catch {}
}

async function runCycle(bundle, mode, bridge = null, attachBindings = false) {
  const { port, targets } = await fetchEligibleTargets();
  if (!port || targets.length === 0) return { port, count: 0, results: [] };
  const results = [];
  for (const t of targets) {
    try {
      const r = mode === 'teardown' ? await teardownTarget(t) : await injectIntoTarget(t, bundle, bridge);
      if (mode !== 'teardown' && attachBindings && r && !r.error) ensureBindingWatcher(t);
      results.push({ id: t.id, title: t.title, ...r });
    } catch (err) {
      results.push({ id: t.id, title: t.title, error: err && err.message ? err.message : String(err) });
    }
  }
  return { port, count: targets.length, results };
}

async function main() {
  assertWebSocketSupport();
  const args = new Set(process.argv.slice(2));
  const once = args.has('--once');
  const teardown = args.has('--teardown');
  const bundle = loadBundles();

  if (teardown) {
    const out = await runCycle(bundle, 'teardown');
    console.log(JSON.stringify({ mode: 'teardown', ...out }, null, 2));
    return;
  }

  if (once) {
    const out = await runCycle(bundle, 'inject');
    console.log(JSON.stringify({ mode: 'once', version: bundle.version, hash: bundle.hash, ...out }, null, 2));
    return;
  }

  const bridge = await startUnifiedBridgeServer();
  const lock = await acquirePidLock(bridge);
  if (!lock.acquired) {
    if (bridge) bridge.close();
    console.log(`${LOG_PREFIX} Another instance (PID ${lock.existingPid}) is already active; exiting.`);
    return;
  }

  let stopped = false;
  const shutdown = () => {
    stopped = true;
    closeAllBindingWatchers();
    if (bridge) bridge.close();
    releasePidLock(lock.pidFile);
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('exit', () => {
    closeAllBindingWatchers();
    if (bridge) bridge.close();
    releasePidLock(lock.pidFile);
  });

  console.log(`${LOG_PREFIX} Started v${bundle.version} (hash=${bundle.hash}, pid=${process.pid}, port=${bridge ? bridge.port : 0}).`);

  const daemonStartedAt = Date.now();
  let inFlight = false;
  let pollTimer = null;

  const scheduleNext = (delayMs) => {
    if (stopped) return;
    if (pollTimer) clearTimeout(pollTimer);
    pollTimer = setTimeout(() => {
      pollTimer = null;
      tick();
    }, delayMs);
  };

  const tick = async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    const inColdBurst = Date.now() - daemonStartedAt < COLD_BURST_WINDOW_MS;
    let nextDelay = inColdBurst ? COLD_POLL_INTERVAL_MS : POLL_INTERVAL_MS;
    try {
      if (!isPluginEnabledInHostConfig()) {
        await runCycle(bundle, 'teardown', bridge);
        console.log(`${LOG_PREFIX} Plugin disabled in host config.json; torn down cleanly.`);
        shutdown();
        return;
      }
      const currentBundle = loadBundles();
      const out = await runCycle(currentBundle, 'inject', bridge, true);
      for (const r of out.results) {
        if (r.action === 'injected') {
          console.log(`${LOG_PREFIX} Injected v${r.version} into "${r.title}" (nodes=${r.hostCount}, skinEnabled=${r.enabled}).`);
        }
      }
      if (out.results.length > 0 && out.results.every((r) => !r.error)) {
        nextDelay = STEADY_POLL_INTERVAL_MS;
      }
    } catch (err) {
      console.error(`${LOG_PREFIX} Cycle error:`, err && err.message ? err.message : err);
    } finally {
      inFlight = false;
      scheduleNext(nextDelay);
    }
  };

  await tick();
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMain) {
  main().catch((err) => {
    console.error(`${LOG_PREFIX} Fatal:`, err);
    process.exitCode = 1;
  });
}
