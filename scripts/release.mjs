#!/usr/bin/env node
/**
 * Hakimi Universe — Release Decision Helper & Atomic Patch-Note Updater
 *
 * Usage:
 *   node scripts/release.mjs --suggest
 *   node scripts/release.mjs --bump patch --title "Topbar Hotfix" --fixed "..." [--apply]
 *   node scripts/release.mjs --version 1.1.0 --title "New Models" --added "..." --apply
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, '..');

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:\.\d+)?(?:-(?:alpha|beta|rc)\.\d+)?$/i;

export function bumpSemver(current, bumpType) {
  const m = String(current || '').trim().match(SEMVER_RE);
  if (!m) throw new Error(`Invalid current semver: ${current}`);
  let major = Number(m[1]);
  let minor = Number(m[2]);
  let patch = Number(m[3]);
  if (bumpType === 'ga') return m[0].split('-')[0];
  if (bumpType === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (bumpType === 'minor') {
    minor += 1;
    patch = 0;
  } else if (bumpType === 'patch') {
    patch += 1;
  } else if (SEMVER_RE.test(bumpType)) {
    return bumpType;
  } else {
    throw new Error(`Invalid bump type "${bumpType}". Expected patch, minor, major, ga, or X.Y.Z.`);
  }
  return `${major}.${minor}.${patch}`;
}

function isRuntimeOrAssetFile(filePath) {
  const norm = String(filePath || '').replace(/\\/g, '/');
  if (norm.startsWith('src/')) return true;
  if (norm.startsWith('daemon/')) return true;
  if (norm.startsWith('assets/')) return true;
  if (norm === 'scripts/build-and-install.mjs' || norm === 'scripts/pack-assets.mjs') return true;
  return false;
}

function isNonReleaseFile(filePath) {
  const norm = String(filePath || '').replace(/\\/g, '/');
  if (!norm) return true;
  if (norm.startsWith('docs/')) return true;
  if (norm.startsWith('tests/')) return true;
  if (norm.startsWith('.github/')) return true;
  if (norm === 'README.md' || norm === 'CHANGELOG.md' || norm === 'AGENTS.md' || norm === 'NOTICE.md' || norm === 'LICENSE') return true;
  if (norm === 'scripts/release.mjs' || norm === 'scripts/verify-live.mjs') return true;
  return false;
}

/**
 * Classify changed files + commit messages since the last version tag
 * into a SemVer recommendation: 'none' | 'patch' | 'minor' | 'major'.
 */
export function suggestBumpFromDiff({ files = [], addedFiles = [], commits = [] } = {}) {
  const normFiles = files.map((f) => String(f).replace(/\\/g, '/')).filter(Boolean);
  const normAdded = addedFiles.map((f) => String(f).replace(/\\/g, '/')).filter(Boolean);
  const commitText = commits.map((c) => String(c || '')).join('\n');

  if (/(^|\n)[^\n]*BREAKING CHANGE|^[a-z]+(\([^)]+\))?!:/im.test(commitText)) {
    return {
      recommended: 'major',
      reason: 'Detected BREAKING CHANGE or breaking conventional commit marker (!:) since last tag.',
      runtimeFiles: normFiles.filter(isRuntimeOrAssetFile),
    };
  }

  const runtimeFiles = normFiles.filter(isRuntimeOrAssetFile);
  if (runtimeFiles.length === 0) {
    return {
      recommended: 'none',
      reason: normFiles.length === 0
        ? 'No changed files detected since last tag.'
        : 'Only docs, tests, CI, or release tooling changed (zero runtime/UI behavior change).',
      runtimeFiles: [],
    };
  }

  const hasNewFeatureModule = normAdded.some((f) => /^src\/features\/[^/]+\.js$/i.test(f));
  const hasFeatCommit = /(^|\n)feat(\([^)]+\))?:/i.test(commitText);
  if (hasNewFeatureModule || hasFeatCommit) {
    return {
      recommended: 'minor',
      reason: hasNewFeatureModule
        ? 'Detected newly added feature module under src/features/.'
        : 'Detected feat: commit(s) touching runtime/UI source files.',
      runtimeFiles,
    };
  }

  return {
    recommended: 'patch',
    reason: `Detected ${runtimeFiles.length} runtime/skin/daemon/asset change(s) without breaking or new-feature markers (hotfix / bugfix / polish).`,
    runtimeFiles,
  };
}

