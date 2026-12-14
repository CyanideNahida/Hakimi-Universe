import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { LOG_PREFIX } from './locator.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

export const DEFAULT_SPRITES_DIR = path.join(REPO_ROOT, 'assets', 'sprites');
export const DEFAULT_AVATARS_DIR = path.join(REPO_ROOT, 'assets', 'avatars');
export const DEFAULT_GUESTS_DIR = path.join(REPO_ROOT, 'assets', 'guests');
export const DEFAULT_COPY_PATH = path.join(REPO_ROOT, 'src', 'copy.json');
export const CORE_SLOTS = ['default', 'cheerful', 'confused', 'serious'];
export const OPTIONAL_SLOTS = ['default-r02', 'happy', 'patrol', 'companion', 'shy', 'angry', 'sleepy', 'family', 'avatar'];
export const KNOWN_SLOTS = [...CORE_SLOTS, ...OPTIONAL_SLOTS];

export const MAX_SINGLE_BYTES = 600 * 1024;
export const MAX_TOTAL_BYTES = 12 * 1024 * 1024;

const EXT_PRIORITY = new Map([
  ['.webp', 0],
  ['.png', 1],
  ['.jpg', 2],
  ['.jpeg', 3],
]);

const EXT_MIME = new Map([
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
]);

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function scanImageDir(resolvedDir, warnings, warnPrefix, oversizeErrors = []) {
  const chosen = new Map();
  if (fs.existsSync(resolvedDir) && fs.statSync(resolvedDir).isDirectory()) {
    const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!EXT_PRIORITY.has(ext)) continue;
      const stem = path.basename(entry.name, path.extname(entry.name)).toLowerCase();
      if (!stem) continue;

      const prio = EXT_PRIORITY.get(ext);
      const prev = chosen.get(stem);
      if (!prev || prio < prev.prio) {
        chosen.set(stem, {
          slot: stem,
          fileName: entry.name,
          fullPath: path.join(resolvedDir, entry.name),
          ext,
          mime: EXT_MIME.get(ext),
          prio,
        });
      }
    }
  }

  const map = Object.create(null);
  const files = [];
  let totalBytes = 0;
  let totalInlineBytes = 0;

  const sortedSlots = [...chosen.keys()].sort((a, b) => {
    const ia = KNOWN_SLOTS.indexOf(a);
    const ib = KNOWN_SLOTS.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });

  for (const slot of sortedSlots) {
    const item = chosen.get(slot);
    const buf = fs.readFileSync(item.fullPath);
    const dataUri = `data:${item.mime};base64,${buf.toString('base64')}`;
    map[slot] = dataUri;
    totalBytes += buf.length;
    totalInlineBytes += Buffer.byteLength(dataUri, 'utf8');

    files.push({
      slot,
      fileName: item.fileName,
      mime: item.mime,
      rawBytes: buf.length,
      inlineBytes: Buffer.byteLength(dataUri, 'utf8'),
    });

    if (buf.length > MAX_SINGLE_BYTES) {
      const msg = `${warnPrefix} "${item.fileName}" is ${formatKB(buf.length)} (> ${formatKB(MAX_SINGLE_BYTES)}). Recommend compressing to WebP to keep executeJavaScript fast.`;
      warnings.push(msg);
      oversizeErrors.push(msg);
    }
  }

  return { map, files, sortedSlots, totalBytes, totalInlineBytes };
}

function loadOptionalJsonConfig(resolvedDir, fileName, displayPath, warnings) {
  const cfgPath = path.join(resolvedDir, fileName);
  if (!fs.existsSync(cfgPath)) return null;
  try {
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      warnings.push(`${displayPath} did not contain a JSON object; ignoring custom config.`);
      return null;
    }
    return parsed;
  } catch (err) {
    warnings.push(
      `Failed to parse ${displayPath} (${err && err.message ? err.message : String(err)}); falling back to built-in rules.`,
    );
    return null;
  }
}

function groupGuestSlots(sortedSlots) {
  const groups = Object.create(null);
  for (const slot of sortedSlots) {
    let groupId = null;
    if (
      slot === 'claude-code' ||
      slot.startsWith('claude-code-') ||
      slot === 'claude' ||
      slot.startsWith('claude-') ||
      slot === 'guest-claude' ||
      slot.startsWith('guest-claude-')
    ) {
      groupId = 'claude-code';
    } else if (
      slot === 'codex' ||
      slot.startsWith('codex-') ||
      slot === 'gpt' ||
      slot.startsWith('gpt-') ||
      slot === 'guest-gpt' ||
      slot.startsWith('guest-gpt-')
    ) {
      groupId = 'codex';
    } else if (
      slot === 'deepseek' ||
      slot.startsWith('deepseek-') ||
      slot === 'guest-deepseek' ||
      slot.startsWith('guest-deepseek-')
    ) {
      groupId = 'deepseek';
    } else {
      const dashIdx = slot.indexOf('-');
      groupId = dashIdx > 0 ? slot.slice(0, dashIdx) : slot;
    }
    if (!groupId) continue;
    if (!groups[groupId]) groups[groupId] = [];
    groups[groupId].push(slot);
  }
  return groups;
}

