import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const LOG_PREFIX = '[agy--orbital]';
export const ANCHOR_START = '<!-- AGY-ORBITAL-START -->';
export const ANCHOR_END = '<!-- AGY-ORBITAL-END -->';

export function sha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return {
    sha256: sha256Buffer(buf),
    bytes: buf.length,
    buffer: buf,
  };
}

export function parseCliOptions(argv = process.argv.slice(2)) {
  const opts = {
    installDir: process.env.AGY_ORBITAL_INSTALL_DIR || process.env.ANTIGRAVITY_INSTALL_DIR || null,
    targetHtml: process.env.AGY_ORBITAL_TARGET_HTML || null,
    json: false,
    dryRun: false,
    forceBackup: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--root' || arg === '--install-dir' || arg === '-r') {
      opts.installDir = argv[++i] || null;
    } else if (arg.startsWith('--root=')) {
      opts.installDir = arg.slice('--root='.length);
    } else if (arg.startsWith('--install-dir=')) {
      opts.installDir = arg.slice('--install-dir='.length);
    } else if (arg === '--target' || arg === '--html' || arg === '-t') {
      opts.targetHtml = argv[++i] || null;
    } else if (arg.startsWith('--target=')) {
      opts.targetHtml = arg.slice('--target='.length);
    } else if (arg.startsWith('--html=')) {
      opts.targetHtml = arg.slice('--html='.length);
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--force-backup') {
      opts.forceBackup = true;
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (!arg.startsWith('-') && !opts.installDir && !opts.targetHtml) {
      if (arg.toLowerCase().endsWith('.html')) {
        opts.targetHtml = arg;
      } else {
        opts.installDir = arg;
      }
    }
  }

  return opts;
}

function safeStat(p) {
  try {
    return fs.statSync(p);
  } catch {
    return null;
  }
}

function safeReadDir(p) {
  try {
    return fs.readdirSync(p, { withFileTypes: true });
  } catch {
    return [];
  }
}

