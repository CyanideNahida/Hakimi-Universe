import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { IMAGE_TYPES, isAssetId } from '../daemon/assets.mjs';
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
export const DEFAULT_COPY_PATH = path.join(REPO_ROOT, 'src', 'skin-orbit', 'copy.json');
export const CORE_SLOTS = ['default', 'cheerful', 'confused', 'serious'];
export const OPTIONAL_SLOTS = ['default-r02', 'happy', 'patrol', 'companion', 'shy', 'angry', 'sleepy', 'family', 'avatar'];
export const KNOWN_SLOTS = [...CORE_SLOTS, ...OPTIONAL_SLOTS];

export const MAX_SINGLE_BYTES = 600 * 1024;
export const MAX_TOTAL_BYTES = 12 * 1024 * 1024;

const EXT_PRIORITY = new Map(Object.keys(IMAGE_TYPES).map((ext, index) => [ext, index]));

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function scanImageDir(group, resolvedDir, warnings, oversizeErrors) {
  const chosen = new Map();
  if (fs.existsSync(resolvedDir) && fs.statSync(resolvedDir).isDirectory()) {
    const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!EXT_PRIORITY.has(ext)) continue;
      const stem = path.basename(entry.name, path.extname(entry.name)).toLowerCase();
      if (!isAssetId(stem)) throw new Error('Invalid asset id in ' + group + ': ' + stem);

      const prio = EXT_PRIORITY.get(ext);
      const prev = chosen.get(stem);
      if (!prev || prio < prev.prio) {
        chosen.set(stem, {
          slot: stem,
          fileName: entry.name,
          fullPath: path.join(resolvedDir, entry.name),
          ext,
          mime: IMAGE_TYPES[ext],
          prio,
        });
      }
    }
  }

  const map = Object.create(null);
  const files = [];
  let totalBytes = 0;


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
    const record = {
      id: slot, group, mime: item.mime, bytes: buf.length,
      hash: createHash('sha256').update(buf).digest('hex'),
    };
    map[slot] = record;
    totalBytes += buf.length;
    files.push({ record, ext: item.ext, data: buf });

    if (buf.length > MAX_SINGLE_BYTES) {
      const msg = `${group} "${item.fileName}" is ${formatKB(buf.length)} (> ${formatKB(MAX_SINGLE_BYTES)}). Recommend compressing to WebP to reduce decode cost.`;
      warnings.push(msg);
      oversizeErrors.push(msg);
    }
  }

  return { map, files, sortedSlots, totalBytes };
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

  const terminalDir = path.resolve(options.terminalDir || path.join(resolvedDir, '..', 'terminal'));
  const spritePack = scanImageDir('sprites', resolvedDir, warnings, oversizeErrors);
  const avatarPack = scanImageDir('avatars', resolvedAvatarsDir, warnings, oversizeErrors);
  const guestPack = scanImageDir('guests', resolvedGuestsDir, warnings, oversizeErrors);
  const terminalPack = scanImageDir('terminal', terminalDir, warnings, oversizeErrors);
  const files = [spritePack, avatarPack, guestPack, terminalPack].flatMap(pack => pack.files);
  const manifest = files.map(file => file.record);
  const spriteConfig = loadOptionalJsonConfig(resolvedDir, 'sprites.json', 'assets/sprites/sprites.json', warnings);
  const guestConfig = loadOptionalJsonConfig(resolvedGuestsDir, 'guests.json', 'assets/guests/guests.json', warnings);
  const guestGroups = groupGuestSlots(guestPack.sortedSlots);

  const combinedBytes = manifest.reduce((sum, entry) => sum + entry.bytes, 0);
  if (combinedBytes > MAX_TOTAL_BYTES) {
    const totalMsg = 'Total image payload exceeds ' + formatKB(MAX_TOTAL_BYTES) + '.';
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
    files,
    manifest,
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
      avatarsBytes: avatarPack.totalBytes,
      guestsBytes: guestPack.totalBytes,
      terminalBytes: terminalPack.totalBytes,
      combinedBytes,
      missingCore,
      mode: count > 0 ? 'external_sprites' : 'hologram_placeholder',
      warnings,
      allowOversize,
    },
  };
}

export function buildAssetManifestSnippet(packed) {
  // The thumbnail is a pre-scaled copy of the default avatar for offline startup.
  const fallback = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'default-avatar.webp'));
  if (fallback.length > 4096) throw new Error('Default avatar thumbnail exceeds 4 KiB');
  const payload = {
    manifest: packed.manifest,
    missingCore: packed.meta.missingCore,
    fallbackAvatar: 'data:image/webp;base64,' + fallback.toString('base64'),
    spriteConfig: packed.spriteConfig,
    guestConfig: packed.guestConfig,
    guestGroups: packed.guestGroups,
  };
  return 'const AGY_ORBITAL_PACKED_ASSETS = ' + JSON.stringify(payload) + ';';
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
      `${LOG_PREFIX} Packed Count : sprites=${packed.meta.count} (raw=${formatKB(packed.meta.totalBytes)}), avatars=${packed.meta.avatarsCount} (raw=${formatKB(packed.meta.avatarsBytes)}), guests=${packed.meta.guestsCount} (raw=${formatKB(packed.meta.guestsBytes)}), combined=${formatKB(packed.meta.combinedBytes)}`,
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