export function formatChangelogEntry({
  version,
  title,
  date,
  added = [],
  fixed = [],
  improved = [],
  engineering = [],
}) {
  const sections = [];
  const pushSec = (heading, items) => {
    if (!items || items.length === 0) return;
    sections.push(`### ${heading}\n${items.map((item) => `- ${item}`).join('\n')}`);
  };
  pushSec('Added / 新增功能', added);
  pushSec('Fixed / 问题修复', fixed);
  pushSec('Improved / 优化与加固', improved);
  pushSec('Engineering & Tests / 测试加固', engineering);
  if (sections.length === 0) {
    sections.push('### Fixed / 问题修复\n- Maintenance update and stability improvements.');
  }
  return `## v${version} — ${title} (${date})\n\n${sections.join('\n\n')}\n`;
}

export function formatReadmeBullet({
  version,
  title,
  date,
  added = [],
  fixed = [],
  improved = [],
  engineering = [],
}) {
  const lines = [`- **v${version} — ${title} (${date})**`];
  for (const item of added) lines.push(`  - **新增**：${item}`);
  for (const item of fixed) lines.push(`  - **修复**：${item}`);
  for (const item of improved) lines.push(`  - **优化**：${item}`);
  for (const item of engineering) lines.push(`  - **测试与工程**：${item}`);
  if (lines.length === 1) {
    lines.push('  - **维护更新**：稳定性与工程细节优化。');
  }
  return lines.join('\n');
}

export function updateChangelogContent(existing, entryMarkdown) {
  const eol = existing.includes('\r\n') ? '\r\n' : '\n';
  const entry = entryMarkdown.replace(/\r?\n/g, eol);
  const marker = /\r?\n---\r?\n\r?\n/.exec(existing);
  const separator = eol + '---' + eol + eol;
  if (!marker) return existing.trimEnd() + eol + separator + entry;
  const pos = marker.index + marker[0].length;
  return existing.slice(0, pos) + entry + separator + existing.slice(pos);
}

