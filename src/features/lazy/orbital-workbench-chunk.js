(function createOrbitalWorkbench(state) {
  const { hub, ctx, computeFloatingPosition, tactileMotion } = state;
  const MIN_CODE_FOLD_LINES = 48;
  const SONAR_MS = 720;
  const HOVER_HIDE_MS = 200;

  let trigger = null;
  let shiftedRail = null;
  let panel = null;
  let searchInput = null;
  let listEl = null;
  let metaEl = null;
  let pinBtn = null;
  let open = false;
  let pinned = false;
  let activeRow = 0;
  let filtered = [];
  let turns = [];
  let routeEpoch = 0, total = 0;
  let checkpointsCount = 0;
  let cachedConvId = '';
  let fetchController = null;
  let hideTimer = null;
  let sonarTimer = null;
  let sonarNode = null;
  let jumpTimers = [];
  let visibleIdx = -1;
  let syncRaf = null;
  let disposed = false;
  const canAnimate = () => hub.canAnimate ? hub.canAnimate() : !document.hidden;

  const isBlockedContext = () => {
    const html = document.documentElement;
    if (!html) return true;
    if (html.getAttribute('data-orb-settings-open') === '1') return true;
    if (html.getAttribute('data-agy-browser-hole') === '1' || html.getAttribute('data-orb-browser-hole') === '1') return true;
    return false;
  };

  const hasOpenModal = () => {
    const modals = document.querySelectorAll('dialog[open], [aria-modal="true"], [role="dialog"], [data-testid="modal-backdrop"]');
    for (const node of modals) {
      if (!node || node === panel || node.id === 'hu-wb-panel') continue;
      if (node.closest?.('[hidden], [inert], [aria-hidden="true"], [data-hidden="1"], [data-open="0"]')) continue;
      const r = node.getBoundingClientRect?.();
      if (!r || (r.width > 0 && r.height > 0)) return true;
    }
    return false;
  };

  const getViewport = () =>
    document.querySelector('[data-testid="autoscroll-viewport"]') ||
    document.querySelector('[data-testid="conversation-view"]');

  const getNavList = () => {
    const firstTurn = document.querySelector('[data-testid="conversation-navigator-turn"]');
    if (firstTurn) return firstTurn.closest?.('ol') || firstTurn.parentElement?.parentElement || null;
    const grp = document.querySelector('[data-testid="conversation-navigator-group"]');
    return grp ? (grp.closest?.('ol') || grp.parentElement || null) : null;
  };

  const getDomBubbles = () => {
    const vp = getViewport() || document;
    const bubbles = [...vp.querySelectorAll('[data-testid="user-message-bubble"]')];
    if (bubbles.length) return bubbles.filter(n => !n.closest?.('[data-hu-owner]'));
    return [...vp.querySelectorAll('[data-testid="user-input-step"]')].filter(n => !n.closest?.('[data-hu-owner]'));
  };

  const cleanText = raw => String(raw || '').replace(/\s+/g, ' ').trim();
  const stepOf = node => Number(node.closest?.('[data-step-index]')?.getAttribute('data-step-index') ?? NaN);

  const buildDomFallbackTurns = () => {
    const bubbles = getDomBubbles();
    return bubbles.map((node, i) => ({
      index: i,
      text: cleanText(node.textContent) || `第 ${i + 1} 轮`,
      compactedBefore: false,
      node,
    }));
  };

  const mergeLiveTail = (diskTurns) => {
    const domBubbles = getDomBubbles();
    if (!diskTurns.length) return buildDomFallbackTurns();
    const merged = diskTurns.map(t => ({ ...t }));
    const texts = new Set(merged.map(t => cleanText(t.text)));
    const steps = new Set(merged.map(t => t.stepIndex).filter(Number.isInteger));
    // The daemon caps each excerpt at 96 characters.
    const excerpts = new Set([...texts].filter(text => text.length === 96));
    const matched = domBubbles.findLastIndex(node => {
      const text = cleanText(node.textContent);
      return steps.has(stepOf(node)) || texts.has(text) || excerpts.has(text.slice(0, 96));
    });
    // Without an overlap the mounted range may be older virtualized history.
    if (matched < 0) return merged;
    for (const node of domBubbles.slice(matched + 1)) {
      const text = cleanText(node.textContent);
      if (!text || texts.has(text)) continue;
      merged.push({ index: merged.at(-1).index + 1, text, compactedBefore: false, node });
      texts.add(text);
    }
    return merged;
  };

  const clearJumpTimers = () => {
    for (const cancel of jumpTimers.splice(0)) cancel();
  };

  const clearSonar = () => {
    if (sonarTimer) { sonarTimer(); sonarTimer = null; }
    if (sonarNode) {
      sonarNode.removeAttribute('data-hu-sonar');
      sonarNode = null;
    }
  };

  const pulseSonar = node => {
    if (!node || disposed) return;
    clearSonar();
    sonarNode = node;
    node.setAttribute('data-hu-sonar', '1');
    sonarTimer = ctx.timeout(() => {
      sonarTimer = null;
      if (sonarNode === node) {
        node.removeAttribute('data-hu-sonar');
        sonarNode = null;
      }
    }, SONAR_MS);
  };

  const detectCurrentTurnIndex = () => {
    const activeBtn = document.querySelector('[data-testid="conversation-navigator-turn"][tabindex="0"]');
    if (activeBtn) {
      const idx = Number(activeBtn.getAttribute('data-turn-index'));
      if (Number.isInteger(idx) && idx >= 0) return idx;
    }
    const vp = getViewport();
    const bubbles = getDomBubbles();
    if (vp && bubbles.length) {
      const vpRect = vp.getBoundingClientRect?.();
      const targetY = vpRect ? vpRect.top + vpRect.height * 0.25 : 160;
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i < bubbles.length; i++) {
        const r = bubbles[i].getBoundingClientRect?.();
        if (!r) continue;
        const d = Math.abs(r.top - targetY);
        if (d < bestDist) { bestDist = d; best = i; }
      }
      const node = bubbles[best], step = stepOf(node);
      const index = Number(node.getAttribute('data-turn-index') ?? best);
      const text = cleanText(node.textContent).slice(0, 96);
      const match = turns.find(t => t.node === node || t.stepIndex === step) ||
        turns.find(t => t.index === index && cleanText(t.text).slice(0, 96) === text) ||
        turns.find(t => cleanText(t.text).slice(0, 96) === text);
      return match?.index ?? index;
    }
    return turns.at(-1)?.index ?? -1;
  };

  const findBubbleForTurn = (turn, bubbles = getDomBubbles()) => {
    if (turn.node?.isConnected) return turn.node;
    const indexed = bubbles.find(b => Number.isInteger(turn.stepIndex) &&
      stepOf(b) === turn.stepIndex) ||
      bubbles.find(b => b.getAttribute('data-turn-index') === String(turn.index));
    if (indexed) return indexed;
    const text = cleanText(turn.text);
    const atIndex = bubbles[turn.index];
    const matchesText = b => {
      const actual = cleanText(b.textContent);
      return actual === text || (text.length === 96 && actual.startsWith(text));
    };
    if (atIndex && (!text || matchesText(atIndex))) return atIndex;
    const matches = bubbles.filter(matchesText);
    return matches.length === 1 ? matches[0] : null;
  };

  const clickNativeTurn = (targetIndex) => {
    const navTurns = [...document.querySelectorAll('[data-testid="conversation-navigator-turn"]')];
    if (!navTurns.length) return false;
    const direct = navTurns.find(b => Number(b.getAttribute('data-turn-index')) === targetIndex);
    if (direct) { direct.click(); return true; }
    // Align tail offset when transcript USER_INPUT count slightly exceeds UI turn count
    const maxAria = navTurns.at(-1)?.getAttribute('aria-label') || '';
    const totalMatch = /(\d+)\s*(?:轮|turns?\b)/i.exec(maxAria.replace(/^[^\d]*\d+/, ''));
    const uiTotal = totalMatch ? Number(totalMatch[1]) : 0;
    const mapped = uiTotal > 0 && turns.length > uiTotal
      ? Math.max(0, Math.min(uiTotal - 1, targetIndex - (turns.length - uiTotal)))
      : targetIndex;
    const shifted = navTurns.find(b => Number(b.getAttribute('data-turn-index')) === mapped);
    if (shifted) { shifted.click(); return true; }
    // Try expanding a collapsed native navigator group in <ol>
    const ol = navTurns[0].closest?.('ol');
    if (ol) {
      const groupBtns = [...ol.querySelectorAll('button:not([data-testid="conversation-navigator-turn"])')];
      if (groupBtns.length) {
        const ratio = turns.length > 1 ? Math.max(0, Math.min(1, mapped / (turns.length - 1))) : 0;
        const pick = groupBtns[Math.min(groupBtns.length - 1, Math.floor(ratio * groupBtns.length))];
        if (pick) {
          pick.click();
          jumpTimers.push(ctx.timeout(() => {
            const revealed = [...document.querySelectorAll('[data-testid="conversation-navigator-turn"]')];
            const hit = revealed.find(b => Number(b.getAttribute('data-turn-index')) === mapped) || revealed[0];
            hit?.click();
          }, 80));
          return true;
        }
      }
    }
    return false;
  };

  const jumpToTurn = (turn) => {
    if (!turn || disposed) return false;
    clearJumpTimers();
    const smooth = tactileMotion(window, document);
    const mountedBubble = findBubbleForTurn(turn);
    if (mountedBubble) {
      mountedBubble.scrollIntoView?.({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
      pulseSonar(mountedBubble);
      visibleIdx = turn.index;
      return true;
    }
    const clicked = clickNativeTurn(turn.index);
    if (!clicked) {
      const vp = getViewport();
      if (vp && vp.scrollHeight > vp.clientHeight && turns.length > 1) {
        const ratio = Math.max(0, Math.min(1, turn.index / (turns.length - 1)));
        vp.scrollTop = Math.round((vp.scrollHeight - vp.clientHeight) * ratio);
      }
    }
    const locate = () => {
      const b = findBubbleForTurn(turn);
      if (b) {
        b.scrollIntoView?.({ behavior: 'auto', block: 'center' });
        pulseSonar(b);
      }
    };
    jumpTimers.push(ctx.timeout(locate, 150));
    jumpTimers.push(ctx.timeout(locate, 360));
    visibleIdx = turn.index;
    return true;
  };

  const stepTurn = (delta) => {
    if (isBlockedContext() || hasOpenModal()) return false;
    if (!turns.length && !fetchController) {
      turns = buildDomFallbackTurns();
      const epoch = routeEpoch;
      const resume = !turns.length && !document.querySelector('[data-testid="conversation-navigator-turn"]');
      void fetchTurnsFromDaemon(hub.getConvId?.()).then(() => {
        if (resume && turns.length && epoch === routeEpoch && !disposed) stepTurn(delta);
      });
    }
    const navTurns = [...document.querySelectorAll('[data-testid="conversation-navigator-turn"]')];
    if (navTurns.length) {
      const curPos = navTurns.findIndex(b => b.getAttribute('tabindex') === '0');
      const base = curPos >= 0 ? curPos : (delta < 0 ? navTurns.length - 1 : 0);
      const next = Math.max(0, Math.min(navTurns.length - 1, base + delta));
      const targetBtn = navTurns[next];
      if (targetBtn) {
        targetBtn.click();
        const tIdx = Number(targetBtn.getAttribute('data-turn-index'));
        const matched = turns.find(t => t.index === tIdx) || { index: next, text: '' };
        clearJumpTimers();
        jumpTimers.push(ctx.timeout(() => {
          const b = findBubbleForTurn(matched) || getDomBubbles()[0];
          if (b) pulseSonar(b);
        }, 140));
        return true;
      }
    }
    if (!turns.length) return false;
    const cur = visibleIdx >= 0 ? visibleIdx : detectCurrentTurnIndex();
    const nextIdx = Math.max(0, Math.min(turns.length - 1, turns.findIndex(t => t.index === cur) + delta));
    return jumpToTurn(turns[nextIdx]);
  };

  const collapseExpandedSteps = () => {
    const scope = getViewport() || document;
    const sel = '[data-testid="worked-for-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="tool-group-collapsible"]';
    const nodes = [...scope.querySelectorAll(sel)];
    let closed = 0;
    for (const node of nodes) {
      if (!node || node.closest?.('[data-hu-owner]')) continue;
      const btn = node.getAttribute('aria-expanded') === 'true'
        ? node
        : node.querySelector?.('button[aria-expanded="true"]');
      if (btn && btn.getAttribute('aria-expanded') === 'true') {
        btn.click();
        closed += 1;
      }
    }
    hub.toast(closed > 0 ? `已收起 ${closed} 项展开步骤` : '当前步骤均已收起', { tone: closed > 0 ? 'ok' : 'info' });
    return closed;
  };

  const fetchTurnsFromDaemon = async (convId) => {
    if (!convId || disposed) return;
    const base = hub.getApiBase?.();
    const token = hub.getApiToken?.();
    if (typeof base !== 'string' || !/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !token) {
      turns = buildDomFallbackTurns();
      total = checkpointsCount = 0;
      if (open) renderList(true);
      return;
    }
    if (fetchController) fetchController.abort();
    const controller = new AbortController();
    fetchController = controller;
    const epoch = routeEpoch;
    const stale = () => disposed || controller.signal.aborted || epoch !== routeEpoch || hub.getConvId() !== convId;
    try {
      const signal = AbortSignal.any ? AbortSignal.any([controller.signal, AbortSignal.timeout(4000)]) : controller.signal;
      const res = await fetch(`${base}/api/turns?convId=${encodeURIComponent(convId)}`, {
        method: 'GET',
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
        redirect: 'error',
        signal,
      });
      if (stale()) return;
      if (!res.ok) throw Error('HTTP ' + res.status);
      const data = await res.json();
      if (stale()) return;
      if (data?.convId && data.convId !== convId) return;
      if (data?.ok && Array.isArray(data.turns)) {
        checkpointsCount = Number(data.checkpoints) || 0;
        turns = mergeLiveTail(data.turns);
        total = (Number(data.total) || data.turns.length) + turns.length - data.turns.length;
        cachedConvId = convId;
      } else throw Error('Invalid turn response');
    } catch {
      if (stale()) return;
      total = checkpointsCount = 0;
      cachedConvId = '';
      turns = buildDomFallbackTurns();
    } finally {
      if (fetchController === controller) fetchController = null;
      if (!stale()) {
        updateTriggerPosition();
        if (open) renderList(!String(searchInput?.value || '').trim());
      }
    }
  };

  const ensurePanel = () => {
    if (panel) return panel;
    panel = ctx.create('aside', 'notranslate');
    panel.id = 'hu-wb-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', '星轨航道目录');
    panel.setAttribute('data-hidden', '1');

    const head = panel.appendChild(ctx.create('div', 'hu-wb-head'));
    const titleWrap = head.appendChild(ctx.create('div', 'hu-wb-title-wrap'));
    titleWrap.appendChild(ctx.create('span', 'hu-wb-title', '星轨航道'));
    metaEl = titleWrap.appendChild(ctx.create('span', 'hu-wb-meta', '0 轮'));

    const actions = head.appendChild(ctx.create('div', 'hu-wb-actions'));
    const foldStepsBtn = actions.appendChild(ctx.create('button', 'hu-wb-btn', '收起步骤'));
    foldStepsBtn.setAttribute('data-wb-act', 'fold-steps');
    ctx.listen(foldStepsBtn, 'click', (e) => { e.stopPropagation(); collapseExpandedSteps(); });

    pinBtn = actions.appendChild(ctx.create('button', 'hu-wb-btn', '固定'));
    pinBtn.setAttribute('data-wb-act', 'pin');
    pinBtn.setAttribute('aria-pressed', 'false');
    ctx.listen(pinBtn, 'click', (e) => {
      e.stopPropagation();
      pinned = !pinned;
      pinBtn.setAttribute('aria-pressed', String(pinned));
    });

    const closeBtn = actions.appendChild(ctx.create('button', 'hu-wb-btn', '×'));
    closeBtn.setAttribute('aria-label', '关闭航道目录');
    ctx.listen(closeBtn, 'click', (e) => { e.stopPropagation(); closePanel(true); });

    const searchWrap = panel.appendChild(ctx.create('div', 'hu-wb-search-wrap'));
    searchInput = searchWrap.appendChild(ctx.create('input', 'hu-wb-search'));
    searchInput.type = 'text';
    searchInput.autocomplete = 'off';
    searchInput.placeholder = '搜索本会话提问…';
    searchInput.setAttribute('aria-label', '搜索本会话提问');
    ctx.listen(searchInput, 'input', () => { activeRow = 0; renderList(); });
    ctx.listen(searchInput, 'keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (filtered.length) { activeRow = (activeRow + 1) % filtered.length; syncSelection(); }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (filtered.length) { activeRow = (activeRow - 1 + filtered.length) % filtered.length; syncSelection(); }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = filtered[activeRow];
        if (item) {
          jumpToTurn(item);
          if (!pinned) closePanel(false);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closePanel(true);
      }
    });

    listEl = panel.appendChild(ctx.create('div', 'hu-wb-list'));
    listEl.setAttribute('role', 'listbox');
    ctx.listen(listEl, 'click', e => {
      const row = e.target.closest?.('.hu-wb-row');
      const item = row && filtered[Number(row.getAttribute('data-filtered-idx'))];
      if (!item) return;
      e.stopPropagation();
      jumpToTurn(item);
      if (!pinned) closePanel(false);
    });

    const foot = panel.appendChild(ctx.create('div', 'hu-wb-foot'));
    foot.appendChild(ctx.create('span', '', 'Alt+↑ / Alt+↓ 切轮'));
    foot.appendChild(ctx.create('span', '', 'Alt+G 开关目录'));

    ctx.listen(panel, 'mouseenter', () => {
      if (hideTimer) { hideTimer(); hideTimer = null; }
    });
    ctx.listen(panel, 'mouseleave', () => {
      if (!pinned) scheduleHide();
    });

    document.body.appendChild(panel);
    return panel;
  };

  const syncSelection = () => {
    if (!listEl) return;
    const rows = [...listEl.querySelectorAll('.hu-wb-row')];
    for (let i = 0; i < rows.length; i++) {
      rows[i].setAttribute('aria-selected', String(i === activeRow));
      if (i === activeRow) rows[i].scrollIntoView?.({ block: 'nearest' });
    }
  };

  const renderList = (scrollToLatest = false) => {
    if (!listEl || !metaEl) return;
    const q = String(searchInput?.value || '').trim().toLowerCase();
    const cur = detectCurrentTurnIndex();
    metaEl.textContent = (total > turns.length ? `最近 ${turns.length} / 共 ${total} 轮` : `${turns.length} 轮`) +
      (checkpointsCount ? ` · ${checkpointsCount} 压缩` : '');
    filtered = q ? turns.filter(t => t.text.toLowerCase().includes(q) || String(t.index + 1) === q) : turns;
    if (scrollToLatest && !q && filtered.length) {
      activeRow = filtered.length - 1;
    } else if (activeRow >= filtered.length) {
      activeRow = Math.max(0, filtered.length - 1);
    }
    listEl.textContent = '';
    if (!filtered.length) {
      listEl.appendChild(ctx.create('div', 'hu-wb-empty', turns.length ? '无匹配提问' : '当前会话暂无可索引提问'));
      return;
    }
    const container = typeof document.createDocumentFragment === 'function' ? document.createDocumentFragment() : listEl;
    for (let i = 0; i < filtered.length; i++) {
      const item = filtered[i];
      if (!q && item.compactedBefore) {
        container.appendChild(ctx.create('div', 'hu-wb-divider', '上下文压缩'));
      }
      const row = ctx.create('button', 'hu-wb-row');
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(i === activeRow));
      row.setAttribute('data-turn-idx', String(item.index));
      if (item.index === cur) row.setAttribute('data-current', '1');
      row.appendChild(ctx.create('span', 'hu-wb-idx', '#' + String(item.index + 1).padStart(2, '0')));
      row.appendChild(ctx.create('span', 'hu-wb-text', item.text));
      row.setAttribute('data-filtered-idx', String(i));
      container.appendChild(row);
    }
    if (container !== listEl) listEl.appendChild(container);
    if (scrollToLatest && !q) {
      listEl.scrollTop = listEl.scrollHeight || 0;
    }
  };

  const positionPanel = () => {
    if (!panel) return;
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const trRect = trigger?.getBoundingClientRect?.();
    const olRect = getNavList()?.getBoundingClientRect?.();
    const cvRect = document.querySelector('[data-testid="conversation-view"]')?.getBoundingClientRect?.();
    const anchorX = trRect && trRect.width > 0 ? trRect.right + 8
      : olRect && olRect.width > 0 ? olRect.right + 8
      : cvRect && cvRect.width > 0 ? cvRect.left + 36
      : 288;
    const anchorY = trRect && trRect.height > 0 ? trRect.top
      : olRect && olRect.height > 0 ? Math.max(58, olRect.top - 24)
      : 84;
    const panelH = Math.min(460, Math.max(220, panel.getBoundingClientRect?.().height || 360));
    const left = Math.max(12, Math.min(vw - 332, Math.round(anchorX)));
    const top = Math.max(52, Math.min(Math.max(52, vh - panelH - 16), Math.round(anchorY)));
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
  };

  const openPanel = (focusSearch = false, pinOnOpen = false) => {
    if (disposed || isBlockedContext()) return false;
    if (hideTimer) { hideTimer(); hideTimer = null; }
    updateTriggerPosition();
    ensurePanel();
    if (pinOnOpen) {
      pinned = true;
      pinBtn?.setAttribute('aria-pressed', 'true');
    }
    const convId = hub.getConvId?.() || '';
    turns = convId && convId === cachedConvId ? mergeLiveTail(turns) : buildDomFallbackTurns();
    if (convId && !fetchController) void fetchTurnsFromDaemon(convId);
    open = true;
    panel.removeAttribute('data-hidden');
    trigger?.setAttribute('data-open', '1');
    renderList(true);
    positionPanel();
    if (focusSearch) searchInput?.focus?.();
    return true;
  };

  const closePanel = (forceUnpin = false) => {
    if (hideTimer) { hideTimer(); hideTimer = null; }
    if (forceUnpin) {
      pinned = false;
      pinBtn?.setAttribute('aria-pressed', 'false');
    }
    open = false;
    panel?.setAttribute('data-hidden', '1');
    trigger?.removeAttribute('data-open');
    return true;
  };

  const scheduleHide = () => {
    if (hideTimer) hideTimer();
    hideTimer = ctx.timeout(() => {
      hideTimer = null;
      if (!pinned) closePanel(false);
    }, HOVER_HIDE_MS);
  };

  const ensureTrigger = () => {
    if (trigger) return trigger;
    trigger = ctx.create('button', 'notranslate');
    trigger.id = 'hu-wb-trigger';
    trigger.setAttribute('aria-label', '星轨航道目录 (Alt+G)');
    trigger.setAttribute('title', '星轨航道目录 (Alt+G)');
    trigger.setAttribute('data-hidden', '1');
    trigger.innerHTML =
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">' +
        '<path d="M3 4h10M3 8h7M3 12h10"/>' +
      '</svg>';
    ctx.listen(trigger, 'mouseenter', () => openPanel(false));
    ctx.listen(trigger, 'mouseleave', () => { if (!pinned) scheduleHide(); });
    ctx.listen(trigger, 'click', (e) => {
      e.stopPropagation();
      if (open && pinned) closePanel(true);
      else {
        pinned = true;
        openPanel(true);
        pinBtn?.setAttribute('aria-pressed', 'true');
      }
    });
    document.body.appendChild(trigger);
    return trigger;
  };

  const updateTriggerPosition = () => {
    if (disposed || !canAnimate()) return;
    ensureTrigger();
    const convId = hub.getConvId?.() || '';
    const navOl = getNavList();
    const cv = document.querySelector('[data-testid="conversation-view"]');
    const turnCount = Math.max(
      turns.length,
      document.querySelectorAll('[data-testid="conversation-navigator-turn"]').length,
      getDomBubbles().length,
    );
    const clearShiftedRail = () => {
      if (shiftedRail) {
        shiftedRail.removeAttribute('data-hu-wb-rail');
        shiftedRail = null;
      }
    };
    const hidden = isBlockedContext() || !cv || (!convId && turnCount < 2) || (window.innerWidth && window.innerWidth < 720);
    if (hidden) {
      clearShiftedRail();
      trigger.setAttribute('data-hidden', '1');
      if (open && isBlockedContext()) closePanel(false);
      return;
    }
    const cvRect = cv.getBoundingClientRect?.();
    const rightFrame = document.querySelector('#agy-orbital-frame-overlay .orb-frame-right');
    const frameRect = rightFrame?.getBoundingClientRect?.();
    const railTarget = navOl?.closest?.('nav');
    const width = railTarget?.getBoundingClientRect?.().width;
    if (width > 0 && width <= 48 && frameRect?.width > 0) {
      if (shiftedRail && shiftedRail !== railTarget) clearShiftedRail();
      railTarget.setAttribute('data-hu-wb-rail', '1');
      shiftedRail = railTarget;
    } else {
      clearShiftedRail();
    }
    const olRect = navOl?.getBoundingClientRect?.();
    if (olRect && olRect.width > 0 && olRect.height > 0) {
      const firstDot = navOl.querySelector?.('[data-testid="conversation-navigator-turn"] span');
      const dotRect = firstDot?.getBoundingClientRect?.();
      const centerX = dotRect && dotRect.width > 0 ? (dotRect.left + dotRect.right) / 2 : (olRect.left + olRect.width / 2);
      const aligned = Math.round(centerX - 12);
      const minLeft = frameRect && frameRect.width > 0 ? Math.round(frameRect.left + 8) : 4;
      let topEdge = olRect.top;
      const railBox = navOl.parentElement;
      if (railBox) {
        for (const child of railBox.children || []) {
          const cr = child.getBoundingClientRect?.();
          if (cr && cr.height > 0 && cr.top < topEdge) topEdge = cr.top;
        }
      }
      trigger.style.left = Math.max(minLeft, aligned) + 'px';
      trigger.style.top = Math.max(54, Math.round(topEdge - 32)) + 'px';
    } else if (cvRect && cvRect.width > 0) {
      const minLeft = frameRect && frameRect.width > 0 ? Math.round(frameRect.left + 10) : Math.round(cvRect.left + 10);
      trigger.style.left = Math.max(4, minLeft) + 'px';
      trigger.style.top = Math.max(60, Math.round(cvRect.top + 16)) + 'px';
    } else {
      trigger.setAttribute('data-hidden', '1');
      return;
    }
    trigger.removeAttribute('data-hidden');
  };

  // Long (>=48 lines) completed code-block sticky fold pills (zero <pre> reparenting)
  const scanCodeBlocks = () => {
    if (disposed || !canAnimate()) return;
    const scope = getViewport();
    if (!scope) return;
    const pres = scope.querySelectorAll('pre');
    for (const pre of pres) {
      if (!pre || pre.getAttribute('data-hu-wb-code') === '1') continue;
      if (pre.closest?.('.orb-root-art, [data-hu-owner], #agy-orbital-hero-stage, [data-streaming="true"], [data-state="streaming"]')) continue;
      const text = pre.textContent || '';
      let lines = 1;
      for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) lines += 1;
      if (lines < MIN_CODE_FOLD_LINES) continue;
      const parent = pre.parentElement;
      if (!parent || [...(parent.children || [])].some(c => c.classList?.contains('hu-wb-codebar'))) continue;
      pre.setAttribute('data-hu-wb-code', '1');
      const bar = ctx.create('div', 'hu-wb-codebar notranslate');
      const btn = bar.appendChild(ctx.create('button', 'hu-wb-fold-btn', `折叠 · ${lines} 行`));
      btn.setAttribute('aria-expanded', 'true');
      btn.setAttribute('data-lines', String(lines));
      parent.appendChild(bar);
    }
  };

  ctx.listen(document, 'click', e => {
    const btn = e.target.closest?.('.hu-wb-fold-btn');
    const pre = btn?.parentElement?.parentElement?.querySelector('pre[data-hu-wb-code="1"]');
    if (!pre) return;
    const lines = btn.getAttribute('data-lines');
    e.stopPropagation();
    const folded = pre.getAttribute('data-hu-folded') === '1';
    if (!folded) {
      const vp = getViewport();
      const preTop = pre.getBoundingClientRect?.().top;
      const vpTop = vp?.getBoundingClientRect?.().top;
      pre.setAttribute('data-hu-folded', '1');
      btn.textContent = `展开 · ${lines} 行`;
      btn.setAttribute('aria-expanded', 'false');
      if (vp && typeof preTop === 'number' && typeof vpTop === 'number' && preTop < vpTop) {
        vp.scrollTop = Math.max(0, vp.scrollTop + (preTop - vpTop) - 16);
      }
    } else {
      pre.removeAttribute('data-hu-folded');
      btn.textContent = `折叠 · ${lines} 行`;
      btn.setAttribute('aria-expanded', 'true');
    }
  });

  const scheduleSync = () => {
    if (!canAnimate()) {
      if (syncRaf) { syncRaf(); syncRaf = null; }
      return;
    }
    if (disposed || syncRaf) return;
    syncRaf = ctx.frame(() => {
      syncRaf = null;
      updateTriggerPosition();
      scanCodeBlocks();
    });
  };

  const onKeydown = (e) => {
    if (!e || e.isComposing) return;
    if ((e.key === 'Escape' || e.key === 'Esc') && open) {
      e.preventDefault();
      e.stopPropagation();
      closePanel(true);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.shiftKey || !e.altKey) return;
    if (isBlockedContext()) return;
    const key = e.key;
    if (key === 'g' || key === 'G') {
      if (hasOpenModal()) return;
      e.preventDefault();
      e.stopPropagation();
      if (open) closePanel(true);
      else openPanel(true, true);
      return;
    }
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      if (hasOpenModal()) return;
      e.preventDefault();
      e.stopPropagation();
      stepTurn(key === 'ArrowUp' ? -1 : 1);
    }
  };

  ctx.listen(document, 'click', (e) => {
    if (!open || pinned) return;
    const t = e.target;
    if (panel?.contains(t) || trigger?.contains(t)) return;
    closePanel(false);
  });

  ctx.listen(window, 'resize', scheduleSync);
  ctx.on('route:changed', ({ convId }) => {
    routeEpoch++;
    fetchController?.abort();
    fetchController = null;
    filtered = [];
    activeRow = total = 0;
    if (searchInput) searchInput.value = '';
    if (listEl) listEl.textContent = '';
    if (metaEl) metaEl.textContent = '0 轮';
    cachedConvId = '';
    turns = [];
    checkpointsCount = 0;
    visibleIdx = -1;
    clearSonar();
    clearJumpTimers();
    if (!convId || !pinned) closePanel(true);
    else if (open) void fetchTurnsFromDaemon(convId);
    scheduleSync();
  });
  ctx.on('settings:changed', scheduleSync);
  ctx.on('focus:changed', scheduleSync);
  ctx.on('visibility:changed', scheduleSync);

  updateTriggerPosition();
  scanCodeBlocks();
  scheduleSync();

  return {
    onDomMutation() {
      scheduleSync();
    },
    onKeydown,
    openPanel,
    closePanel,
    stepTurn,
    collapseExpandedSteps,
    destroy() {
      disposed = true;
      if (fetchController) { fetchController.abort(); fetchController = null; }
      clearJumpTimers();
      clearSonar();
      if (shiftedRail) { shiftedRail.removeAttribute('data-hu-wb-rail'); shiftedRail = null; }
      if (hideTimer) { hideTimer(); hideTimer = null; }
      if (syncRaf) { syncRaf(); syncRaf = null; }
      for (const pre of document.querySelectorAll('pre[data-hu-wb-code="1"]')) {
        pre.removeAttribute('data-hu-wb-code');
        pre.removeAttribute('data-hu-folded');
      }
      for (const bar of document.querySelectorAll('.hu-wb-codebar')) bar.remove();
      trigger?.remove();
      panel?.remove();
      trigger = panel = searchInput = listEl = metaEl = pinBtn = null;
    },
  };
})
