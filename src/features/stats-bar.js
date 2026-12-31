// Feature 5: Input Box Context Telemetry Stats Bar (featStatsBar)
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;

  const BAR_ID = 'agy-input-stats-bar';
  const POP_ID = 'agy-input-stats-popover';
  const CAP_MODE_KEY = 'hu-stats-cap-mode:v1';
  const COMPACT_CEILING_TOKENS = 524288; // 512K Antigravity auto-compaction checkpoint threshold

  let mounted = false;
  let lastConv = null;
  let lastConvId = '__init__';
  let requestSeq = 0;
  let lifetime;
  let releaseBar, releasePopover;
  const rendered = new WeakMap();
  let deadline = 0;
  const subscriptions = [];
  let activeAbort = null;
  let pollTimer = 0;
  const canAnimate = () => hub.canAnimate ? hub.canAnimate() : !document.hidden;
  function readCapMode() {
    const mode = hub.getSettings?.()?.statsCapMode;
    if (mode === 'physical' || mode === 'compact') {
      try {
        if (window.localStorage?.getItem(CAP_MODE_KEY) !== mode) window.localStorage?.setItem(CAP_MODE_KEY, mode);
      } catch {}
      return mode;
    }
    try {
      const saved = typeof window.localStorage !== 'undefined' ? window.localStorage.getItem(CAP_MODE_KEY) : null;
      return saved === 'physical' ? 'physical' : 'compact';
    } catch {
      return 'compact';
    }
  }

  let lastDigitAnimAt = 0;
  let forceNextDigitAnim = false;

  const setCapMode = (next) => {
    const capMode = next === 'physical' ? 'physical' : 'compact';
    forceNextDigitAnim = true;
    try {
      if (typeof window.localStorage !== 'undefined') window.localStorage.setItem(CAP_MODE_KEY, capMode);
    } catch {}
    window.__AGY_ORBITAL_INTERNAL__?.updateSettings?.({ statsCapMode: capMode });
    refreshCap();
  };

  let drawnMode;
  function refreshCap() {
    const mode = readCapMode();
    if (mode === drawnMode) return;
    renderBar();
    const pop = owned(POP_ID);
    const bar = owned(BAR_ID);
    if (pop && bar) {
      closePopover();
      togglePopover(bar);
    }
  }

  const PHYSICAL_DEFAULT_TOKENS = 1048576; // 1M physical window for Gemini 4 / Claude models

  const fmtCap = (n) => {
    if (n === COMPACT_CEILING_TOKENS || n === 512000) return '512K';
    if (n === PHYSICAL_DEFAULT_TOKENS || n === 1000000) return '1M';
    return fmtTok(n).toUpperCase();
  };

  const resolveContextMetrics = (c) => {
    if (!c) return { effectiveMax: COMPACT_CEILING_TOKENS, physicalMax: PHYSICAL_DEFAULT_TOKENS, pct: 0, capTag: '512K', physTag: '1M', canToggle: true };
    const rawMax = Number(c.contextMaxTokens) || 0;
    const isNominalCompactCeiling = rawMax === 512000 || rawMax === COMPACT_CEILING_TOKENS;
    const physicalMax = isNominalCompactCeiling
      ? PHYSICAL_DEFAULT_TOKENS
      : (Number.isSafeInteger(rawMax) && rawMax > 0 ? rawMax : PHYSICAL_DEFAULT_TOKENS);
    const canToggle = physicalMax > COMPACT_CEILING_TOKENS;
    const effectiveMax = readCapMode() === 'compact' && canToggle ? COMPACT_CEILING_TOKENS : physicalMax;
    const tokens = c.contextTokens != null && c.contextTokens !== '' ? Number(c.contextTokens) : NaN;
    const pct = Number.isFinite(tokens) && effectiveMax > 0
      ? Math.min(100, Math.round((tokens / effectiveMax) * 100))
      : (c.contextPct != null ? Math.round(c.contextPct) : null);
    const capTag = fmtCap(effectiveMax);
    const physTag = fmtCap(physicalMax);
    return { effectiveMax, physicalMax, pct, capTag, physTag, canToggle };
  };

  const fmtTok = (n) => {
    const v = Number(n) || 0;
    if (v >= 1000000) return `${(v / 1000000).toFixed(2).replace(/\.00$/, '')}M`;
    if (v >= 1000) return `${(v / 1000).toFixed(v >= 100000 ? 0 : 1).replace(/\.0$/, '')}k`;
    return String(Math.round(v));
  };
  const pctColor = (pct) => {
    if (pct >= 85) return 'var(--orb-danger-bright, var(--destructive, firebrick))';
    if (pct >= 65) return 'var(--orb-neon-gold, var(--warning, darkorange))';
    return 'var(--orb-success, var(--success, seagreen))';
  };
  const findInputBox = () => hub.host.findInputBox();
  const owned = id => {
    const node = document.getElementById(id);
    return !lifetime || node?.getAttribute('data-hu-owner') === 'statsBar' ? node : null;
  };

  function closePopover() {
    releasePopover?.();
    releasePopover = null;
    const p = owned(POP_ID);
    if (p) p.remove();
  }

  function paintBar(bar, html, values = [], ringFill = '') {
    const last = rendered.get(bar);
    if (last?.html === html && last.fill === ringFill && values.every((v, i) => v === last.values[i])) return;
    // Keep the six live readouts and the focused cap button across streaming ticks.
    const rebuild = last?.html !== html || !last.nodes.length;
    if (rebuild) bar.innerHTML = html;
    const nodes = rebuild ? Array.from(bar.querySelectorAll?.('[data-hu-number]') || []) : last.nodes;
    const now = Date.now();
    const allowRoll = canAnimate() && (forceNextDigitAnim || now - lastDigitAnimAt >= 1600);
    forceNextDigitAnim = false;
    let rolled = false;
    nodes.forEach((el, i) => {
      if (!rebuild && last.values[i] === values[i]) return;
      renderNumberFlow(el, values[i], { animateFrom: last?.values[i], animate: allowRoll });
      if (allowRoll && last?.values[i] != null) rolled = true;
      if (!rebuild && lifetime) el.querySelectorAll('*').forEach(lifetime.own);
    });
    if (rolled) lastDigitAnimAt = now;
    if (ringFill && (rebuild || last.fill !== ringFill)) {
      bar.querySelector?.('[data-hu-ring]')?.setAttribute('stroke-dasharray', ringFill);
    }
    rendered.set(bar, { html, nodes, values, fill: ringFill });
    if (rebuild && lifetime) bar.querySelectorAll('*').forEach(lifetime.own);
  }

  function togglePopover(bar) {
    const existing = owned(POP_ID);
    if (existing) return closePopover();
    const capMode = readCapMode();
    const pop = document.createElement('div');
    lifetime?.own(pop);
    pop.id = POP_ID;
    pop.className = 'notranslate';
    const c = lastConv;
    if (!c) {
      pop.innerHTML = '<div class="isb-pop-hd"><span>会话统计</span><span class="isb-muted">新对话</span></div><div class="isb-muted">当前暂无对话记录</div>';
    } else {
      const ctxM = resolveContextMetrics(c);
      const groupsHtml = (c.groups || []).slice(0, 6).map((g) =>
        `<div class="isb-pop-row"><span class="isb-muted">${hub.escHtml(g.name)}</span><span>${fmtTok(g.numTokens)}</span></div>`,
      ).join('');
      const capToggleHtml = ctxM.canToggle
        ? '<div class="isb-pop-row">' +
            '<span class="isb-muted">参考刻度</span>' +
            '<span class="isb-cap-seg">' +
              `<button type="button" class="isb-cap-opt" data-isb-cap="compact" data-active="${capMode === 'compact' ? '1' : '0'}">512K 压缩线</button>` +
              `<button type="button" class="isb-cap-opt" data-isb-cap="physical" data-active="${capMode === 'physical' ? '1' : '0'}">${ctxM.physTag} 物理窗</button>` +
            '</span>' +
          '</div>'
        : '';
      pop.innerHTML =
        `<div class="isb-pop-hd"><span>会话统计</span><span class="isb-muted">${hub.escHtml(c.modelLabel || '')}</span></div>` +
        `<div class="isb-pop-row"><span class="isb-muted">轮次 / 步数</span><span>${c.rounds} 轮 ${c.steps} 步</span></div>` +
        `<div class="isb-pop-row"><span class="isb-muted">上下文占用 (${ctxM.capTag})</span><span>${fmtTok(c.contextTokens)} / ${ctxM.capTag} (${ctxM.pct ?? '?'}%)</span></div>` +
        capToggleHtml +
        `<div class="isb-pop-row"><span class="isb-muted">新输入 / 缓存 / 输出</span><span>${fmtTok(c.inputTokens)} / ${fmtTok(c.cacheReadTokens)} / ${fmtTok(c.outputTokens)}</span></div>` +
        `<div class="isb-pop-row"><span class="isb-muted">缓存命中率</span><span>${c.cacheHitPct != null ? `${c.cacheHitPct}%` : '—'}</span></div>` +
        (c.tokPerSec > 0 ? `<div class="isb-pop-row"><span class="isb-muted">生成速度</span><span>${c.tokPerSec} tok/s</span></div>` : '') +
        (c.ttftMs > 0 ? `<div class="isb-pop-row"><span class="isb-muted">首字延迟 (TTFT)</span><span>${(c.ttftMs / 1000).toFixed(2)}s</span></div>` : '') +
        (groupsHtml ? `<div style="margin-top:6px;padding-top:5px;border-top:1px solid var(--border,rgba(148,163,184,0.16));">${groupsHtml}</div>` : '');
      const chooseCap = (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('button[data-isb-cap]') : null;
        if (!btn) return;
        e.stopPropagation();
        setCapMode(btn.getAttribute('data-isb-cap'));
      };
      if (lifetime) releasePopover = lifetime.listen(pop, 'click', chooseCap);
      else pop.addEventListener('click', chooseCap);
    }
    if (lifetime) pop.querySelectorAll('*').forEach(lifetime.own);
    document.body.appendChild(pop);
    const br = bar.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    const { left, top, maxHeight } = computeFloatingPosition(br, pr, {
      width: window.innerWidth, height: window.innerHeight,
    });
    pop.style.maxHeight = maxHeight + 'px';
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function renderBar() {
    const bar = owned(BAR_ID);
    if (!bar) return;
    drawnMode = readCapMode();
    const r = 5;
    const circ = 2 * Math.PI * r;
    const c = lastConv;
    if (!c) {
      const html =
        '<span class="isb-seg">' +
          '<svg class="isb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><g transform="translate(0 1.5)"><path d="M12 14l4-4"/><circle cx="12" cy="14" r="1.5"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></g></svg>' +
          '<span>0 轮 0 步</span>' +
        '</span>' +
        '<span class="isb-seg">' +
          '<svg class="isb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><g transform="translate(0 1)"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></g></svg>' +
          '<span>0 tok</span><span class="isb-sep" aria-hidden="true"></span><span>新对话</span>' +
        '</span>' +
        '<span class="isb-seg">' +
          `<svg class="isb-ico" viewBox="0 0 16 16"><circle cx="8" cy="8" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-width="2.2"/></svg>` +
          '<span>0%</span>' +
        '</span>';
      paintBar(bar, html);
      bar.title = '当前为新对话或暂无会话记录\n点击查看详情';
      return;
    }

    const speed = c.tokPerSec > 0 ? `${c.tokPerSec} tok/s` : '— tok/s';
    const hitStr = c.cacheHitPct != null ? `${c.cacheHitPct}%` : '—';
    const ctxM = resolveContextMetrics(c);
    const pct = ctxM.pct;
    const col = pct != null ? pctColor(pct) : 'var(--orb-text-tertiary, GrayText)';
    const fill = pct != null ? Math.max(0.04, Math.min(1, pct / 100)) * circ : 0;

    bar.title = [
      c.modelLabel ? `模型: ${c.modelLabel}` : '',
      `上下文 (${ctxM.capTag}): ${fmtTok(c.contextTokens)} / ${fmtTok(ctxM.effectiveMax)} (${pct ?? '?'}%)` + (ctxM.canToggle ? ` · 物理上限 ${fmtTok(ctxM.physicalMax)}` : ''),
      `总用量: 新输入 ${fmtTok(c.inputTokens)} · 缓存读取 ${fmtTok(c.cacheReadTokens)} · 输出 ${fmtTok(c.outputTokens)}`,
      c.ttftMs > 0 ? `首字延迟 TTFT: ${(c.ttftMs / 1000).toFixed(2)}s` : '',
      '点击刻度切换 512K 压缩线 / 物理上限，点击其余区域查看详细拆解',
    ].filter(Boolean).join('\n');

    const html =
      '<span class="isb-seg">' +
        '<svg class="isb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><g transform="translate(0 1.5)"><path d="M12 14l4-4"/><circle cx="12" cy="14" r="1.5"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></g></svg>' +
        `<span class="isb-readout"><span data-hu-number></span> 轮 <span data-hu-number></span> 步</span><span class="isb-sep isb-pri-low" aria-hidden="true"></span><span class="isb-pri-low" data-hu-number></span>` +
      '</span>' +
      '<span class="isb-seg">' +
        '<svg class="isb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><g transform="translate(0 1)"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></g></svg>' +
        `<span class="isb-pri-mid" data-hu-number></span><span class="isb-sep isb-pri-mid" aria-hidden="true"></span><span data-hu-number></span>` +
      '</span>' +
      '<span class="isb-seg">' +
        '<svg class="isb-ico" viewBox="0 0 16 16">' +
          `<circle cx="8" cy="8" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-width="2.2"/>` +
          (pct != null ? `<circle cx="8" cy="8" r="${r}" fill="none" stroke="${col}" stroke-width="2.2" data-hu-ring transform="rotate(-90 8 8)" stroke-linecap="round"/>` : '') +
        '</svg>' +
        `<span data-hu-number style="color:${col};font-weight:600;"></span>` +
        (ctxM.canToggle ? `<button type="button" class="isb-cap-chip" data-isb-cap-toggle="1" title="点击切换 512K 自动压缩线 / 物理上限">${ctxM.capTag}</button>` : '') +
        (c.compactions > 0 ? `<span class="isb-pill">压缩 ${c.compactions}次</span>` : '') +
      '</span>';
    const values = [String(c.rounds), String(c.steps), speed, fmtTok(c.totalTokens) + ' tok',
      '缓存命中 ' + hitStr, pct != null ? pct + '%' : fmtTok(c.contextTokens)];
    paintBar(bar, html, values, fill.toFixed(2) + ' ' + circ.toFixed(2));
  }

  function ensureBar() {
    if (!mounted) return false;
    const existing = owned(BAR_ID);
    if (
      existing &&
      existing.isConnected &&
      existing.previousElementSibling &&
      existing.previousElementSibling.getAttribute &&
      existing.previousElementSibling.getAttribute('data-testid') === 'agent-input-box'
    ) {
      return true;
    }
    const inputBox = findInputBox();
    if (!inputBox || !inputBox.parentElement) return false;
    let bar = existing;
    if (!bar) {
      bar = document.createElement('div');
      lifetime?.own(bar);
      bar.id = BAR_ID;
      bar.className = 'notranslate';
      const click = (e) => {
        e.stopPropagation();
        const capBtn = e.target && e.target.closest ? e.target.closest('[data-isb-cap-toggle="1"]') : null;
        if (capBtn) {
          setCapMode(readCapMode() === 'compact' ? 'physical' : 'compact');
          return;
        }
        togglePopover(bar);
      };
      releaseBar?.();
      if (lifetime) releaseBar = lifetime.listen(bar, 'click', click);
      else bar.addEventListener('click', click);
      inputBox.insertAdjacentElement('afterend', bar);
      renderBar();
      return true;
    }
    if (bar.previousElementSibling !== inputBox) {
      inputBox.insertAdjacentElement('afterend', bar);
    }
    return true;
  }

  function cancelRequest() {
    requestSeq++;
    if (deadline) window.clearTimeout(deadline);
    deadline = 0;
    activeAbort?.abort();
    activeAbort = null;
  }

  async function refresh(forceSwitch = false, allowBackground = false) {
    if (!mounted || (!allowBackground && !canAnimate())) return;
    ensureBar();
    const convId = hub.getConvId();
    const switched = convId !== lastConvId;
    if (switched) {
      lastConvId = convId;
      lastConv = null;
      if (typeof hub.setConvStats === 'function') hub.setConvStats(convId, null);
      closePopover();
      renderBar();
    }
    if (!convId) {
      cancelRequest();
      return;
    }
    const base = hub.getApiBase();
    if (!base) return;
    if (activeAbort && (switched || forceSwitch)) {
      cancelRequest();
    } else if (activeAbort) {
      return;
    }
    const seq = ++requestSeq;
    const ctrl = new AbortController();
    activeAbort = ctrl;
    deadline = window.setTimeout(() => ctrl.abort(), 6000);
    try {
      const token = hub.getApiToken?.() || window.__HAKIMI_UNIVERSE_API_TOKEN__ || window.__HAKIMI_UNIVERSE_TOKEN__ || '';
      const res = await fetch(`${base}/stats?convId=${encodeURIComponent(convId)}&_=${Date.now()}`, {
        cache: 'no-store',
        headers: token ? { 'X-Universe-Token': token } : {},
        signal: ctrl.signal,
      });
      if (!mounted || seq !== requestSeq || hub.getConvId() !== convId) return;
      if (res.ok) {
        const json = await res.json();
        if (!mounted || seq !== requestSeq || hub.getConvId() !== convId) return;
        if (json?.conv?.id && json.conv.id !== convId) return;
        lastConv = json?.conv || null;
        if (typeof hub.setConvStats === 'function') hub.setConvStats(convId, lastConv);
        renderBar();
      }
    } catch {} finally {
      if (activeAbort === ctrl) {
        window.clearTimeout(deadline);
        deadline = 0;
        activeAbort = null;
      }
    }
  }

  const onRouteChange = () => { void refresh(true); };
  function syncPolling(refreshVisible = false) {
    if (!mounted || !canAnimate()) {
      if (pollTimer) window.clearInterval(pollTimer);
      pollTimer = 0;
    } else if (!pollTimer) {
      pollTimer = window.setInterval(() => void refresh(), 2000);
      void refresh(true);
    } else if (refreshVisible) {
      void refresh();
    }
  }
  const onDocClick = (e) => {
    const p = owned(POP_ID);
    if (p && !p.contains(e.target) && !e.target?.closest?.(`#${BAR_ID}`)) closePopover();
  };
  const onKeyDown = (e) => { if (e.key === 'Escape') closePopover(); };

  hub.registerModule('statsBar', {
    key: 'featStatsBar',
    conflict() {
      const other = [BAR_ID, POP_ID].some(id => {
        const node = document.getElementById(id);
        return node && node.getAttribute('data-hu-owner') !== 'statsBar';
      });
      return other || window.__AGY_INPUT_STATS_BAR__ ? 'external_stats_bar' : null;
    },
    mount(context) {
      if (mounted) return;
      lifetime = context;
      readCapMode();
      mounted = true;
      subscriptions.push(
        hub.on('settings:changed', refreshCap),
        hub.on('route:changed', onRouteChange),
        hub.on('visibility:changed', () => syncPolling(true)),
        hub.on('focus:changed', () => syncPolling()),
        hub.on('bridge:updated', onRouteChange),
      );
      document.addEventListener('click', onDocClick);
      document.addEventListener('keydown', onKeyDown);
      ensureBar();
      if (canAnimate()) syncPolling();
      else void refresh(true, true);
    },
    onDomMutation() {
      if (!pollTimer || !canAnimate()) return;
      ensureBar();
      if (hub.getConvId() !== lastConvId) void refresh(true);
    },
    unmount() {
      mounted = false;
      cancelRequest();
      syncPolling();
      for (const off of subscriptions.splice(0)) off();
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
      closePopover();
      releaseBar?.();
      releaseBar = null;
      const b = owned(BAR_ID);
      if (b && b.parentNode) b.parentNode.removeChild(b);
      if (document.documentElement) document.documentElement.removeAttribute('data-orb-input-stats');
      lastConv = null;
      lifetime = null;
      lastConvId = '__init__';
    },
  });
})();