function safeReadJson(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

function safeReadText(p) {
  try {
    return fs.readFileSync(p, 'utf8').trim();
  } catch {
    return null;
  }
}

/**
 * Pure Node.js read-only ASAR header & entry reader (zero dependencies).
 * ASAR binary format uses Chromium Pickle headers:
 *   [0..4)  uint32: data size of header-size pickle (typically 4)
 *   [4..8)  uint32: total header pickle byte size (headerSize)
 *   [8..12) uint32: payload size inside header pickle
 *   [12..16) uint32: UTF-8 JSON string byte length
 *   [16..16+jsonLen) UTF-8 JSON file tree
 *   File payloads start at offset (8 + headerSize).
 */
export function inspectAsarArchive(asarPath) {
  const stat = safeStat(asarPath);
  if (!stat?.isFile()) return null;

  const { sha256, bytes } = sha256File(asarPath);
  const fd = fs.openSync(asarPath, 'r');
  try {
    const pre = Buffer.alloc(16);
    fs.readSync(fd, pre, 0, 16, 0);
    const headerSize = pre.readUInt32LE(4);
    const jsonLen = pre.readUInt32LE(12);
    const jsonBuf = Buffer.alloc(jsonLen);
    fs.readSync(fd, jsonBuf, 0, jsonLen, 16);
    const header = JSON.parse(jsonBuf.toString('utf8'));
    const baseOffset = 8 + headerSize;

    const files = [];
    function walk(node, prefix = '') {
      if (node && node.files) {
        for (const [name, child] of Object.entries(node.files)) {
          walk(child, prefix ? `${prefix}/${name}` : name);
        }
      } else if (node) {
        files.push({
          path: prefix,
          size: node.size || 0,
          offset: node.offset !== undefined ? Number(node.offset) : null,
          unpacked: Boolean(node.unpacked),
        });
      }
    }
    walk(header);

    const readEntryText = (relPath) => {
      const parts = relPath.split('/').filter(Boolean);
      let node = header;
      for (const p of parts) {
        if (!node?.files || !node.files[p]) return null;
        node = node.files[p];
      }
      if (node.unpacked || node.offset === undefined) return null;
      const b = Buffer.alloc(node.size);
      fs.readSync(fd, b, 0, node.size, baseOffset + Number(node.offset));
      return b.toString('utf8');
    };

    let packageJson = null;
    try {
      const pkgText = readEntryText('package.json');
      if (pkgText) packageJson = JSON.parse(pkgText);
    } catch {
      packageJson = null;
    }

    const topLevelEntries = Object.keys(header.files || {}).sort();
    const htmlEntries = files
      .filter((f) => /\.html?$/i.test(f.path) && !f.path.startsWith('node_modules/'))
      .map((f) => f.path);

    const distFiles = files.filter((f) => f.path.startsWith('dist/')).map((f) => f.path);

    // Read-only probe of notable renderer/CSP/hook lines inside app.asar dist JS
    const hookSignals = [];
    const distUtils = readEntryText('dist/utils.js') || '';
    const utilsLines = distUtils.split(/\r?\n/);
    const windowLoaderLines = [];
    for (let i = 0; i < utilsLines.length; i += 1) {
      const line = utilsLines[i];
      if (
        /custom-theme-main|contextIsolation|preload:\s*path_1|hubWcv\.webContents\.loadURL|win\.loadURL\s*=|Content-Security-Policy/i.test(
          line,
        )
      ) {
        windowLoaderLines.push(`dist/utils.js:${i + 1}: ${line.trim().slice(0, 220)}`);
      }
    }

    const customScheme = readEntryText('dist/customScheme.js') || '';
    const cspLinesInJs = [];
    for (const rel of ['dist/main.js', 'dist/utils.js', 'dist/customScheme.js', 'dist/webviewBrowser.js', 'dist/remote/remoteWindowSecurity.js']) {
      const src = readEntryText(rel);
      if (!src) continue;
      const srcLines = src.split(/\r?\n/);
      for (let i = 0; i < srcLines.length; i += 1) {
        if (/Content-Security-Policy|trusted-types|require-trusted-types-for/i.test(srcLines[i])) {
          cspLinesInJs.push(`${rel}:${i + 1}: ${srcLines[i].trim().slice(0, 220)}`);
        }
      }
    }

    if (distFiles.includes('dist/custom-theme-main.js')) {
      hookSignals.push('dist/custom-theme-main.js (theme-canvas style/JS dom-ready injector)');
    }
    if (distFiles.some((f) => f.startsWith('dist/meter-'))) {
      hookSignals.push('dist/meter-*.js (gemini-neko-cockpit / context meter)');
    }
    if (distFiles.includes('dist/i18n/i18n-runtime.js')) {
      hookSignals.push('dist/i18n/i18n-runtime.js (incremental zh-CN localization)');
    }

    return {
      asarPath,
      bytes,
      sha256,
      totalEntries: files.length,
      topLevelEntries,
      distFileCount: distFiles.length,
      htmlEntries,
      packageJson,
      hookSignals,
      windowLoaderLines,
      cspLinesInJs,
      hasCustomScheme: Boolean(customScheme),
    };
  } finally {
    fs.closeSync(fd);
  }
}

function resolveInstallLayout(candidateDir) {
  if (!candidateDir) return null;
  const resolved = path.resolve(candidateDir);

  // Architecture 1: VS Code fork layout (resources/app)
  const directApp = path.join(resolved, 'resources', 'app');
  if (safeStat(directApp)?.isDirectory()) {
    return {
      architecture: 'VSCODE_FORK_UNPACKED',
      installDir: resolved,
      resourcesDir: path.join(resolved, 'resources'),
      appDir: directApp,
      asarPath: null,
    };
  }

  // If user passed resources/app directly
  if (
    safeStat(path.join(resolved, 'package.json'))?.isFile() &&
    safeStat(path.join(resolved, 'out'))?.isDirectory()
  ) {
    const maybeInstall = path.resolve(resolved, '..', '..');
    return {
      architecture: 'VSCODE_FORK_UNPACKED',
      installDir: maybeInstall,
      resourcesDir: path.resolve(resolved, '..'),
      appDir: resolved,
      asarPath: null,
    };
  }

  // macOS .app bundle (unpacked or asar)
  const macResources = path.join(resolved, 'Contents', 'Resources');
  if (safeStat(path.join(macResources, 'app'))?.isDirectory()) {
    return {
      architecture: 'VSCODE_FORK_UNPACKED',
      installDir: resolved,
      resourcesDir: macResources,
      appDir: path.join(macResources, 'app'),
      asarPath: null,
    };
  }
  if (safeStat(path.join(macResources, 'app.asar'))?.isFile()) {
    return {
      architecture: 'ELECTRON_HUB_ASAR',
      installDir: resolved,
      resourcesDir: macResources,
      appDir: null,
      asarPath: path.join(macResources, 'app.asar'),
    };
  }

  // Architecture 2: Antigravity 2.x Desktop Hub (resources/app.asar)
  const directAsar = path.join(resolved, 'resources', 'app.asar');
  if (safeStat(directAsar)?.isFile()) {
    return {
      architecture: 'ELECTRON_HUB_ASAR',
      installDir: resolved,
      resourcesDir: path.join(resolved, 'resources'),
      appDir: null,
      asarPath: directAsar,
    };
  }

  // Squirrel-style app-x.y.z subdirectories
  const entries = safeReadDir(resolved)
    .filter((d) => d.isDirectory() && /^app-/i.test(d.name))
    .map((d) => d.name)
    .sort()
    .reverse();
  for (const name of entries) {
    const subApp = path.join(resolved, name, 'resources', 'app');
    if (safeStat(subApp)?.isDirectory()) {
      return {
        architecture: 'VSCODE_FORK_UNPACKED',
        installDir: path.join(resolved, name),
        resourcesDir: path.join(resolved, name, 'resources'),
        appDir: subApp,
        asarPath: null,
      };
    }
    const subAsar = path.join(resolved, name, 'resources', 'app.asar');
    if (safeStat(subAsar)?.isFile()) {
      return {
        architecture: 'ELECTRON_HUB_ASAR',
        installDir: path.join(resolved, name),
        resourcesDir: path.join(resolved, name, 'resources'),
        appDir: null,
        asarPath: subAsar,
      };
    }
  }

  return null;
}

function collectCandidateDirs(overrideInstallDir) {
  const candidates = [];
  const seen = new Set();

  const push = (dir, source) => {
    if (!dir) return;
    const normalized = path.resolve(dir);
    const key = process.platform === 'win32' ? normalized.toLowerCase() : normalized;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({ dir: normalized, source });
  };

  if (overrideInstallDir) {
    push(overrideInstallDir, 'cli/env override');
  }

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
    const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

    push(path.join(localAppData, 'Programs', 'antigravity'), 'win32:%LOCALAPPDATA%\\Programs');
    push(path.join(localAppData, 'Programs', 'Antigravity'), 'win32:%LOCALAPPDATA%\\Programs');
    push(path.join(localAppData, 'Programs', 'Google Antigravity'), 'win32:%LOCALAPPDATA%\\Programs');
    push(path.join(localAppData, 'Antigravity'), 'win32:%LOCALAPPDATA%');
    push(path.join(programFiles, 'Antigravity'), 'win32:%ProgramFiles%');
    push(path.join(programFiles, 'Google', 'Antigravity'), 'win32:%ProgramFiles%\\Google');
    push(path.join(programFiles, 'Google Antigravity'), 'win32:%ProgramFiles%');
    push(path.join(programFilesX86, 'Antigravity'), 'win32:%ProgramFiles(x86)%');
    push(path.join(programFilesX86, 'Google', 'Antigravity'), 'win32:%ProgramFiles(x86)%\\Google');

    const envPath = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
    for (const entry of envPath) {
      if (/antigravity/i.test(entry)) {
        push(entry, 'env:PATH');
        push(path.resolve(entry, '..'), 'env:PATH(parent)');
      }
    }

    const containers = [
      path.join(localAppData, 'Programs'),
      programFiles,
      programFilesX86,
      'D:\\',
      'D:\\Programs',
      'D:\\Program Files',
      'D:\\Software',
      'C:\\',
    ];
    for (const parent of containers) {
      for (const entry of safeReadDir(parent)) {
        if (entry.isDirectory() && /antigravity/i.test(entry.name)) {
          push(path.join(parent, entry.name), `scan:${parent}`);
        }
      }
    }
  } else if (process.platform === 'darwin') {
    push('/Applications/Antigravity.app', 'darwin:/Applications');
    push(path.join(os.homedir(), 'Applications', 'Antigravity.app'), 'darwin:~/Applications');
  } else {
    push('/usr/share/antigravity', 'linux:/usr/share');
    push('/opt/Antigravity', 'linux:/opt');
    push('/opt/antigravity', 'linux:/opt');
  }

  return candidates;
}

