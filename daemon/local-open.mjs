import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_BRAIN_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'brain');

export function normalizeLocalFilePath(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let s = raw.trim().replace(/^["'`]+|["'`]+$/g, '');
  if (!s) return '';
  if (/^file:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      s = decodeURIComponent(u.pathname || '');
      if (process.platform === 'win32' && /^\/[A-Za-z]:/.test(s)) s = s.slice(1);
    } catch {
      s = s.replace(/^file:\/\/\/?/i, '');
      try { s = decodeURIComponent(s); } catch {}
    }
  }
  s = s.replace(/#L?\d+(?:-L?\d+)?$/i, '').replace(/#.*$/, '');
  s = s.replace(/:(\d+)(?::\d+)?$/, '');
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
  if (convId && /^[a-z0-9-]{8,64}$/i.test(convId)) {
    const exact = path.join(brainDir, convId);
    if (fs.existsSync(exact)) dirsToScan.push(exact);
  }

  try {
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
    for (const e of entries) {
      if (!dirsToScan.includes(e.full)) dirsToScan.push(e.full);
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
      if (!fs.existsSync(baseFile)) continue;
      try {
        const meta = JSON.parse(fs.readFileSync(path.join(dir, f.name), 'utf8'));
        const combined = slugKey(meta.title || '') + '|' + slugKey(meta.summary || '');
        if (combined.includes(targetSlug)) return baseFile;
      } catch {}
    }
  }
  return '';
}

export function runOsFileAction(action, targetPath) {
  return new Promise((resolve) => {
    if (!targetPath || !fs.existsSync(targetPath)) {
      resolve({ ok: false, error: 'path_not_found', path: targetPath });
      return;
    }
    let isDir = false;
    try { isDir = fs.statSync(targetPath).isDirectory(); } catch {}

    if (process.platform === 'win32') {
      if (action === 'reveal') {
        if (isDir) {
          execFile('explorer.exe', [targetPath], { windowsHide: false }, () =>
            resolve({ ok: true, path: targetPath }),
          );
        } else {
          execFile(
            'explorer.exe',
            [`/select,"${targetPath}"`],
            { windowsHide: false, windowsVerbatimArguments: true },
            () => resolve({ ok: true, path: targetPath }),
          );
        }
        return;
      }
      if (action === 'open') {
        execFile('cmd.exe', ['/d', '/c', 'start', '', targetPath], { windowsHide: true }, (err) => {
          resolve(err ? { ok: false, error: String(err.message), path: targetPath } : { ok: true, path: targetPath });
        });
        return;
      }
      if (action === 'open-with') {
        execFile('rundll32.exe', ['shell32.dll,OpenAs_RunDLL', targetPath], { windowsHide: false }, () => {
          resolve({ ok: true, path: targetPath });
        });
        return;
      }
    } else if (process.platform === 'darwin') {
      const args = action === 'reveal' && !isDir ? ['-R', targetPath] : [targetPath];
      execFile('open', args, () => resolve({ ok: true, path: targetPath }));
      return;
    } else {
      const target = action === 'reveal' && !isDir ? path.dirname(targetPath) : targetPath;
      execFile('xdg-open', [target], () => resolve({ ok: true, path: targetPath }));
      return;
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
