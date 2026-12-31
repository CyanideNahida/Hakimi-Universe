import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildFeaturesCss, buildModuleStyles, buildOrbitSkinCss, buildStandbyCss, buildUniverseBundleJs, UNIVERSE_VERSION } from '../scripts/build-and-install.mjs';
import {
  bumpSemver,
  suggestBumpFromDiff,
  formatChangelogEntry,
  localTimestamp24h,
  parseTestPassCount,
} from '../scripts/release.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const EXPECTED_HOST_IDS = [
  'agy-orbital-frame-overlay',
  'agy-orbital-brand-card',
  'agy-orbital-sidebar-entry',
  'agy-orbital-hero-stage',
  'agy-orbital-loading-hint',
  'agy-orbital-statusbar',
  'agy-orbital-settings-view',
  'agy-orbital-diag-panel',
  'agy-orbital-crt-layer',
];

import { createOrbitalDomHarness } from './orbital-dom.mjs';

const { js: RAW_BUNDLE_JS } = buildUniverseBundleJs();
const BUNDLE_JS = `(() => {\n${RAW_BUNDLE_JS}\n})();`;

test('Red-Line #1: mount() creates all 9 Orbital host nodes and reports unified package version', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.win.__AGY_ORBITAL__.openSettings();
  h.win.__AGY_ORBITAL__.openDiagnostics();
  h.flushRafs();

  const status = h.win.__AGY_ORBITAL__.status();
  assert.equal(status.version, UNIVERSE_VERSION, 'Runtime version must match package.json single source of truth');
  assert.equal(status.stageMounted, true);

  for (const id of EXPECTED_HOST_IDS) {
    const el = h.doc.getElementById(id);
    assert.ok(el && el.isConnected, `Expected mounted host node #${id}`);
  }
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Red-Line #2: teardown() leaves ZERO [id^="agy-orbital"] residue and cleans html/body attrs', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.win.__AGY_ORBITAL__.openSettings();
  h.win.__AGY_ORBITAL__.openDiagnostics();

  h.win.__AGY_ORBITAL__.teardownStandalone();
  const leftover = h.doc.querySelectorAll('[id^="agy-orbital"]');
  assert.equal(leftover.length, 0, `Unexpected leftover nodes: ${leftover.map((e) => e.id).join(', ')}`);
  assert.equal(h.body.getAttribute('data-agy-orbital'), null);
  assert.equal(h.body.getAttribute('data-orbital-element'), null);
  assert.equal(h.html.getAttribute('data-hu-liquid'), null);
});

test('Red-Line #3: teardown() leaves ZERO active intervals, timers, or rAF handles leaked', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(2);

  assert.ok(h.observers.some(({ observer }) => observer.connected));
  h.win.__AGY_ORBITAL__.teardownStandalone();
  assert.equal(h.observers.filter(({ observer }) => observer.connected).length, 0);
  assert.equal(h.activeTimeouts.size, 0);
  assert.equal(h.activeIntervals.size, 0, `Leaked intervals after teardown: ${h.activeIntervals.size}`);
  assert.equal(h.activeRafs.size, 0, `Leaked rAF handles after teardown: ${h.activeRafs.size}`);
});

test('Red-Line #4: 10 rapid skin enabled/disabled toggles keep exact single-copy nodes (zero duplicates)', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  for (let i = 0; i < 10; i += 1) {
    h.win.__AGY_ORBITAL__.setEnabled(false);
    h.win.__AGY_ORBITAL__.setEnabled(true);
    h.flushRafs();
  }
  for (const id of ['agy-orbital-frame-overlay', 'agy-orbital-brand-card', 'agy-orbital-sidebar-entry', 'agy-orbital-hero-stage', 'agy-orbital-statusbar', 'agy-orbital-crt-layer']) {
    const matches = h.doc.querySelectorAll(`#${id}`);
    assert.equal(matches.length, 1, `Node #${id} duplicated after rapid toggles: count=${matches.length}`);
  }
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Red-Line #5: second hot-reload executes cleanly with zero orphan nodes and active runtime', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();

  const status = h.win.__AGY_ORBITAL__.status();
  assert.equal(status.stageMounted, true);
  assert.equal(status.version, UNIVERSE_VERSION);
  for (const id of ['agy-orbital-frame-overlay', 'agy-orbital-brand-card', 'agy-orbital-sidebar-entry', 'agy-orbital-statusbar']) {
    assert.equal(h.doc.querySelectorAll(`#${id}`).length, 1, `Duplicate #${id} after hot-reload`);
  }
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Red-Line #6 (BUG-001): data-agy-browser-hole="1" hides Hero, Brand Card, and Sidebar Entry and restores on exit', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(2);

  // Confirm Brand Card is genuinely visible BEFORE browser-hole activates (non-vacuous A -> B -> A guard)
  assert.equal(h.win.__AGY_ORBITAL__.status().brandCardVisible, true, 'Brand card should be visible before browser-hole');
  assert.notEqual(h.doc.getElementById('agy-orbital-brand-card').getAttribute('data-hidden'), '1');

  h.html.setAttribute('data-agy-browser-hole', '1');
  h.win.__AGY_ORBITAL__.relayout();
  h.tickIntervals(2);

  for (const id of ['agy-orbital-hero-stage', 'agy-orbital-brand-card', 'agy-orbital-sidebar-entry']) {
    const el = h.doc.getElementById(id);
    assert.ok(el, `Expected #${id} to exist`);
    assert.equal(el.getAttribute('data-hidden'), '1', `BUG-001 violation: #${id} must be hidden when data-agy-browser-hole="1"`);
  }
  assert.equal(h.win.__AGY_ORBITAL__.status().brandCardVisible, false);
  assert.equal(h.win.__AGY_ORBITAL__.status().heroVisible, false);

  // Clearing the browser hole restores Brand Card cleanly
  h.html.removeAttribute('data-agy-browser-hole');
  h.win.__AGY_ORBITAL__.relayout();
  h.tickIntervals(2);
  const brand = h.doc.getElementById('agy-orbital-brand-card');
  assert.notEqual(brand.getAttribute('data-hidden'), '1', 'Brand card should restore after browser-hole closes');
  assert.equal(h.win.__AGY_ORBITAL__.status().brandCardVisible, true);
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Perf Baseline: zero getBoundingClientRect() reflows during steady-state idle ticks', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(4);

  const before = h.win.__AGY_ORBITAL__.status().perf;
  assert.ok(before && typeof before.rectReadCount === 'number', 'status().perf.rectReadCount must be exposed');

  h.tickIntervals(8);
  const after = h.win.__AGY_ORBITAL__.status().perf;
  assert.equal(
    after.rectReadCount,
    before.rectReadCount,
    `Idle ticks must not trigger extra rect reads (before=${before.rectReadCount}, after=${after.rectReadCount})`,
  );
  assert.ok(after.pollSkipCount > before.pollSkipCount, 'Steady-state idle pollSkipCount should increment');
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Canary Selector Probe: detects all 4 host anchors and warns cleanly when an anchor disappears', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(1);

  const canaryOk = h.win.__AGY_ORBITAL__.status().canary;
  assert.equal(canaryOk.checked, true);
  assert.deepEqual([...canaryOk.missing], []);
  assert.equal(canaryOk.present.length, 4);

  // Remove titleMenuBar anchor and confirm canary warns cleanly
  h.titleBar.remove();
  h.win.__AGY_ORBITAL__.relayout();
  h.tickIntervals(1);
  const canaryMissing = h.win.__AGY_ORBITAL__.status().canary;
  assert.ok([...canaryMissing.missing].includes('titleMenuBar'), 'Canary must report missing titleMenuBar');
  assert.ok(h.warnings.some((w) => w.includes('anchor missing: titleMenuBar')), 'Canary must emit console.warn for missing anchor');
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Canary drift merges cleanly into the single Settings diagnostics button after three misses and resets on recovery', t => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  t.after(() => api.teardownStandalone());
  h.flushRafs();
  assert.equal(h.doc.querySelector('#agy-orbital-statusbar .orb-sb-canary'), null);
  assert.equal(h.doc.querySelector('#agy-orbital-settings-view [data-settings-canary]'), null);
  api.openSettings();
  const diagBtn = h.doc.querySelector('#agy-orbital-settings-view [data-settings-diag="1"]');
  assert.ok(diagBtn, 'missing single diagnostics button inside Settings');
  const parent = h.titleBar.parentNode;
  h.titleBar.remove();
  for (let streak = 1; streak <= 3; streak++) {
    api.relayout();
    h.flushRafs();
    assert.equal(api.status().canary.driftStreak, streak);
    assert.equal(diagBtn.getAttribute('data-canary-drift'), streak === 3 ? '1' : '0');
  }
  assert.match(diagBtn.textContent, /锚点漂移/);
  assert.match(diagBtn.title, /titleMenuBar/);
  assert.equal(h.doc.getElementById('agy-orbital-diag-panel'), null);
  diagBtn.click();
  assert.ok(h.doc.getElementById('agy-orbital-diag-panel'));
  parent.appendChild(h.titleBar);
  api.relayout();
  h.flushRafs();
  assert.equal(api.status().canary.driftStreak, 0);
  assert.equal(diagBtn.getAttribute('data-canary-drift'), '0');
  assert.doesNotMatch(diagBtn.textContent, /锚点漂移/);
});

