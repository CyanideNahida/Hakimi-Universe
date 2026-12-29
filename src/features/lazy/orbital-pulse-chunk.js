function createOrbitalPulse({ hub, ctx }) {
  const ROW_SEL = '[data-testid="conversation-row-sidebar"]';
  const SIDE_SEL = '[data-side-panel-focus-scope="true"], [data-testid="side-question-panel"]';
  const WAIT_SEL = [
    '[data-testid*="approval"]',
    '[data-testid*="permission"]',
    '[data-testid*="waiting"]',
    '[data-testid*="attention"]',
    '[data-testid*="needs-input"]',
    '[data-testid*="question"]',
    '[data-testid="status-needs-input"]',
    '[data-testid="status-waiting"]',
    '[aria-label*="approval"]',
    '[aria-label*="waiting"]',
    '[aria-label*="审批"]',
    '[aria-label*="等待确认"]',
  ].join(', ');
  const RUN_SEL = [
    '[data-testid="status-loading-spinner"]',
    '[data-testid="status-task-running"]',
    '[data-testid*="spinner"]',
    '.agy-row-status [class*="animate-spin"]',
    '.agy-row-status [class*="animate-pulse"]',
  ].join(', ');
  const STOP_SEL = 'button[data-testid="input-cancel-button"], button[data-testid="input-stop-button"]';
  const STREAM_SEL = '[data-streaming="true"], [data-testid="planner-response-text"][data-state="streaming"]';
  const COMPOSER_SEL = '.surface-composer-card, [data-testid="agent-input-box"]';
  const TITLE_RX = /^\[\d+\]\s/;
  const NATIVE_TITLE_RX = /^\(\d+\)\s/;
  const BEAM_ID = 'hu-pulse-beam';

  const activeIds = new Set();
  const unreadDone = new Set();
  const touchedRows = new Set();
  let beamHost = null;
  let beamEl = null;
  let appliedPrefix = '';
  let destroyed = false;

  function rowId(row) {
    const id = row.getAttribute('data-cascade-id');
    if (id) return id.trim();
    const href = row.querySelector?.('a[href]')?.getAttribute('href') || '';
    const m = /\/(?:c|conversation|conversations)\/([^/?#]+)/i.exec(href);
    return m ? m[1] : href;
  }

  function isSelectedRow(row, id, convId) {
    return row.getAttribute('data-selected') === 'true' || Boolean(convId && id && id === convId);
  }

  function classifyRow(row) {
    if (row.querySelector?.(WAIT_SEL)) return 'waiting';
    if (row.querySelector?.(RUN_SEL)) return 'running';
    return 'idle';
  }

  function setRowPulse(row, state) {
    if (state) {
      if (row.getAttribute('data-hu-pulse') !== state) row.setAttribute('data-hu-pulse', state);
      touchedRows.add(row);
    } else if (row.hasAttribute('data-hu-pulse')) {
      row.removeAttribute('data-hu-pulse');
      touchedRows.delete(row);
    }
  }

  function syncTitle() {
    if (typeof document.title !== 'string') return;
    let base = document.title;
    if (appliedPrefix && base.startsWith(appliedPrefix)) {
      base = base.slice(appliedPrefix.length);
    } else if (TITLE_RX.test(base)) {
      base = base.replace(TITLE_RX, '');
    }
    const count = unreadDone.size;
    if (count > 0 && !NATIVE_TITLE_RX.test(base)) {
      const nextPrefix = `[${count}] `;
      const nextTitle = nextPrefix + base;
      appliedPrefix = nextPrefix;
      if (document.title !== nextTitle) document.title = nextTitle;
    } else {
      appliedPrefix = '';
      if (document.title !== base) document.title = base;
    }
  }

  function syncRootMetrics(runningCount, waitingCount) {
    const root = document.documentElement;
    if (!root) return;
    const unread = unreadDone.size;
    if (unread > 0) root.setAttribute('data-hu-unread', String(unread));
    else root.removeAttribute('data-hu-unread');
    const busy = runningCount + waitingCount;
    if (busy > 0) root.setAttribute('data-hu-active-sessions', String(busy));
    else root.removeAttribute('data-hu-active-sessions');
  }

  function isMainGenerating() {
    if (document.hidden) return false;
    const stops = document.querySelectorAll(STOP_SEL);
    for (const btn of stops) {
      if (!btn.closest?.(SIDE_SEL)) return true;
    }
    const conv = document.querySelector('[data-testid="conversation-view"]');
    if (conv && conv.querySelector?.(STREAM_SEL)) return true;
    const selectedRow = document.querySelector(ROW_SEL + '[data-selected="true"]');
    if (selectedRow && selectedRow.querySelector?.('[data-testid="status-loading-spinner"]')) return true;
    return false;
  }

  function findMainComposer() {
    const cards = document.querySelectorAll('.surface-composer-card');
    for (const card of cards) {
      if (!card.closest?.(SIDE_SEL)) return card;
    }
    const boxes = document.querySelectorAll(COMPOSER_SEL);
    for (const box of boxes) {
      if (!box.closest?.(SIDE_SEL)) return box;
    }
    return null;
  }

  function clearBeam() {
    if (beamHost) {
      beamHost.removeAttribute('data-hu-beam');
      beamHost = null;
    }
    if (beamEl) {
      beamEl.remove();
      beamEl = null;
    }
  }

  function syncComposerBeam() {
    if (!isMainGenerating()) {
      clearBeam();
      return;
    }
    const host = findMainComposer();
    if (!host) {
      clearBeam();
      return;
    }
    if (beamHost && beamHost !== host) clearBeam();
    beamHost = host;
    if (host.getAttribute('data-hu-beam') !== 'active') host.setAttribute('data-hu-beam', 'active');
    if (!beamEl || beamEl.parentElement !== host) {
      beamEl?.remove();
      const wrap = document.createElement('span');
      wrap.id = BEAM_ID;
      wrap.className = 'notranslate';
      wrap.setAttribute('aria-hidden', 'true');
      ctx.own(wrap);
      const sweep = document.createElement('span');
      sweep.className = 'hu-pulse-sweep';
      ctx.own(sweep);
      wrap.appendChild(sweep);
      host.appendChild(wrap);
      beamEl = wrap;
    }
  }

  function syncSidebar() {
    const convId = hub.getConvId?.() || '';
    if (convId) unreadDone.delete(convId);
    const rows = document.querySelectorAll(ROW_SEL);
    const seen = new Set();
    let runningCount = 0;
    let waitingCount = 0;

    for (const row of rows) {
      seen.add(row);
      const id = rowId(row);
      const selected = isSelectedRow(row, id, convId);
      if (selected && id) unreadDone.delete(id);

      const state = classifyRow(row);
      if (state === 'waiting') {
        waitingCount++;
        if (id) {
          activeIds.add(id);
          unreadDone.delete(id);
        }
        setRowPulse(row, 'waiting');
      } else if (state === 'running') {
        runningCount++;
        if (id) {
          activeIds.add(id);
          unreadDone.delete(id);
        }
        setRowPulse(row, 'running');
      } else {
        if (id && activeIds.has(id)) {
          activeIds.delete(id);
          if (!selected) unreadDone.add(id);
        }
        setRowPulse(row, id && unreadDone.has(id) ? 'done' : '');
      }
    }

    for (const row of [...touchedRows]) {
      if (!seen.has(row)) {
        row.removeAttribute('data-hu-pulse');
        touchedRows.delete(row);
      }
    }
    syncRootMetrics(runningCount, waitingCount);
    syncTitle();
  }

  function sync() {
    if (destroyed || ctx.signal.aborted) return;
    syncSidebar();
    syncComposerBeam();
  }

  function onRowClick(ev) {
    const target = ev.target?.nodeType === 3 ? ev.target.parentElement : ev.target;
    const row = target?.closest?.(ROW_SEL);
    if (!row) return;
    const id = rowId(row);
    if (id && unreadDone.delete(id)) {
      if (row.getAttribute('data-hu-pulse') === 'done') setRowPulse(row, '');
      syncRootMetrics(
        document.querySelectorAll(ROW_SEL + '[data-hu-pulse="running"]').length,
        document.querySelectorAll(ROW_SEL + '[data-hu-pulse="waiting"]').length,
      );
      syncTitle();
    }
  }

  ctx.listen(document, 'click', onRowClick, true);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    clearBeam();
    for (const row of touchedRows) row.removeAttribute('data-hu-pulse');
    touchedRows.clear();
    activeIds.clear();
    unreadDone.clear();
    document.documentElement?.removeAttribute('data-hu-unread');
    document.documentElement?.removeAttribute('data-hu-active-sessions');
    syncTitle();
  }

  return { sync, destroy };
}