function findHtmlFiles(rootDir, maxDepth = 8) {
  const results = [];
  const skipDirs = new Set(['node_modules', '.git', 'locales', 'dictionaries', 'test', 'tests']);

  function walk(currentDir, depth) {
    if (depth > maxDepth) return;
    const entries = safeReadDir(currentDir);
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (skipDirs.has(entry.name.toLowerCase())) continue;
        walk(path.join(currentDir, entry.name), depth + 1);
      } else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
        results.push(path.join(currentDir, entry.name));
      }
    }
  }

  if (safeStat(rootDir)?.isDirectory()) {
    walk(rootDir, 0);
  }
  return results.sort();
}

export function detectWriteAccess(targetPath) {
  const isDirTarget = Boolean(safeStat(targetPath)?.isDirectory());
  const targetDir = isDirTarget ? targetPath : path.dirname(targetPath);
  const result = {
    targetPath,
    targetDir,
    isDirTarget,
    targetExists: Boolean(safeStat(targetPath)),
    fileReadable: false,
    fileWritable: false,
    dirWritable: false,
    requiresElevation: false,
    errors: [],
  };

  if (!result.targetExists) {
    result.errors.push(`Target path does not exist: ${targetPath}`);
    return result;
  }

  if (!isDirTarget) {
    try {
      const fd = fs.openSync(targetPath, 'r');
      fs.closeSync(fd);
      result.fileReadable = true;
    } catch (err) {
      result.errors.push(`Read check failed (${err.code || 'ERR'}): ${err.message}`);
    }

    try {
      const fd = fs.openSync(targetPath, 'r+');
      fs.closeSync(fd);
      result.fileWritable = true;
    } catch (err) {
      result.errors.push(`File write check failed (${err.code || 'ERR'}): ${err.message}`);
      if (err.code === 'EACCES' || err.code === 'EPERM') {
        result.requiresElevation = true;
      }
    }
  } else {
    result.fileReadable = true;
  }

  const probeFile = path.join(
    targetDir,
    `.agy-orbital-write-probe-${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`,
  );
  try {
    fs.writeFileSync(probeFile, 'probe', { flag: 'wx' });
    fs.unlinkSync(probeFile);
    result.dirWritable = true;
    if (isDirTarget) result.fileWritable = true;
  } catch (err) {
    result.errors.push(`Directory write check failed (${err.code || 'ERR'}): ${err.message}`);
    if (err.code === 'EACCES' || err.code === 'EPERM') {
      result.requiresElevation = true;
    }
    try {
      if (safeStat(probeFile)) fs.unlinkSync(probeFile);
    } catch {
      // ignore
    }
  }

  return result;
}