export function updateReadmeContent(existing, { version, testCount, summaryBullet, maxEntries = 3 }) {
  let out = existing;
  out = out.replace(
    /https:\/\/img\.shields\.io\/badge\/Version-v[\d.]+(?:--?[A-Za-z0-9.]+)?-7c6cff/g,
    `https://img.shields.io/badge/Version-v${version.replace(/-/g, '--')}-7c6cff`,
  );
  if (Number.isFinite(testCount) && testCount > 0) {
    out = out.replace(
      /https:\/\/img\.shields\.io\/badge\/Automated%20Tests-\d+%20Passing-22c55e/g,
      `https://img.shields.io/badge/Automated%20Tests-${testCount}%20Passing-22c55e`,
    );
  }

  const sectionRe = /(## Changelog \/ 更新日志\r?\n\r?\n完整历史补丁记录请见 \*\*\[CHANGELOG\.md\]\(CHANGELOG\.md\)\*\*。\r?\n\r?\n)([\s\S]*?)(\r?\n---\r?\n)/;
  const m = out.match(sectionRe);
  if (m) {
    const body = m[2].trimEnd();
    const existingBlocks = body
      .split(/\r?\n(?=- \*\*v\d+\.\d+\.\d+(?:\.\d+)?(?:-[A-Za-z0-9.]+)?)/)
      .map((s) => s.trimEnd())
      .filter(Boolean);
    const merged = [summaryBullet, ...existingBlocks].slice(0, maxEntries).join('\n');
    out = out.replace(sectionRe, `$1${merged}\n$3`);
  }
  return out;
}

function runGit(args, cwd = REPO_ROOT) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function collectGitDelta(cwd = REPO_ROOT) {
  const lastTag = runGit(['describe', '--tags', '--abbrev=0', '--match', 'v*'], cwd);
  const files = new Set();
  const addedFiles = new Set();
  const commits = [];

  if (lastTag) {
    const committed = runGit(['diff', '--name-status', `${lastTag}..HEAD`], cwd);
    for (const line of committed.split(/\r?\n/).filter(Boolean)) {
      const [status, ...rest] = line.split(/\t/);
      const file = rest[rest.length - 1];
      if (!file) continue;
      files.add(file);
      if (status && status.startsWith('A')) addedFiles.add(file);
    }
    const logOut = runGit(['log', `${lastTag}..HEAD`, '--format=%s%n%b'], cwd);
    if (logOut) commits.push(logOut);
  }

  const statusOut = runGit(['status', '--porcelain'], cwd);
  for (const line of statusOut.split(/\r?\n/).filter(Boolean)) {
    const code = line.slice(0, 2);
    const file = line.slice(3).trim().replace(/^"(.*)"$/, '$1');
    if (!file) continue;
    files.add(file);
    if (code.includes('A') || code === '??') addedFiles.add(file);
  }

  return {
    lastTag: lastTag || null,
    files: [...files],
    addedFiles: [...addedFiles],
    commits,
  };
}

export function localTimestamp24h(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function parseTestPassCount(output) {
  const txt = String(output || '');
  const summaryMatch = txt.match(/(?:ℹ|#)\s*pass\s+(\d+)/i);
  if (summaryMatch) return Number(summaryMatch[1]);
  const checkMatches = txt.match(/^\s*(?:✔|ok\s+\d+)/gm);
  return checkMatches ? checkMatches.length : 0;
}

export function runReleaseTestGate(repoRoot = REPO_ROOT) {
  const testFiles = fs.readdirSync(path.join(repoRoot, 'tests'))
    .filter(name => name.endsWith('.test.mjs'))
    .map(name => path.join('tests', name));
  const out = execFileSync(process.execPath, ['--test', ...testFiles], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const passedTests = parseTestPassCount(out);
  if (!passedTests) {
    throw new Error('Release gate failed: unable to parse passing test count from node --test output.');
  }
  return { passedTests, output: out };
}

export function runReleaseBuildGate(repoRoot = REPO_ROOT) {
  execFileSync(process.execPath, [path.join(repoRoot, 'scripts', 'build-and-install.mjs')], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function parseCliArgs(argv) {
  const opts = {
    suggest: false,
    apply: false,
    skipGate: false,
    bump: null,
    version: null,
    title: '',
    date: localTimestamp24h(),
    tests: null,
    added: [],
    fixed: [],
    improved: [],
    engineering: [],
  };

  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const next = () => argv[++i] || '';
    if (a === '--suggest') opts.suggest = true;
    else if (a === '--apply') opts.apply = true;
    else if (a === '--dry-run') opts.apply = false;
    else if (a === '--skip-gate') opts.skipGate = true;
    else if (a === '--bump') opts.bump = next();
    else if (a === '--version') opts.version = next();
    else if (a === '--title') opts.title = next();
    else if (a === '--date') opts.date = next();
    else if (a === '--tests') opts.tests = Number(next());
    else if (a === '--added') opts.added.push(next());
    else if (a === '--fixed') opts.fixed.push(next());
    else if (a === '--improved') opts.improved.push(next());
    else if (a === '--engineering') opts.engineering.push(next());
    else if (a === '--help' || a === '-h') opts.help = true;
  }
  return opts;
}

export function readCurrentVersion(repoRoot = REPO_ROOT) {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8').replace(/^\uFEFF/, ''));
  return pkg.version;
}

export function applyRelease(opts, repoRoot = REPO_ROOT) {
  const pkgPath = path.join(repoRoot, 'package.json');
  const manifestPath = path.join(repoRoot, 'plugin.json');
  const changelogPath = path.join(repoRoot, 'CHANGELOG.md');
  const readmePath = path.join(repoRoot, 'README.md');

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8').replace(/^\uFEFF/, ''));
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
  const currentVersion = pkg.version;
  const nextVersion = opts.version
    ? bumpSemver(currentVersion, opts.version)
    : bumpSemver(currentVersion, opts.bump || 'patch');

  const title = (opts.title || '').trim() || (opts.bump === 'minor' ? 'Feature Update' : 'Maintenance Hotfix');
  const date = opts.date || localTimestamp24h();
  const entry = formatChangelogEntry({
    version: nextVersion,
    title,
    date,
    added: opts.added,
    fixed: opts.fixed,
    improved: opts.improved,
    engineering: opts.engineering,
  });
  const bullet = formatReadmeBullet({
    version: nextVersion,
    title,
    date,
    added: opts.added,
    fixed: opts.fixed,
    improved: opts.improved,
    engineering: opts.engineering,
  });

  let gatePassedTests = null;
  if (opts.apply && !opts.skipGate) {
    const gate = runReleaseTestGate(repoRoot);
    gatePassedTests = gate.passedTests;
  }

  const resolvedTestCount = gatePassedTests || opts.tests;
  const existingChangelogRaw = fs.existsSync(changelogPath)
    ? fs.readFileSync(changelogPath, 'utf8')
    : null;
  const existingChangelog = existingChangelogRaw != null
    ? existingChangelogRaw.replace(/^\uFEFF/, '')
    : '# Changelog / 更新日志\n\n---\n\n';
  const nextChangelog = updateChangelogContent(existingChangelog, entry);

  const existingReadmeRaw = fs.readFileSync(readmePath, 'utf8');
  const existingReadme = existingReadmeRaw.replace(/^\uFEFF/, '');
  const nextReadme = updateReadmeContent(existingReadme, {
    version: nextVersion,
    testCount: resolvedTestCount,
    summaryBullet: bullet,
  });

  if (opts.apply) {
    const prevPkgRaw = fs.readFileSync(pkgPath, 'utf8');
    const prevManifestRaw = fs.readFileSync(manifestPath, 'utf8');
    pkg.version = nextVersion;
    manifest.version = nextVersion;
    try {
      fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
      fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
      fs.writeFileSync(changelogPath, nextChangelog, 'utf8');
      fs.writeFileSync(readmePath, nextReadme, 'utf8');
      if (!opts.skipGate) {
        runReleaseBuildGate(repoRoot);
      }
    } catch (err) {
      fs.writeFileSync(pkgPath, prevPkgRaw, 'utf8');
      fs.writeFileSync(manifestPath, prevManifestRaw, 'utf8');
      if (existingChangelogRaw != null) fs.writeFileSync(changelogPath, existingChangelogRaw, 'utf8');
      fs.writeFileSync(readmePath, existingReadmeRaw, 'utf8');
      throw err;
    }
  }

  return {
    applied: Boolean(opts.apply),
    gateVerified: Boolean(opts.apply && !opts.skipGate),
    passedTests: resolvedTestCount || null,
    previousVersion: currentVersion,
    nextVersion,
    title,
    date,
    changelogEntry: entry,
    readmeSummary: bullet,
    nextCommands: [
      `git add package.json plugin.json CHANGELOG.md README.md`,
      `git commit -m "chore: release v${nextVersion} — ${title}"`,
      `git tag -a v${nextVersion} -m "Hakimi Universe v${nextVersion} — ${title}"`,
      'git push origin main --follow-tags',
    ],
  };
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log([
      'Hakimi Universe Release Tool',
      '',
      '  npm run release:suggest',
      '  npm run release -- --bump patch --title "Fix Title" --fixed "Details" [--apply]',
      '  npm run release -- --bump minor --title "Feature Title" --added "Details" --tests 23 --apply',
      '',
      'Flags: --suggest | --bump <patch|minor|major|ga> | --version <X.Y.Z> | --title <str>',
      '       --added <str> | --fixed <str> | --improved <str> | --engineering <str>',
      '       --tests <count> | --date <YYYY-MM-DD HH:mm> | --apply (default is dry-run preview)',
    ].join('\n'));
    return;
  }

  if (opts.suggest || (!opts.bump && !opts.version)) {
    const currentVersion = readCurrentVersion(REPO_ROOT);
    const delta = collectGitDelta(REPO_ROOT);
    const suggestion = suggestBumpFromDiff(delta);
    const nextVersion = suggestion.recommended === 'none'
      ? currentVersion
      : bumpSemver(currentVersion, suggestion.recommended);
    console.log(JSON.stringify({
      currentVersion,
      lastTag: delta.lastTag,
      changedFilesCount: delta.files.length,
      nonReleaseOnly: delta.files.length > 0 && delta.files.every(isNonReleaseFile),
      recommended: suggestion.recommended,
      nextVersion,
      reason: suggestion.reason,
      runtimeFiles: suggestion.runtimeFiles,
    }, null, 2));
    return;
  }

  const res = applyRelease(opts, REPO_ROOT);
  console.log(JSON.stringify(res, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
