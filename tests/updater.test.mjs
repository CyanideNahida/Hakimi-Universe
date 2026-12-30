import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { crc32 } from 'node:zlib';
import { compareVersions, parseSha256Sums, safeFetch, extractZipSafe, checkForUpdates,
  applyUpdate, reconcileUpdateJournal, validateStagedPlugin, REPO } from '../daemon/updater.mjs';
import { createInjectionQueue, confirmedHotReload, startUnifiedBridgeServer, sanitizeChronicleState, sanitizeDiskSettings, saveDiskState, loadDiskState } from '../daemon/main.mjs';
import { FAUCET_DEFAULTS } from '../daemon/faucet-settings.mjs';
import { buildUniverseBundleJs, UNIVERSE_VERSION as version } from '../scripts/build-and-install.mjs';
import { validateRuntime, daemon } from '../scripts/shell.mjs';
import { buildInjectionExpression, PROBE_EXPRESSION } from '../daemon/injection.mjs';
import { hostDom, event } from './tactile-dom.mjs';
import { createOrbitalDomHarness } from './orbital-dom.mjs';

function temp(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-update-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  return root;
}
const redirect = location => new Response(null, { status: 302, headers: { location } });

test('numeric release ordering, prerelease tags, four parts, optional prefix and invalid versions', () => {
  for (const [a,b] of [['1.9.6','1.9.5'], ['1.9.5','1.9.4.5'], ['1.9.4.5','1.9.4'], ['V1.10.0','v1.9.99'],
    ['2.0.0','2.0.0-beta.1'], ['2.0.0-beta.2','2.0.0-beta.1'], ['2.0.0-beta.1','1.9.10.1'], ['2.0.0-rc.1','2.0.0-beta.9']]) {
    assert.equal(compareVersions(a,b), 1);
    assert.equal(compareVersions(b,a), -1);
  }
  assert.equal(compareVersions('v1.2.3.0','1.2.3'), 0);
  for (const bad of [null, '', '1.2', '1.2.3.4.5', '1.2.3-rc', {}, ' 1.2.3'])
    assert.equal(compareVersions(bad, version), null);
});

test('checksum requires an unambiguous exact release filename', () => {
  const hash = 'AB'.repeat(32);
  for (const separator of ['  ', ' *']) {
    const line = hash + separator + 'release.zip';
    assert.equal(parseSha256Sums(line + '\r\n','release.zip'), hash.toLowerCase());
    assert.equal(parseSha256Sums(line,'lease.zip'), null);
    assert.equal(parseSha256Sums(line + '\n' + line,'release.zip'), null);
  }
});

test('latest redirect, cache expiry, version change, force and sanitized failures', async t => {
  let calls = 0;
  const opts = { currentVersion: '1.9.4', cachePath: path.join(temp(t),'cache.json'), now: 500,
    fetchImpl(url, init) {
      calls++;
      assert.equal(url, 'https://github.com/' + REPO + '/releases/latest');
      assert.equal(init.redirect,'manual');
      return redirect('/' + REPO + '/releases/tag/v1.9.4.5?secret=private');
    } };
  assert.equal((await checkForUpdates(opts)).updateAvailable,true);
  assert.doesNotMatch(fs.readFileSync(opts.cachePath,'utf8'), /private/);
  assert.equal((await checkForUpdates(opts)).cached,true);
  assert.equal(calls,1);
  await checkForUpdates({ ...opts, force: true });
  opts.now += 43200000;
  await checkForUpdates(opts);
  await checkForUpdates({ ...opts, currentVersion: '1.9.5' });
  assert.equal(calls,4);
  const result = await checkForUpdates({ ...opts, fetchImpl() { throw Error(opts.cachePath); } });
  assert.equal(result.ok,false);
  assert.doesNotMatch(JSON.stringify(result), /hu-update/);
});

test('canonical and JSON fallbacks reject malformed tags', async () => {
  for (const [body, ok] of [['<link href="/releases/tag/v2.1.0" rel="canonical">',true],
    ['{"tag_name":"v2.1.0"}',true], ['<html></html>',false],['{"tag_name":"v1"}',false]]) {
    const r = await checkForUpdates({ currentVersion: version, fetchImpl: () => new Response(body) });
    assert.equal(r.ok,ok);
    if (!ok) assert.equal(r.error,'无法解析最新版本信息');
  }
});

test('redirect validation, loop limit and streamed response limit', async () => {
  for (const bad of ['http://localhost', 'http://github.com', 'https://github.com.evil.test','https://github.com@evil.test']) {
    let n = 0;
    await assert.rejects(safeFetch('https://github.com', { fetchImpl() { n++; return redirect(bad); } }));
    assert.equal(n,1);
  }
  await assert.rejects(safeFetch('https://github.com', { fetchImpl: () => redirect('/loop') }), /redirects/);
  await assert.rejects(safeFetch('https://github.com', { fetchImpl: () => new Response('1234'), maxBytes: 3 }), /size/);
});

