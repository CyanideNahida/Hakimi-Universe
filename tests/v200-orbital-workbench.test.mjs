import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { getConversationTurns } from '../daemon/telemetry.mjs';
import { startUnifiedBridgeServer } from '../daemon/main.mjs';
import { hostDom, event } from './tactile-dom.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));

function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hu-wb-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('getConversationTurns and GET /api/turns enforce auth, strip tags, track checkpoints and cache by stat', async t => {
  const brainDir = sandbox(t);
  const convId = '11111111-2222-3333-4444-555555555555';
  const logDir = path.join(brainDir, convId, '.system_generated', 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  const fp = path.join(logDir, 'transcript.jsonl');
  fs.writeFileSync(fp, [
    JSON.stringify({ step_index: 0, type: 'USER_INPUT', created_at: '2026-12-29T01:00:00Z', content: '<USER_REQUEST>\nFirst question\n</USER_REQUEST>\n<ADDITIONAL_METADATA>ignored</ADDITIONAL_METADATA>' }),
    JSON.stringify({ step_index: 1, type: 'PLANNER_RESPONSE', content: 'answer' }),
    JSON.stringify({ step_index: 2, type: 'CHECKPOINT', content: 'summary' }),
    JSON.stringify({ step_index: 3, type: 'USER_INPUT', created_at: '2026-12-29T01:05:00Z', content: '<USER_REQUEST>\nSecond after compact\n</USER_REQUEST>' }),
  ].join('\n') + '\n');

  const parsed = getConversationTurns(convId, brainDir);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.total, 2);
  assert.equal(parsed.checkpoints, 1);
  assert.equal(parsed.turns[0].text, 'First question');
  assert.equal(parsed.turns[0].compactedBefore, false);
  assert.equal(parsed.turns[1].text, 'Second after compact');
  assert.equal(parsed.turns[1].compactedBefore, true);

  assert.equal(getConversationTurns('../escape', brainDir).ok, false);

  const bridge = await startUnifiedBridgeServer({ brainDir, stateFile: path.join(brainDir, 'state.json') });
  t.after(bridge.close);
  const req = (urlPath, headers = {}) => new Promise((resolve, reject) => {
    http.request(bridge.baseUrl, { path: urlPath, headers }, async res => {
      let body = '';
      for await (const chunk of res) body += chunk;
      resolve({ status: res.statusCode, body: body ? JSON.parse(body) : null });
    }).on('error', reject).end();
  });
  const origin = 'http://localhost:4321';
  assert.equal((await req('/api/turns?convId=' + convId, { origin })).status, 403);
  assert.equal((await req('/api/turns?convId=' + convId, { origin: 'https://evil.example', Authorization: 'Bearer ' + bridge.token })).status, 403);
  assert.equal((await req('/api/turns?convId=bad', { origin, Authorization: 'Bearer ' + bridge.token })).status, 400);
  const okRes = await req('/api/turns?convId=' + convId, { origin, Authorization: 'Bearer ' + bridge.token });
  assert.equal(okRes.status, 200);
  assert.equal(okRes.body.total, 2);
  assert.equal(okRes.body.checkpoints, 1);
});

