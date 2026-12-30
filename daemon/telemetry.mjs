import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRpcClient } from './rpc-client.mjs';

const BRAIN_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'brain');
function resolveTranscriptPath(convId, root) {
  if (typeof convId !== 'string' || !/^[0-9a-f-]{16,64}$/i.test(convId)) return null;
  try {
    const base = fs.realpathSync(root || BRAIN_DIR);
    const file = path.join(base, convId, '.system_generated', 'logs', 'transcript.jsonl');
    if (path.relative(file, fs.realpathSync(file)) || !fs.lstatSync(file).isFile()) return null;
    return file;
  } catch { return null; }
}
const transcriptCache = new Map();
const metaCache = new Map();
const modelMapCache = { ts: 0, map: new Map(), pending: null };
let lastForcedRefreshTs = -Infinity;

function environmentCredentials() {
  return { lsAddress: process.env.ANTIGRAVITY_LS_ADDRESS, lsCsrf: process.env.ANTIGRAVITY_CSRF_TOKEN };
}

let resolver = environmentCredentials;
let credentials = { lsGeneration: 0 };
let discovering, failures = 0, lastDiscovery = -Infinity;

export function configureLsDiscovery({ resolver: source, discoverCredentials } = {}) {
  resolver = source || discoverCredentials || environmentCredentials;
  discovering = null;
  lastDiscovery = -Infinity;
  setCredentials({});
}

function setCredentials({ lsAddress, lsCsrf }) {
  credentials = Object.freeze({ lsAddress, lsCsrf, lsGeneration: credentials.lsGeneration + 1 });
  failures = 0;
  metaCache.clear();
  modelMapCache.map = new Map();
  modelMapCache.ts = 0;
  modelMapCache.pending = null;
  lastForcedRefreshTs = -Infinity;
  callLsRpc = createRpcClient(requestLs);
}

export async function resolveLsCredentials(refresh = false) {
  if (discovering) { await discovering; return credentials; }
  if ((!refresh && credentials.lsAddress) || Date.now() - lastDiscovery < 10000) return credentials;
  const previous = credentials;
  if (refresh) lastDiscovery = Date.now();
  const pending = Promise.resolve().then(resolver).then(next => {
    if (previous === credentials && next?.lsAddress && next?.lsCsrf &&
        (next.lsAddress !== previous.lsAddress || next.lsCsrf !== previous.lsCsrf)) setCredentials(next);
  }).catch(() => {}).finally(() => {
    if (discovering === pending) {
      discovering = null;
      if (!credentials.lsAddress) lastDiscovery = Date.now();
    }
  });
  discovering = pending;
  await pending;
  return credentials;
}

async function fetchLs(route, body, csrfHeader, timeoutMs, options = {}) {
  const fixed = options.lsAddress !== undefined || options.lsCsrf !== undefined;
  let current = fixed ? options : await resolveLsCredentials();
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!current?.lsAddress || !current.lsCsrf) return null;
    let response, error;
    try {
      response = await (options.fetchImpl || fetch)('http://' + current.lsAddress + '/' + route, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
        headers: { 'Content-Type': 'application/json', [csrfHeader]: current.lsCsrf,
          ...(csrfHeader === 'x-antigravity-csrf-token' ? { 'Connect-Protocol-Version': '1' } : {}) },
        body: JSON.stringify(body),
      });
    } catch (err) { error = err; }
    const rejected = [401, 403].includes(response?.status);
    if (!fixed && current === credentials) failures = error || rejected ? failures + 1 : 0;
    if (!fixed && !attempt && (rejected || (error && (failures >= 2 || current !== credentials)))) {
      const next = current === credentials ? await resolveLsCredentials(true) : credentials;
      if (next !== current) {
        current = next;
        continue;
      }
    }
    if (error) throw error;
    return response;
  }
}

function parseDurationMs(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const m = raw.trim().match(/^([\d.]+)s$/i);
    if (m) return Math.round(parseFloat(m[1]) * 1000);
  }
  return 0;
}

