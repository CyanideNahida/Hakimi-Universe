#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

async function main() {
  const portFile = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Antigravity', 'DevToolsActivePort');
  const port = Number(fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/)[0]);
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page' && /^https?:\/\/(127\.0\.0\.1|localhost)/i.test(t.url || ''));
  if (!page) {
    console.log(JSON.stringify({ ok: false, error: 'no_page' }));
    return;
  }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });

  let id = 1;
  const evalJs = (expr) =>
    new Promise((res) => {
      const cid = id++;
      const handler = (ev) => {
        const m = JSON.parse(String(ev.data));
        if (m.id === cid) {
          ws.removeEventListener('message', handler);
          res(m.result?.result?.value);
        }
      };
      ws.addEventListener('message', handler);
      ws.send(JSON.stringify({ id: cid, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true } }));
    });

  const result = await evalJs(`(() => {
    const se = document.getElementById('agy-orbital-sidebar-entry');
    const sv = document.getElementById('agy-orbital-settings-view');
    const orb = window.__AGY_ORBITAL__ ? window.__AGY_ORBITAL__.status() : null;
    const feat = window.__HAKIMI_UNIVERSE_FEATURES__ ? window.__HAKIMI_UNIVERSE_FEATURES__.status() : null;
    const tabs = sv ? Array.from(sv.querySelectorAll('.hu-sv-tab')).map((t) => ({
      id: t.getAttribute('data-hu-tab'),
      text: (t.textContent || '').replace(/\\s+/g, ' ').trim(),
      active: t.getAttribute('data-active'),
    })) : [];
    const bar = document.getElementById('agy-input-stats-bar');
    const stMain = document.getElementById('agy-orbital-css');
    const stStandby = document.head && document.head.querySelector('style[data-orb-standby-css="1"]');
    const cs = se ? getComputedStyle(se) : null;
    const rect = se ? se.getBoundingClientRect() : null;
    return {
      version: window.__HAKIMI_UNIVERSE_VERSION__ || null,
      apiBase: window.__HAKIMI_UNIVERSE_API_BASE__ || null,
      legacyStatsBar: Boolean(window.__AGY_INPUT_STATS_BAR__),
      sidebarLabel: se ? (se.textContent || '').trim() : null,
      sidebarEntry: se ? {
        dataHidden: se.getAttribute('data-hidden'),
        inlineStyle: se.getAttribute('style'),
        display: cs.display,
        visibility: cs.visibility,
        opacity: cs.opacity,
        rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
      } : null,
      htmlAttrs: {
        standalone: document.documentElement.getAttribute('data-orb-standalone'),
        active: document.documentElement.getAttribute('data-orb-active'),
        theme: document.documentElement.getAttribute('data-agy-theme'),
      },
      styles: {
        mainDisabled: stMain ? stMain.disabled : null,
        standbyExists: Boolean(stStandby),
        standbyDisabled: stStandby ? stStandby.disabled : null,
      },
      orbitEnabled: orb ? orb.enabled : null,
      orbitActive: orb ? orb.active : null,
      orbitElement: orb ? orb.element : null,
      sidebarVisible: orb ? orb.sidebarVisible : null,
      sidebarEntryVisible: orb ? orb.sidebarEntryVisible : null,
      diagErrors: orb ? orb.diagErrors : null,
      tabs,
      features: feat,
      statsBarMounted: Boolean(bar),
      statsBarText: bar ? (bar.textContent || '').replace(/\\s+/g, ' ').trim() : null,
      mediaFixAttr: document.documentElement.getAttribute('data-hu-media-fix'),
      codexQuoteAttr: document.documentElement.getAttribute('data-hu-codex-quote'),
      modelTriggerBound: Boolean(document.querySelector('.hu-model-trigger')),
    };
  })()`);

  console.log(JSON.stringify(result, null, 2));
  ws.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
