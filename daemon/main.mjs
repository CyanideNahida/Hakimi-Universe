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
import { FAUCET_DEFAULTS, sanitizeFaucets } from './faucet-settings.mjs';
import { isTrustedOrigin, serveAsset } from './assets.mjs';
import { CLEAR_BRIDGE, HOST_CHECK, PROBE_EXPRESSION, serializeEvaluation, buildInjectionExpression } from './injection.mjs';
import { configureLsDiscovery, getConversationStats, getConversationTurns, listArchivedConversations, unarchiveConversation } from './telemetry.mjs';
import { getCachedUpdateStatus, checkForUpdates, applyUpdate, reconcileUpdateJournal, compareVersions, chunkDirectory } from './updater.mjs';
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
  'resumeLastSession',
  'accessMode',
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
  'featFileCtx',
  'featStatsBar',
  'featChronicle',
  'chronicleConsent',
  'autoCheckUpdate',
  'statsCapMode',
  ...Object.keys(FAUCET_DEFAULTS),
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

const VALID_EFFORT_VALUE_RX = /^(Off|None|Minimal|Min|Low|Medium|Med|Mid|High|X-?High|Ex\s*High|Extra(?:\s*High)?|Max|Ultra)$/i;

export function assertWebSocketSupport(wsCtor = globalThis.WebSocket, nodeVersion = process.versions.node) {
  if (typeof wsCtor !== 'function') {
    throw new Error(
      `Global WebSocket is unavailable in Node.js ${nodeVersion || 'unknown'}. ` +
      'Hakimi Universe requires Node.js >=22.4.0 (stable native WebSocket) or Node 20 launched with --experimental-websocket.',
    );
  }
  return wsCtor;
}

function canonicalizeEffortValue(raw) {
  const value = String(raw || '').trim();
  if (!VALID_EFFORT_VALUE_RX.test(value)) return '';
  if (/^(ex|x)/i.test(value)) return 'Extra High';
  if (/^(min|minimal)$/i.test(value)) return 'Minimal';
  if (/^(med|mid|medium)$/i.test(value)) return 'Medium';
  if (/^(off|none)$/i.test(value)) return 'Off';
  if (/^low$/i.test(value)) return 'Low';
  return /^high$/i.test(value) ? 'High' : 'Max';
}

export function sanitizeModelEffortMemory(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = String(k || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 120);
    const val = canonicalizeEffortValue(v);
    if (key && val) out[key] = val;
  }
  return out;
}

function sanitizeMemoryTimestamps(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = String(k || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 120);
    const ts = Number(v);
    if (key && Number.isFinite(ts) && ts > 0) {
      out[key] = ts;
    }
  }
  return out;
}

const CONSENT_KEYS = ['weatherConsent', 'chronicleConsent'];