export function loadCopyTable(copyPath = DEFAULT_COPY_PATH) {
  const resolved = path.resolve(copyPath);
  const raw = fs.readFileSync(resolved, 'utf8');
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error(`Invalid copy table at ${resolved}`);
  }
  return parsed;
}

export function buildInlineCopySnippet(copy) {
  const payload = copy && typeof copy === 'object' ? copy : loadCopyTable();
  return `const AGY_ORBITAL_COPY = ${JSON.stringify(payload)};`;
}

export function packSprites(spritesDir = DEFAULT_SPRITES_DIR, avatarsDir = null, guestsDir = null, options = {}) {
  const resolvedDir = path.resolve(spritesDir);
  const resolvedAvatarsDir = avatarsDir
    ? path.resolve(avatarsDir)
    : path.resolve(resolvedDir, '..', 'avatars');
  const resolvedGuestsDir = guestsDir
    ? path.resolve(guestsDir)
    : path.resolve(resolvedDir, '..', 'guests');
  const allowOversize = Boolean(options && options.allowOversize === true);
  const warnings = [];
  const oversizeErrors = [];

  const spritePack = scanImageDir(resolvedDir, warnings, 'Sprite', oversizeErrors);
  const avatarPack = scanImageDir(resolvedAvatarsDir, warnings, 'Avatar', oversizeErrors);
  const guestPack = scanImageDir(resolvedGuestsDir, warnings, 'Guest', oversizeErrors);
  const spriteConfig = loadOptionalJsonConfig(resolvedDir, 'sprites.json', 'assets/sprites/sprites.json', warnings);
  const guestConfig = loadOptionalJsonConfig(resolvedGuestsDir, 'guests.json', 'assets/guests/guests.json', warnings);
  const guestGroups = groupGuestSlots(guestPack.sortedSlots);

  const combinedInlineBytes =
    spritePack.totalInlineBytes + avatarPack.totalInlineBytes + guestPack.totalInlineBytes;
  if (combinedInlineBytes > MAX_TOTAL_BYTES) {
    const totalMsg = `Total inline asset payload is ${formatKB(combinedInlineBytes)} (> ${formatKB(MAX_TOTAL_BYTES)}). Recommend compressing assets to WebP.`;
    warnings.push(totalMsg);
    oversizeErrors.push(totalMsg);
  }

  if (oversizeErrors.length > 0 && !allowOversize) {
    const err = new Error(
      `OVERSIZE_ASSET_ERROR: Asset size limit exceeded (pass --allow-oversize to downgrade to warning):\n- ${oversizeErrors.join('\n- ')}`,
    );
    err.code = 'OVERSIZE_ASSET_ERROR';
    err.details = oversizeErrors.slice();
    throw err;
  }

  const missingCore = CORE_SLOTS.filter((slot) => !Object.prototype.hasOwnProperty.call(spritePack.map, slot));
  const count = spritePack.sortedSlots.length;
  const avatarsCount = avatarPack.sortedSlots.length;
  const guestsCount = guestPack.sortedSlots.length;

  return {
    sprites: spritePack.map,
    avatars: avatarPack.map,
    guests: guestPack.map,
    spriteConfig,
    guestConfig,
    guestGroups,
    meta: {
      dir: resolvedDir,
      avatarsDir: resolvedAvatarsDir,
      guestsDir: resolvedGuestsDir,
      count,
      slots: spritePack.sortedSlots,
      avatarsCount,
      avatarSlots: avatarPack.sortedSlots,
      guestsCount,
      guestSlots: guestPack.sortedSlots,
      guestGroups,
      spriteConfigLoaded: Boolean(spriteConfig),
      guestConfigLoaded: Boolean(guestConfig),
      totalBytes: spritePack.totalBytes,
      totalInlineBytes: spritePack.totalInlineBytes,
      avatarsBytes: avatarPack.totalBytes,
      avatarsInlineBytes: avatarPack.totalInlineBytes,
      guestsBytes: guestPack.totalBytes,
      guestsInlineBytes: guestPack.totalInlineBytes,
      combinedBytes: spritePack.totalBytes + avatarPack.totalBytes + guestPack.totalBytes,
      combinedInlineBytes,
      missingCore,
      mode: count > 0 ? 'inline_sprites' : 'hologram_placeholder',
      files: spritePack.files,
      avatarFiles: avatarPack.files,
      guestFiles: guestPack.files,
      warnings,
      allowOversize,
    },
  };
}

