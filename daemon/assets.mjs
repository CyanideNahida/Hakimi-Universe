import { constants } from 'node:fs';
import { lstat, open, realpath } from 'node:fs/promises';
import path from 'node:path';

export const ASSET_GROUPS = Object.freeze(['sprites', 'avatars', 'guests', 'terminal']);
export const IMAGE_TYPES = Object.freeze({
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
});

export function isAssetId(id) {
  return typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,95}$/.test(id)
    && !/^(?:com[1-9]|lpt[1-9]|con|nul|aux|prn)$/.test(id);
}

export function isTrustedOrigin(origin) {
  const match = typeof origin === 'string' && /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::(\d{1,5}))?$/i.exec(origin);
  return Boolean(match && (!match[1] || (+match[1] > 0 && +match[1] <= 65535)));
}

async function readImage(root, group, id) {
  const dir = path.join(root, group);
  // Reject links at each managed level, including Windows directory junctions.
  if (!(await lstat(root)).isDirectory() || !(await lstat(dir)).isDirectory()) return null;
  const base = await realpath(root);
  if (path.dirname(await realpath(dir)) !== base) return null;
  for (const [extension, mime] of Object.entries(IMAGE_TYPES)) {
    const file = path.join(dir, id + extension);
    let before;
    try {
      before = await lstat(file, { bigint: true });
    } catch (error) {
      if (error.code === 'ENOENT') continue;
      throw error;
    }
    if (!before.isFile() || path.dirname(await realpath(file)) !== path.join(base, group)) return null;
    const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
    try {
      const current = await handle.stat({ bigint: true });
      if (!current.isFile() || current.dev !== before.dev || current.ino !== before.ino) return null;
      return { mime, data: await handle.readFile() };
    } finally {
      await handle.close();
    }
  }
  return null;
}

export async function serveAsset(req, res, { root, verifyToken }) {
  const fail = (code, error) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: false, error }));
  };
  res.setHeader('Vary', 'Origin');
  const origin = req.headers.origin;
  if (!isTrustedOrigin(origin)) return fail(403, 'forbidden_origin');
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'X-Orbital-Token, X-Universe-Token');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }
  if (req.method !== 'GET') return fail(405, 'method_not_allowed');
  const input = req.headers['x-universe-token'] || req.headers['x-orbital-token'];
  if (!verifyToken(input)) return fail(403, 'forbidden');

  // Check the original request target before URL normalization can remove dot segments.
  const match = /^\/api\/asset\/([a-z]+)\/([^/?#]+)$/.exec(req.url);
  if (!match || !ASSET_GROUPS.includes(match[1]) || !isAssetId(match[2])) return fail(400, 'invalid_asset');
  let image;
  try {
    image = await readImage(root, match[1], match[2]);
  } catch {
    // Do not disclose local paths or filesystem errors.
  }
  if (!image) return fail(404, 'not_found');
  res.writeHead(200, {
    'Content-Type': image.mime,
    'Content-Length': image.data.length,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    Vary: 'Origin, X-Universe-Token, X-Orbital-Token',
  });
  res.end(image.data);
}