test('Orbital Workbench loads lazily, searches full outline with compaction markers, jumps with sonar and collapses steps', async t => {
  const scrolled = [];
  const clickedTurns = [];
  const h = hostDom(t, { featOrbitalWorkbench: true }, ({ win, doc, rightPane }) => {
    win.location.pathname = '/c/11111111-2222-3333-4444-555555555555';
    win.__HAKIMI_UNIVERSE_API_BASE__ = 'http://127.0.0.1:1234';
    win.__HAKIMI_UNIVERSE_API_TOKEN__ = 'tok';
    win.innerWidth = 1400;
    win.fetch = async url => {
      if (url.includes('/api/turns')) {
        return Response.json({
          ok: true,
          total: 3,
          checkpoints: 1,
          turns: [
            { index: 0, text: 'Alpha init', compactedBefore: false },
            { index: 1, text: 'Beta refactor', compactedBefore: true },
            { index: 2, text: 'Gamma verify', compactedBefore: false },
          ],
        });
      }
      return Response.json({ ok: true });
    };
    const cv = rightPane.appendChild(doc.createElement('div'));
    cv.setAttribute('data-testid', 'conversation-view');
    const vp = cv.appendChild(doc.createElement('div'));
    vp.setAttribute('data-testid', 'autoscroll-viewport');
    vp.scrollTop = 400;
    vp.scrollHeight = 1200;
    vp.clientHeight = 500;
    vp._rect = { left: 260, top: 70, width: 900, height: 500, right: 1160, bottom: 570 };

    const ol = cv.appendChild(doc.createElement('ol'));
    ol._rect = { left: 260, top: 200, width: 28, height: 120, right: 288, bottom: 320 };
    for (let i = 0; i < 3; i++) {
      const li = ol.appendChild(doc.createElement('li'));
      const btn = li.appendChild(doc.createElement('button'));
      btn.setAttribute('data-testid', 'conversation-navigator-turn');
      btn.setAttribute('data-turn-index', String(i));
      btn.setAttribute('aria-label', `第 ${i + 1} 轮（共 3 轮）`);
      if (i === 2) btn.setAttribute('tabindex', '0');
      btn.addEventListener('click', () => clickedTurns.push(i));
    }

    for (const txt of ['Alpha init', 'Beta refactor', 'Gamma verify']) {
      const b = vp.appendChild(doc.createElement('div'));
      b.setAttribute('data-testid', 'user-message-bubble');
      b.textContent = txt;
      b.scrollIntoView = opts => scrolled.push([txt, opts]);
    }

    const openStep = vp.appendChild(doc.createElement('button'));
    openStep.setAttribute('data-testid', 'worked-for-collapsible');
    openStep.setAttribute('aria-expanded', 'true');
    openStep.addEventListener('click', () => openStep.setAttribute('aria-expanded', 'false'));

    const closedStep = vp.appendChild(doc.createElement('button'));
    closedStep.setAttribute('data-testid', 'worked-for-collapsible');
    closedStep.setAttribute('aria-expanded', 'false');
    closedStep.addEventListener('click', () => closedStep.setAttribute('aria-expanded', 'true'));
  });
  await tick();
  h.flushRafs();

  const trigger = h.doc.getElementById('hu-wb-trigger');
  assert.ok(trigger);
  assert.equal(trigger.getAttribute('data-hidden'), null);

  // Open via Alt+G
  h.key('g', { altKey: true });
  await tick();
  const panel = h.doc.getElementById('hu-wb-panel');
  assert.ok(panel);
  assert.equal(panel.getAttribute('data-hidden'), null);
  const openRows = panel.querySelectorAll('.hu-wb-row');
  assert.equal(openRows.length, 3);
  assert.equal(openRows[2].getAttribute('aria-selected'), 'true', 'opens defaulted to latest/current turn at bottom');
  const wbList = panel.querySelector('.hu-wb-list');
  assert.equal(wbList.scrollTop, wbList.scrollHeight || 0);
  assert.equal(panel.querySelectorAll('.hu-wb-divider').length, 1);

  // Filter for "beta" and jump
  const search = panel.querySelector('.hu-wb-search');
  search.value = 'beta';
  search.dispatchEvent(event('input', search));
  assert.equal(panel.querySelectorAll('.hu-wb-row').length, 1);
  panel.querySelector('.hu-wb-row').click();
  assert.equal(scrolled.at(-1)[0], 'Beta refactor');
  const betaBubble = [...h.doc.querySelectorAll('[data-testid="user-message-bubble"]')][1];
  assert.equal(betaBubble.getAttribute('data-hu-sonar'), '1');

  // Collapse only expanded steps (never toggle already-collapsed ones open)
  const foldBtn = panel.querySelector('[data-wb-act="fold-steps"]');
  foldBtn.click();
  const steps = h.doc.querySelectorAll('[data-testid="worked-for-collapsible"]');
  assert.equal(steps[0].getAttribute('aria-expanded'), 'false');
  assert.equal(steps[1].getAttribute('aria-expanded'), 'false');

  // Close panel & test Alt+ArrowUp native turn stepping
  h.key('Escape');
  assert.equal(panel.getAttribute('data-hidden'), '1');
  h.key('ArrowUp', { altKey: true });
  assert.deepEqual(clickedTurns, [1]);

  // Disable faucet cleans up chunk CSS and nodes, re-enable works freshly
  h.update({ featOrbitalWorkbench: false });
  assert.equal(h.doc.getElementById('hu-wb-trigger'), null);
  assert.equal(h.doc.getElementById('hu-wb-panel'), null);
  assert.equal(h.doc.head.querySelector('style[data-hu-chunk="orbital-workbench"]'), null);
  h.update({ featOrbitalWorkbench: true });
  h.flushRafs();
  assert.ok(h.doc.getElementById('hu-wb-trigger'));
});