test('License, NOTICE, and Version single-source consistency across repository metadata', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'plugin.json'), 'utf8'));
  const licenseTxt = fs.readFileSync(path.join(REPO_ROOT, 'LICENSE'), 'utf8');
  const noticeTxt = fs.readFileSync(path.join(REPO_ROOT, 'NOTICE.md'), 'utf8');
  const runtimeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'orbital-runtime.js'), 'utf8');
  const stageSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'orbital-stage.js'), 'utf8');
  const daemonSrc = fs.readFileSync(path.join(REPO_ROOT, 'daemon', 'main.mjs'), 'utf8');

  // Unified PolyForm Noncommercial 1.0.0 license + No Claude Exclusion Addendum + root NOTICE
  assert.match(licenseTxt, /PolyForm Noncommercial License 1\.0\.0/);
  assert.match(licenseTxt, /Addendum: No Claude Exclusion and Reservation of Rights/);
  assert.match(licenseTxt, /Anthropic, PBC/);
  assert.match(licenseTxt, /ClaudeBot/);
  assert.equal(pkg.license, 'PolyForm-Noncommercial-1.0.0');
  assert.equal(manifest.license, 'PolyForm-Noncommercial-1.0.0');
  assert.match(noticeTxt, /PolyForm Noncommercial License 1\.0\.0/);
  assert.match(noticeTxt, /No Claude Addendum/);
  assert.match(noticeTxt, /dsh-skin-deepsea-tui/);

  // Single unified version across package.json, plugin.json, and build pipeline (zero stale 0.23.0)
  assert.equal(pkg.version, UNIVERSE_VERSION);
  assert.equal(manifest.version, UNIVERSE_VERSION);
  assert.ok(!runtimeSrc.includes('0.23.0'), 'orbital-runtime.js must not contain stale 0.23.0 version');
  assert.ok(!stageSrc.includes('0.23.0'), 'orbital-stage.js must not contain stale 0.23.0 version');

  // Constant-time token verification in daemon
  assert.ok(daemonSrc.includes('crypto.timingSafeEqual'), 'daemon/main.mjs must compare API tokens with crypto.timingSafeEqual');
});

test('Catch Observability & Heartbeat Contract: status() exposes zero-error catchCounts and 125ms heartbeat', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(2);

  const st = h.win.__AGY_ORBITAL__.status();
  assert.ok(st.catchCounts && typeof st.catchCounts === 'object', 'status().catchCounts must be exposed for F8 diagnostics');
  const totalCatches = Object.values(st.catchCounts).reduce((acc, v) => acc + (Number(v) || 0), 0);
  assert.equal(totalCatches, 0, `Expected 0 catch counts during clean boot, got ${JSON.stringify(st.catchCounts)}`);

  assert.equal(st.perf.heartbeatMs, 125);
  const heartbeats = [...h.activeIntervals.values()].filter(timer => timer.ms === 125);
  assert.equal(heartbeats.length, 1);
  const ticks = st.perf.heartbeatTickCount;
  heartbeats[0].fn();
  assert.equal(h.win.__AGY_ORBITAL__.status().perf.heartbeatTickCount, ticks + 1);
  const intervals = [...h.activeIntervals.values()].map((x) => x.ms);
  assert.ok(intervals.every((ms) => ms >= 125), `No sub-125ms hot polling interval allowed, got [${intervals.join(', ')}]`);
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Topbar Dropdown Stacking Contract: [data-testid="title-menu-bar"] must not trap z-[8000] menus', () => {
  const frameCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'frame.css'), 'utf8');
  const m = frameCss.match(/\[data-testid="title-menu-bar"\]\s*\{([^}]*)\}/);
  assert.ok(m, 'title-menu-bar rule must exist in src/skin-orbit/frame.css');
  const zMatch = m[1].match(/z-index\s*:\s*([^;]+);/i);
  if (zMatch) {
    const val = zMatch[1].replace(/!important/i, '').trim();
    assert.ok(
      val === 'auto' || Number(val) >= 8000,
      `title-menu-bar z-index must be auto or >= 8000 so native z-[8000] dropdowns clear z-50/z-65 overlays, got: ${zMatch[1]}`,
    );
  }
  // Ensure no isolation:isolate or transform on title-menu-bar creates a trapping stacking context
  assert.ok(!/isolation\s*:\s*isolate/i.test(m[1]), 'title-menu-bar must not set isolation: isolate');
  assert.ok(!/transform\s*:\s*(?!none)/i.test(m[1]), 'title-menu-bar must not set transform (would trap fixed/z-8000 menus)');
});