// Single stored entry with matching local and central names.
function archive(name, mode = 0) {
  const data = Buffer.from('ok'), file = Buffer.from(name);
  const local = Buffer.alloc(30), central = Buffer.alloc(46), end = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt32LE(crc32(data),14);
  local.writeUInt32LE(2,18);
  local.writeUInt32LE(2,22);
  local.writeUInt16LE(file.length,26);
  central.writeUInt32LE(0x02014b50);
  local.copy(central,6,4,30);
  central.writeUInt16LE(mode,40);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1,8);
  end.writeUInt16LE(1,10);
  end.writeUInt32LE(46 + file.length,12);
  end.writeUInt32LE(32 + file.length,16);
  return Buffer.concat([local,file,data,central,file,end]);
}

test('ZIP paths, symlink, CRC and resource limits', t => {
  const root = temp(t), dest = path.join(root,'dest');
  for (const bad of ['../escape.txt','/abs','\\abs','C:/drive','file:ads','a\0b','a\\..\\b','a/CON.txt'])
    assert.throws(() => extractZipSafe(archive(bad), dest), /path/);
  assert.equal(fs.existsSync(path.join(root,'escape.txt')),false);
  assert.throws(() => extractZipSafe(archive('link',0o120000),dest),/symlink/);
  const zip = archive('sub/ok');
  assert.throws(() => extractZipSafe(zip,dest,{ maxEntries: 0 }),/limit/);
  assert.throws(() => extractZipSafe(zip,dest,{ maxTotalBytes: 1 }),/limit/);
  extractZipSafe(zip,dest);
  assert.equal(fs.readFileSync(path.join(dest,'sub/ok'),'utf8'),'ok');
  zip[36] ^= 1;
  assert.throws(() => extractZipSafe(zip,dest),/CRC/);
});