export function sanitizeDiskSettings(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  let hasAny = false;
  for (const key of VALID_SETTINGS_KEYS) {
    if (Object.prototype.hasOwnProperty.call(raw, key) && raw[key] !== undefined) {
      let value = raw[key];
      if (key === 'element' && !elements.includes(value)) value = 'neon';
      if (key === 'pixelPolarity' && value !== 'blueprint') value = 'ink';
      if (key === 'terminalRenderer' && value !== 'ascii') value = 'canvas';
      if (key === 'heroStageMode' && !['persona', 'terminal'].includes(value)) value = 'auto';
      if (key === 'autoCheckUpdate' || key === 'weatherConsent' || key === 'chronicleConsent') value = value === true;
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
  for (const key of CONSENT_KEYS) {
    const ts = raw._consentTimestamps?.[key];
    if (Object.hasOwn(out, key) && Number.isFinite(ts) && ts > 0) (out._consentTimestamps ??= {})[key] = ts;
  }
  if (!hasAny) return null;
  Object.assign(out, sanitizeFaucets(raw));
  out.statsCapMode = out.statsCapMode === 'physical' ? 'physical' : 'compact';
  const ts = Number(raw._updatedAt);
  out._updatedAt = Number.isFinite(ts) && ts > 0 ? ts : Date.now();
  return out;
}

const savedStateMetaByPath = new Map();

export function resetSavedStateMetaCache() {
  savedStateMetaByPath.clear();
}

function readDiskJsonDetailed(filePath, io) {
  let text;
  try {
    if (!io.existsSync(filePath)) return { status: 'missing', data: null };
    text = io.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return { status: 'missing', data: null };
    return { status: 'read_error', data: null, error: error.message };
  }
  try {
    return { status: 'ok', data: JSON.parse(text.replace(/^\uFEFF/, '')) };
  } catch (error) {
    return { status: 'parse_error', data: null, error: error.message };
  }
}

function mergeDiskMemory(existing, patch, updatedAt, timestamps = {}) {
  // Map insertion order breaks timestamp ties, oldest first.
  const entries = new Map(Object.entries(existing?.modelEffortMemory || {}));
  const times = { ...existing?._memoryTimestamps };
  let accepted = false;
  let changed = false;
  for (const [key, value] of Object.entries(patch || {})) {
    const ts = Object.hasOwn(timestamps, key) ? timestamps[key] : updatedAt;
    if (ts < (Number(times[key]) || 0)) continue;
    accepted = true;
    changed ||= entries.get(key) !== value;
    entries.delete(key);
    entries.set(key, value);
    times[key] = ts;
  }
  const recent = [...entries.keys()].sort((a, b) => (times[a] || 0) - (times[b] || 0)).slice(-64);
  return {
    memory: Object.fromEntries(recent.map(k => [k, entries.get(k)])),
    timestamps: Object.fromEntries(recent.filter(k => Number(times[k]) > 0).map(k => [k, Number(times[k])])),
    accepted, changed,
  };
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
    core._memoryTimestamps = obj._memoryTimestamps;
  }
  core._consentTimestamps = obj._consentTimestamps;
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

  const { status, data: existingRaw, error } = readDiskJsonDetailed(filePath, io);
  if (status === 'read_error' || status === 'parse_error') return { ok: false, status: 'io_error', error };
  const existingSanitized = existingRaw ? sanitizeDiskSettings(existingRaw) : null;
  // Old windows and individual controls can send partial settings. Retain
  // omitted preferences, including explicit false values and privacy choices.
  if (existingSanitized) {
    for (const key of VALID_SETTINGS_KEYS) {
      if (raw[key] === undefined && Object.hasOwn(existingSanitized, key)) sanitized[key] = existingSanitized[key];
    }
  }
  const existingUpdatedAt = existingSanitized && Number.isFinite(existingSanitized._updatedAt)
    ? existingSanitized._updatedAt
    : 0;
  const prevMeta = savedStateMetaByPath.get(filePath);
  const baselineUpdatedAt = Math.max(prevMeta ? prevMeta.updatedAt : 0, existingUpdatedAt);

  if (baselineUpdatedAt > 0 && sanitized._updatedAt < baselineUpdatedAt) {
    const merged = { ...existingSanitized, _updatedAt: baselineUpdatedAt };
    let changed = false;
    for (const key of CONSENT_KEYS) {
      const incoming = sanitized._consentTimestamps?.[key];
      const previous = existingSanitized?._consentTimestamps?.[key] ?? 0;
      if (incoming > previous || (incoming === previous && sanitized[key] === false && merged[key] === true)) {
        merged[key] = sanitized[key];
        merged._consentTimestamps = { ...merged._consentTimestamps, [key]: incoming };
        changed = true;
      }
    }
    if (!changed) {
      // A binding may already have committed this exact consent before the HTTP retry.
      const keys = CONSENT_KEYS.filter(key => sanitized._consentTimestamps?.[key]);
      if (keys.length && keys.every(key => existingSanitized?.[key] === sanitized[key] &&
          existingSanitized._consentTimestamps?.[key] === sanitized._consentTimestamps[key]) &&
          Object.keys(raw).every(key => [...CONSENT_KEYS, '_updatedAt', '_consentTimestamps'].includes(key))) {
        return { ok: true, status: 'unchanged', state: existingSanitized };
      }
      return { ok: false, status: 'stale', state: existingSanitized || undefined };
    }
    const written = writeDiskStateAtomic(filePath, merged, io);
    if (!written.ok) return { ok: false, status: 'io_error', error: written.error, state: existingSanitized };
    if (merged.chronicleConsent === false) clearActivityCache();
    savedStateMetaByPath.set(filePath, { coreJson: buildStateCoreJson(merged), updatedAt: baselineUpdatedAt });
    return { ok: true, status: 'saved', state: merged };
  }

  for (const key of CONSENT_KEYS) {
    const previous = existingSanitized?._consentTimestamps?.[key];
    const incoming = sanitized._consentTimestamps?.[key] ?? 0;
    if (previous && (incoming < previous || (incoming === previous && existingSanitized[key] === false && sanitized[key] === true))) {
      sanitized[key] = existingSanitized[key];
      (sanitized._consentTimestamps ??= {})[key] = previous;
    }
  }

  if (sanitized.modelEffortMemory || existingSanitized?.modelEffortMemory) {
    const merged = mergeDiskMemory(existingSanitized, sanitized.modelEffortMemory, sanitized._updatedAt, sanitized._memoryTimestamps);
    sanitized.modelEffortMemory = merged.memory;
    sanitized._memoryTimestamps = merged.timestamps;
  } else {
    delete sanitized._memoryTimestamps;
  }
  // Preserve lastSession if omitted (explicit lastSession: null clears it!)
  if (!Object.prototype.hasOwnProperty.call(sanitized, 'lastSession') && existingSanitized && Object.prototype.hasOwnProperty.call(existingSanitized, 'lastSession')) {
    sanitized.lastSession = existingSanitized.lastSession;
  }

  const coreJson = buildStateCoreJson(sanitized);
  const existingCoreJson = existingSanitized ? buildStateCoreJson(existingSanitized) : null;
  const unchanged = existingCoreJson !== null && coreJson === existingCoreJson && io.existsSync(filePath);
  if (unchanged && sanitized._updatedAt === existingUpdatedAt) {
    savedStateMetaByPath.set(filePath, { coreJson, updatedAt: Math.max(baselineUpdatedAt, sanitized._updatedAt) });
    return { ok: true, status: 'unchanged', state: sanitized };
  }

  const written = writeDiskStateAtomic(filePath, sanitized, io);
  if (!written.ok) {
    return { ok: false, status: 'io_error', error: written.error, state: existingSanitized || undefined };
  }
  if (sanitized.chronicleConsent === false && existingSanitized?.chronicleConsent === true) clearActivityCache();
  savedStateMetaByPath.set(filePath, { coreJson, updatedAt: sanitized._updatedAt });
  return { ok: true, status: unchanged ? 'unchanged' : 'saved', state: sanitized };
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
  const { status, data: existingRaw, error } = readDiskJsonDetailed(filePath, io);
  if (status === 'read_error' || status === 'parse_error') return { ok: false, status: 'io_error', error };
  const existing = (existingRaw && sanitizeDiskSettings(existingRaw)) || {};
  const incomingTs = Number.isFinite(Number(opts.updatedAt)) && Number(opts.updatedAt) > 0
    ? Number(opts.updatedAt)
    : Date.now();

  const { memory, timestamps, accepted, changed } = mergeDiskMemory(
    existing, cleanMem, incomingTs, sanitizeMemoryTimestamps(opts._memoryTimestamps ?? opts.timestamps),
  );
  if (!accepted) return { ok: false, status: 'stale', memory, timestamps };
  if (!changed && JSON.stringify(timestamps) === JSON.stringify(existing._memoryTimestamps)) {
    return { ok: true, status: 'unchanged', memory, timestamps };
  }

  // Keep existing skin/feature _updatedAt untouched so model memory writes never reject valid skin updates!
  const preservedSkinTs = Number.isFinite(existing._updatedAt) && existing._updatedAt > 0
    ? existing._updatedAt
    : incomingTs;
  const merged = {
    ...existing,
    modelEffortMemory: memory,
    _memoryTimestamps: timestamps,
    _updatedAt: preservedSkinTs,
  };
  const written = writeDiskStateAtomic(filePath, merged, io);
  if (!written.ok) {
    return { ok: false, status: 'io_error', error: written.error, memory: existing.modelEffortMemory, timestamps: existing._memoryTimestamps };
  }
  const coreJson = buildStateCoreJson(merged);
  savedStateMetaByPath.set(filePath, { coreJson, updatedAt: preservedSkinTs });
  return { ok: true, status: changed ? 'saved' : 'unchanged', memory, timestamps };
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
      _memoryTimestamps: payload._memoryTimestamps,
      io,
    });
  }
  return saveDiskStateDetailed(payload, overridePath, io);
}