// Compare only the old prefix, even when the file has grown.
function fingerprint(fd, offset) {
  const size = offset <= 65536 ? offset : 256;
  const starts = offset <= 65536 ? [0] :
    Array.from({ length: 8 }, (_, i) => Math.floor((offset - size) * i / 7));
  const bytes = Buffer.alloc(size * starts.length);
  for (const [index, start] of starts.entries()) {
    if (fs.readSync(fd, bytes, index * size, size, start) !== size) throw Error('Transcript changed during read');
  }
  return createHash('sha256').update(bytes).digest();
}

function readTranscriptLines(fd, lastOffset, size, tail, consume) {
  // Keep raw bytes until a newline so split UTF-8 sequences survive appends.
  const chunk = Buffer.allocUnsafe(65536);
  while (lastOffset < size) {
    const n = fs.readSync(fd, chunk, 0, Math.min(chunk.length, size - lastOffset), lastOffset);
    if (!n) throw Error('Transcript changed during read');
    lastOffset += n;
    const bytes = Buffer.concat([tail, chunk.subarray(0, n)]);
    const end = bytes.lastIndexOf(10) + 1;
    for (const line of bytes.toString('utf8', 0, end).split('\n')) consume(line);
    tail = Buffer.from(bytes.subarray(end));
  }
  return tail;
}