test('real release via loopback checks digest, mutex, rollback, swap and runtime integrity', async t => {
  const root = temp(t), pluginRoot = path.join(root,'plugin'), marker = path.join(pluginRoot,'old');
  fs.mkdirSync(pluginRoot);
  fs.writeFileSync(marker,'original');
  const file = 'hakimi-universe-v' + version + '.zip';
  const out = path.join(root,file);
  execFileSync(process.execPath,['scripts/pack-release.mjs','--out',out]);
  const zip = fs.readFileSync(out);
  const digest = createHash('sha256').update(zip).digest('hex');
  let tamper = true;
  const held = [];
  let server;
  for (let i = 0; i < 24; i += 1) {
    const cand = http.createServer((req,res) => {
      const prefix = '/' + REPO + '/releases/download/v' + version + '/';
      if (req.url === prefix + 'SHA256SUMS.txt') return res.end(digest + '  ' + file);
      if (req.url === prefix + file) return res.end(tamper ? zip.subarray(1) : zip);
      res.writeHead(404).end();
    });
    await new Promise(resolve => cand.listen(0,'127.0.0.1',resolve));
    const p = cand.address().port;
    if (![1719,1720,1723,2049,3659,4045,4190,5060,5061,6000,6566,6665,6666,6667,6668,6669,6697,10080].includes(p)) {
      server = cand;
      break;
    }
    held.push(cand);
  }
  for (const s of held) s.close();
  t.after(() => server.close());
  const opts = { pluginRoot, currentVersion:'0.0.1', targetVersion:version,
    baseUrl:'http://127.0.0.1:' + server.address().port, allowLocalHttp:true };
  const first = applyUpdate(opts);
  assert.equal((await applyUpdate(opts)).busy,true);
  assert.match((await first).error,/SHA-256/);
  assert.equal(fs.readFileSync(marker,'utf8'),'original');
  tamper = false;
  const rename = fs.renameSync;
  let restores = 0, promotions = 0, backups = 0;
  const journal = path.join(root, '.hakimi-update-journal.json');
  const phases = [];
  const locked = code => Object.assign(Error('simulated lock'), { code });
  const mock = t.mock.method(fs,'renameSync',(from,to) => {
    if (to === journal) phases.push(JSON.parse(fs.readFileSync(from)).phase);
    if (from === pluginRoot && ++backups === 1) throw locked('EPERM');
    if (to === pluginRoot && path.basename(from) === 'next' && ++promotions <= 5) throw locked('EBUSY');
    if (to === pluginRoot && path.basename(from) === 'previous' && ++restores === 1) throw locked('EACCES');
    return rename(from,to);
  });
  assert.equal((await applyUpdate(opts)).ok,false);
  assert.deepEqual([backups, promotions, restores], [2, 5, 2]);
  assert.equal(fs.readFileSync(marker,'utf8'),'original');
  assert.deepEqual(phases.splice(0), ['prepared', 'original_moved']);
  assert.ok(!fs.existsSync(journal));
  const result = await applyUpdate(opts);
  assert.deepEqual(phases, ['prepared', 'original_moved', 'replacement_active', 'committed']);
  assert.ok(!fs.existsSync(journal));
  mock.mock.restore();
  assert.equal(result.ok,true, JSON.stringify(result));
  assert.equal(fs.existsSync(marker),false);
  assert.equal(validateRuntime(pluginRoot),true);
  assert.equal(validateStagedPlugin(pluginRoot,version),true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(pluginRoot,daemon,'sidecar.json'))).command,process.execPath.replaceAll('\\','/'));
  assert.equal(fs.readdirSync(root).some(n => n.includes('.update-')),false);
  // Activate the packaged bridge against this isolated installation. Simulate an
  // older local manifest and an empty CDP target list, never touching live pages.
  const installed = await import(pathToFileURL(path.join(pluginRoot,daemon,'main.mjs')).href);
  fs.writeFileSync(path.join(pluginRoot,'plugin.json'), JSON.stringify({name:'hakimi-universe',version:'0.0.1'}));
  const downloads = [];
  const bridge = await installed.startUnifiedBridgeServer({
    stateFile: path.join(root,'state.json'),
    fetchImpl(url) {
      downloads.push(url);
      if (url.endsWith('/latest')) return redirect('/' + REPO + '/releases/tag/v' + version);
      return new Response(url.endsWith('/SHA256SUMS.txt') ? digest + '  ' + file : zip);
    },
  });
  t.after(bridge.close);
  const localFetch = globalThis.fetch;
  t.mock.method(globalThis,'fetch',async () => Response.json([]));
  const call = async route => (await localFetch(bridge.baseUrl + '/api/update/' + route, {
    method:route === 'status' ? 'GET' : 'POST',
    headers:{Origin:'http://localhost',Authorization:'Bearer ' + bridge.token},
  })).json();
  assert.equal((await call('check')).updateAvailable,true);
  assert.equal((await call('status')).latestVersion,version);
  const applied = await call('apply');
  assert.equal(applied.ok,true);
  assert.equal(applied.hotReloaded,false);
  assert.equal(applied.runningVersion, '0.0.1');
  assert.equal(applied.installedVersion, version);
  assert.equal(applied.restartRequired, true);
  assert.equal(applied.version,version);
  assert.equal(downloads.length,3);
  assert.equal((await call('status')).currentVersion,version);
  assert.equal(validateRuntime(pluginRoot),true);
  fs.appendFileSync(path.join(pluginRoot,'bundle/universe-bundle.js'),'!');
  assert.throws(() => validateStagedPlugin(pluginRoot,version),/hash/);

  let rollbackAttempts = 0, backup;
  const failure = t.mock.method(fs, 'renameSync', (from, to) => {
    if (to === pluginRoot && path.basename(from) === 'next') throw locked('EINVAL');
    if (to === pluginRoot && path.basename(from) === 'previous') {
      backup = from;
      rollbackAttempts++;
      throw locked('EPERM');
    }
    return rename(from, to);
  });
  const failed = await applyUpdate({ ...opts, fetchImpl: localFetch });
  failure.mock.restore();
  assert.equal(failed.ok, false);
  assert.equal(rollbackAttempts, 5);
  assert.equal(JSON.parse(fs.readFileSync(journal)).phase, 'original_moved');
  assert.equal(JSON.parse(fs.readFileSync(path.join(backup, 'plugin.json'))).version, version);
  assert.equal(reconcileUpdateJournal(pluginRoot), true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(pluginRoot, 'plugin.json'))).version, version);
  assert.ok(!fs.existsSync(journal));
});

test('all bridge routes require both trusted origin and bearer token', async t => {
  let calls = 0;
  const pluginRoot = temp(t);
  const bridge = await startUnifiedBridgeServer({ stateFile:path.join(pluginRoot,'state.json'),
    fetchImpl() { calls++; return redirect('/releases/tag/v99.0.0'); } });
  t.after(bridge.close);
  const origin = 'http://localhost:3000', authorization = 'Bearer ' + bridge.token;
  for (const route of ['status','check','apply']) {
    const request = headers => fetch(bridge.baseUrl + '/api/update/' + route, {
      headers, method:route === 'status' ? 'GET' : 'POST',
      body:route === 'apply' ? JSON.stringify({version}) : undefined });
    assert.equal((await request({ origin })).status,403);
    assert.equal((await request({ origin:'https://evil.test', authorization })).status,403);
    const res = await request({ origin, authorization });
    assert.equal(res.status,200);
    const result = await res.json();
    assert.equal(result.ok,route !== 'apply');
    assert.equal(calls,route === 'status' ? 0 : 1);
  }
});