export function loadDiskState(overridePath = null, legacyOrbitOverride = null) {
  const filePath = resolveStateFilePath(overridePath);
  const current = readDiskJsonDetailed(filePath, fs);
  if (current.status !== 'missing') return sanitizeDiskSettings(current.data);

  const legacyPath = legacyOrbitOverride || (!overridePath && !process.env.HAKIMI_UNIVERSE_STATE_FILE ? resolveLegacyOrbitStatePath() : null);
  if (legacyPath) {
    try {
      if (fs.existsSync(legacyPath)) {
        const parsed = readDiskJsonDetailed(legacyPath, fs).data;
        if (!parsed) return null;
        const sanitized = sanitizeDiskSettings({
          ...parsed,
          featModelPicker: true,
          featCodexQuote: true,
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

function isValidApiToken(input, expected) {
  if (typeof input !== 'string' || typeof expected !== 'string' || !expected) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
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
      alias: shortLabel(p.alias),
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
    version: 1, consentEpoch: count(r.consentEpoch), paused: r.paused === true, firstSeenDate: day(r.firstSeenDate),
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
    const raw = JSON.parse(io.readFileSync(chroniclePath(file), 'utf8').replace(/^\uFEFF/, ''));
    const state = sanitizeChronicleState(raw);
    if (Object.values(raw?.projects || {}).some(p => p && Object.hasOwn(p, 'labelHint'))) {
      return saveChronicleState(state, file, io);
    }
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
  clearActivityCache();
  const target = chroniclePath(file);
  const previous = readDiskJsonDetailed(target, io);
  if (previous.status === 'read_error') return { ok: false, status: 'io_error' };
  const consentEpoch = count(previous.data?.consentEpoch) + 1;
  if (!writeDiskStateAtomic(target, { consentEpoch }, io).ok) return { ok: false, status: 'io_error' };
  return { ok: true, cleared: true, consentEpoch, state: sanitizeChronicleState({ consentEpoch }) };
}

let cachedFirstRunDate;
export function clearActivityCache() {
  cachedFirstRunDate = undefined;
  cachedActivityMeta = { ts: 0, meta: null };
}

export function detectAntigravityFirstRunDate(options = {}) {
  const useCache = !options || Object.keys(options).length === 0;
  options ??= {};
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
  const useCache = !options || Object.keys(options).length === 0;
  options ??= {};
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

export function createInjectionQueue() {
  let tail = Promise.resolve();
  let draining = false;
  const enqueue = task => {
    if (draining) return Promise.reject(Error('Daemon stopping'));
    const result = tail.then(task);
    tail = result.catch(() => {});
    return result;
  };
  enqueue.drain = () => {
    draining = true;
    return tail;
  };
  return enqueue;
}

export async function prepareDaemonHandover({ stopLoops, drainQueue, closeBridge, releaseLock, exitProcess }) {
  try {
    const stopped = stopLoops();
    await Promise.all([stopped, drainQueue?.()]);
    await closeBridge();
  } finally {
    try { await releaseLock(); }
    finally { await exitProcess(0); }
  }
}

export function confirmedHotReload(results, version) {
  return results.some(r =>
    !r.error &&
    r.action !== 'skipped_not_ready' &&
    r.action !== 'sidebar_pending' &&
    r.version === version);
}

function serveChunk(req, res, root, token) {
  const finish = status => res.writeHead(status).end();
  res.setHeader('Cache-Control', 'no-store');
  if (!isTrustedOrigin(req.headers.origin)) return finish(403);
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, X-Hakimi-Token, X-Orbital-Token');
    return finish(204);
  }
  if (req.method !== 'GET') return finish(405);
  if (!isValidApiToken(req.headers.authorization, 'Bearer ' + token) &&
      !isValidApiToken(req.headers['x-hakimi-token'], token) &&
      !isValidApiToken(req.headers['x-orbital-token'], token)) return finish(403);
  const name = req.url.split('?')[0].slice('/api/chunk/'.length);
  if (!/^[a-z0-9-]+\.(?:js|css)$/.test(name)) return finish(400);
  let fd;
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(root, 'bundle/meta.json'), 'utf8'));
    if (!meta.chunks || !Object.hasOwn(meta.chunks, name)) return finish(404);
    const dir = chunkDirectory(root);
    const file = path.join(dir, name);
    const before = fs.lstatSync(file, { bigint: true });
    if (!fs.lstatSync(dir).isDirectory() || !before.isFile() ||
        path.dirname(fs.realpathSync(file)) !== fs.realpathSync(dir)) return finish(404);
    fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
    const stat = fs.fstatSync(fd, { bigint: true });
    if (!stat.isFile() || stat.ino !== before.ino || stat.dev !== before.dev) return finish(404);
    const data = fs.readFileSync(fd);
    if (!data.length || crypto.createHash('sha256').update(data).digest('hex').slice(0, 16) !== meta.chunks[name]) return finish(500);
    const mime = name.endsWith('.js') ? 'application/javascript' : 'text/css';
    res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' }).end(data);
  } catch {
    return finish(404);
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

const FETCH_UNSAFE_PORTS = new Set([
  1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061,
  6000, 6566, 6665, 6666, 6667, 6668, 6669, 6697, 10080,
]);

export function isFetchUnsafePort(port) {
  return !Number.isInteger(port) || port < 1024 || port > 65535 || FETCH_UNSAFE_PORTS.has(port);
}

export function startUnifiedBridgeServer(options = {}) {
  if (options.discoverCredentials) configureLsDiscovery({ discoverCredentials: options.discoverCredentials });
  const enqueue = options.enqueue || createInjectionQueue();
  const installed = __dirname === path.join(PLUGIN_ROOT, 'sidecars', 'universe-daemon');
  const pluginRoot = installed ? PLUGIN_ROOT : path.resolve(__dirname, '..');
  const readManifest = () => JSON.parse(fs.readFileSync(path.join(pluginRoot, 'plugin.json'), 'utf8'));
  const runningVersion = options.runningVersion ?? readManifest().version;
  let bridge;
  const instanceNonce = options.nonce || crypto.randomBytes(12).toString('hex');
  // Each bridge serves one fixed Chronicle path.
  const appliedBatches = new Set();
  const statePathOverride = options.stateFile || null;
  const brainDirOverride = options.brainDir || null;
  const assetRoot = options.assetRoot || path.join(PLUGIN_ROOT, 'bundle', 'assets');
  return new Promise((resolve) => {
    const token = crypto.randomBytes(16).toString('hex');
    const assets = { root: assetRoot, verifyToken: input => isValidApiToken(input, token) };
    const handleRequest = async (req, res) => {
      if (req.url?.startsWith('/api/asset/')) return serveAsset(req, res, assets);
      const origin = req.headers.origin;
      const trusted = isTrustedOrigin(origin);
      res.setHeader('Vary', 'Origin');
      if (req.headers.origin !== undefined && !trusted) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ ok: false, error: 'forbidden_origin' }));
      }
      if (trusted) res.setHeader('Access-Control-Allow-Origin', origin);
      if (req.url?.startsWith('/api/chunk/')) {
        return serveChunk(req, res, options.chunksDir ? path.resolve(options.chunksDir, '../..') : pluginRoot, token);
      }
      let u;
      try {
        u = new URL(req.url || '/', 'http://127.0.0.1');
      } catch {
        res.writeHead(400);
        return res.end();
      }
      const updateRoute = /^\/api\/update\/(status|check|apply)$/.exec(u.pathname)?.[1];
      const archivedRoute = u.pathname === '/api/archived' ? 'list' : u.pathname === '/api/archived/unarchive' ? 'unarchive' : null;
      const turnsRoute = u.pathname === '/api/turns';
      if (updateRoute || archivedRoute || turnsRoute || u.pathname === '/api/chronicle') {
        const send = (status, result) => {
          res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' });
          res.end(JSON.stringify(result));
        };
        if (!trusted) return send(403, { ok: false });
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, If-Match, X-Chronicle-Batch-Id, X-Chronicle-Epoch');
          return send(204, {});
        }
        if (!isValidApiToken(req.headers.authorization, 'Bearer ' + token)) return send(403, { ok: false });
        if (!['GET', 'POST', 'DELETE'].includes(req.method)) return send(405, { ok: false });
        if (turnsRoute) {
          if (req.method !== 'GET') return send(405, { ok: false });
          const convId = u.searchParams.get('convId') || '';
          const out = getConversationTurns(convId, options.brainDir || null);
          return send(out.ok ? 200 : 400, out);
        }
        if (archivedRoute) {
          if (archivedRoute === 'list') {
            if (req.method !== 'GET') return send(405, { ok: false });
            return send(200, await listArchivedConversations({
              fetchImpl: options.fetchImpl, lsAddress: options.lsAddress, lsCsrf: options.lsCsrf,
            }));
          }
          if (req.method !== 'POST') return send(405, { ok: false });
          let payload = {};
          try {
            let body = '';
            req.setEncoding('utf8');
            for await (const chunk of req) {
              body += chunk;
              if (body.length > 512) return send(413, { ok: false });
            }
            if (body) payload = JSON.parse(body);
          } catch { return send(400, { ok: false }); }
          if (!payload || typeof payload.id !== 'string' || !/^[0-9a-f-]{16,64}$/i.test(payload.id)) {
            return send(400, { ok: false, error: '无效的对话 ID' });
          }
          return send(200, await unarchiveConversation(payload.id, {
            fetchImpl: options.fetchImpl, lsAddress: options.lsAddress, lsCsrf: options.lsCsrf,
          }));
        }
        if (updateRoute) {
          if (req.method !== (updateRoute === 'status' ? 'GET' : 'POST')) return send(405, { ok: false });
          let payload = {};
          try {
            let body = '';
            req.setEncoding('utf8');
            for await (const chunk of req) {
              body += chunk;
              if (body.length > 1024) return send(413, { ok: false });
            }
            if (body) payload = JSON.parse(body);
            if (!payload || typeof payload !== 'object' || Array.isArray(payload) ||
                (payload.force !== undefined && typeof payload.force !== 'boolean') ||
                (payload.version !== undefined && typeof payload.version !== 'string')) return send(400, { ok: false });
          } catch { return send(400, { ok: false }); }
          try {
            const cachePath = path.join(path.dirname(resolveStateFilePath(statePathOverride)), 'update.json');
            const manifest = readManifest();
            if (manifest.name !== PLUGIN_ID) return send(400, { ok: false });
            const currentVersion = manifest.version;
            const params = { currentVersion, cachePath, fetchImpl: options.fetchImpl };
            if (updateRoute === 'status') return send(200, getCachedUpdateStatus(cachePath, currentVersion));
            if (updateRoute === 'check') return send(200, await checkForUpdates({ ...params, force: payload.force === true }));
            if (!installed)
              return send(200, { ok: false, error: '请在已安装插件中更新' });
            const targetVersion = payload.version ?? (await checkForUpdates(params)).latestVersion;
            // Serialize the swap too: a poll must never read the gap between renames.
            return await enqueue(async () => {
              const result = await applyUpdate({ ...params, currentVersion: readManifest().version, pluginRoot, targetVersion });
              let installedVersion = null;
              try { installedVersion = readManifest().version; } catch { /* Failed rollback. */ }
              let hotReloaded = false;
              if (result.ok) {
                cachedBundle = null;
                try {
                  const cycle = await runCycle(loadBundles(), 'inject', bridge, true);
                  hotReloaded = confirmedHotReload(cycle.results, targetVersion);
                } catch { /* The next poll retries injection. */ }
              }
              return send(200, { ...result, hotReloaded, runningVersion, installedVersion,
                restartRequired: runningVersion !== installedVersion });
            });
          } catch { return send(500, { ok: false, error: '更新服务暂不可用' }); }
        }
        const file = path.join(path.dirname(resolveStateFilePath(statePathOverride)), 'chronicle.json');
        const revision = state => crypto.createHash('sha256').update(JSON.stringify(state)).digest('hex');
        if (req.method === 'DELETE') {
          const cleared = clearChronicleState(file);
          if (!cleared.ok) return send(500, cleared);
          appliedBatches.clear();
          return send(200, { ...cleared, revision: revision(cleared.state) });
        }
        const permitted = () => readDiskJsonDetailed(resolveStateFilePath(statePathOverride), fs).data?.chronicleConsent === true;
        const deny = () => send(403, { ok: false, error: 'consent_required' });
        if (!permitted()) return deny();
        const body = req.method === 'POST' ? await readJsonBody(req) : null;
        if (req.method === 'POST' && !permitted()) return deny();
        let result = loadChronicleState(file);
        if (!result.ok) return send(500, result);
        const { consentEpoch } = result.state;
        const epoch = req.headers['x-chronicle-epoch'];
        if (req.method === 'POST' && epoch !== undefined && epoch !== String(consentEpoch)) {
          return send(409, { ok: false, error: 'consent_epoch_mismatch', consentEpoch });
        }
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
        const respond = (status, data) => send(status, { ...data, consentEpoch, hostFirstRunDate, hostActiveDates, hostActivity });
        if (result.ok && req.method === 'POST') {
          const batch = req.headers['x-chronicle-batch-id'];
          if (appliedBatches.has(batch)) {
            return respond(200, { ...result, revision: revision(result.state), duplicate: true });
          }
          if (!body || typeof body !== 'object' || typeof body.paused !== 'boolean') return respond(400, { ok: false });
          if (result.state.paused) {
            if (body.paused === false && Object.keys(body).length === 1) {
              result = saveChronicleState({ ...result.state, paused: false }, file);
            } else result.status = 'paused';
          } else if (req.headers['if-match'] && req.headers['if-match'] !== revision(result.state)) {
            return respond(409, { ...result, ok: false, revision: revision(result.state) });
          } else {
            result = saveChronicleState({ ...result.state, ...body, consentEpoch }, file);
          }
          if (batch && result.ok && result.status !== 'paused') {
            appliedBatches.add(batch);
            if (appliedBatches.size > 16) appliedBatches.delete(appliedBatches.values().next().value);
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
        if (!trusted && String(body?.action || 'resolve') !== 'resolve') {
          res.writeHead(403, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          return res.end(JSON.stringify({ ok: false, error: 'forbidden_origin' }));
        }
        const { status, payload } = await handleLocalOpenPayload(body, { brainDir: brainDirOverride });
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(payload));
        return;
      }

      if (req.method === 'GET' && u.pathname === '/api/model-memory') {
        const disk = loadDiskState(statePathOverride);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, memory: disk?.modelEffortMemory || {}, timestamps: disk?._memoryTimestamps || {} }));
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
          updatedAt: body?._updatedAt,
          _memoryTimestamps: body?._memoryTimestamps ?? body?.timestamps,
        });
        const httpStatus = result.status === 'io_error' ? 500 : result.status === 'invalid' ? 400 : 200;
        res.writeHead(httpStatus, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({
          ok: result.ok,
          status: result.status,
          ...(result.error ? { error: result.error } : {}),
          memory: result.memory || {},
          timestamps: result.timestamps || {},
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
    };

    const createServer = options.createServer || ((handler) => http.createServer(handler));
    const held = [];
    const releaseHeld = () => {
      while (held.length) {
        const s = held.pop();
        try { s.close(); } catch {}
      }
    };
    let attempts = 0;
    const tryBind = () => {
      attempts += 1;
      const server = createServer(handleRequest);
      let settled = false;
      server.on('error', () => {
        if (settled) return;
        settled = true;
        releaseHeld();
        resolve(null);
      });
      server.listen(0, '127.0.0.1', () => {
        if (settled) return;
        settled = true;
        const addr = server.address();
        if (!addr || typeof addr === 'string') {
          try { server.close(); } catch {}
          releaseHeld();
          resolve(null);
          return;
        }
        if (isFetchUnsafePort(addr.port) && attempts < 24) {
          held.push(server);
          tryBind();
          return;
        }
        releaseHeld();
        if (isFetchUnsafePort(addr.port)) {
          try { server.close(); } catch {}
          resolve(null);
          return;
        }
        const baseUrl = `http://127.0.0.1:${addr.port}`;
        bridge = {
          port: addr.port,
          nonce: instanceNonce,
          baseUrl,
          url: `${baseUrl}/settings`,
          token,
          close: () => new Promise(done => {
            const timer = setTimeout(() => {
              try { server.closeAllConnections?.(); } finally { done(); }
            }, options.closeGraceMs ?? 2000);
            server.close(() => { clearTimeout(timer); done(); });
          }),
        };
        resolve(bridge);
      });
    };
    tryBind();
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

function* discoverActivePorts() {
  for (const filePath of resolvePortFileCandidates()) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const lines = fs.readFileSync(filePath, 'utf8').trim().split(/\r?\n/);
      const port = Number(lines[0]);
      if (Number.isInteger(port) && port > 0 && port < 65536) {
        yield port;
      }
    } catch {}
  }
}

function isPluginEnabledInHostConfig() {
  try {
    const cfgPath = path.join(os.homedir(), '.gemini', 'config', 'config.json');
    if (!fs.existsSync(cfgPath)) return true;
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8').replace(/^\uFEFF/, ''));
    const entry = cfg?.plugins?.[PLUGIN_ID];
    if (entry && entry.enabled === false) return false;
    if (entry === undefined && cfg?.plugins && typeof cfg.plugins === 'object' && !Array.isArray(cfg.plugins)) {
      return ['orbit-skin.css', 'universe-features.css', 'universe-bundle.js']
        .every(file => fs.existsSync(path.join(PLUGIN_ROOT, 'bundle', file)));
    }
    return true;
  } catch {
    return true;
  }
}

function isEligibleHubTarget(target) {
  if (!target || target.type !== 'page' || !target.webSocketDebuggerUrl) return false;
  if (/^(?:DevTools|chrome-extension:|about:blank|New Tab|Google Chrome|Microsoft Edge|Vite \+|React App|localhost:)/i.test(target.title || '')) return false;
  const url = String(target.url || '');
  if (!url || url.startsWith('devtools://') || url.startsWith('chrome-extension://') || url.startsWith('about:')) {
    return false;
  }
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(url);
}

let cachedBundle = null;
let cachedMtimeKey = '';

export function loadBundles(bundleDir = path.join(PLUGIN_ROOT, 'bundle')) {
  const skinCssPath = path.join(bundleDir, 'orbit-skin.css');
  const featCssPath = path.join(bundleDir, 'universe-features.css');
  const jsPath = path.join(bundleDir, 'universe-bundle.js');
  const metaPath = path.join(bundleDir, 'meta.json');
  const s1 = fs.statSync(skinCssPath);
  const s2 = fs.statSync(featCssPath);
  const s3 = fs.statSync(jsPath);
  const metaStat = fs.statSync(metaPath, { throwIfNoEntry: false });
  const mtimeKey = JSON.stringify([bundleDir, ...[s1, s2, s3, metaStat].map(s => s && [s.mtimeMs, s.size, s.ctimeMs, s.ino])]);
  if (cachedBundle && cachedMtimeKey === mtimeKey) return cachedBundle;

  let version = readDiskJsonDetailed(path.join(bundleDir, '../plugin.json'), fs).data?.version || '0.0.0-unknown';
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (meta?.version) version = String(meta.version);
  } catch {}

  const skinCss = fs.readFileSync(skinCssPath, 'utf8');
  const featCss = fs.readFileSync(featCssPath, 'utf8');
  const js = fs.readFileSync(jsPath, 'utf8');
  const digest = text => crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
  const skinCssHash = digest(skinCss);
  const featCssHash = digest(featCss);
  const jsHash = digest(js);
  const hash = crypto
    .createHash('sha256')
    .update(skinCssHash)
    .update('\n')
    .update(featCssHash)
    .update('\n')
    .update(jsHash)
    .digest('hex')
    .slice(0, 16);
  // Inject the exact snapshot that was hashed.
  cachedBundle = {
    version,
    hash,
    skinCssHash,
    featCssHash,
    jsHash,
    readSkinCss: () => skinCss,
    readFeatCss: () => featCss,
    readJs: () => js,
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
          ws.send(serializeEvaluation(expression, id));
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

export async function injectIntoTarget(target, bundle, bridge = null) {
  return withCdpPage(target.webSocketDebuggerUrl, async (evalJs) => {
    const probe = await evalJs(PROBE_EXPRESSION);
    if (!probe || !probe.ready) return { action: 'skipped_not_ready' };

    if (!probe.isHostPage) return { action: 'skipped_non_host' };
    const diskSettings = loadDiskState();
    if (probe.settings && (probe.settingsRev > 0 || !diskSettings)) {
      const merged = {
        ...probe.settings,
        _consentTimestamps: probe._consentTimestamps,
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
      probe.runtimeReady;
    const conflicts = probe.statsConflict ? ['external_stats_bar'] : [];
    let repaired = false;
    if (jsIntact && !probe.hasSidebarEntry) {
      repaired = await evalJs('Boolean(window.__AGY_ORBITAL__?.repairSidebarEntry?.())');
    }
    const cssIntact = probe.skinCssHash === bundle.skinCssHash && probe.featCssHash === bundle.featCssHash;

    if (jsIntact && bridge && (probe.apiBase !== bridge.baseUrl || probe.apiToken !== bridge.token)) {
      await evalJs(`((baseUrl, syncUrl, token) => {
        if (!${HOST_CHECK}) return;
        window.__HAKIMI_UNIVERSE_API_BASE__ = baseUrl;
        window.__HAKIMI_UNIVERSE_API_TOKEN__ = token;
        window.__AGY_ORBITAL_SYNC_URL__ = syncUrl;
        window.__AGY_ORBITAL_SYNC_TOKEN__ = token;
        try { window.__HAKIMI_UNIVERSE_HUB__?.emit('bridge:updated', { baseUrl }); } catch {}
      })(${JSON.stringify(bridge.baseUrl)}, ${JSON.stringify(bridge.url)}, ${JSON.stringify(bridge.token)})`);
    }

    const isStandbyNow = Boolean(probe.settings && probe.settings.enabled === false);
    if (jsIntact && cssIntact) {
      const action = probe.hasSidebarEntry ? 'intact' : repaired ? 'sidebar_repaired' : 'sidebar_pending';
      return { action, version: probe.version, conflicts };
    }

    if (jsIntact && !cssIntact) {
      const skinCssText = typeof bundle.readSkinCss === 'function' ? bundle.readSkinCss() : bundle.skinCss;
      const featCssText = typeof bundle.readFeatCss === 'function' ? bundle.readFeatCss() : bundle.featCss;
      const cssOnly = await evalJs(`((skinCss, featCss, version, hash, skinCssHash, featCssHash, keepDisabled) => {
        if (!${HOST_CHECK}) return { action: 'skipped_non_host' };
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
      return { action: 'css_synced', ...cssOnly, conflicts };
    }

    const latestDiskSettings = loadDiskState();
    const res = await evalJs(buildInjectionExpression(bundle, latestDiskSettings, bridge));

    if (!latestDiskSettings && res && res.settings) {
      saveDiskState({ ...res.settings, _updatedAt: Date.now() });
    }
    return { action: 'injected', ...res, conflicts };
  });
}

const bindingWatchers = new Map();

export function ensureBindingWatcher(target, {
  WebSocketCtor = globalThis.WebSocket, timeoutMs = 8000, schedule = setTimeout, cancel = clearTimeout,
  persist = handleBindingPersistPayload,
} = {}) {
  const { id, webSocketDebuggerUrl: wsUrl } = target || {};
  if (!id || !wsUrl || target.isHostPage !== true) return;
  const existing = bindingWatchers.get(id);
  if (existing?.wsUrl === wsUrl) return existing;
  existing?.stop();
  let timer, failures = 0;
  const entry = { wsUrl, ws: null, state: 'CONNECTING', stop };
  function stop() {
    if (bindingWatchers.get(id) !== entry) return;
    bindingWatchers.delete(id);
    entry.state = 'STOPPED';
    disconnect();
  }
  bindingWatchers.set(id, entry);

  function disconnect() {
    cancel(timer);
    const ws = entry.ws;
    entry.ws = null;
    try { ws?.close(); } catch {}
  }
  function connect() {
    if (bindingWatchers.get(id) !== entry) return;
    entry.state = 'CONNECTING';
    let ws = null;
    const active = () => entry.ws === ws && bindingWatchers.get(id) === entry;
    function retry() {
      if (!active()) return;
      disconnect();
      entry.state = 'BACKOFF';
      timer = schedule(connect, Math.min(10000, 250 * 2 ** Math.min(failures++, 6)));
    }
    try {
      ws = entry.ws = new WebSocketCtor(wsUrl);
      timer = schedule(retry, timeoutMs);
      ws.addEventListener('error', retry);
      ws.addEventListener('close', retry);
      const pending = new Set([1, 2]);
      let contextsReported = false, mainFrame = target.mainFrameId;
      const defaults = new Map();
      let candidateContext, verifiedContext;
      function verifyMainContext() {
        if (!mainFrame) return;
        for (const [contextId, frame] of defaults) {
          if (frame !== mainFrame) continue;
          candidateContext = contextId;
          verifiedContext = null;
          ws.send(JSON.stringify({ id: 4, method: 'Runtime.evaluate',
            params: { expression: HOST_CHECK, contextId, returnByValue: true } }));
          return;
        }
      }
      ws.addEventListener('open', () => {
        if (!active()) return;
        entry.state = 'HANDSHAKING';
        try {
          ws.send(JSON.stringify({ id: 1, method: 'Runtime.enable', params: {} }));
          ws.send(JSON.stringify({ id: 2, method: 'Runtime.addBinding', params: { name: STATE_BINDING_NAME } }));
        } catch { retry(); }
      }, { once: true });
      ws.addEventListener('message', ev => {
        if (!active()) return;
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.method === 'Runtime.executionContextCreated') {
            if (!contextsReported && !mainFrame) ws.send(JSON.stringify({ id: 3, method: 'Page.getFrameTree' }));
            contextsReported = true;
            const { id, auxData } = msg.params.context;
            if (auxData?.isDefault && auxData.frameId) {
              defaults.set(id, auxData.frameId);
              if (auxData.frameId === mainFrame) verifyMainContext();
            }
          } else if (msg.id === 3) {
            mainFrame = msg.result?.frameTree?.frame?.id || mainFrame;
            verifyMainContext();
          } else if (msg.id === 4) {
            if (msg.result?.result?.value !== true) return stop();
            verifiedContext = candidateContext;
          } else if (msg.method === 'Runtime.executionContextsCleared') {
            stop(); // Navigation requires a fresh host probe.
          } else if (msg.method === 'Runtime.executionContextDestroyed') {
            if (defaults.get(msg.params.executionContextId) === mainFrame) return stop();
            defaults.delete(msg.params.executionContextId);
          } else if (entry.state === 'HANDSHAKING' && pending.has(msg.id)) {
            if (msg.error || !msg.result || typeof msg.result !== 'object') return retry();
            pending.delete(msg.id);
            if (!pending.size) {
              cancel(timer);
              failures = 0;
              entry.state = 'READY';
            }
          } else if (entry.state === 'READY' && msg.method === 'Runtime.bindingCalled' &&
              msg.params?.name === STATE_BINDING_NAME) {
            if (contextsReported && (!verifiedContext || msg.params.executionContextId !== verifiedContext)) return;
            persist(JSON.parse(msg.params.payload));
          }
        } catch {}
      });
    } catch { retry(); }
  }
  connect();
  return entry;
}

function closeAllBindingWatchers() {
  for (const watcher of bindingWatchers.values()) watcher.stop();
}

async function teardownTarget(target) {
  return withCdpPage(target.webSocketDebuggerUrl, async (evalJs) => {
    return evalJs(`(() => {
      if (!${HOST_CHECK}) return { action: 'skipped_non_host' };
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
      ${CLEAR_BRIDGE}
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
  let reachable = null;
  for (const port of new Set(discoverActivePorts())) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`, {
        redirect: 'error', signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) continue;
      const list = await res.json();
      if (!Array.isArray(list)) continue;
      reachable ??= port;
      const targets = list.filter(isEligibleHubTarget);
      if (targets.length) return { port, targets };
    } catch {}
  }
  return { port: reachable, targets: [] };
}

function probeExistingDaemonHealth(port, expectedPid, expectedNonce) {
  if (!Number.isInteger(port) || port <= 0 || port > 65535 || !expectedNonce) return Promise.resolve(false);
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/health', headers: { 'X-Daemon-Nonce': expectedNonce }, timeout: 800 }, (res) => {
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

export async function acquirePidLock(bridge = null, dataDir = path.join(
  os.homedir(), '.gemini', 'antigravity', 'sidecar_data', PLUGIN_ID,
)) {
  const pidFile = path.join(dataDir, 'daemon.pid');
  const nonce = bridge?.nonce || crypto.randomBytes(12).toString('hex');
  const payload = JSON.stringify({ pid: process.pid, port: bridge?.port || 0, nonce, startedAt: Date.now() });
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    for (let attempt = 0; attempt < 3; attempt++) {
      let fd;
      try {
        fd = fs.openSync(pidFile, 'wx');
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        let snapshot;
        try { snapshot = fs.readFileSync(pidFile, 'utf8'); }
        catch (err) {
          if (err.code === 'ENOENT') continue;
          throw err;
        }
        const rec = parsePidLockRecord(snapshot);
        const busy = { acquired: false, pidFile, existingPid: rec?.pid };
        for (let probe = 0; probe < 3; probe++) {
          if (probe) await new Promise(resolve => setTimeout(resolve, 250));
          if (!Number.isInteger(rec?.pid) || rec.pid <= 0) continue;
          if (rec.pid === process.pid) return busy;
          try { process.kill(rec.pid, 0); }
          catch (err) {
            if (err.code === 'ESRCH') continue;
            return busy;
          }
          if (!rec.port || !rec.nonce || await probeExistingDaemonHealth(rec.port, rec.pid, rec.nonce)) return busy;
        }
        // A writer may have completed or another contender replaced the stale record.
        if (!rec && Date.now() - fs.statSync(pidFile).mtimeMs < 2000) return busy;
        // Compare the entire record (including PID and nonce) immediately before unlink.
        if (fs.readFileSync(pidFile, 'utf8') !== snapshot) continue;
        fs.unlinkSync(pidFile);
        continue;
      }
      try { fs.writeFileSync(fd, payload, 'utf8'); }
      finally { fs.closeSync(fd); }
      return { acquired: true, pidFile, nonce };
    }
    return { acquired: false, pidFile, error: 'lock_contention' };
  } catch (error) {
    return { acquired: false, pidFile, error: error.code || error.message };
  }
}

export function releasePidLock(pidFile, nonce) {
  try {
    const rec = parsePidLockRecord(fs.readFileSync(pidFile, 'utf8'));
    if (nonce && rec?.pid === process.pid && rec.nonce === nonce) fs.unlinkSync(pidFile);
  } catch {}
}

export async function runCycle(bundle, mode, bridge = null, attachBindings = false, discover = fetchEligibleTargets) {
  const { port, targets } = await discover();
  if (attachBindings && port > 0) {
    const ids = new Set(targets.map(t => t.id));
    for (const [id, watcher] of bindingWatchers) if (!ids.has(id)) watcher.stop();
  }
  if (!port || targets.length === 0) return { port, count: 0, results: [] };
  const results = [];
  for (const t of targets) {
    try {
      const r = mode === 'teardown' ? await teardownTarget(t) : await injectIntoTarget(t, bundle, bridge);
      if (mode !== 'teardown' && attachBindings && r && !r.error && !r.action?.startsWith('skipped')) {
        ensureBindingWatcher({ ...t, isHostPage: true });
      } else bindingWatchers.get(t.id)?.stop();
      results.push({ id: t.id, title: t.title, ...r });
    } catch (err) {
      bindingWatchers.get(t.id)?.stop();
      results.push({ id: t.id, title: t.title, error: err && err.message ? err.message : String(err) });
    }
  }
  return { port, count: targets.length, results };
}

export async function resolveActiveBundle(
  readBundle,
  isEnabled = isPluginEnabledInHostConfig,
  {
    attempts = 4,
    delayMs = 120,
    sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  } = {},
) {
  for (let i = 0; i < attempts; i++) {
    if (!isEnabled()) return null;
    const bundle = readBundle();
    if (bundle) return bundle;
    if (i + 1 < attempts) await sleep(delayMs);
  }
  return null;
}

async function main() {
  assertWebSocketSupport();
  const args = new Set(process.argv.slice(2));
  const once = args.has('--once');
  const teardown = args.has('--teardown');
  const installed = __dirname === path.join(PLUGIN_ROOT, 'sidecars', 'universe-daemon');
  if (installed) reconcileUpdateJournal(PLUGIN_ROOT);
  const availableBundle = () => {
    try { return loadBundles(); } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      return null;
    }
  };
  const bundle = teardown ? null : await resolveActiveBundle(availableBundle, () => true);

  if (teardown || !bundle) {
    const out = await runCycle(bundle, 'teardown');
    console.log(JSON.stringify({ mode: 'teardown', ...out }, null, 2));
    return;
  }

  if (once) {
    // Preserve any live bridge. The persistent cycle publishes bridge:updated on bind.
    const out = await runCycle(bundle, 'inject', null);
    console.log(JSON.stringify({ mode: 'once', version: bundle.version, hash: bundle.hash, ...out }, null, 2));
    return;
  }

  const enqueue = createInjectionQueue();
  const bridge = await startUnifiedBridgeServer({ enqueue, runningVersion: bundle.version });
  const lock = await acquirePidLock(bridge);
  if (!lock.acquired) {
    if (bridge) bridge.close();
    if (lock.error) throw new Error('Cannot acquire daemon lock: ' + lock.error);
    console.log(`${LOG_PREFIX} Another instance (PID ${lock.existingPid}) is already active; exiting.`);
    return;
  }

  let stopped = false;
  let pollTimer = null;
  let handover;
  const shutdown = () => handover ??= prepareDaemonHandover({
    stopLoops: () => {
      stopped = true;
      clearTimeout(pollTimer);
    },
    drainQueue: enqueue.drain,
    closeBridge: () => {
      closeAllBindingWatchers();
      return bridge?.close();
    },
    releaseLock: () => releasePidLock(lock.pidFile, lock.nonce),
    exitProcess: code => process.exit(code),
  });
  // Only a launcher that promises to respawn the sidecar should pass this flag.
  const supervised = args.has('--supervised-handover');
  if (supervised) process.on('message', message => {
    if (message?.type === 'hakimi:handover') shutdown();
  });
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('exit', () => {
    if (handover) return;
    closeAllBindingWatchers();
    if (bridge) bridge.close();
    releasePidLock(lock.pidFile, lock.nonce);
  });

  console.log(`${LOG_PREFIX} Started v${bundle.version} (hash=${bundle.hash}, pid=${process.pid}, port=${bridge ? bridge.port : 0}).`);

  const daemonStartedAt = Date.now();
  let inFlight = false;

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
      await enqueue(async () => {
        // Retry a failed rollback and tolerate brief ENOENT windows during
        // atomic installer swaps before treating a missing bundle as uninstall.
        const currentBundle = await resolveActiveBundle(() => {
          if (installed) reconcileUpdateJournal(PLUGIN_ROOT);
          return availableBundle();
        }, isPluginEnabledInHostConfig);
        if (!currentBundle) {
          try { await runCycle(cachedBundle || bundle, 'teardown', bridge); }
          finally { shutdown(); }
          return;
        }
        if (supervised && compareVersions(currentBundle.version, bundle.version) === 1) {
          const manifest = JSON.parse(fs.readFileSync(path.join(PLUGIN_ROOT, 'plugin.json'), 'utf8'));
          if (manifest.name === PLUGIN_ID && manifest.version === currentBundle.version) {
            shutdown(); // Drain outside this queued task.
            return;
          }
        }
        const out = await runCycle(currentBundle, 'inject', bridge, true);
        for (const r of out.results) {
          if (r.action === 'injected') {
            console.log(`${LOG_PREFIX} Injected v${r.version} into "${r.title}" (nodes=${r.hostCount}, skinEnabled=${r.enabled}).`);
          }
        }
        if (out.results.length > 0 && out.results.every((r) => !r.error)) {
          nextDelay = STEADY_POLL_INTERVAL_MS;
        }
      });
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