export function buildInlineAssetsSnippet(packed) {
  const payload = {
    sprites: packed?.sprites || {},
    avatars: packed?.avatars || {},
    guests: packed?.guests || {},
    spriteConfig: packed?.spriteConfig || null,
    guestConfig: packed?.guestConfig || null,
    guestGroups: packed?.guestGroups || packed?.meta?.guestGroups || {},
    meta: {
      count: packed?.meta?.count || 0,
      slots: packed?.meta?.slots || [],
      avatarsCount: packed?.meta?.avatarsCount || 0,
      avatarSlots: packed?.meta?.avatarSlots || [],
      guestsCount: packed?.meta?.guestsCount || 0,
      guestSlots: packed?.meta?.guestSlots || [],
      guestGroups: packed?.meta?.guestGroups || packed?.guestGroups || {},
      spriteConfigLoaded: Boolean(packed?.meta?.spriteConfigLoaded),
      guestConfigLoaded: Boolean(packed?.meta?.guestConfigLoaded),
      totalBytes: packed?.meta?.totalBytes || 0,
      avatarsBytes: packed?.meta?.avatarsBytes || 0,
      guestsBytes: packed?.meta?.guestsBytes || 0,
      missingCore: packed?.meta?.missingCore || [...CORE_SLOTS],
      mode: packed?.meta?.mode || 'hologram_placeholder',
    },
  };
  return `const AGY_ORBITAL_PACKED_ASSETS = ${JSON.stringify(payload)};`;
}

function parseArgs(argv = process.argv.slice(2)) {
  const opts = { dir: DEFAULT_SPRITES_DIR, json: false, help: false, allowOversize: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dir' || arg === '--sprites-dir') {
      opts.dir = argv[++i] || DEFAULT_SPRITES_DIR;
    } else if (arg.startsWith('--dir=')) {
      opts.dir = arg.slice('--dir='.length);
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--allow-oversize') {
      opts.allowOversize = true;
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    }
  }
  return opts;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMain) {
  const opts = parseArgs();
  if (opts.help) {
    console.log(`${LOG_PREFIX} Usage: node patch/pack-assets.mjs [--dir <spritesDir>] [--json] [--allow-oversize]`);
    process.exit(0);
  }
  let packed;
  try {
    packed = packSprites(opts.dir, null, null, { allowOversize: opts.allowOversize });
  } catch (err) {
    console.error(`${LOG_PREFIX} ERROR: ${err && err.message ? err.message : String(err)}`);
    process.exit(1);
  }
  if (opts.json) {
    console.log(JSON.stringify(packed.meta, null, 2));
  } else {
    console.log(`${LOG_PREFIX} Asset Pack Scan`);
    console.log(`${LOG_PREFIX} Sprites Dir  : ${packed.meta.dir}`);
    console.log(`${LOG_PREFIX} Mode         : ${packed.meta.mode}`);
    console.log(
      `${LOG_PREFIX} Packed Count : sprites=${packed.meta.count} (raw=${formatKB(packed.meta.totalBytes)}), avatars=${packed.meta.avatarsCount} (raw=${formatKB(packed.meta.avatarsBytes)}), guests=${packed.meta.guestsCount} (raw=${formatKB(packed.meta.guestsBytes)}), combinedInline=${formatKB(packed.meta.combinedInlineBytes)}`,
    );
    console.log(
      `${LOG_PREFIX} Slots Found  : ${packed.meta.slots.length ? packed.meta.slots.join(', ') : '(none — holographic SVG core active)'}`,
    );
    console.log(
      `${LOG_PREFIX} Avatars      : ${packed.meta.avatarSlots.length ? packed.meta.avatarSlots.join(', ') : '(none)'}`,
    );
    console.log(
      `${LOG_PREFIX} Guests       : ${packed.meta.guestSlots.length ? packed.meta.guestSlots.join(', ') : '(none — drop claude-code-*.webp / codex-*.webp into assets/guests/)'}`,
    );
    console.log(
      `${LOG_PREFIX} Missing Core : ${packed.meta.missingCore.length ? packed.meta.missingCore.join(', ') : '(none — all 4 core slots ready)'}`,
    );
    for (const w of packed.meta.warnings) {
      console.warn(`${LOG_PREFIX} WARNING: ${w}`);
    }
  }
}
