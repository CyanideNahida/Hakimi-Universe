import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { crc32, inflateRawSync } from 'node:zlib';

export const REPO = 'CyanideNahida/Hakimi-Universe';
export const ALLOWED_HOSTS = new Set(['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com']);
const github = 'https://github.com';
const versionPattern = /^\d+\.\d+\.\d+(?:\.\d+)?(?:-(?:alpha|beta|rc)\.\d+)?$/i;
const sha = data => createHash('sha256').update(data).digest('hex');

const PRE_RANK = { alpha: 1, beta: 2, rc: 3 };
function parseVersion(value) {
  if (typeof value !== 'string') return null;
  const clean = value.replace(/^v/i, '');
  if (!versionPattern.test(clean)) return null;
  const [core, pre] = clean.split('-');
  const nums = core.split('.').map(BigInt);
  if (!pre) return { nums, preRank: 4, preNum: 0n };
  const [tag, num] = pre.toLowerCase().split('.');
  return { nums, preRank: PRE_RANK[tag] || 0, preNum: BigInt(num) };
}

export function compareVersions(a, b) {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 4; i++) {
    const delta = (pa.nums[i] ?? 0n) - (pb.nums[i] ?? 0n);
    if (delta) return delta > 0 ? 1 : -1;
  }
  if (pa.preRank !== pb.preRank) return pa.preRank > pb.preRank ? 1 : -1;
  if (pa.preNum !== pb.preNum) return pa.preNum > pb.preNum ? 1 : -1;
  return 0;
}

export function parseSha256Sums(text, filename) {
  let digest = null;
  for (const line of text.split(/\r?\n/)) {
    const match = /^([a-f\d]{64}) [ *](.+)$/i.exec(line);
    if (match && match[2] === filename) {
      if (digest) return null;
      digest = match[1].toLowerCase();
    }
  }
  return digest;
}

// Only single-volume, non-ZIP64 archives. Never follow existing directory links.
export function extractZipSafe(buf, destDir, { maxEntries = 500, maxTotalBytes = 64 * 1024 ** 2 } = {}) {
  const u16 = i => buf.readUInt16LE(i);
  const u32 = i => buf.readUInt32LE(i);
  let end = buf.length - 22;
  while (end >= Math.max(0, buf.length - 65557) &&
    (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== buf.length)) end--;
  if (end < Math.max(0, buf.length - 65557) || u32(end + 4) || u16(end + 8) !== u16(end + 10))
    throw Error('Invalid ZIP footer');
  const count = u16(end + 10);
  let pos = u32(end + 16);
  const boundary = pos;
  if (count > maxEntries || pos + u32(end + 12) !== end) throw Error('Invalid ZIP directory or entry limit');
  fs.mkdirSync(destDir, { recursive: true });
  const root = path.resolve(destDir);
  if (!fs.lstatSync(root).isDirectory()) throw Error('Unsafe destination');
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || u32(pos) !== 0x02014b50) throw Error('Invalid central header');
    const flags = u16(pos + 8), method = u16(pos + 10), crc = u32(pos + 16);
    const compressed = u32(pos + 20), size = u32(pos + 24), len = u16(pos + 28);
    const local = u32(pos + 42);
    const nameBytes = buf.subarray(pos + 46, pos + 46 + len);
    const name = nameBytes.toString('utf8').replaceAll('\\', '/');
    const dir = name.endsWith('/');
    const parts = (dir ? name.slice(0, -1) : name).split('/');
    if (name.includes('..') || /[:\0\ufffd]/.test(name) ||
        parts.some(p => !p || /[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(p)) ||
        !path.resolve(root, name).startsWith(root + path.sep)) throw Error('Unsafe ZIP path');
    if (((u32(pos + 38) >>> 16) & 0o170000) === 0o120000) throw Error('ZIP symlink');
    pos += 46 + len + u16(pos + 30) + u16(pos + 32);
    total += size;
    if (total > maxTotalBytes || (dir && size)) throw Error('ZIP size limit');
    if (pos > end || flags & 1 || ![0, 8].includes(method) || local + 30 > boundary ||
        u32(local) !== 0x04034b50 || u16(local + 6) !== flags || u16(local + 8) !== method ||
        u16(local + 26) !== len || !buf.subarray(local + 30, local + 30 + len).equals(nameBytes))
      throw Error('Invalid ZIP entry');
    if (!(flags & 8) && (u32(local + 14) !== crc || u32(local + 18) !== compressed || u32(local + 22) !== size))
      throw Error('Inconsistent ZIP header');
    const start = local + 30 + len + u16(local + 28);
    if (start + compressed > boundary) throw Error('Truncated ZIP');
    const raw = buf.subarray(start, start + compressed);
    const data = method === 8 ? inflateRawSync(raw, { maxOutputLength: size || 1 }) : raw;
    if (data.length !== size || crc32(data) !== crc) throw Error('ZIP CRC mismatch');
    let parent = root;
    const file = dir ? null : parts.pop();
    for (const part of parts) {
      parent = path.join(parent, part);
      const stat = fs.lstatSync(parent, { throwIfNoEntry: false });
      if (!stat) fs.mkdirSync(parent);
      else if (!stat.isDirectory()) throw Error('Unsafe ZIP directory');
    }
    if (file) fs.writeFileSync(path.join(parent, file), data, { flag: 'wx' });
  }
  if (pos !== end) throw Error('Invalid ZIP length');
}