export function parseTranscript(convId, brainDirOverride = null) {
  const empty = {
    exists: false,
    rounds: 0,
    steps: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    contextTokens: 0,
    lastOutputTokens: 0,
    compactions: 0,
    cacheHitPct: null,
    model: '',
    mtimeMs: 0,
    size: 0,
  };
  const fp = resolveTranscriptPath(convId, brainDirOverride);
  if (!fp) return empty;
  let fd;
  try {
    if (!fs.existsSync(fp)) return empty;
    const st = fs.statSync(fp);
    const cacheKey = fp;
    const cached = transcriptCache.get(cacheKey);
    const identity = [st.dev, st.ino, st.birthtimeMs].join(':');
    const same = cached?.identity === identity;
    // Only growth may reuse totals. A same-size timestamp change always reparses.
    if (same && cached.lastOffset === st.size && cached.mtimeMs === st.mtimeMs && cached.ctimeMs === st.ctimeMs) {
      return cached.data;
    }
    fd = fs.openSync(fp, 'r');
    const append = same && st.size > cached.lastOffset &&
      (cached.lastOffset <= 65536 || cached.appends < 15) &&
      cached.fingerprint.equals(fingerprint(fd, cached.lastOffset));
    const sample = fingerprint(fd, st.size);
    const out = { ...structuredClone(append ? cached.totals : empty), exists: true, mtimeMs: st.mtimeMs, size: st.size };
    let lastOffset = append ? cached.lastOffset : 0;
    let tail = append ? cached.tail : Buffer.alloc(0);
    function consume(ln) {
      const s = ln.trim();
      if (!s) return;
      try {
        const obj = JSON.parse(s);
        if (typeof obj.step_index === 'number' && obj.step_index + 1 > out.steps) {
          out.steps = obj.step_index + 1;
        }
        const t = obj.type || '';
        if (t === 'USER_INPUT') out.rounds += 1;
        else if (t === 'CHECKPOINT' || t === 'COMPACTION') out.compactions += 1;
        else if (t === 'PLANNER_RESPONSE') {
          const i = Number(obj.input_tokens) || 0;
          const c = Number(obj.cache_read_tokens) || 0;
          const o = Number(obj.output_tokens) || 0;
          out.inputTokens += i;
          out.cacheReadTokens += c;
          out.outputTokens += o;
          if (i + c > 0) {
            out.contextTokens = i + c;
            out.lastOutputTokens = o;
          }
          if (obj.model) out.model = String(obj.model);
        }
      } catch {}
    }
    tail = readTranscriptLines(fd, lastOffset, st.size, tail, consume);
    lastOffset = st.size;
    // A valid final record without LF counts now, but is replayed only once on append.
    const totals = structuredClone(out);
    if (tail.length) consume(tail.toString('utf8'));
    if (append && out.compactions > cached.totals.compactions) {
      transcriptCache.delete(cacheKey);
      return parseTranscript(convId, brainDirOverride);
    }
    out.totalTokens = out.inputTokens + out.cacheReadTokens + out.outputTokens;
    const denom = out.inputTokens + out.cacheReadTokens;
    out.cacheHitPct = denom > 0 ? Math.min(100, Math.round((out.cacheReadTokens / denom) * 1000) / 10) : null;
    if (out.rounds === 0 && out.steps > 0) out.rounds = 1;
    transcriptCache.set(cacheKey, { appends: append && cached.lastOffset > 65536 ? cached.appends + 1 : 0,
      identity, mtimeMs: st.mtimeMs, ctimeMs: st.ctimeMs, lastOffset, fingerprint: sample, tail, totals, data: out });
    if (transcriptCache.size > 60) {
      const firstKey = transcriptCache.keys().next().value;
      transcriptCache.delete(firstKey);
    }
    return out;
  } catch {
    return empty;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

async function requestLs(method, body, timeoutMs = 2500) {
  try {
    const res = await fetchLs('exa.language_server_pb.LanguageServerService/' + method,
      body, 'x-codeium-csrf-token', timeoutMs);
    return res?.ok ? await res.json() : null;
  } catch { return null; }
}
let callLsRpc = createRpcClient(requestLs);

async function getModelLabelMap(force = false) {
  if (modelMapCache.pending) return modelMapCache.pending;
  const now = Date.now();
  if (now - lastForcedRefreshTs <= 15000 ||
      (!force && modelMapCache.map.size > 0 && now - modelMapCache.ts < 300000)) {
    return modelMapCache.map;
  }
  if (force) lastForcedRefreshTs = now;
  const pending = modelMapCache.pending = refreshModelLabelMap(now).finally(() => {
    if (modelMapCache.pending === pending) modelMapCache.pending = null;
  });
  return modelMapCache.pending;
}

async function refreshModelLabelMap(now, generation = credentials) {
  const res = await callLsRpc('GetCascadeModelConfigData', {});
  const configs = Array.isArray(res?.clientModelConfigs) ? res.clientModelConfigs : [];
  if (generation === credentials && configs.length > 0) {
    const next = new Map();
    for (const c of configs) {
      const label = c?.label || '';
      if (!label) continue;
      for (const id of [c.modelOrAlias?.model, c.modelOrAlias?.alias, c.modelId]) {
        if (id) next.set(String(id), String(label));
      }
      next.set(String(label).toLowerCase(), String(label));
    }
    modelMapCache.map = next;
    modelMapCache.ts = now;
  }
  return modelMapCache.map;
}

async function getGeneratorMeta(convId, sig) {
  const now = Date.now();
  const cached = metaCache.get(convId);
  if (cached && cached.sig === sig && now - cached.ts < 1500) {
    return cached.data;
  }
  const empty = {
    maxContextTokens: 0,
    estimatedTokensUsed: 0,
    lastOutputTokens: 0,
    modelLabel: '',
    ttftMs: 0,
    tokPerSec: 0,
    groups: [],
  };
  const generation = await resolveLsCredentials();
  if (!generation.lsAddress || !convId) return empty;
  const [gmRes, cachedMap] = await Promise.all([
    callLsRpc('GetCascadeTrajectoryGeneratorMetadata', {
      cascadeId: convId,
      generatorMetadataOffset: 0,
      includeMessages: false,
    }),
    getModelLabelMap(),
  ]);
  const list = Array.isArray(gmRes?.generatorMetadata) ? gmRes.generatorMetadata : [];
  let maxContextTokens = 0;
  let estimatedTokensUsed = 0;
  let lastOutputTokens = 0;
  let modelLabel = '';
  let ttftMs = 0;
  let groups = [];
  const speedSamples = [];
  const fallbackSamples = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const item = list[i];
    const cm = item?.chatModel;
    if (!cm) continue;
    if (!modelLabel) {
      const mEnum =
        item?.plannerConfig?.requestedModel?.model ||
        item?.plannerConfig?.requestedModel?.alias ||
        cm.model ||
        cm.modelId ||
        '';
      const rawLbl = cm.modelDisplayName || item?.plannerConfig?.modelName || cm.responseModel || '';
      const modelMap = generation !== credentials ? await getModelLabelMap() : mEnum && !cachedMap.has(String(mEnum))
        ? await getModelLabelMap(true)
        : cachedMap;
      modelLabel =
        (mEnum && modelMap.get(String(mEnum))) ||
        (rawLbl && modelMap.get(String(rawLbl).toLowerCase())) ||
        rawLbl ||
        mEnum ||
        '';
    }
    const cwm = cm.chatStartMetadata?.contextWindowMetadata;
    if (cwm) {
      if (!maxContextTokens && Number(cwm.maxContextTokens) > 0) {
        maxContextTokens = Number(cwm.maxContextTokens);
      }
      if (!estimatedTokensUsed && Number(cwm.estimatedTokensUsed) > 0) {
        estimatedTokensUsed = Number(cwm.estimatedTokensUsed);
        const u0 = cm.usage || {};
        lastOutputTokens =
          Number(u0.outputTokens) ||
          (Number(u0.responseOutputTokens) || 0) + (Number(u0.thinkingOutputTokens) || 0);
      }
      if (groups.length === 0 && Array.isArray(cwm.tokenBreakdown?.groups)) {
        groups = cwm.tokenBreakdown.groups
          .map((g) => ({
            name: g.name || g.type || '',
            numTokens: Number(g.numTokens) || 0,
          }))
          .filter((g) => g.numTokens > 0);
      }
    }
    const sm = parseDurationMs(cm.streamingDuration);
    const usage = cm.usage || {};
    const respOut = Number(usage.responseOutputTokens) || 0;
    const thinkOut = Number(usage.thinkingOutputTokens) || 0;
    const ot = respOut > 0 ? respOut : thinkOut === 0 ? Number(usage.outputTokens) || 0 : 0;
    if (sm > 0 && ot > 0) {
      const spd = Math.round((ot / (sm / 1000)) * 10) / 10;
      if (spd > 0 && spd <= 600) {
        if (sm >= 800 && speedSamples.length < 5) speedSamples.push(spd);
        else if (sm >= 450 && fallbackSamples.length < 3) fallbackSamples.push(spd);
      }
    }
    if (!ttftMs) ttftMs = parseDurationMs(cm.timeToFirstToken);
    if (maxContextTokens > 0 && speedSamples.length >= 5 && modelLabel) break;
  }
  const median = (arr) => {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return Math.round((s.length % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2) * 10) / 10;
  };
  const data = {
    maxContextTokens,
    estimatedTokensUsed,
    lastOutputTokens,
    modelLabel,
    ttftMs,
    tokPerSec: speedSamples.length ? median(speedSamples) : median(fallbackSamples),
    groups,
  };
  if (generation === credentials) metaCache.set(convId, { ts: now, sig, data });
  if (metaCache.size > 60) metaCache.delete(metaCache.keys().next().value);
  return data;
}

async function conversationRequest(method, body, options) {
  let decoding = false;
  try {
    const res = await fetchLs('product.v1.ConversationService/' + method,
      body, 'x-antigravity-csrf-token', 4000, options);
    if (!res) return { ok: false, error: '宿主对话服务未就绪' };
    if (!res.ok) return { ok: false, code: 'http', error: '宿主对话服务请求失败 (HTTP ' + res.status + ')' };
    decoding = true;
    const data = await res.json();
    if (!data || typeof data !== 'object' || Array.isArray(data) || data.error) return invalidResponse();
    return { ok: true, data };
  } catch (error) {
    if (['AbortError', 'TimeoutError'].includes(error.name)) {
      return { ok: false, code: 'timeout', error: '宿主对话服务连接超时' };
    }
    return decoding ? invalidResponse() : { ok: false, code: 'network', error: '宿主对话服务连接失败' };
  }
}

function invalidResponse() {
  return { ok: false, code: 'decode', error: '宿主对话服务响应格式无效' };
}

export async function listArchivedConversations(options = {}) {
  const items = [];
  const seen = new Set();
  let pagesScanned = 0, truncatedReason;
  let pageToken = '';
  for (let page = 0; page < 50; page++) {
    const body = { pageSize: 100, includeArchived: true };
    if (pageToken) body.pageToken = pageToken;
    const result = await conversationRequest('ListConversations', body, options);
    const { data } = result;
    if (!result.ok || (data.conversations !== undefined && !Array.isArray(data.conversations)) ||
        (data.nextPageToken !== undefined && typeof data.nextPageToken !== 'string')) {
      return { ...(result.ok ? invalidResponse() : result), items, conversations: items, pagesScanned, truncated: true, truncatedReason: 'error' };
    }
    pagesScanned++;
    const convs = data.conversations || [];
    for (const c of convs) {
      if (!c || c.annotations?.archived !== true || typeof c.id !== 'string') continue;
      const title = String(c.annotations?.title || c.state?.summary || '未命名对话').trim() || '未命名对话';
      items.push({
        id: c.id,
        title: title.slice(0, 140),
        projectId: typeof c.metadata?.projectId === 'string' ? c.metadata.projectId : '',
        updateTime: typeof c.state?.updateTime === 'string' ? c.state.updateTime : '',
        pinned: c.annotations?.pinned === true,
        starred: c.annotations?.starred === true,
      });
    }
    pageToken = data.nextPageToken || '';
    if (!pageToken) break;
    if (seen.has(pageToken)) {
      truncatedReason = 'repeated_token';
      break;
    }
    seen.add(pageToken);
  }
  items.sort((a, b) => b.updateTime.localeCompare(a.updateTime));
  return { ok: true, items, conversations: items, pagesScanned, truncated: Boolean(pageToken),
    ...(pageToken && { truncatedReason: truncatedReason || 'page_limit' }) };
}

export async function unarchiveConversation(conversationId, options = {}) {
  if (typeof conversationId !== 'string' || !/^[0-9a-f-]{16,64}$/i.test(conversationId)) {
    return { ok: false, error: '无效的对话 ID' };
  }
  const result = await conversationRequest('UpdateConversation', { conversationId, annotations: { archived: false } }, options);
  if (!result.ok) return result;
  const { conversation } = result.data;
  if (conversation?.id !== conversationId || conversation.annotations?.archived === true) return invalidResponse();
  return { ok: true, id: conversationId };
}

const turnsCache = new Map();
const MAX_TURNS_CACHE = 16;
const MAX_TURNS_RETURNED = 500;

export function getConversationTurns(convId, brainDirOverride = null) {
  if (!convId || !/^[0-9a-f-]{16,64}$/i.test(String(convId))) {
    return { ok: false, error: 'invalid_conv_id', turns: [], total: 0, checkpoints: 0 };
  }
  const fp = resolveTranscriptPath(convId, brainDirOverride);
  if (!fp || !fs.existsSync(fp)) {
    return { ok: true, convId, truncated: false, turns: [], total: 0, checkpoints: 0 };
  }
  let fd;
  try {
    fd = fs.openSync(fp, 'r');
    const st = fs.fstatSync(fd);
    const cached = turnsCache.get(fp);
    const identity = [st.dev, st.ino, st.birthtimeMs].join(':');
    const same = cached?.identity === identity;
    if (same && cached.lastOffset === st.size && cached.mtimeMs === st.mtimeMs && cached.ctimeMs === st.ctimeMs) return cached.data;
    const append = same && st.size > cached.lastOffset && (cached.lastOffset <= 65536 || cached.appends < 15) &&
      cached.fingerprint.equals(fingerprint(fd, cached.lastOffset));
    const sample = fingerprint(fd, st.size);
    let { turns, total, checkpoints, pendingCompact } = append ? structuredClone(cached.complete)
      : { turns: [], total: 0, checkpoints: 0, pendingCompact: false };
    function consume(s) {
      if (!s) return;
      let obj;
      try { obj = JSON.parse(s); } catch { return; }
      const t = obj?.type || '';
      if (t === 'CHECKPOINT' || t === 'COMPACTION') {
        checkpoints += 1;
        pendingCompact = true;
        return;
      }
      if (t === 'USER_INPUT') {
        const cleaned = String(obj.content || '')
          .replace(/<ADDITIONAL_METADATA>[\s\S]*$/i, '')
          .replace(/<\/?USER_REQUEST>/gi, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 240);
        if (!cleaned) return;
        turns.push({
          index: total++,
          stepIndex: typeof obj.step_index === 'number' ? obj.step_index : null,
          text: cleaned,
          at: typeof obj.created_at === 'string' ? obj.created_at : '',
          compactedBefore: pendingCompact,
        });
        if (turns.length > MAX_TURNS_RETURNED) turns.shift();
        pendingCompact = false;
      }
    }
    const tail = readTranscriptLines(fd, append ? cached.lastOffset : 0, st.size,
      append ? cached.tail : Buffer.alloc(0), consume);
    const complete = structuredClone({ turns, total, checkpoints, pendingCompact });
    if (tail.length) consume(tail.toString('utf8'));
    const data = { ok: true, convId, total, truncated: total > MAX_TURNS_RETURNED, checkpoints, turns };
    turnsCache.set(fp, { identity, mtimeMs: st.mtimeMs, ctimeMs: st.ctimeMs, lastOffset: st.size,
      fingerprint: sample, tail, complete, data, appends: append && cached.lastOffset > 65536 ? cached.appends + 1 : 0 });
    if (turnsCache.size > MAX_TURNS_CACHE) turnsCache.delete(turnsCache.keys().next().value);
    return data;
  } catch {
    return { ok: true, convId, truncated: false, turns: [], total: 0, checkpoints: 0 };
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

export async function getConversationStats(convId, brainDirOverride = null) {
  if (!convId) return { ok: true, conv: null };
  const parsed = parseTranscript(convId, brainDirOverride);
  const sig = `${parsed.steps}:${parsed.mtimeMs}:${parsed.size}`;
  const gm = await getGeneratorMeta(convId, sig);
  if (!parsed.exists && !gm.estimatedTokensUsed) return { ok: true, conv: null };
  const baseCtx = Math.max(parsed.contextTokens, gm.estimatedTokensUsed || 0);
  const trailingOut = Math.max(parsed.lastOutputTokens || 0, gm.lastOutputTokens || 0);
  const contextTokens = baseCtx > 0 ? baseCtx + trailingOut : 0;
  const contextMaxTokens = gm.maxContextTokens || 1_000_000; // Physical fallback. The stats bar applies its 512K compaction line separately.
  const contextPct =
    contextMaxTokens > 0 ? Math.min(100, Math.round((contextTokens / contextMaxTokens) * 1000) / 10) : null;
  return {
    ok: true,
    conv: {
      id: convId,
      modelLabel: gm.modelLabel || parsed.model || '',
      rounds: parsed.rounds,
      steps: parsed.steps,
      tokPerSec: gm.tokPerSec || 0,
      ttftMs: gm.ttftMs || 0,
      totalTokens: parsed.totalTokens,
      inputTokens: parsed.inputTokens,
      cacheReadTokens: parsed.cacheReadTokens,
      outputTokens: parsed.outputTokens,
      cacheHitPct: parsed.cacheHitPct,
      contextTokens,
      contextMaxTokens,
      contextPct,
      compactions: parsed.compactions,
      groups: gm.groups || [],
    },
  };
}
