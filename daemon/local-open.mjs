import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_BRAIN_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'brain');

function isWindowsDrivePath(s) {
  return typeof s === 'string' && /^[a-z]:[\\/]/i.test(s) && !/[":]/.test(s.slice(2));
}

function isNativeLocalAbsolute(s) {
  return typeof s === 'string' && !/^[\\/]{2}/.test(s) &&
    (process.platform === 'win32' ? isWindowsDrivePath(s) : path.isAbsolute(s));
}

function isLocalAbsolute(s) {
  return isNativeLocalAbsolute(s) || (process.platform !== 'win32' && isWindowsDrivePath(s));
}

export function normalizeLocalFilePath(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let s = raw.trim().replace(/^["'`]+|["'`]+$/g, '');
  if (!s) return '';
  if (/^file:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      if (u.hostname) return '';
      s = decodeURIComponent(u.pathname || '');
      if (process.platform === 'win32' && /^\/[A-Za-z]:/.test(s)) s = s.slice(1);
      else if (process.platform !== 'win32') s = s.replace(/^\/+/, '/');
    } catch { return ''; }
  }
  if (!isLocalAbsolute(s.replace(/:(\d+)(?::\d+)?$/, ''))) return '';
  if (!fs.existsSync(s)) {
    s = s.replace(/#L\d+(?:-L?\d+)?$/i, '').replace(/:(\d+)(?::\d+)?$/, '');
  }
  if (process.platform === 'win32') {
    s = s.replace(/\//g, '\\');
  }
  return path.normalize(s);
}

function slugKey(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\.[a-z0-9]{1,8}$/i, '')
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '');
}

export function resolveArtifactInBrain(title, convId, brainDirOverride = null) {
  const brainDir = brainDirOverride || DEFAULT_BRAIN_DIR;
  if (!title || !fs.existsSync(brainDir)) return '';
  const targetSlug = slugKey(title);
  if (!targetSlug) return '';

  const dirsToScan = [];
  try {
    if (convId) {
      if (!/^[a-z0-9-]{8,64}$/i.test(convId)) return '';
      const exact = path.join(brainDir, convId);
      if (fs.lstatSync(exact, { throwIfNoEntry: false })?.isDirectory()) dirsToScan.push(exact);
    } else {
      const entries = fs
        .readdirSync(brainDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
        .map((d) => {
          const full = path.join(brainDir, d.name);
          let mtime = 0;
          try { mtime = fs.statSync(full).mtimeMs; } catch {}
          return { full, mtime };
        })
        .sort((a, b) => b.mtime - a.mtime)
        .slice(0, 24);
      for (const entry of entries) dirsToScan.push(entry.full);
    }
  } catch {}

  for (const dir of dirsToScan) {
    let files = [];
    try { files = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const f of files) {
      if (!f.isFile() || f.name.endsWith('.metadata.json')) continue;
      if (slugKey(f.name) === targetSlug) {
        return path.join(dir, f.name);
      }
    }
    for (const f of files) {
      if (!f.isFile() || !f.name.endsWith('.metadata.json')) continue;
      const baseFile = path.join(dir, f.name.replace(/\.metadata\.json$/i, ''));
      try {
        if (!fs.lstatSync(baseFile, { throwIfNoEntry: false })?.isFile()) continue;
        const meta = JSON.parse(fs.readFileSync(path.join(dir, f.name), 'utf8'));
        const combined = slugKey(meta.title || '') + '|' + slugKey(meta.summary || '');
        if (combined.includes(targetSlug)) return baseFile;
      } catch {}
    }
  }
  return '';
}

export function runOsFileAction(action, targetPath, spawnFile = execFile) {
  return new Promise((resolve) => {
    if (!isNativeLocalAbsolute(targetPath) || !fs.existsSync(targetPath)) {
      resolve({ ok: false, error: 'path_not_found', path: targetPath });
      return;
    }
    let isDir = false;
    try { isDir = fs.statSync(targetPath).isDirectory(); } catch {}

    const downgraded = process.platform === 'win32' && !isDir && action === 'open' &&
      /\.(?:exe|bat|cmd|ps1|vbs|vbe|js|jse|wsf|wsh|msi|msp|scr|com|pif|hta|lnk|reg)[. ]*$/i.test(targetPath);
    if (downgraded) action = 'reveal';
    const done = err => resolve(err
      ? { ok: false, error: String(err.message || err), path: targetPath }
      : { ok: true, path: targetPath, ...(downgraded && { downgraded: 'reveal' }) });
    const launch = (command, args, options = {}) => {
      try {
        spawnFile(command, args, options, done)?.once('error', done);
      } catch (error) {
        done(error);
      }
    };
    if (process.platform === 'win32') {
      if (action === 'reveal') {
        return isDir
          ? launch('explorer.exe', [targetPath])
          : launch('explorer.exe', [`/select,"${targetPath}"`], { windowsVerbatimArguments: true });
      }
      if (action === 'open') return launch('explorer.exe', [targetPath]);
      if (action === 'open-with') return launch('rundll32.exe', ['shell32.dll,OpenAs_RunDLL', targetPath]);
    } else if (process.platform === 'darwin') {
      return launch('open', action === 'reveal' && !isDir ? ['-R', targetPath] : [targetPath]);
    } else {
      return launch('xdg-open', [action === 'reveal' && !isDir ? path.dirname(targetPath) : targetPath]);
    }
    resolve({ ok: false, error: 'unsupported_action', path: targetPath });
  });
}

export async function handleLocalOpenPayload(body, options = {}) {
  const action = String(body?.action || 'resolve');
  let targetPath = normalizeLocalFilePath(body?.path || '');
  if ((!targetPath || !fs.existsSync(targetPath)) && body?.artifactTitle) {
    targetPath = resolveArtifactInBrain(
      String(body.artifactTitle),
      String(body.convId || ''),
      options.brainDir || null,
    );
  }
  const exists = Boolean(targetPath && fs.existsSync(targetPath));
  let isDirectory = false;
  if (exists) {
    try { isDirectory = fs.statSync(targetPath).isDirectory(); } catch {}
  }

  if (action === 'resolve') {
    return {
      status: 200,
      payload: {
        ok: exists,
        exists,
        isDirectory,
        path: targetPath,
        name: targetPath ? path.basename(targetPath) : '',
      },
    };
  }

  if (!['reveal', 'open', 'open-with'].includes(action)) {
    return { status: 400, payload: { ok: false, error: 'invalid_action' } };
  }

  const result = await runOsFileAction(action, targetPath);
  return {
    status: 200,
    payload: {
      ...result,
      name: targetPath ? path.basename(targetPath) : '',
      isDirectory,
    },
  };
}