export async function safeFetch(url, { fetchImpl = fetch, timeoutMs = 8000, maxBytes = 4 * 1024 ** 2,
  allowHosts = ALLOWED_HOSTS, redirectMode = 'follow', allowLocalHttp = false } = {}) {
  const hosts = new Set(allowHosts);
  function validate(target) {
    const local = ['localhost', '127.0.0.1'].includes(target.hostname);
    const allowed = target.protocol === 'https:' ? hosts.has(target.hostname) && !target.port :
      target.protocol === 'http:' && local && (allowLocalHttp || hosts.has(target.hostname));
    if (!allowed || target.username || target.password) throw Error('Untrusted URL');
    return target;
  }
  let target = validate(new URL(url));
  const signal = AbortSignal.timeout(timeoutMs);
  for (let hops = 0; hops <= 5; hops++) {
    const res = await fetchImpl(target.href, { method: 'GET', redirect: 'manual', signal });
    const location = res.headers?.get('location');
    if ([301, 302, 303, 307, 308].includes(res.status) && location) {
      await res.body?.cancel();
      target = validate(new URL(location, target));
      if (redirectMode === 'manual') return { location: target.href };
      continue;
    }
    if (res.status !== 200 || Number(res.headers?.get('content-length')) > maxBytes) {
      await res.body?.cancel();
      throw Error('Download refused');
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of res.body ?? [Buffer.from(await res.text())]) {
      size += chunk.length;
      if (size > maxBytes) throw Error('Download size limit');
      chunks.push(chunk);
    }
    return { data: Buffer.concat(chunks) };
  }
  throw Error('Too many redirects');
}

function status(currentVersion, latestVersion, checkedAt, cached, repo = REPO, baseUrl = github) {
  return { ok: true, currentVersion, latestVersion, checkedAt, cached,
    updateAvailable: compareVersions(latestVersion, currentVersion) === 1,
    releaseUrl: baseUrl + '/' + repo + '/releases/tag/v' + latestVersion };
}

export function getCachedUpdateStatus(cachePath, currentVersion, repo, baseUrl) {
  try {
    const c = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    if (c.ok === true && c.currentVersion === currentVersion && Number.isSafeInteger(c.checkedAt) &&
        c.checkedAt >= 0 && typeof c.latestVersion === 'string' && versionPattern.test(c.latestVersion))
      return status(currentVersion, c.latestVersion, c.checkedAt, true, repo, baseUrl);
  } catch { /* First check or unreadable cache. */ }
  return { ok: true, currentVersion, cached: false, updateAvailable: false };
}