test('settings DOM defaults silent, manual check and opt-in timer lifecycle', async t => {
  assert.equal(Object.keys(FAUCET_DEFAULTS).length, 10);
  for (const value of [true,false,'true',1])
    assert.equal(sanitizeDiskSettings({ autoCheckUpdate:value }).autoCheckUpdate,value === true);
  const stateFile = path.join(temp(t),'state.json');
  saveDiskState({autoCheckUpdate:true,_updatedAt:1},stateFile);
  assert.equal(loadDiskState(stateFile).autoCheckUpdate,true);
  saveDiskState({autoCheckUpdate:false,_updatedAt:2},stateFile);
  assert.equal(loadDiskState(stateFile).autoCheckUpdate,false);
  const h = createOrbitalDomHarness(), calls = [];
  h.win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1234';
  h.win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'test';
  h.win.fetch = async (url,opts) => {
    if (!url.includes('/api/update/')) return new Response(null,{status:404});
    calls.push([url.split('/').pop(),opts]);
    if (url.endsWith('apply')) return Response.json({ok:true,version:'99.0.0',hotReloaded:true});
    return Response.json(url.endsWith('status') ? {ok:true} : { ok:true, latestVersion:'99.0.0',updateAvailable:true });
  };
  vm.runInContext('(()=>{\n' + buildUniverseBundleJs().js + '\n})();',h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  t.after(() => api.teardownStandalone());
  h.flushRafs();
  assert.equal(api.getSettings().autoCheckUpdate,false);
  assert.equal(calls.length,0);
  api.openSettings();
  const get = key => h.doc.querySelector('[data-' + key + '="1"]');
  const apply = get('settings-apply-update');
  assert.equal(apply.getAttribute('data-hidden'),'1');
  const stack = () => h.doc.getElementById('agy-orbital-toast-stack');
  await new Promise(setImmediate);
  assert.equal(stack(), null);
  get('settings-check-update').click();
  await new Promise(setImmediate);
  assert.deepEqual(calls.map(c => c[0]),['status','check']);
  assert.equal(calls[1][1].headers.Authorization,'Bearer test');
  assert.equal(JSON.parse(calls[1][1].body).force,true);
  assert.match(get('update-hint').textContent,/发现新版本/);
  assert.equal(stack().textContent, '发现新版本 v99.0.0');
  assert.equal(apply.textContent,'更新至 v99.0.0');
  assert.equal(apply.getAttribute('data-hidden'),null);
  const toggle = h.doc.querySelector('[data-setting="autoCheckUpdate"]');
  toggle.click();
  const timers = ms => [...h.activeTimeouts.values()].filter(x => x.ms === ms);
  assert.equal(timers(6000).length,1);
  await timers(6000)[0].fn();
  assert.equal(JSON.parse(calls.at(-1)[1].body).force,false);
  assert.equal(stack().children.length, 1);
  assert.equal(timers(43200000).length,1);
  toggle.click();
  assert.equal(timers(43200000).length,0);
  assert.equal(calls.some(c => c[0] === 'apply'),false);
  apply.click();
  assert.equal(apply.disabled,true);
  await new Promise(setImmediate);
  assert.equal(calls.at(-1)[0],'apply');
  assert.deepEqual(JSON.parse(calls.at(-1)[1].body),{version:'99.0.0'});
  assert.equal(stack().querySelector('[data-index="0"]').textContent, '已更新至 v99.0.0 并热重载');
  assert.equal(get('update-hint').textContent,'已更新至 v99.0.0 并热重载');
  assert.equal(apply.getAttribute('data-hidden'),'1');
});

test('Injection queue serializes poll, swap and subsequent poll even after failure', async () => {
  const enqueue = createInjectionQueue();
  const order = [];
  const poll = enqueue(async () => {
    order.push('old');
    await new Promise(resolve => setImmediate(resolve));
    order.push('finished');
    throw Error('disconnected');
  });
  const update = enqueue(() => order.push('swap'));
  const next = enqueue(() => order.push('new'));
  await assert.rejects(poll, /disconnected/);
  await Promise.all([update, next]);
  assert.deepEqual(order, ['old', 'finished', 'swap', 'new']);
});

test('Hot reload requires at least one confirmed target version and rejects sidebar_pending', () => {
  const results = [
    { action: 'skipped_not_ready', version },
    { action: 'sidebar_pending', version },
    { action: 'injected', version: 'old' },
    { error: 'closed', version },
  ];
  assert.equal(confirmedHotReload(results, version), false);
  assert.equal(confirmedHotReload([...results, { action: 'injected', version }], version), true);
});

test('Settings UI surfaces daemon restart requirement and truncated archive warnings', async t => {
  const h = createOrbitalDomHarness();
  h.win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1234';
  h.win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'test';
  h.win.fetch = async (url) => {
    if (url.endsWith('/api/update/status')) return Response.json({ ok: true });
    if (url.endsWith('/api/update/check')) return Response.json({ ok: true, latestVersion: '99.0.0', updateAvailable: true });
    if (url.endsWith('/api/update/apply')) {
      return Response.json({ ok: true, version: '99.0.0', hotReloaded: true, runningVersion: '1.9.9', installedVersion: '99.0.0', restartRequired: true });
    }
    if (url.endsWith('/api/archived')) return Response.json({ ok: true, items: [], truncated: true });
    return new Response(null, { status: 404 });
  };
  vm.runInContext('(()=>{\n' + buildUniverseBundleJs().js + '\n})();', h.ctx);
  const api = h.win.__AGY_ORBITAL__;
  t.after(() => api.teardownStandalone());
  h.flushRafs();
  api.openSettings();
  h.doc.querySelector('[data-settings-check-update="1"]').click();
  await new Promise(setImmediate);
  h.doc.querySelector('[data-settings-apply-update="1"]').click();
  await new Promise(setImmediate);
  assert.match(h.doc.querySelector('[data-update-hint="1"]').textContent, /重启客户端后生效/);
  h.doc.querySelector('[data-settings-archived-toggle="1"]').click();
  await new Promise(setImmediate);
  assert.match(h.doc.querySelector('[data-archived-count="1"]').textContent, /部分/);
  assert.match(h.doc.querySelector('[data-archived-list="1"]').textContent, /宿主搜索/);
  assert.doesNotMatch(h.doc.querySelector('[data-archived-list="1"]').textContent, /当前没有已归档的对话/);

  assert.match(h.doc.querySelector('[data-archived-list="1"]').textContent, /当前扫描范围内/);
  assert.match(h.doc.querySelector('[data-archived-hint="1"]').textContent, /已扫描部分历史/);

  // Settings Chronicle revocation must still revoke consent and DELETE even when featChronicle is disabled
  let deleteCalls = 0;
  const origFetch = h.win.fetch;
  h.win.fetch = async (url, opts) => {
    if (url.endsWith('/api/chronicle') && opts?.method === 'DELETE') {
      deleteCalls++;
      return Response.json({ ok: true });
    }
    return origFetch(url, opts);
  };
  api.updateSettings({ featChronicle: false, chronicleConsent: true });
  const revokeBtn = h.doc.querySelector('[data-revoke-chronicle="1"]');
  revokeBtn.click(); // arm
  revokeBtn.click(); // confirm
  await new Promise(setImmediate);
  assert.equal(api.getSettings().chronicleConsent, false);
  assert.equal(deleteCalls, 1);
});

test('Actual bundle mounts standalone after marker commit without writing settings', t => {
  const h = createOrbitalDomHarness();
  h.doc.title = 'Antigravity';
  const original = h.html.setAttribute.bind(h.html);
  let notified = false;
  h.html.setAttribute = (key, value) => {
    original(key, value);
    if (key === 'data-agy-theme' && h.win.__AGY_ORBITAL_STANDALONE__ && h.win.__AGY_ORBITAL_THEME_OBSERVER__) {
      notified = true;
    }
  };
  const result = vm.runInContext(buildInjectionExpression({
    version, js: buildUniverseBundleJs().js, skinCss: '', featCss: '', jsHash: 'test',
  }, { enabled: true }, null), h.ctx);
  t.after(() => h.win.__AGY_ORBITAL__.teardownStandalone());
  assert.equal(result.standalone, true);
  assert.ok(notified);
  h.win.__AGY_ORBITAL_THEME_OBSERVER__.cb();
  assert.equal(h.html.getAttribute('data-orb-standalone'), '1');
  assert.equal(h.html.getAttribute('data-orb-active'), '1');
  assert.equal(h.win.__AGY_ORBITAL_SETTINGS_REV__ || 0, 0);
});

const settle = () => new Promise(setImmediate);
const settingsKey = 'agy-orbital-settings:v1';
const pendingKey = 'hu-chronicle-deletion-pending';

function settingsHost(t, settings, fetchApi) {
  const h = hostDom(t, settings, ({ win }) => {
    win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1234';
    win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'test';
    win.__AGY_ORBITAL_SYNC_URL__ = win.__HAKIMI_UNIVERSE_API_BASE__ + '/settings';
    win.__AGY_ORBITAL_SYNC_TOKEN__ = 'test';
    win.fetch = async (url, opts) => {
      if (url.endsWith('/api/chronicle') || url.includes('/api/archived')) return fetchApi(url, opts);
      return Response.json({ ok: true });
    };
  });
  h.api.openSettings();
  return h;
}

function revoke(h) {
  const button = h.doc.querySelector('[data-revoke-chronicle="1"]');
  button.click();
  button.click();
}

test('Completed Chronicle deletion cannot replay after new activity, disable and bridge refresh', async t => {
  const calls = [];
  const h = settingsHost(t, { featChronicle: true, chronicleConsent: true }, (_, opts) => {
    calls.push(opts.method);
    return Response.json({ ok: true, state: sanitizeChronicleState(), revision: 'r' });
  });
  await settle();
  revoke(h);
  await settle();
  assert.equal(h.win.localStorage.getItem(pendingKey), null);
  assert.equal(calls.at(-1), 'DELETE');
  h.update({ chronicleConsent: true });
  await settle();
  h.hub.emit('chronicle:interaction');
  h.hub.emit('bridge:updated');
  await settle();
  assert.equal(calls.at(-1), 'POST');
  h.update({ featChronicle: false });
  h.hub.emit('bridge:updated');
  await settle();
  assert.equal(calls.filter(m => m === 'DELETE').length, 1);
});

test('Disabling Chronicle takes over a failed modal revocation even without storage', async t => {
  let deletes = 0;
  const h = settingsHost(t, { featChronicle: true, chronicleConsent: true }, (_, opts) => {
    if (opts.method === 'DELETE' && ++deletes === 1) return Response.json({ ok: false }, { status: 503 });
    return Response.json({ ok: true, state: sanitizeChronicleState() });
  });
  await settle();
  const set = h.win.localStorage.setItem;
  h.win.localStorage.setItem = (key, value) => {
    if (key === pendingKey) throw Error('blocked');
    set(key, value);
  };
  h.hub.emit('chronicle:revoke');
  await settle();
  assert.equal(deletes, 1);
  assert.equal(h.win.localStorage.getItem(pendingKey), null);
  h.update({ featChronicle: false });
  assert.equal(deletes, 2);
  await settle();
  h.hub.emit('bridge:updated');
  assert.equal(deletes, 2);
});

for (const stall of ['fetch', 'json']) {
  test('Disabled Chronicle bounds stalled ' + stall + ' and releases retry lock', async t => {
    const signals = [];
    const never = new Promise(() => {});
    const h = settingsHost(t, { featChronicle: false, chronicleConsent: true }, (_, opts) => {
      signals.push(opts.signal);
      if (signals.length > 1) return Response.json({ ok: true });
      return stall === 'fetch' ? never : { ok: true, json: () => never };
    });
    revoke(h);
    await settle();
    const deadline = [...h.activeTimeouts.values()].find(timer => timer.ms === 6000);
    deadline.fn();
    await settle();
    assert.equal(signals[0].aborted, true);
    assert.ok([...h.activeTimeouts.values()].some(timer => timer.ms === 5000));
    h.hub.emit('bridge:updated');
    await settle();
    assert.equal(signals.length, 2);
    assert.equal(h.win.localStorage.getItem(pendingKey), null);
  });
}

test('Reconsent aborts a disabled fallback and invalidates late failure', async t => {
  const request = Promise.withResolvers();
  const signals = [];
  const h = settingsHost(t, { featChronicle: false, chronicleConsent: true }, (_, opts) => {
    signals.push(opts.signal);
    return request.promise;
  });
  revoke(h);
  h.update({ chronicleConsent: true });
  assert.equal(signals[0].aborted, true);
  request.resolve(Response.json({ ok: false }));
  await settle();
  h.hub.emit('bridge:updated');
  assert.equal(signals.length, 1);
  assert.equal(h.win.localStorage.getItem(pendingKey), null);
});

test('Unmount cancels the disabled deletion deadline and prevents late retries', async t => {
  let signal;
  const h = settingsHost(t, { featChronicle: false, chronicleConsent: true }, (_, opts) => {
    signal = opts.signal;
    return new Promise(() => {});
  });
  revoke(h);
  h.api.teardownStandalone();
  assert.equal(signal.aborted, true);
  await settle();
  assert.equal(h.activeTimeouts.size, 0);
  assert.equal(h.win.localStorage.getItem(pendingKey), '1');
});

test('Consent rejects string aliases during load and patch, and merges disk/local decisions per field', t => {
  const h = hostDom(t, { weatherConsent: 'true', chronicleConsent: '1' });
  const check = () => {
    assert.equal(h.api.getSettings().weatherConsent, false);
    assert.equal(h.api.getSettings().chronicleConsent, false);
  };
  check();
  for (const alias of ['on', '1', 'true']) {
    h.update({ weatherConsent: true, chronicleConsent: true });
    h.update({ weatherConsent: alias, chronicleConsent: alias });
    check();
  }
  const mixed = hostDom(t, { weatherConsent: false, chronicleConsent: true, _updatedAt: 20,
    _consentTimestamps: { weatherConsent: 19, chronicleConsent: 10 } }, ({ win }) => {
    win.localStorage.setItem(settingsKey, JSON.stringify({ weatherConsent: true, chronicleConsent: false,
      _updatedAt: 21, _consentTimestamps: { weatherConsent: 12, chronicleConsent: 18 } }));
  });
  assert.equal(mixed.api.getSettings().weatherConsent, false);
  assert.equal(mixed.api.getSettings().chronicleConsent, false);
});

test('Stale settings and lastSession cannot restore either consent before storage delivery', t => {
  const file = path.join(temp(t), 'state.json');
  const initial = { weatherConsent: true, chronicleConsent: true, pixelSkyMode: 'auto',
    _consentTimestamps: { weatherConsent: 10, chronicleConsent: 20 } };
  const writes = [];
  const connect = ({ win }) => {
    win.__agyOrbitalPersistState = raw => {
      const data = JSON.parse(raw);
      writes.push(data);
      saveDiskState(data, file);
    };
  };
  const a = hostDom(t, initial, connect), b = hostDom(t, initial, connect);
  a.update({ weatherConsent: false, chronicleConsent: false });
  const newValue = a.win.localStorage.getItem(settingsKey);
  const revoked = JSON.parse(newValue)._consentTimestamps;
  b.setTime(new Date(2026, 0, 3));
  b.update({ showHero: false });
  b.api.saveLastSession({ path: '/c/abcd' });
  assert.equal(loadDiskState(file).lastSession.path, '/c/abcd');
  b.api.clearLastSession();
  assert.equal(writes.length, 4);
  assert.deepEqual(writes.at(-3)._consentTimestamps, initial._consentTimestamps);
  for (const payload of writes.slice(-2)) assert.deepEqual(Object.keys(payload).sort(), ['_updatedAt', 'lastSession']);
  const disk = loadDiskState(file);
  assert.equal(disk.weatherConsent, false);
  assert.equal(disk.chronicleConsent, false);
  assert.deepEqual(disk._consentTimestamps, revoked);
  const count = b.storageWrites.filter(([key]) => key === settingsKey).length;
  let clears = 0;
  b.win.__AGY_PIXEL_ENGINES__ = { ...b.win.__AGY_PIXEL_ENGINES__, clearWeatherCache() { clears++; } };
  b.target.dispatchEvent(event('storage', b.target, { key: settingsKey, newValue }));
  assert.equal(b.api.getSettings().weatherConsent, false);
  assert.equal(b.api.getSettings().chronicleConsent, false);
  assert.equal(b.api.getSettings().pixelSkyMode, 'starfield');
  assert.equal(clears, 1);
  assert.equal(writes.length, 4);
  assert.equal(b.storageWrites.filter(([key]) => key === settingsKey).length, count);
  assert.deepEqual({ ...vm.runInContext(PROBE_EXPRESSION, b.ctx)._consentTimestamps }, revoked);
  t.after(() => assert.equal(b.count('storage'), 0));
});

test('Archive errors survive filtering and a three-page cycle shows the actual scan range', async t => {
  let calls = 0;
  const h = settingsHost(t, {}, () => Response.json(++calls === 1
    ? { ok: false, error: 'scan failed' }
    : { ok: true, items: [], truncated: true, pagesScanned: 3, truncatedReason: 'repeated_token' }));
  const find = name => h.doc.querySelector('[data-archived-' + name + '="1"]');
  h.doc.querySelector('[data-settings-archived-toggle="1"]').click();
  await settle();
  const filter = find('filter');
  filter.value = 'abc';
  filter.dispatchEvent(event('input', filter));
  assert.match(find('list').textContent, /scan failed/);
  assert.doesNotMatch(find('list').textContent, /当前没有已归档的对话/);
  find('refresh').click();
  await settle();
  assert.match(find('hint').textContent, /已扫描前 3 页/);
  assert.match(find('list').textContent, /前 3 页未找到/);
});

test('A late archive response cannot resurrect a restored item or override a newer refresh', async t => {
  const requests = [];
  const h = settingsHost(t, {}, url => {
    if (url.endsWith('/unarchive')) return Response.json({ ok: true });
    const request = Promise.withResolvers();
    requests.push(request);
    return request.promise;
  });
  const list = h.doc.querySelector('[data-archived-list="1"]');
  const refresh = h.doc.querySelector('[data-archived-refresh="1"]');
  const old = () => Response.json({ ok: true, items: [{ id: 'a', title: 'old item' }] });
  h.doc.querySelector('[data-settings-archived-toggle="1"]').click();
  requests[0].resolve(old());
  await settle();
  h.click(list.querySelector('[data-archived-restore]'), list);
  refresh.click();
  await settle();
  requests[1].resolve(old());
  await settle();
  assert.equal(requests.length, 3);
  assert.doesNotMatch(list.textContent, /old item/);
  refresh.click();
  requests[3].resolve(Response.json({ ok: true, items: [] }));
  await settle();
  requests[2].resolve(old());
  await settle();
  assert.match(list.textContent, /当前没有已归档的对话/);
});

test('v1.9.10.1 four-entry mover preserves all authenticated chunks from the real release ZIP', async t => {
  const root = temp(t), out = path.join(root, 'release.zip');
  const unpack = path.join(root, 'unpack'), plugin = path.join(root, 'plugin');
  execFileSync(process.execPath, ['scripts/pack-release.mjs', '--out', out]);
  fs.mkdirSync(unpack);
  fs.mkdirSync(plugin);
  extractZipSafe(fs.readFileSync(out), unpack);
  for (const item of ['plugin.json', 'assets', 'bundle', 'sidecars']) {
    fs.renameSync(path.join(unpack, item), path.join(plugin, item));
  }
  assert.ok(!fs.existsSync(path.join(plugin, 'dist')));
  assert.ok(validateRuntime(plugin));
  assert.ok(validateStagedPlugin(plugin, version));
  const installed = await import(pathToFileURL(path.join(plugin, daemon, 'main.mjs')).href);
  const bridge = await installed.startUnifiedBridgeServer({ stateFile: path.join(root, 'state.json') });
  t.after(bridge.close);
  const names = Object.keys(JSON.parse(fs.readFileSync(path.join(plugin, 'bundle/meta.json'))).chunks);
  assert.equal(names.length, 12);
  for (const name of names) {
    const res = await fetch(bridge.baseUrl + '/api/chunk/' + name, {
      headers: { Origin: 'http://localhost', Authorization: 'Bearer ' + bridge.token },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), fs.readFileSync(path.join(unpack, 'dist/chunks', name)));
  }
  const file = path.join(plugin, 'bundle/chunks/settings.js');
  fs.appendFileSync(file, '!');
  assert.throws(() => validateStagedPlugin(plugin, version), /SHA-256/);
  fs.unlinkSync(file);
  assert.throws(() => validateStagedPlugin(plugin, version), /Missing/);
});

test('Delayed consent revocation wins over newer ordinary settings, including equal consent timestamps', t => {
  const file = path.join(temp(t), 'state.json');
  const choice = (chronicleConsent, ts) => ({ chronicleConsent, _consentTimestamps: { chronicleConsent: ts } });
  saveDiskState({ ...choice(true, 10), showHero: true, _updatedAt: 10 }, file);
  saveDiskState({ ...choice(true, 10), showHero: false, _updatedAt: 21 }, file);
  assert.ok(saveDiskState({ ...choice(false, 20), showHero: true, _updatedAt: 20 }, file));
  assert.equal(loadDiskState(file)._updatedAt, 21);
  saveDiskState({ ...choice(true, 20), _updatedAt: 22 }, file);
  assert.equal(loadDiskState(file).chronicleConsent, false);
  assert.equal(loadDiskState(file).showHero, false);
  saveDiskState({ ...choice(true, 23), _updatedAt: 24 }, file);
  assert.ok(saveDiskState({ ...choice(false, 23), _updatedAt: 23 }, file));
  assert.equal(loadDiskState(file).chronicleConsent, false);
});

test('Session patch cannot restore an ordinary preference and storage updates peers without writes', t => {
  const file = path.join(temp(t), 'state.json');
  const connect = ({ win }) => { win.__agyOrbitalPersistState = raw => saveDiskState(JSON.parse(raw), file); };
  const a = hostDom(t, { showHero: true }, connect), b = hostDom(t, { showHero: true }, connect);
  a.update({ showHero: false });
  b.api.saveLastSession({ path: '/c/abcd' });
  assert.equal(loadDiskState(file).showHero, false);
  b.target.dispatchEvent(event('storage', b.target, { key: settingsKey, newValue: a.win.localStorage.getItem(settingsKey) }));
  assert.equal(b.api.getSettings().showHero, false);
});

test('Failed consent HTTP sync remains pending and retries on bridge refresh', async t => {
  let calls = 0;
  const h = hostDom(t, { weatherConsent: true }, ({ win }) => {
    win.__AGY_ORBITAL_SYNC_URL__ = 'http://127.0.0.1:1234/settings';
    win.__AGY_ORBITAL_SYNC_TOKEN__ = 'test';
    win.fetch = async (url, opts) => {
      if (url.endsWith('/settings')) {
        assert.equal(JSON.parse(opts.body).weatherConsent, false);
        if (++calls === 1) return Response.json({ ok: false }, { status: 500 });
      }
      return Response.json({ ok: true });
    };
  });
  h.update({ weatherConsent: false });
  await settle();
  assert.ok(h.win.localStorage.getItem('hu-consent-sync'));
  h.hub.emit('bridge:updated');
  await settle();
  assert.equal(calls, 2);
  assert.equal(h.win.localStorage.getItem('hu-consent-sync'), null);
});