test('Orbital Workbench folds long completed code blocks with scroll compensation and skips short/streaming/terminal blocks', async t => {
  let vp, longPre, shortPre, streamPre;
  const h = hostDom(t, { featOrbitalWorkbench: true }, ({ doc, rightPane }) => {
    const cv = rightPane.appendChild(doc.createElement('div'));
    cv.setAttribute('data-testid', 'conversation-view');
    vp = cv.appendChild(doc.createElement('div'));
    vp.setAttribute('data-testid', 'autoscroll-viewport');
    vp.scrollTop = 500;
    vp._rect = { left: 260, top: 80, width: 900, height: 500, right: 1160, bottom: 580 };

    const wrapLong = vp.appendChild(doc.createElement('div'));
    longPre = wrapLong.appendChild(doc.createElement('pre'));
    longPre.textContent = Array.from({ length: 60 }, (_, i) => 'line ' + i).join('\n');
    longPre._rect = { left: 300, top: -120, width: 700, height: 900, right: 1000, bottom: 780 };

    const wrapShort = vp.appendChild(doc.createElement('div'));
    shortPre = wrapShort.appendChild(doc.createElement('pre'));
    shortPre.textContent = 'short\nblock\nonly';

    const streaming = vp.appendChild(doc.createElement('div'));
    streaming.setAttribute('data-streaming', 'true');
    streamPre = streaming.appendChild(doc.createElement('pre'));
    streamPre.textContent = Array.from({ length: 60 }, (_, i) => 'stream ' + i).join('\n');
  });
  await tick();
  h.flushRafs();

  assert.equal(longPre.getAttribute('data-hu-wb-code'), '1');
  assert.equal(shortPre.getAttribute('data-hu-wb-code'), null);
  assert.equal(streamPre.getAttribute('data-hu-wb-code'), null);

  const foldBtn = longPre.parentElement.querySelector('.hu-wb-fold-btn');
  assert.ok(foldBtn);
  assert.match(foldBtn.textContent, /折叠 · 60 行/);

  // Fold while top was above viewport -> applies scroll-anchor compensation
  foldBtn.click();
  assert.equal(longPre.getAttribute('data-hu-folded'), '1');
  assert.match(foldBtn.textContent, /展开 · 60 行/);
  assert.equal(vp.scrollTop, 284);

  // Unfold restores cleanly
  foldBtn.click();
  assert.equal(longPre.getAttribute('data-hu-folded'), null);

  // Disable restores all attributes and removes injected codebar
  h.update({ featOrbitalWorkbench: false });
  assert.equal(longPre.getAttribute('data-hu-wb-code'), null);
  assert.equal(longPre.parentElement.querySelector('.hu-wb-codebar'), null);
});