export async function checkForUpdates({ currentVersion, force = false, cachePath, fetchImpl = fetch,
  repo = REPO, now = Date.now(), ttlMs = 12 * 3600 * 1000, baseUrl = github, allowLocalHttp = false }) {
  const failure = error => ({ ok: false, currentVersion, updateAvailable: false, error, checkedAt: now });
  if (!force) {
    const c = getCachedUpdateStatus(cachePath, currentVersion, repo, baseUrl);
    if (c.cached && now >= c.checkedAt && now - c.checkedAt < ttlMs) return c;
  }
  try {
    const { location, data } = await safeFetch(baseUrl + '/' + repo + '/releases/latest',
      { fetchImpl, allowLocalHttp, redirectMode: 'manual' });
    const text = data?.toString() || '';
    const link = location || text.match(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)/i)?.[1];
    let latest = link?.match(/\/releases\/tag\/v(\d+\.\d+\.\d+(?:\.\d+)?(?:-(?:alpha|beta|rc)\.\d+)?)(?=[/?#]|$)/i)?.[1];
    if (!latest && text.trimStart().startsWith('{')) {
      try { latest = JSON.parse(text).tag_name?.replace(/^v/i, ''); } catch {}
    }
    if (!latest || !versionPattern.test(latest)) return failure('无法解析最新版本信息');
    const result = status(currentVersion, latest, now, false, repo, baseUrl);
    if (cachePath) {
      const tmp = cachePath + '.' + randomUUID();
      try {
        fs.mkdirSync(path.dirname(cachePath), { recursive: true });
        fs.writeFileSync(tmp, JSON.stringify(result), { flag: 'wx', mode: 0o600 });
        fs.renameSync(tmp, cachePath);
      } catch { try { fs.unlinkSync(tmp); } catch {} }
    }
    return result;
  } catch { return failure('检查失败：网络受限或服务未连接'); }
}

const daemon = 'sidecars/universe-daemon/';
// A legacy four-entry swap omits dist entirely. Never mask a damaged primary tree.
export function chunkDirectory(root) {
  const primary = path.join(root, 'dist', 'chunks');
  const dir = fs.lstatSync(primary, { throwIfNoEntry: false }) ? primary : path.join(root, 'bundle', 'chunks');
  if (!fs.lstatSync(dir).isDirectory() || !fs.lstatSync(path.dirname(dir)).isDirectory()) throw Error('Invalid chunk directory');
  return dir;
}

export function validateChunks(root, meta) {
  if (Object.hasOwn(meta, 'chunks')) {
    const names = ['settings', 'diagnostics', 'boot-intro', 'orbital-workbench', 'orbital-feel', 'orbital-pulse'].flatMap(name => [name + '.js', name + '.css']);
    if (!meta.chunks || Object.keys(meta.chunks).length !== names.length) throw Error('Invalid chunk manifest');
    const dir = chunkDirectory(root);
    for (const name of names) {
      const file = path.join(dir, name);
      const stat = fs.lstatSync(file, { throwIfNoEntry: false });
      if (!stat?.isFile() || !stat.size) throw Error('Missing or empty chunk: ' + name);
      const hash = createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16);
      if (hash !== meta.chunks[name]) throw Error('Mismatched chunk SHA-256: ' + name);
    }
  }
}

export function validateStagedPlugin(root, expectedVersion) {
  const read = file => {
    const full = path.join(root, file);
    const stat = fs.lstatSync(full);
    if (!stat.isFile() || !stat.size) throw Error('Invalid runtime file');
    return fs.readFileSync(full);
  };
  const manifest = JSON.parse(read('plugin.json'));
  const meta = JSON.parse(read('bundle/meta.json'));
  if (manifest.name !== 'hakimi-universe' || manifest.version !== expectedVersion || meta.version !== expectedVersion)
    throw Error('Invalid release identity');
  validateChunks(root, meta);
  for (const file of ['main.mjs', 'sidecar.json', 'assets.mjs', 'injection.mjs', 'rpc-client.mjs',
    'faucet-settings.mjs', 'telemetry.mjs', 'local-open.mjs', 'updater.mjs']) read(daemon + file);
  for (const [file, key] of Object.entries({ 'orbit-skin.css': 'skinCssHash',
    'universe-features.css': 'featCssHash', 'universe-bundle.js': 'jsHash' })) {
    if (sha(read('bundle/' + file)).slice(0, 16) !== meta[key]) throw Error('Invalid bundle hash');
  }
  return true;
}

function defaultJournal(root) {
  return path.join(path.dirname(root), '.hakimi-update-journal.json');
}

function writeJournal(file, record) {
  const tmp = file + '.' + randomUUID();
  try {
    fs.writeFileSync(tmp, JSON.stringify(record), { flag: 'wx', mode: 0o600, flush: true });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function pidAlive(pid) {
  try { process.kill(pid, 0); return true; }
  catch (err) { if (err.code !== 'ESRCH') throw err; return false; }
}

export function reconcileUpdateJournal(pluginRoot, {
  journalPath, validate = validateStagedPlugin, ownerAlive = pidAlive,
} = {}) {
  pluginRoot = path.resolve(pluginRoot);
  const file = journalPath || defaultJournal(pluginRoot);
  if (!fs.existsSync(file)) return false;
  const record = JSON.parse(fs.readFileSync(file, 'utf8'));
  const { phase, backupDir, stagingDir, targetVersion, ownerPid } = record;
  const temp = path.dirname(backupDir);
  // Only remove the updater's private sibling tree. Never trust arbitrary journal paths.
  if (record.pluginRoot !== pluginRoot || !versionPattern.test(targetVersion) ||
      !['prepared', 'original_moved', 'replacement_active', 'committed'].includes(phase) ||
      path.dirname(temp) !== path.dirname(pluginRoot) || !temp.startsWith(pluginRoot + '.update-') ||
      backupDir !== path.join(temp, 'previous') || stagingDir !== path.join(temp, 'next')) {
    throw Error('Invalid update journal');
  }
  if (ownerPid && ownerPid !== process.pid &&
      !(Date.now() - record.startedAt > 300000) && ownerAlive(ownerPid)) {
    throw Error('Update still active');
  }
  const stat = dir => fs.lstatSync(dir, { throwIfNoEntry: false });
  for (const dir of [temp, backupDir, stagingDir, pluginRoot]) {
    const entry = stat(dir);
    if (entry && !entry.isDirectory()) throw Error('Unsafe update directory');
  }
  // A crash can fall between either rename and the following phase write.
  if (stat(backupDir)) {
    let valid = false;
    if (stat(pluginRoot)) {
      for (let retry = 0; ; retry++) {
        try {
          valid = validate(pluginRoot, targetVersion) === true;
          break;
        } catch (error) {
          if (['EPERM', 'EBUSY', 'EACCES'].includes(error.code) && retry < 3) {
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40 * (retry + 1));
            continue;
          }
          // Unknown I/O failures are not evidence of corruption.
          if (error.code && !['ENOENT', 'ENOTDIR'].includes(error.code)) throw error;
          break;
        }
      }
      if (!valid) fs.renameSync(pluginRoot, path.join(temp, 'invalid'));
    }
    if (!valid) fs.renameSync(backupDir, pluginRoot);
  } else if (stat(pluginRoot) && (phase === 'replacement_active' || phase === 'committed')) {
    // A crash during cleanup can leave a journal after the backup has gone.
    if (!validate(pluginRoot, targetVersion)) throw Error('Invalid replacement');
  }
  if (!stat(pluginRoot)) throw Error('Installation and backup missing');
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  fs.unlinkSync(file);
  return true;
}

let inFlight = false;
async function renameWithRetry(from, to) {
  for (let attempt = 1; ; attempt++) {
    try {
      return fs.renameSync(from, to);
    } catch (error) {
      if (attempt >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) throw error;
      await new Promise(resolve => setTimeout(resolve, 40 * attempt));
    }
  }
}

export async function applyUpdate({ pluginRoot, currentVersion, targetVersion, cachePath, fetchImpl = fetch,
  repo = REPO, baseUrl = github, allowLocalHttp = false, execPath = process.execPath, journalPath }) {
  if (inFlight) return { ok: false, busy: true, error: '更新正在进行中' };
  if (typeof targetVersion !== 'string' || !versionPattern.test(targetVersion) ||
      compareVersions(targetVersion, currentVersion) !== 1) return { ok: false, error: '无效的更新版本' };
  inFlight = true;
  let temp, journaled = false, backupPending = false;
  try {
    const prefix = baseUrl + '/' + repo + '/releases/download/v' + targetVersion + '/';
    const filename = 'hakimi-universe-v' + targetVersion + '.zip';
    const download = async (file, maxBytes) => (await safeFetch(prefix + file,
      { fetchImpl, allowLocalHttp, timeoutMs: 30000, maxBytes })).data;
    const digest = parseSha256Sums((await download('SHA256SUMS.txt', 65536)).toString(), filename);
    if (!digest) return { ok: false, error: '缺少更新包校验值' };
    const zip = await download(filename, 30 * 1024 ** 2);
    if (sha(zip) !== digest) return { ok: false, error: '更新包 SHA-256 校验失败' };

    pluginRoot = path.resolve(pluginRoot);
    journalPath ||= defaultJournal(pluginRoot);
    reconcileUpdateJournal(pluginRoot, { journalPath });
    if (!fs.lstatSync(pluginRoot).isDirectory()) throw Error('Invalid installation');
    temp = fs.mkdtempSync(pluginRoot + '.update-');
    const unpack = path.join(temp, 'unpack'), next = path.join(temp, 'next'), previous = path.join(temp, 'previous');
    extractZipSafe(zip, unpack);
    fs.mkdirSync(next);
    for (const item of ['plugin.json', 'assets', 'bundle', 'sidecars'])
      await renameWithRetry(path.join(unpack, item), path.join(next, item));
    if (fs.existsSync(path.join(unpack, 'dist'))) {
      await renameWithRetry(path.join(unpack, 'dist'), path.join(next, 'dist'));
    }
    const config = path.join(next, daemon, 'sidecar.json');
    const sidecar = JSON.parse(fs.readFileSync(config, 'utf8'));
    sidecar.command = execPath.split(path.sep).join('/');
    fs.writeFileSync(config, JSON.stringify(sidecar, null, 2) + '\n');
    validateStagedPlugin(next, targetVersion);

    const record = { pluginRoot, backupDir: previous, stagingDir: next, targetVersion,
      startedAt: Date.now(), ownerPid: process.pid };
    const mark = phase => writeJournal(journalPath, { ...record, phase });
    mark('prepared');
    journaled = true;
    await renameWithRetry(pluginRoot, previous);
    backupPending = true;
    try {
      mark('original_moved');
      await renameWithRetry(next, pluginRoot);
      mark('replacement_active');
      validateStagedPlugin(pluginRoot, targetVersion);
      mark('committed');
    } catch (error) {
      if (fs.existsSync(pluginRoot)) await renameWithRetry(pluginRoot, next);
      await renameWithRetry(previous, pluginRoot);
      backupPending = false;
      throw error;
    }
    backupPending = false;
    if (cachePath) { try { fs.unlinkSync(cachePath); } catch {} }
    return { ok: true, version: targetVersion, previousVersion: currentVersion,
      releaseUrl: baseUrl + '/' + repo + '/releases/tag/v' + targetVersion };
  } catch {
    return { ok: false, error: backupPending ? '回滚失败，已保留原安装备份' : '更新失败，请检查网络与安装目录权限' };
  } finally {
    // Never discard the only remaining installation if rollback itself failed.
    if (temp && !backupPending) {
      try {
        if (journaled) reconcileUpdateJournal(pluginRoot, { journalPath });
        else fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
      } catch { /* Retain the journal for the next startup. */ }
    }
    inFlight = false;
  }
}