test('Release Automation Policy: SemVer bump, diff classifier & test-gate counter follow AGENTS.md rules', () => {
  assert.equal(bumpSemver('1.0.1', 'patch'), '1.0.2');
  assert.equal(bumpSemver('1.0.1', 'minor'), '1.1.0');
  assert.equal(bumpSemver('1.0.1', 'major'), '2.0.0');

  assert.equal(
    suggestBumpFromDiff({ files: ['README.md', 'AGENTS.md', 'scripts/release.mjs', 'tests/orbital-redlines.test.mjs'] }).recommended,
    'none',
  );
  assert.equal(
    suggestBumpFromDiff({ files: ['src/skin-orbit/frame.css'], commits: ['fix: topbar menu overlap'] }).recommended,
    'patch',
  );
  assert.equal(
    suggestBumpFromDiff({ files: ['src/features/new-module.js'], addedFiles: ['src/features/new-module.js'] }).recommended,
    'minor',
  );
  assert.equal(
    suggestBumpFromDiff({ files: ['daemon/main.mjs'], commits: ['feat!: state schema v2'] }).recommended,
    'major',
  );

  assert.equal(parseTestPassCount('ℹ tests 28\nℹ pass 28\nℹ fail 0'), 28, 'parseTestPassCount parses spec reporter summary');
  assert.equal(parseTestPassCount('# tests 28\n# pass 28\n# fail 0'), 28, 'parseTestPassCount parses TAP reporter summary');

  const ts = localTimestamp24h(new Date(2026, 11, 9, 22, 18));
  assert.equal(ts, '2026-12-09 22:18', 'Release timestamp must use 24-hour YYYY-MM-DD HH:mm format');
  const note = formatChangelogEntry({
    version: '1.0.2',
    title: 'Sample Patch',
    date: ts,
    fixed: ['Fixed sample layout bug'],
  });
  assert.match(note, /^## v1\.0\.2 — Sample Patch \(2026-12-09 22:18\)/);
  assert.match(note, /### Fixed \/ 问题修复/);
  assert.ok(fs.existsSync(path.join(REPO_ROOT, 'AGENTS.md')), 'Root AGENTS.md release handbook must exist');
});

test('Scroll & Streaming Reflow Guard: zero forced-sync rect reads during scroll bursts and no forced overlay layer', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(4);

  const before = h.win.__AGY_ORBITAL__.status().perf;
  // Simulate rapid scroll + heartbeat ticks while conversation is steady
  for (let i = 0; i < 6; i += 1) {
    h.doc.dispatchEvent(new h.win.Event('scroll'));
    h.tickIntervals(1);
    h.flushRafs();
  }
  const after = h.win.__AGY_ORBITAL__.status().perf;
  assert.equal(
    after.rectReadCount - before.rectReadCount,
    0,
    `Scroll ticks must add 0 extra getBoundingClientRect() reads (before=${before.rectReadCount}, after=${after.rectReadCount})`,
  );

  const frameCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'frame.css'), 'utf8');
  assert.match(frameCss, /#agy-orbital-frame-overlay\s*\{[^}]*contain:\s*strict\s*!important/);
  assert.doesNotMatch(frameCss, /#agy-orbital-frame-overlay\s*\{[^}]*transform:\s*translateZ\(0\)/);
  assert.ok(!/main:not\(\[data-agy-has-hole="1"\]\)\s*\{\s*box-shadow:\s*var\(--orb-crt-box-glow\)/.test(frameCss), 'CRT glow box-shadow must not be applied directly onto scrolling <main>');
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Flat sidebar excludes footer controls before the navigation wrapper hydrates', () => {
  const h = createOrbitalDomHarness();
  const link = h.doc.createElement('a');
  link.setAttribute('data-testid', 'new-conversation-button');
  link._rect = { left: 8, right: 252, width: 244, top: 160, height: 32, bottom: 192 };
  h.sidebar.appendChild(link);
  const footer = h.doc.createElement('div');
  h.sidebar.appendChild(footer);
  for (const id of ['agy-account-switcher-trigger', 'settings-button', 'footer-action']) {
    const button = h.doc.createElement('button');
    button.setAttribute('data-testid', id);
    button._rect = { ...link._rect, top: 830, height: 49, bottom: 879 };
    footer.appendChild(button);
  }
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  const entry = h.doc.getElementById('agy-orbital-sidebar-entry');
  assert.equal(parseFloat(entry.style.top || entry.style.getPropertyValue('top')), 198);
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Sidebar hydration keeps the entry below the last visible plugin despite transient header positions', () => {
  const h = createOrbitalDomHarness();
  const add = (parent, id, top, height = 32, tag = 'div') => {
    const el = h.doc.createElement(tag);
    if (id) el.setAttribute('data-testid', id);
    el._rect = { left: 8, right: 252, width: 244, top, height, bottom: top + height };
    parent.appendChild(el);
    return el;
  };
  add(h.sidebar, null, 0, 46);
  const nav = add(h.sidebar, null, 160);
  add(nav, 'new-conversation-button', 160, 32, 'a');
  const divider = add(h.sidebar, null, 204, 1);
  const scroll = add(h.sidebar, null, 205, 600);
  const list = add(scroll, 'conversation-list-sidebar', 205, 600);
  add(h.sidebar, null, 820, 1);
  const footer = add(h.sidebar, null, 830, 70);
  add(footer, 'agy-account-switcher-trigger', 830, 49, 'button');
  add(footer, 'settings-button', 840, 32, 'button');

  vm.runInContext(BUNDLE_JS, h.ctx);
  const check = (expected) => {
    h.flushRafs();
    const entry = h.doc.getElementById('agy-orbital-sidebar-entry');
    assert.equal(parseFloat(entry.style.top || entry.style.getPropertyValue('top')), expected);
    assert.equal(entry.hasAttribute('data-hidden'), false);
    assert.equal(divider.getAttribute('data-orb-entry-spacer'), '1');
  };
  check(198);
  const resize = h.observers.find(o => o.target === nav && !o.options).observer;
  const mutation = h.observers.find(o => o.target === nav && o.options?.attributes);
  const appendRow = (id) => {
    const row = add(nav, id, nav._rect.bottom + 4, 32, 'button');
    nav._rect.bottom = row._rect.bottom;
    nav._rect.height += 36;
    resize.cb([{ target: nav }]);
    return row;
  };
  appendRow('automations-button');
  check(234);
  appendRow('plugins-button');
  check(268);
  const header = add(list, null, 190);
  header.className = 'group/section-header';
  appendRow('agy-management-trigger');
  check(304);
  const monitor = appendRow('plugin-sidebar-mcp-app-item');
  check(340);
  for (const top of [420, 155, 390, 180]) {
    Object.assign(header._rect, { top, bottom: top + 32 });
    resize.cb([{ target: h.sidebar }]);
    check(340);
  }
  assert.ok(mutation.options.attributeFilter.includes('hidden'));
  monitor.setAttribute('hidden', '');
  mutation.observer.cb([{ type: 'attributes', target: monitor, attributeName: 'hidden' }]);
  check(304);
  monitor.removeAttribute('hidden');
  h.doc.dispatchEvent({ type: 'transitionend', target: nav });
  check(340);
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Compact/Frameless Topbar Guard: Brand Card dynamically clears 46px compact & 74px full toolbars without overlapping New Conversation', () => {
  const h = createOrbitalDomHarness();
  const sidebar = h.doc.querySelector('[role="navigation"][aria-label="Sidebar"]');
  const newConvWrap = h.doc.createElement('div');
  newConvWrap._rect = { left: 8, top: 52, width: 244, height: 36, right: 252, bottom: 88 };
  const newConvLink = h.doc.createElement('a');
  newConvLink.setAttribute('data-testid', 'new-conversation-button');
  newConvLink._rect = { left: 8, top: 52, width: 244, height: 36, right: 252, bottom: 88 };
  newConvWrap.appendChild(newConvLink);
  sidebar.appendChild(newConvWrap);

  // Case 1: Compact/frameless 46px toolbar (title-menu-bar collapsed, compact toolbar bottom = 46px)
  const titleBar = h.doc.querySelector('[data-testid="title-menu-bar"]');
  titleBar._rect = { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
  const ctxMeter = h.doc.createElement('div');
  ctxMeter.id = 'ag-context-meter';
  ctxMeter._rect = { left: 80, top: 10, width: 260, height: 36, right: 340, bottom: 46 };
  h.body.appendChild(ctxMeter);

  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(2);

  const brandCard = h.doc.getElementById('agy-orbital-brand-card');
  const compactTop = parseFloat(brandCard.style.top || brandCard.style.getPropertyValue('top')) || 0;
  const compactGap = parseFloat(h.html.style.getPropertyValue('--orb-brand-gap')) || 0;
  assert.ok(compactTop >= 46, `Compact mode Brand Card top (${compactTop}px) must clear 46px toolbar`);
  assert.ok(
    newConvWrap._rect.top + compactGap >= compactTop + 68,
    `Compact mode New Conversation top (${newConvWrap._rect.top} + gap ${compactGap}) must clear Brand Card bottom (${compactTop} + 68)`,
  );

  // Case 2: Standard 74px titlebar + toolbar
  titleBar._rect = { left: 0, top: 0, width: 1440, height: 74, right: 1440, bottom: 74 };
  sidebar._rect = { left: 0, top: 74, width: 260, height: 826, right: 260, bottom: 900 };
  newConvWrap._rect = { left: 8, top: 82, width: 244, height: 36, right: 252, bottom: 118 };
  h.win.__AGY_ORBITAL__.relayout();
  h.flushRafs();
  h.tickIntervals(2);

  const fullTop = parseFloat(brandCard.style.top || brandCard.style.getPropertyValue('top')) || 0;
  const fullGap = parseFloat(h.html.style.getPropertyValue('--orb-brand-gap')) || 0;
  assert.ok(fullTop >= 74, `Full mode Brand Card top (${fullTop}px) must clear 74px titlebar`);
  assert.ok(
    newConvWrap._rect.top + fullGap >= fullTop + 68,
    `Full mode New Conversation top (${newConvWrap._rect.top} + gap ${fullGap}) must clear Brand Card bottom (${fullTop} + 68)`,
  );
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Boot Ignition Intro (5-Act Ceremonial Edition): plays cleanly, supports preview & leaves zero residue on teardown', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();

  assert.equal(h.win.__AGY_ORBITAL__.playBootIntro(true), true);
  const intro = h.doc.getElementById('agy-orbital-boot-intro');
  assert.ok(intro && intro.isConnected, 'playBootIntro(true) must mount #agy-orbital-boot-intro');
  assert.match(intro.innerHTML, /HAKIMI UNIVERSE/);
  assert.match(intro.innerHTML, /orb-boot-prelude/);
  assert.match(intro.innerHTML, /orb-boot-beam/);
  assert.match(intro.innerHTML, /orb-boot-exit-ring/);
  assert.match(intro.innerHTML, /ORBITAL READY \/\/ ALL SYSTEMS NOMINAL/);

  h.win.__AGY_ORBITAL__.teardownStandalone();
  assert.equal(h.doc.getElementById('agy-orbital-boot-intro'), null, 'teardown must destroy #agy-orbital-boot-intro with zero residue');
});

test('Secondary Page & CSS Contract Guard: Hero yields to host modals, Settings marks open attr & CSS stays perf-safe', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.tickIntervals(2);

  // Behavioral check 1: opening Settings sets html[data-orb-settings-open="1"] so quote popovers yield cleanly
  h.win.__AGY_ORBITAL__.openSettings();
  h.flushRafs();
  assert.equal(h.html.getAttribute('data-orb-settings-open'), '1', 'Opening Settings must stamp html[data-orb-settings-open="1"]');
  h.win.__AGY_ORBITAL__.closeSettings();
  h.flushRafs();
  assert.notEqual(h.html.getAttribute('data-orb-settings-open'), '1', 'Closing Settings must clear html[data-orb-settings-open="1"]');

  // Behavioral check 2: Hero stage yields immediately when a blocking host modal [aria-modal="true"] appears
  const modal = h.doc.createElement('div');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal._rect = { left: 260, top: 120, width: 620, height: 440, right: 880, bottom: 560 };
  h.body.appendChild(modal);
  h.win.__AGY_ORBITAL__.relayout();
  h.flushRafs();
  h.tickIntervals(2);
  assert.equal(h.win.__AGY_ORBITAL__.status().heroVisible, false, 'Hero must hide when a blocking host dialog is open');
  h.body.removeChild(modal);
  h.win.__AGY_ORBITAL__.teardownStandalone();

  // Pure CSS Contracts (explicitly scoped to CSS invariants not measurable in Node VM)
  const frameCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'frame.css'), 'utf8');
  assert.ok(
    !/div\.bg-background:not\(\[role="dialog"\]\)\s*\{\s*background-color:\s*transparent/i.test(frameCss),
    'frame.css must never force generic div.bg-background transparent',
  );
  assert.match(frameCss, /div\.agy-shell\.bg-background/, 'Only outer .agy-shell wrapper should be made transparent');
  assert.match(frameCss, /\.agy-inset-shell/, 'frame.css must bind Antigravity 2.37+ adaptive .agy-inset-shell tokens');

  const featCss = [buildFeaturesCss(), ...Object.values(buildModuleStyles())].join('\n');
  assert.ok(!/body:has\(/i.test(featCss), 'universe-features.css must never use document-wide body:has() selectors (perf redline)');
  assert.ok(!/#hu-model-picker\s*\{[^}]*backdrop-filter\s*:/i.test(featCss), '#hu-model-picker base shell must stay free of heavy backdrop-filter blur');
});

test('1-Bit Pixel Dither Suite (A+B+C): [Px] palette, live-workspace 2px Pixel Sky, clean Hero, Settings Live Preview Stage & Pixel Boot leave zero leaks', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();

  const frameOv = h.doc.getElementById('agy-orbital-frame-overlay');
  assert.ok(frameOv && frameOv.isConnected, 'Frame overlay must mount');
  const skyEl = h.doc.getElementById('agy-orbital-pixel-sky');
  assert.ok(skyEl && skyEl.isConnected, 'Body-level #agy-orbital-pixel-sky must mount below Hero (never trapped inside z:65 frame overlay)');
  assert.ok(!/orb-pixel-sky/.test(frameOv.innerHTML), 'Frame overlay (z:65) must not wrap .orb-pixel-sky above Hero stage');

  // Split-pane overlap guard: when conversation-view occupies only left half (e.g. Powertools split right), Hero & Pixel Sky must stay clamped inside chat pane
  const convView = h.doc.createElement('div');
  convView.setAttribute('data-testid', 'conversation-view');
  convView._rect = { left: 260, top: 46, width: 520, height: 780, right: 780, bottom: 826 };
  h.rightPane.appendChild(convView);
  h.win.__AGY_ORBITAL__.relayout();
  h.flushRafs();
  h.tickIntervals(2);
  const hero = h.doc.getElementById('agy-orbital-hero-stage');
  assert.ok(hero && hero.isConnected, 'Hero stage must mount');
  const heroLeft = parseFloat(hero.style.left || hero.style.getPropertyValue('left')) || 0;
  const heroW = parseFloat(hero.style.width || hero.style.getPropertyValue('width')) || 0;
  const skyLeft = parseFloat(skyEl.style.left || skyEl.style.getPropertyValue('left')) || 0;
  const skyW = parseFloat(skyEl.style.width || skyEl.style.getPropertyValue('width')) || 0;
  assert.ok(heroLeft + heroW <= 780, `Hero Stage (${heroLeft}+${heroW}=${heroLeft + heroW}) must stay inside split chat pane (right=780)`);
  assert.ok(skyLeft + skyW <= 780, `Pixel Sky (${skyLeft}+${skyW}=${skyLeft + skyW}) must stay inside split chat pane (right=780)`);
  assert.ok(!/orb-hero-now-dock/.test(hero.innerHTML), 'Hero stage must stay decluttered without cramped floating NOW dock');

  // Open Settings and verify zero-exit Interactive Live Preview Stage + 3D Dot-Matrix Planet
  assert.equal(h.win.__AGY_ORBITAL__.openSettings(), true);
  const sv = h.doc.getElementById('agy-orbital-settings-view');
  assert.ok(sv && sv.isConnected, 'Settings view must mount');
  assert.match(sv.innerHTML, /orb-sv-live-stage/, 'Settings view must include live interactive preview stage');
  assert.match(sv.innerHTML, /orb-sv-live-globe/, 'Settings view must include interactive 3D Dot-Matrix Planet canvas');
  assert.match(sv.innerHTML, /data-setting="pixelSkyCombined"/, 'Settings view must expose unified single-row 2px Pixel Sky selector');

  const elCards = sv.querySelectorAll('.orb-element-card[data-el]');
  assert.deepEqual(Array.from(elCards, card => card.getAttribute('data-el')), ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon']);
  assert.equal(elCards[5].getAttribute('data-deprecated'), '1', 'Archived Argon card must sit last with deprecated badge');
  const archivedPick = h.win.__AGY_ORBITAL__.updateSettings({ element: 'argon' });
  assert.equal(archivedPick.element, 'argon', 'Archived Argon palette must remain manually selectable');

  // Switch to [Px] 1-Bit Pixel palette and preview 3D Dot-Matrix Pixel Boot Intro live inside Settings
  const updated = h.win.__AGY_ORBITAL__.updateSettings({ element: 'pixel', bootIntroStyle: 'pixel-globe', pixelSky: true, pixelSkyMode: 'rain' });
  assert.equal(updated.element, 'pixel');
  assert.equal(updated.bootIntroStyle, 'pixel-globe');
  assert.equal(updated.pixelSkyMode, 'rain');
  assert.equal(h.doc.documentElement.getAttribute('data-orbital-element'), 'pixel');

  assert.equal(h.win.__AGY_ORBITAL__.playBootIntro(true), true);
  const intro = h.doc.getElementById('agy-orbital-boot-intro');
  assert.ok(intro && intro.isConnected, 'Pixel boot intro must mount');
  assert.equal(intro.getAttribute('data-boot-style'), 'pixel-globe');
  assert.match(intro.innerHTML, /orb-px-boot-globe/);
  assert.match(intro.innerHTML, /2PX BAYER DITHER ENGINE/);

  // Toggling motion while Settings is open must never re-trigger entrance animation
  sv.removeAttribute('data-entering');
  const motionObserver = h.observers.find(({ target, options, observer }) =>
    observer.connected && target === h.doc.documentElement && options?.attributeFilter?.includes('data-agy-motion'));
  const notifyMotion = () => motionObserver.observer.cb([{ type: 'attributes', attributeName: 'data-agy-motion', target: h.doc.documentElement }]);
  h.doc.documentElement.setAttribute('data-agy-motion', 'off');
  notifyMotion();
  h.doc.documentElement.removeAttribute('data-agy-motion');
  notifyMotion();
  assert.equal(sv.getAttribute('data-entering'), null, 'Toggling motion must never re-trigger settings entrance flash');

  assert.equal(h.win.__AGY_ORBITAL__.closeSettings(), true);
  h.win.__AGY_ORBITAL__.teardownStandalone();
  assert.equal(h.doc.getElementById('agy-orbital-boot-intro'), null, 'teardown must destroy pixel boot intro cleanly');
  assert.equal(h.activeIntervals.size, 0, 'teardown must leave zero active intervals');
  assert.equal(h.activeRafs.size, 0, 'teardown must leave zero active rAF handles');
  assert.equal(h.doc.documentElement.getAttribute('data-orbital-element'), null, 'teardown must clean data-orbital-element on html');
});

test('Chronicle obeys persisted false and removes all UI after toggle', () => {
  const h = createOrbitalDomHarness();
  h.win.__AGY_ORBITAL_DISK_SETTINGS__ = { ...h.win.__AGY_ORBITAL_DISK_STATE__, featChronicle: false, statsCapMode: 'physical', _updatedAt: Date.now() };
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  const api = h.win.__AGY_ORBITAL__;
  assert.equal(api.getSettings().featChronicle, false);
  assert.equal(api.getSettings().statsCapMode, 'physical');
  api.updateSettings({ statsCapMode: 'invalid' });
  assert.equal(h.win.__AGY_ORBITAL_DISK_SETTINGS__.statsCapMode, 'compact');
  assert.equal(h.win.__HAKIMI_UNIVERSE_FEATURES__.status().modules.chronicle.active, false);
  api.updateSettings({ featChronicle: true });
  assert.equal(h.win.__HAKIMI_UNIVERSE_FEATURES__.status().modules.chronicle.active, true);
  api.updateSettings({ featChronicle: false });
  h.win.__HAKIMI_UNIVERSE_HUB__.emit('chronicle:open');
  for (const id of ['hu-chronicle-fab','hu-chronicle-modal']) assert.ok(!h.doc.getElementById(id));
  api.teardownStandalone();
});

test('Cold-Start Empty Aux-Pane Guard: auto-collapses empty launcher once on restart without touching real tabs or manual opens', () => {
  const attachSessionStore = (h) => {
    const store = new Map();
    h.win.sessionStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    };
    return store;
  };
  const mountAuxPane = (h, { expanded = 'true', activeTabId = 'newTab__empty', withTab = false, withIframe = false, withInput = true } = {}) => {
    let clicks = 0;
    const toggleBtn = h.doc.createElement('button');
    toggleBtn.setAttribute('data-testid', 'toggle-aux-sidebar');
    toggleBtn.setAttribute('aria-expanded', expanded);
    toggleBtn.click = () => {
      clicks += 1;
      toggleBtn.setAttribute('aria-expanded', toggleBtn.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
    };
    h.titleBar.appendChild(toggleBtn);

    const wrap = h.doc.createElement('div');
    const strip = h.doc.createElement('div');
    strip.setAttribute('data-side-panel-strip', 'true');
    if (activeTabId) strip.setAttribute('data-active-tab-id', activeTabId);
    const scroller = h.doc.createElement('div');
    scroller.setAttribute('data-testid', 'side-panel-tab-strip-scroller');
    if (withTab) {
      const tab = h.doc.createElement('div');
      tab.setAttribute('role', 'tab');
      tab.textContent = 'Monitor';
      scroller.appendChild(tab);
    }
    strip.appendChild(scroller);
    wrap.appendChild(strip);

    const sideBody = h.doc.createElement('div');
    sideBody.setAttribute('data-side-panel-body', 'true');
    sideBody._rect = { left: 780, top: 46, width: 650, height: 770, right: 1430, bottom: 816 };
    if (withInput) {
      const inp = h.doc.createElement('input');
      inp.setAttribute('placeholder', '搜索或输入网址');
      sideBody.appendChild(inp);
    }
    if (withIframe) {
      const iframe = h.doc.createElement('iframe');
      sideBody.appendChild(iframe);
    }
    wrap.appendChild(sideBody);
    h.body.appendChild(wrap);
    return { toggleBtn, strip, sideBody, getClicks: () => clicks };
  };

  // Case 1: Empty aux-pane launcher open on cold start -> auto-collapsed exactly once and persisted to sessionStorage
  const h1 = createOrbitalDomHarness();
  const s1 = attachSessionStore(h1);
  const p1 = mountAuxPane(h1, { expanded: 'true', activeTabId: 'newTab__empty', withInput: true });
  vm.runInContext(BUNDLE_JS, h1.ctx);
  h1.flushRafs();
  assert.equal(p1.getClicks(), 1, 'Empty aux-pane launcher must be auto-collapsed once on cold start');
  assert.equal(p1.toggleBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(s1.get('agy-orbital-cold-aux-collapse-done:v1'), '1');
  h1.win.__AGY_ORBITAL__.teardownStandalone();
  assert.equal(h1.activeIntervals.size, 0);

  // Case 2: Active tab / iframe in aux-pane -> MUST NOT collapse
  const h2 = createOrbitalDomHarness();
  attachSessionStore(h2);
  const p2 = mountAuxPane(h2, { expanded: 'true', activeTabId: 'sidecar__monitor', withTab: true, withIframe: true, withInput: false });
  vm.runInContext(BUNDLE_JS, h2.ctx);
  h2.flushRafs();
  assert.equal(p2.getClicks(), 0, 'Active side-panel tab with iframe must never be auto-collapsed');
  assert.equal(p2.toggleBtn.getAttribute('aria-expanded'), 'true');
  h2.win.__AGY_ORBITAL__.teardownStandalone();

  // Case 3: Manual user pointerdown on toggle button cancels pending cold-start collapse immediately
  const h3 = createOrbitalDomHarness();
  const s3 = attachSessionStore(h3);
  const p3 = mountAuxPane(h3, { expanded: 'false', activeTabId: 'newTab__empty', withInput: true });
  vm.runInContext(BUNDLE_JS, h3.ctx);
  h3.flushRafs();
  // User manually opens the side pane via pointerdown + click
  h3.doc.dispatchEvent({ type: 'pointerdown', target: p3.toggleBtn });
  p3.toggleBtn.setAttribute('aria-expanded', 'true');
  assert.equal(s3.get('agy-orbital-cold-aux-collapse-done:v1'), '1', 'Manual pointerdown must cancel cold-start collapse guard');
  for (const [, entry] of [...h3.activeTimeouts.entries()]) {
    try { entry.fn(); } catch {}
  }
  assert.equal(p3.getClicks(), 0, 'Guard must never collapse a pane opened manually by the user');
  h3.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Head Observer Zero-Flash Guard: dynamic <head> additions never detach/re-append #agy-orbital-css while competing skins stay disabled in place', () => {
  const h = createOrbitalDomHarness();
  const head = h.doc.head;
  const orbCss = h.doc.createElement('style');
  orbCss.id = 'agy-orbital-css';
  head.appendChild(orbCss);

  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();

  let orbCssReappends = 0;
  const origAppend = head.appendChild.bind(head);
  head.appendChild = (node) => {
    if (node === orbCss) orbCssReappends += 1;
    return origAppend(node);
  };

  const headObsEntry = h.observers.find((o) => o.target === head);
  assert.ok(headObsEntry, 'Head priority MutationObserver must be attached');

  // 1. Benign host/plugin additions (styles & scripts) must never re-append #agy-orbital-css
  const hostStyle = h.doc.createElement('style');
  hostStyle.textContent = '.shiki { color: inherit; }';
  const featStyle = h.doc.createElement('style');
  featStyle.id = 'hakimi-universe-features-css';
  const dynScript = h.doc.createElement('script');
  origAppend(hostStyle);
  origAppend(featStyle);
  origAppend(dynScript);
  headObsEntry.observer.cb([{ type: 'childList', addedNodes: [hostStyle, featStyle, dynScript] }]);
  assert.equal(orbCssReappends, 0, 'Benign <head> additions must never detach/re-append #agy-orbital-css');
  assert.notEqual(hostStyle.disabled, true);
  assert.notEqual(featStyle.disabled, true);

  // 2. Competing third-party skin must be disabled in place without moving #agy-orbital-css
  const rivalSkin = h.doc.createElement('style');
  rivalSkin.id = 'theme-canvas-override';
  origAppend(rivalSkin);
  headObsEntry.observer.cb([{ type: 'childList', addedNodes: [rivalSkin] }]);
  assert.equal(rivalSkin.disabled, true, 'Competing third-party skin must be disabled in place');
  assert.equal(orbCssReappends, 0, 'Suppressing a competing skin must not detach/re-append #agy-orbital-css');

  // 3. Settings updates & html attribute observer syncs must ALSO never detach/re-append #agy-orbital-css
  h.win.__AGY_ORBITAL__.updateSettings({ crtScanlines: true });
  h.win.__AGY_ORBITAL__.updateSettings({ crtScanlines: false });
  const themeObsEntry = h.observers.find((o) => o.target === h.doc.documentElement);
  if (themeObsEntry) {
    h.doc.documentElement.setAttribute('data-agy-theme', 'native-test');
    themeObsEntry.observer.cb([{ type: 'attributes', attributeName: 'data-agy-theme' }]);
  }
  assert.equal(orbCssReappends, 0, 'Settings/theme syncs must never detach/re-append connected #agy-orbital-css');

  // 4. Full-viewport frame overlay ::after must never allocate a drop-shadow GPU filter pass
  const frameCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', 'frame.css'), 'utf8');
  assert.doesNotMatch(
    frameCss,
    /#agy-orbital-frame-overlay\s+\.orb-frame-(?:box|right)::after\s*\{[^}]*filter:\s*(?:drop-shadow|var\()/,
    'Full-viewport frame overlay ::after must not use active filter: drop-shadow (causes Windows D3D11 tile-eviction flashes)',
  );

  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Frame and CRT stay blur-free and inherited palette tokens are precomputed', () => {
  const css = file => fs.readFileSync(path.join(REPO_ROOT, 'src', 'skin-orbit', file), 'utf8');
  const frame = css('frame.css');
  const boxes = [...frame.matchAll(/#agy-orbital-frame-overlay\s+\.orb-frame-(?:box|right)\s*\{([^}]+)\}/g)];
  assert.ok(boxes.length > 1);
  for (const [, rules] of boxes) {
    assert.doesNotMatch(rules, /transition(?:-property)?:[^;]*(?:box-shadow|\ball\b)/);
    assert.doesNotMatch(rules, /box-shadow:(?!\s*(?:none|0 0 0 3px var\(--orb-bg-gutter\))\s*!important;)/);
  }
  assert.doesNotMatch(frame, /box-shadow\s+650ms|background-color\s+650ms/);
  assert.doesNotMatch(css('crt.css'), /box-shadow:\s*inset|transform:\s*translateZ\(0\)/);
  assert.doesNotMatch(css('crt.css'), /body\[data-agy-orbital\]\[data-agy-crt="on"\]\s+#agy-orbital-crt-layer/);
  assert.doesNotMatch(css('tokens.css'), /color-mix\s*\(/i);
  assert.doesNotMatch(css('stage.css'), /@keyframes orb-signal-scan\s*\{[^}]*clip-path/);
  assert.doesNotMatch(css('stage.css') + css('pixel-dither.css'), /\.orb-stage-warning::before/);
  assert.match(css('tokens.css'), /--orb-fs-micro:\s*9\.5px/);
  assert.match(css('tokens.css'), /@media \(max-resolution:\s*1\.05dppx\)\s*\{[\s\S]*?--orb-fs-micro:\s*10\.5px[\s\S]*?--orb-fs-meta:\s*11px/);
  assert.match(css('stage.css'), /\.orb-stage-flip\s*\{[^}]*top: 10px;\s*left: 12px;\s*right: auto;/);
  assert.match(css('stage.css'), /@container orb-brand \(max-width:\s*185px\)/);
  assert.match(css('stage.css'), /\.orb-hero-inner\s*\{[\s\S]*?max-width:\s*min\(100%, 540px\)/);
  assert.match(frame, /#agy-orbital-statusbar\s*\{[\s\S]*?font-size:\s*var\(--orb-fs-micro,\s*9\.5px\)/);
  assert.match(frame, /@media \(max-width:\s*900px\)[\s\S]*?\.orb-sb-turn[\s\S]*?display:\s*none/);
  assert.match(frame, /@media \(max-width:\s*720px\)[\s\S]*?\.orb-sb-sky-btn/);
  assert.match(css('density.css'), /--orb-reading-width:\s*clamp\(760px,\s*56vw,\s*940px\)/);
  assert.match(css('settings.css'), /\.orb-sv-container\s*\{[^}]*max-width:\s*clamp\(680px,\s*66cqi,\s*940px\)/);
  assert.match(css('settings.css'), /\.orb-element-grid\s*\{[^}]*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(css('settings.css'), /@container orb-settings \(max-width:\s*560px\)\s*\{[\s\S]*?\.orb-element-grid\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css('settings.css'), /@container orb-settings \(max-width:\s*380px\)\s*\{[\s\S]*?\.orb-element-grid\s*\{[^}]*minmax\(0, 1fr\)/);
  assert.match(css('pixel-dither.css'), /@container orb-settings \(max-width:\s*520px\)\s*\{[\s\S]*?\.orb-sv-live-stage/);
  const statsBarCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'features', 'stats-bar.css'), 'utf8');
  assert.match(statsBarCss, /@media \(max-resolution:\s*1\.05dppx\)\s*\{[\s\S]*?--hu-fs-meta:/);
  assert.match(statsBarCss, /\.isb-pri-low\s*\{\s*display:\s*none\s*!important;\s*\}/);
  assert.match(statsBarCss, /\.isb-pri-mid\s*\{\s*display:\s*none\s*!important;\s*\}/);
});

test('Bridge requests carry scoped tokens and avoid keepalive in Chromium', () => {
  const h = createOrbitalDomHarness();
  const base = 'http://127.0.0.1:12345';
  const calls = [];
  Object.assign(h.win, {
    AbortSignal,
    __AGY_ORBITAL_DISK_SETTINGS__: { featChronicle: true, featModelPicker: true, chronicleConsent: true, _updatedAt: Date.now() },
    __AGY_ORBITAL_SYNC_URL__: base + '/settings',
    __AGY_ORBITAL_SYNC_TOKEN__: 'settings-test',
    __HAKIMI_UNIVERSE_API_BASE__: base,
    __HAKIMI_UNIVERSE_API_TOKEN__: 'features-test',
    fetch(url, init) {
      calls.push({ url, init });
      return new Promise(() => {});
    },
  });
  vm.runInContext(BUNDLE_JS, h.ctx);
  h.flushRafs();
  h.win.__AGY_ORBITAL__.updateSettings({ element: 'pixel' });
  for (const endpoint of ['/settings', '/api/model-memory', '/api/chronicle']) {
    const requests = calls.filter(call => call.url === base + endpoint);
    assert.ok(requests.length, 'Expected bridge request to ' + endpoint);
    for (const { init } of requests) {
      assert.ok(!init.keepalive, endpoint);
      if (endpoint === '/settings') {
        assert.equal(init.method, 'POST');
        assert.equal(init.headers['X-Orbital-Token'], 'settings-test');
      } else if (endpoint === '/api/chronicle') {
        assert.equal(init.headers.Authorization, 'Bearer features-test');
      } else {
        assert.equal(init.headers['X-Universe-Token'], 'features-test');
      }
    }
  }
  h.win.__AGY_ORBITAL__.teardownStandalone();

  // Also guard write and revoke branches not exercised during initial hydration.
  // Chromium/Electron rejects CORS preflighted POST/DELETE requests with keepalive: true.
  for (const rel of ['skin-orbit/orbital-runtime.js', 'features/chronicle.js', 'features/model-picker.js']) {
    const src = fs.readFileSync(path.join(REPO_ROOT, 'src', rel), 'utf8');
    assert.doesNotMatch(src, /keepalive\s*:\s*true/, `${rel} must not use keepalive: true on cross-origin bridge fetch`);
  }
});

test('Streaming composer mutations and hover transitions skip geometry until a real resize', t => {
  const h = createOrbitalDomHarness();
  const message = h.doc.createElement('div');
  message.setAttribute('data-quotable', 'true');
  h.rightPane.appendChild(message);
  vm.runInContext(BUNDLE_JS, h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  t.after(() => api.teardownStandalone());
  const resize = h.observers.find(o => o.target === h.sidebar && !o.options).observer;
  const composerObservers = h.observers.filter(o => o.target === h.composer && o.options?.childList);
  assert.ok(composerObservers.length);
  const notify = width => resize.cb([{ target: h.sidebar, contentRect: { width, height: 900 } }]);
  notify(260);
  h.flushRafs();
  h.tickIntervals(2);
  const before = api.status().perf;
  for (let i = 0; i < 8; i++) {
    for (const { observer } of composerObservers) {
      observer.cb([{ type: 'childList', target: h.composer, addedNodes: [], removedNodes: [] }]);
    }
    h.doc.dispatchEvent({ type: 'transitionend', target: h.composer, propertyName: 'color' });
    notify(260);
    h.tickIntervals(1);
    h.flushRafs();
  }
  const after = api.status().perf;
  assert.equal(after.layoutCallCount, before.layoutCallCount);
  assert.equal(after.rectReadCount, before.rectReadCount);
  notify(270);
  notify(280);
  h.flushRafs();
  assert.equal(api.status().perf.layoutCallCount, before.layoutCallCount + 1);
});

// Exercise the Electron case where blur leaves document.hidden false. Advance
// both clocks and service the real bundle's intervals and canvas timeouts.
function foregroundHarness(t, loaded) {
  const h = createOrbitalDomHarness();
  const { win, doc, activeIntervals, activeTimeouts } = h;
  const events = doc.createElement('div');
  win.addEventListener = events.addEventListener.bind(events);
  win.removeEventListener = events.removeEventListener.bind(events);
  let focused = true, now = 10000, draws = 0;
  doc.hasFocus = () => focused;
  win.Date = class extends Date { static now() { return now; } };
  win.performance.now = () => now;
  const setFocus = on => {
    focused = on;
    events.dispatchEvent(new win.Event(on ? 'focus' : 'blur'));
  };
  const advance = ms => {
    h.flushRafs();
    const end = now + ms;
    let intervalTicks = 0;
    for (;;) {
      let next;
      for (const [id, timer] of [...activeIntervals, ...activeTimeouts]) {
        timer.due ??= now + timer.ms;
        if (timer.due <= end && (!next || timer.due < next.timer.due)) next = { id, timer };
      }
      if (!next) break;
      const { id, timer } = next;
      now = timer.due;
      if (!activeTimeouts.delete(id)) {
        intervalTicks++;
        timer.due += timer.ms;
      }
      timer.fn();
      h.flushRafs();
    }
    now = end;
    h.flushRafs();
    return intervalTicks;
  };
  win.__AGY_ORBITAL_DISK_SETTINGS__ = {
    ...win.__AGY_ORBITAL_DISK_STATE__, bootIntro: false, terminalRenderer: 'ascii', heroStageMode: 'auto', pixelSky: true,
  };
  if (loaded) {
    h.rightPane.appendChild(doc.createElement('div')).setAttribute('data-quotable', 'true');
    // An approval prompt activates both pulse indicators without pausing the sky for streaming.
    h.rightPane.appendChild(doc.createElement('div')).setAttribute('role', 'alertdialog');
    win.Element.prototype.getContext = () => ({
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData() { draws++; },
    });
  }
  vm.runInContext(BUNDLE_JS, h.ctx);
  const api = win.__AGY_ORBITAL__;
  t.after(() => {
    api.teardownStandalone();
    assert.equal(activeIntervals.size + activeTimeouts.size + h.activeRafs.size, 0);
    for (const target of [events, h.body]) {
      for (const [name, listeners] of target._listeners) assert.equal(listeners.size, 0, name);
    }
  });
  h.flushRafs();
  if (loaded) {
    assert.equal(api.status().stageMounted, true, api.status().lastError?.message);
    const sky = doc.getElementById('agy-orbital-pixel-sky');
    const canvas = sky.querySelector('canvas');
    const { observer } = h.observers.find(o => o.target === canvas);
    observer.cb([sky, canvas].map(target => ({ target, contentRect: target.getBoundingClientRect() })));
  }
  const intervals = () => [...activeIntervals.values()].map(i => i.ms).sort((a, b) => a - b);
  return { api, doc, setFocus, advance, intervals, draws: () => draws };
}

test('Visible loaded chat suspends sky, clock, poll, heartbeat and pulse across window blur', t => {
  const { api, doc, setFocus, advance, intervals, draws } = foregroundHarness(t, true);
  const lights = ['statusbar', 'brand-card'].map(id => doc.getElementById('agy-orbital-' + id));
  const periods = [125, 1000, 1800];
  assert.equal(api.status().heroVisible, false);
  assert.deepEqual(intervals(), periods);
  advance(100);
  assert.ok(draws() > 0);
  for (const light of lights) assert.equal(light.getAttribute('data-pulse'), 'approval');
  const before = draws();
  setFocus(false);
  assert.equal(doc.hidden, false);
  for (const light of lights) assert.equal(light.hasAttribute('data-pulse'), false);
  const perf = api.status().perf;
  assert.equal(advance(30000), 0);
  assert.equal(draws(), before);
  assert.equal(api.status().perf.heartbeatTickCount, perf.heartbeatTickCount);
  assert.equal(api.status().perf.layoutCallCount, perf.layoutCallCount);
  setFocus(true);
  assert.deepEqual(intervals(), periods);
  advance(200);
  // A meteor switches the loaded chat from 260 ms per frame to 60 ms.
  assert.equal(draws() - before, 1, 'overdue meteors must not fire on the first resumed frame');
  for (let i = 0; i < 50; i++) {
    setFocus(false);
    assert.deepEqual(intervals(), []);
    setFocus(true);
    assert.deepEqual(intervals(), periods);
  }

  // A focus event can precede visibility restoration. Resume exactly once.
  const count = draws();
  setFocus(false);
  doc.hidden = true;
  doc.dispatchEvent({ type: 'visibilitychange' });
  setFocus(true);
  assert.equal(advance(2000), 0);
  assert.equal(draws(), count);
  const layouts = api.status().perf.layoutCallCount;
  doc.hidden = false;
  doc.dispatchEvent({ type: 'visibilitychange' });
  setFocus(true);
  advance(100);
  assert.deepEqual(intervals(), periods);
  assert.equal(api.status().perf.layoutCallCount, layouts + 1);
  assert.equal(draws(), count + 1);
});

test('Visible empty home spends 180s blurred without glitches or idle terminal flips', t => {
  const { api, doc, setFocus, advance } = foregroundHarness(t, false);
  const hero = doc.getElementById('agy-orbital-hero-stage');
  advance(250);
  assert.equal(api.status().heroVisible, true);
  assert.equal(hero.getAttribute('data-hero-mode'), 'persona');
  assert.equal(api.triggerGlitch('slice'), true);
  assert.equal(hero.getAttribute('data-glitch-slice'), 'on');
  const effects = [];
  const set = hero.setAttribute.bind(hero);
  hero.setAttribute = (key, value) => {
    if (key.startsWith('data-glitch-') || (key === 'data-hero-mode' && value === 'terminal')) effects.push(key);
    set(key, value);
  };
  setFocus(false);
  assert.equal(doc.hidden, false);
  assert.equal(hero.hasAttribute('data-glitch-slice'), false);
  assert.equal(advance(180000), 0);
  setFocus(true);
  advance(1000);
  assert.deepEqual(effects, []);
  assert.equal(api.status().heroSource, 'default');
  advance(45000);
  assert.ok(effects.some(key => key.startsWith('data-glitch-')));
  assert.equal(api.status().heroSource, 'idle');
});

test('Pixel engines suspend on zero size, visibility loss and preview deactivation', () => {
  let resize, timer, delay;
  class ResizeObserver {
    constructor(cb) { resize = cb; }
    observe() {}
    disconnect() {}
  }
  const window = {
    setTimeout(fn, ms) { timer = fn; delay = ms; return 1; },
    clearTimeout() { timer = null; },
  };
  let draws = 0;
  const canvas = { style: {}, setAttribute() {}, getContext: () => ({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() { draws++; }, clearRect() { draws++; }, fillRect() {},
  }) };
  const host = { appendChild() {}, getBoundingClientRect: () => ({ width: 200, height: 100 }) };
  const document = { createElement: () => canvas, addEventListener(type, fn) { this[type] = fn; } };
  vm.runInNewContext(fs.readFileSync(path.join(REPO_ROOT, 'src/skin-orbit/pixel-engines.js'), 'utf8'),
    { window, document, ResizeObserver, performance });
  const engines = window.__AGY_PIXEL_ENGINES__;
  for (const make of [() => engines.createPixelSky(host), () => engines.createPixelOrbitalGlobe(canvas)]) {
    const engine = make();
    const size = (width, height) => resize([host, canvas].map(target => ({ target, contentRect: { width, height } })));
    engine.setActive(true);
    assert.ok(!timer);
    size(200, 100);
    assert.ok(timer);
    if (engine.setMode) assert.ok(delay >= 50);
    size(0, 100);
    assert.ok(!timer);
    engine.setActive(true);
    assert.ok(!timer);
    size(200, 0);
    assert.ok(!timer);
    size(200, 100);
    assert.ok(timer);
    const before = draws;
    timer();
    assert.equal(draws, before + 1);
    document.hidden = true;
    document.visibilitychange();
    assert.ok(!timer);
    engine.refreshColors();
    engine.clear?.();
    assert.equal(draws, before + 1, 'hidden palette refresh must not repaint');
    document.hidden = false;
    document.visibilitychange();
    assert.ok(timer);
    engine.setActive(false);
    size(200, 100);
    assert.ok(!timer);
    engine.refreshColors();
    engine.clear?.();
    assert.equal(draws, before + 1, 'inactive palette refresh must not repaint');
    engine.destroy();
  }
});

test('Pixel Ink/Blueprint plates sanitize, sync DOM attributes, pulse refresh, and clean up on teardown', async () => {
  const daemon = await import('../daemon/main.mjs');
  for (const plate of ['ink', 'blueprint']) {
    assert.equal(daemon.sanitizeDiskSettings({ pixelPolarity: plate }).pixelPolarity, plate);
  }
  for (const pixelPolarity of ['amber', 'platinum', 'paper', 'unknown']) {
    assert.equal(daemon.sanitizeDiskSettings({ pixelPolarity }).pixelPolarity, 'ink');
  }

  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  h.flushRafs();

  assert.equal(api.status().pixelPolarity, 'ink');
  for (const pixelPolarity of ['amber', 'platinum', 'paper', 'unknown']) {
    api.updateSettings({ pixelPolarity: 'blueprint' });
    api.updateSettings({ pixelPolarity });
    assert.equal(api.status().pixelPolarity, 'ink');
  }
  assert.equal(h.doc.documentElement.getAttribute('data-orb-px-polarity'), 'ink');
  assert.equal(h.doc.body.getAttribute('data-orb-px-polarity'), 'ink');

  api.openSettings();
  h.flushRafs();
  const row = h.doc.querySelector('[data-px-polarity-row="1"]');
  assert.ok(row, 'Settings should render the [Px] polarity row');
  assert.equal(row.getAttribute('data-hidden'), '1', 'Polarity row stays hidden outside [Px] palette');

  api.updateSettings({ element: 'pixel' });
  h.flushRafs();
  assert.equal(row.getAttribute('data-hidden'), '0', 'Polarity row becomes visible when [Px] is selected');

  assert.equal(row.querySelectorAll('[data-setting="pixelPolarity"]').length, 2);
  let reflows = 0;
  Object.defineProperty(h.doc.documentElement, 'offsetWidth', { get() { reflows++; return 1; } });
  for (const [plate, label] of [['blueprint', /氰版蓝图/], ['ink', /黑曜墨纸/]]) {
    api.updateSettings({ pixelPolarity: plate });
    h.flushRafs();
    assert.equal(api.status().pixelPolarity, plate);
    assert.equal(h.doc.documentElement.getAttribute('data-orb-px-polarity'), plate);
    assert.equal(h.doc.body.getAttribute('data-orb-px-polarity'), plate);
    assert.equal(h.doc.documentElement.getAttribute('data-orb-eink-flash'), '1');
    assert.equal(reflows, plate === 'blueprint' ? 0 : 1);
    const palPill = h.doc.querySelector('[data-sv-live-palette="1"]');
    assert.match(palPill?.textContent || '', label);
  }

  h.win.matchMedia = () => ({ matches: true });
  api.updateSettings({ pixelPolarity: 'blueprint' });
  assert.equal(h.doc.documentElement.getAttribute('data-orb-eink-flash'), null);
  api.teardownStandalone();
  assert.equal(h.doc.documentElement.getAttribute('data-orb-px-polarity'), null);
  assert.equal(h.doc.body.getAttribute('data-orb-px-polarity'), null);
  assert.equal(h.doc.documentElement.getAttribute('data-orb-eink-flash'), null);
});

test('Light host shield overrides inline colors only in active Orbit', () => {
  const root = 'html:is([data-agy-theme="orbital"], [data-orb-active="1"])';
  const rules = [...buildOrbitSkinCss().matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  function declarations(selector) {
    const rule = rules.find(([, selectors]) => selectors.trim() === selector);
    assert.ok(rule, 'Missing active rule ' + selector);
    return rule[2];
  }
  const bridge = declarations(root + ', ' + root + ' body');
  assert.match(bridge, /color-scheme:\s*dark\s*!important;/);
  const keys = [
    'background', 'foreground', 'primary', 'primary-foreground', 'error', 'warning', 'success',
    'link', 'code-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground',
    'placeholder', 'sidebar', 'sidebar-secondary', 'sidebar-muted', 'content', 'card', 'card-border',
    'border', 'shell', 'shell-canvas', 'glass', 'glass-border', 'glass-highlight', 'scrim',
    'onyx-frame', 'onyx-well', 'onyx-raised', 'onyx-selected', 'onyx-key', 'home-glow',
    'editor-line-number-foreground', 'editor-code-block-background', 'editor-selection-background',
    'editor-comment-selection-background', 'editor-diff-inserted-line-background',
    'editor-diff-removed-line-background', 'editor-diff-inserted-text-background',
    'editor-diff-removed-text-background',
  ];
  const protectedKeys = new Set([...bridge.matchAll(/--([\w-]+):[^;]*var\(--orb-[^;]*!important;/g)]
    .map(match => match[1]));
  for (const key of keys) assert.ok(protectedKeys.has(key), 'Missing shield for --' + key);
  assert.doesNotMatch(buildStandbyCss(), new RegExp('color-scheme:\\s*dark|--(' + keys.join('|') + ')\\s*:'));

  for (const [selector, surface] of [
    ['.agy-user-bubble', 'bubble'], ['.reactTooltipComponentlight', 'popup'],
  ]) {
    const block = declarations(root + ' ' + selector);
    assert.ok(block.includes('background: var(--orb-bg-' + surface + ') !important;'));
    assert.ok(block.includes('color: var(--orb-text-primary) !important;'));
    assert.ok(block.includes('border-color: var(--orb-border-l2) !important;'));
  }
  const token = root + ' .theme-light .token';
  assert.match(declarations(token), /color: var\(--orb-text-primary\) !important;/);
  for (const kind of ['.keyword', '.string', '.function', '.comment', '.number']) {
    assert.ok(rules.some(([, selector, block]) => selector.trim().startsWith(token + ':is(')
      && selector.includes(kind) && /color: var\(--orb-[\w-]+\) !important;/.test(block)), kind);
  }
});

test('Wave B aborts shared weather on revoke and ignores late forecast JSON after regrant', async t => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  t.after(() => api.teardownStandalone());
  api.updateSettings({ weatherConsent: true });
  const engines = h.win.__AGY_PIXEL_ENGINES__;
  const key = 'hu-pixel-weather:v1';
  const signals = [];
  let finish;
  h.win.fetch = (url, { signal }) => {
    signals.push(signal);
    return new Promise(resolve => { finish = resolve; });
  };
  const first = engines.resolveLiveWeatherMode();
  const second = engines.resolveLiveWeatherMode();
  assert.equal(signals.length, 1);
  engines.clearWeatherCache();
  assert.equal(signals[0].aborted, true);
  finish({ ok: false });
  await Promise.all([first, second]);
  assert.equal(signals.length, 1);

  let ready;
  const reading = new Promise(resolve => { ready = resolve; });
  h.win.fetch = async (url, { signal }) => {
    signals.push(signal);
    if (url.includes('ipwho.is')) return { ok: false };
    return { ok: true, json: () => new Promise(resolve => { finish = resolve; ready(); }) };
  };
  const pending = engines.resolveLiveWeatherMode();
  await reading;
  api.updateSettings({ weatherConsent: false });
  assert.equal(signals.at(-1).aborted, true);
  api.updateSettings({ weatherConsent: true });
  finish({ current: { weather_code: 61 } });
  assert.equal((await pending).mode, 'starfield');
  assert.equal(h.win.localStorage.getItem(key), null);
  assert.equal([...h.activeTimeouts.values()].some(timer => timer.ms === 3500), false);
});

test('Wave B disposes audio once per context on explicit close, reinjection and unmount', () => {
  const h = createOrbitalDomHarness();
  let closed = 0;
  h.win.AudioContext = class {
    close() { closed++; return Promise.resolve(); }
  };
  vm.runInContext(BUNDLE_JS, h.ctx);
  const engines = h.win.__AGY_PIXEL_ENGINES__;
  engines.playPixelMicroSound('ping');
  engines.disposeAudio();
  engines.disposeAudio();
  assert.equal(closed, 1);
  engines.playPixelMicroSound('ping');
  vm.runInContext(BUNDLE_JS, h.ctx);
  assert.equal(closed, 2);
  h.win.__AGY_PIXEL_ENGINES__.playPixelMicroSound('ping');
  h.win.__AGY_ORBITAL__.teardownStandalone();
  assert.equal(closed, 3);
});

test('Wave B releases removed styles and replaces the head observer on reinjection', () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  const old = h.win.__AGY_ORBITAL_HEAD_OBSERVER__;
  const rival = h.doc.createElement('style');
  rival.id = 'skin-rival';
  h.doc.head.appendChild(rival);
  old.cb([{ addedNodes: [rival] }]);
  assert.ok(h.win.__AGY_ORBITAL_SUPPRESSED_SKINS__.has(rival));
  rival.remove();
  old.cb([{ removedNodes: [rival] }]);
  assert.equal(h.win.__AGY_ORBITAL_SUPPRESSED_SKINS__.has(rival), false);
  vm.runInContext(BUNDLE_JS, h.ctx);
  const current = h.win.__AGY_ORBITAL_HEAD_OBSERVER__;
  assert.notEqual(current, old);
  assert.equal(old.connected, false);
  assert.equal(current.connected, true);
  h.win.__AGY_ORBITAL__.teardownStandalone();
});

test('Wave B aborts archive reads and cancels delayed settings actions on teardown', async () => {
  const h = createOrbitalDomHarness();
  vm.runInContext(BUNDLE_JS, h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  api.openSettings();
  h.flushRafs();
  h.win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1';
  h.win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'test';
  let signal, finish;
  h.win.fetch = (url, options) => {
    signal = options.signal;
    return new Promise(resolve => { finish = resolve; });
  };
  h.doc.querySelector('[data-archived-refresh="1"]').click();
  assert.equal(signal.aborted, false);
  h.doc.querySelector('[data-setting="liquidGlass"]').click();
  h.doc.querySelector('[data-settings-archived-search="1"]').click();
  assert.ok([...h.activeTimeouts.values()].some(timer => timer.ms === 40));
  api.teardownStandalone();
  assert.equal(signal.aborted, true);
  let parsed = false;
  finish({ json() { parsed = true; } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(parsed, false);
  assert.equal(h.activeTimeouts.size, 0);
  assert.equal(h.activeRafs.size, 0);
});