export function locateAntigravity(options = {}) {
  const searchedCandidates = [];

  if (options.targetHtml) {
    const targetPath = path.resolve(options.targetHtml);
    if (!safeStat(targetPath)?.isFile()) {
      throw new Error(`${LOG_PREFIX} Target HTML not found: ${targetPath}`);
    }
    let cur = path.dirname(targetPath);
    let installDir = null;
    let appDir = null;
    let resourcesDir = null;
    for (let i = 0; i < 10; i += 1) {
      if (
        safeStat(path.join(cur, 'product.json'))?.isFile() ||
        safeStat(path.join(cur, 'package.json'))?.isFile()
      ) {
        if (
          path.basename(cur).toLowerCase() === 'app' &&
          path.basename(path.dirname(cur)).toLowerCase() === 'resources'
        ) {
          appDir = cur;
          resourcesDir = path.dirname(cur);
          installDir = path.resolve(cur, '..', '..');
          break;
        }
      }
      const next = path.dirname(cur);
      if (next === cur) break;
      cur = next;
    }

    const pkgJson = appDir ? safeReadJson(path.join(appDir, 'package.json')) : null;
    const productJson = appDir ? safeReadJson(path.join(appDir, 'product.json')) : null;

    return {
      found: true,
      architecture: 'TARGET_HTML_OVERRIDE',
      source: 'targetHtml override',
      installDir,
      resourcesDir,
      appDir,
      asarPath: null,
      asarInfo: null,
      electronVersion: installDir ? safeReadText(path.join(installDir, 'version')) : null,
      version: productJson?.ideVersion || productJson?.version || pkgJson?.version || 'unknown',
      vscodeVersion: pkgJson?.version || null,
      productJson,
      packageJson: pkgJson,
      resourcesEntries: resourcesDir ? safeReadDir(resourcesDir).map((d) => (d.isDirectory() ? `${d.name}/` : d.name)).sort() : [],
      workbenchHtmlPath: targetPath,
      workbenchCandidates: [targetPath],
      extraHtmlSurfaces: [],
      allHtmlFiles: appDir ? findHtmlFiles(appDir) : [targetPath],
      searchedCandidates,
    };
  }

  const candidates = collectCandidateDirs(options.installDir);
  let matched = null;

  for (const item of candidates) {
    const resolved = resolveInstallLayout(item.dir);
    searchedCandidates.push({
      dir: item.dir,
      source: item.source,
      matched: Boolean(resolved),
      architecture: resolved?.architecture || null,
    });
    if (resolved && !matched) {
      matched = { ...resolved, source: item.source };
    }
  }

  if (!matched) {
    return {
      found: false,
      architecture: null,
      source: null,
      installDir: null,
      resourcesDir: null,
      appDir: null,
      asarPath: null,
      asarInfo: null,
      electronVersion: null,
      version: null,
      vscodeVersion: null,
      productJson: null,
      packageJson: null,
      resourcesEntries: [],
      workbenchHtmlPath: null,
      workbenchCandidates: [],
      extraHtmlSurfaces: [],
      allHtmlFiles: [],
      searchedCandidates,
    };
  }

  const { architecture, installDir, resourcesDir, appDir, asarPath, source } = matched;
  const electronVersion = safeReadText(path.join(installDir, 'version'));
  const resourcesEntries = resourcesDir
    ? safeReadDir(resourcesDir)
        .map((d) => (d.isDirectory() ? `${d.name}/` : d.name))
        .sort()
    : [];

  if (architecture === 'ELECTRON_HUB_ASAR') {
    const asarInfo = inspectAsarArchive(asarPath);
    const pkgJson = asarInfo?.packageJson || null;
    const diskHtmlFiles = findHtmlFiles(resourcesDir, 4);
    return {
      found: true,
      architecture,
      source,
      installDir,
      resourcesDir,
      appDir: null,
      asarPath,
      asarInfo,
      electronVersion,
      version: pkgJson?.version || 'unknown',
      vscodeVersion: null,
      productJson: null,
      packageJson: pkgJson,
      resourcesEntries,
      workbenchHtmlPath: null,
      workbenchCandidates: [],
      extraHtmlSurfaces: diskHtmlFiles,
      allHtmlFiles: diskHtmlFiles,
      searchedCandidates,
    };
  }

  const pkgJson = safeReadJson(path.join(appDir, 'package.json'));
  const productJson = safeReadJson(path.join(appDir, 'product.json'));

  const knownWorkbenchRelPaths = [
    path.join('out', 'vs', 'code', 'electron-browser', 'workbench', 'workbench.html'),
    path.join('out', 'vs', 'code', 'electron-sandbox', 'workbench', 'workbench.html'),
    path.join('out', 'vs', 'workbench', 'workbench.html'),
  ];

  const workbenchCandidates = [];
  for (const rel of knownWorkbenchRelPaths) {
    const full = path.join(appDir, rel);
    if (safeStat(full)?.isFile()) {
      workbenchCandidates.push(full);
    }
  }

  const allHtmlFiles = findHtmlFiles(appDir);
  for (const htmlFile of allHtmlFiles) {
    const base = path.basename(htmlFile).toLowerCase();
    if (base === 'workbench.html' && !workbenchCandidates.includes(htmlFile)) {
      workbenchCandidates.push(htmlFile);
    }
  }

  const workbenchHtmlPath = workbenchCandidates[0] || null;

  const extraHtmlSurfaces = allHtmlFiles.filter((file) => {
    if (file === workbenchHtmlPath) return false;
    const rel = path.relative(appDir, file).replace(/\\/g, '/').toLowerCase();
    const base = path.basename(file).toLowerCase();
    return (
      base.includes('cascade') ||
      base.includes('workbench') ||
      base.includes('jetski') ||
      base.includes('agent') ||
      base.includes('chat') ||
      rel.includes('electron-browser') ||
      rel.includes('electron-sandbox') ||
      rel.includes('antigravity') ||
      rel.includes('webview/pre/')
    );
  });

  const version =
    productJson?.antigravityVersion ||
    productJson?.ideVersion ||
    productJson?.releaseVersion ||
    productJson?.version ||
    pkgJson?.version ||
    'unknown';

  return {
    found: true,
    architecture,
    source,
    installDir,
    resourcesDir,
    appDir,
    asarPath: null,
    asarInfo: null,
    electronVersion,
    version,
    vscodeVersion: pkgJson?.version || null,
    productJson,
    packageJson: pkgJson,
    resourcesEntries,
    workbenchHtmlPath,
    workbenchCandidates,
    extraHtmlSurfaces,
    allHtmlFiles,
    searchedCandidates,
  };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const opts = parseCliOptions();
  const info = locateAntigravity(opts);
  const summary = {
    found: info.found,
    architecture: info.architecture,
    source: info.source,
    installDir: info.installDir,
    resourcesDir: info.resourcesDir,
    appDir: info.appDir,
    asarPath: info.asarPath,
    version: info.version,
    electronVersion: info.electronVersion,
    vscodeVersion: info.vscodeVersion,
    workbenchHtmlPath: info.workbenchHtmlPath,
    workbenchCandidates: info.workbenchCandidates,
    extraHtmlSurfaces: info.extraHtmlSurfaces,
    totalHtmlFiles: info.allHtmlFiles.length,
  };
  console.log(JSON.stringify(summary, null, 2));
}
