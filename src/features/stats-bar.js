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
  let previousCompactions = null;
  let activeAbort = null;
  let pollTimer = 0;
  let origPushState = null;
  let origReplaceState = null;
  function readCapMode() {
    const mode = hub.getSettings?.()?.statsCapMode;
    if (mode === 'physical' || mode === 'compact') return mode;
    try {
      const saved = typeof window.localStorage !== 'undefined' ? window.localStorage.getItem(CAP_MODE_KEY) : null;
      return saved === 'physical' ? 'physical' : 'compact';
    } catch {
      return 'compact';
    }
  }
  let capMode = readCapMode();

  const setCapMode = (next) => {
    capMode = next === 'physical' ? 'physical' : 'compact';
    try {
      if (typeof window.localStorage !== 'undefined') window.localStorage.setItem(CAP_MODE_KEY, capMode);
    } catch {}
    window.__AGY_ORBITAL_INTERNAL__?.updateSettings?.({ statsCapMode: capMode });
    renderBar();
    const pop = document.getElementById(POP_ID);
    const bar = document.getElementById(BAR_ID);
    if (pop && bar) {
      pop.remove();
      togglePopover(bar);
    }
  };

  const PHYSICAL_DEFAULT_TOKENS = 1048576; // 1M physical window for Gemini 4 / Claude models

  const fmtCap = (n) => {
    if (n === COMPACT_CEILING_TOKENS || n === 512000) return '512K';
    if (n === PHYSICAL_DEFAULT_TOKENS || n === 1000000) return '1M';
    return fmtTok(n).toUpperCase();
  };

  const resolveContextMetrics = (c) => {
    if (!c) return { effectiveMax: COMPACT_CEILING_TOKENS, physicalMax: PHYSICAL_DEFAULT_TOKENS, pct: 0, capTag: '512K', physTag: '1M', canToggle: true };
    const rawMax = Number(c.contextMaxTokens) || 0;
    const isSmallModel = rawMax > 0 && rawMax <= 262144; // <= 256K models (e.g. 128K GPT-OSS) keep native ceiling
    const physicalMax = isSmallModel ? rawMax : (rawMax > COMPACT_CEILING_TOKENS ? rawMax : PHYSICAL_DEFAULT_TOKENS);
    const canToggle = !isSmallModel && physicalMax > COMPACT_CEILING_TOKENS;
    const effectiveMax = capMode === 'compact' && canToggle ? COMPACT_CEILING_TOKENS : physicalMax;
    const tokens = Number(c.contextTokens);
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
    if (pct >= 85) return '#ef4444';
    if (pct >= 65) return '#f59e0b';
    return '#10b981';
  };
  const findInputBox = () => {
    const all = document.querySelectorAll('[data-testid="agent-input-box"]');
    if (all.length === 1) return all[0];
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if (r.width > 80 && r.height > 20) return el;
    }
    return all[0] || null;
  };

  function closePopover() {
    const p = document.getElementById(POP_ID);
    if (p) p.remove();
  }

  function togglePopover(bar) {
    const existing = document.getElementById(POP_ID);
    if (existing) { existing.remove(); return; }
    const pop = document.createElement('div');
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
      pop.addEventListener('click', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('button[data-isb-cap]') : null;
        if (!btn) return;
        e.stopPropagation();
        setCapMode(btn.getAttribute('data-isb-cap'));
      });
    }
    document.body.appendChild(pop);
    const br = bar.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - pr.width - 8, br.left + (br.width - pr.width) / 2));
    const top = Math.max(8, br.top - pr.height - 8);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function renderBar() {
    const bar = document.getElementById(BAR_ID);
    if (!bar) return;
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
      if (bar.innerHTML !== html) bar.innerHTML = html;
      bar.title = '当前为新对话或暂无会话记录\n点击查看详情';
      return;
    }

    const speed = c.tokPerSec > 0 ? `${c.tokPerSec} tok/s` : '— tok/s';
    const hitStr = c.cacheHitPct != null ? `${c.cacheHitPct}%` : '—';
    const ctxM = resolveContextMetrics(c);
    const pct = ctxM.pct;
    const col = pct != null ? pctColor(pct) : '#94a3b8';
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
        `<span>${c.rounds} 轮 ${c.steps} 步</span><span class="isb-sep" aria-hidden="true"></span><span>${speed}</span>` +
      '</span>' +
      '<span class="isb-seg">' +
        '<svg class="isb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><g transform="translate(0 1)"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></g></svg>' +
        `<span>${fmtTok(c.totalTokens)} tok</span><span class="isb-sep" aria-hidden="true"></span><span>缓存命中 ${hitStr}</span>` +
      '</span>' +
      '<span class="isb-seg">' +
        '<svg class="isb-ico" viewBox="0 0 16 16">' +
          `<circle cx="8" cy="8" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-width="2.2"/>` +
          (pct != null ? `<circle cx="8" cy="8" r="${r}" fill="none" stroke="${col}" stroke-width="2.2" stroke-dasharray="${fill.toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 8 8)" stroke-linecap="round"/>` : '') +
        '</svg>' +
        `<span style="color:${col};font-weight:600;">${pct != null ? `${pct}%` : fmtTok(c.contextTokens)}</span>` +
        (ctxM.canToggle ? `<button type="button" class="isb-cap-chip" data-isb-cap-toggle="1" title="点击切换 512K 自动压缩线 / 物理上限">${ctxM.capTag}</button>` : '') +
        (c.compactions > 0 ? `<span class="isb-pill">压缩 ${c.compactions}次</span>` : '') +
      '</span>';
    if (bar.innerHTML !== html) bar.innerHTML = html;
  }

  function ensureBar() {
    if (!mounted) return false;
    const existing = document.getElementById(BAR_ID);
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
      bar.id = BAR_ID;
      bar.className = 'notranslate';
      bar.addEventListener('click', (e) => {
        e.stopPropagation();
        const capBtn = e.target && e.target.closest ? e.target.closest('[data-isb-cap-toggle="1"]') : null;
        if (capBtn) {
          setCapMode(capMode === 'compact' ? 'physical' : 'compact');
          return;
        }
        togglePopover(bar);
      });
      inputBox.insertAdjacentElement('afterend', bar);
      renderBar();
      return true;
    }
    if (bar.previousElementSibling !== inputBox) {
      inputBox.insertAdjacentElement('afterend', bar);
    }
    return true;
  }

  async function refresh(forceSwitch = false) {
    if (!mounted) return;
    ensureBar();
    const convId = hub.getConvId();
    const switched = convId !== lastConvId;
    if (switched) {
      previousCompactions = null;
      lastConvId = convId;
      lastConv = null;
      if (typeof hub.setConvStats === 'function') hub.setConvStats(convId, null);
      closePopover();
      renderBar();
    }
    if (!convId) {
      if (activeAbort) { try { activeAbort.abort(); } catch {} activeAbort = null; }
      return;
    }
    const base = hub.getApiBase();
    if (!base) return;
    if (activeAbort && (switched || forceSwitch)) {
      try { activeAbort.abort(); } catch {}
      activeAbort = null;
    } else if (activeAbort) {
      return;
    }
    const seq = ++requestSeq;
    const ctrl = new AbortController();
    activeAbort = ctrl;
    const deadline = window.setTimeout(() => ctrl.abort(), 6000);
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
        lastConv = json && json.conv ? json.conv : null;
        const count = lastConv?.compactions;
        if (lastConv?.id === convId && Number.isSafeInteger(count) && count >= 0) {
          if (previousCompactions !== null && count > previousCompactions) {
            hub.emit('chronicle:compaction', { convId, compactions: count });
          }
          previousCompactions = count;
        }
        if (typeof hub.setConvStats === 'function') hub.setConvStats(convId, lastConv);
        renderBar();
      }
    } catch {} finally {
      window.clearTimeout(deadline);
      if (activeAbort === ctrl) activeAbort = null;
    }
  }

  const onRouteChange = () => { void refresh(true); };
  const onVisChange = () => { if (!document.hidden) void refresh(true); };
  const onDocClick = (e) => {
    const p = document.getElementById(POP_ID);
    if (p && !p.contains(e.target) && !e.target?.closest?.(`#${BAR_ID}`)) closePopover();
  };
  const onKeyDown = (e) => { if (e.key === 'Escape') closePopover(); };

  hub.registerModule('statsBar', {
    key: 'featStatsBar',
    mount() {
      if (mounted) return;
      capMode = readCapMode();
      mounted = true;
      origPushState = history.pushState;
      origReplaceState = history.replaceState;
      if (typeof origPushState === 'function') {
        history.pushState = function (...args) {
          const ret = origPushState.apply(this, args);
          queueMicrotask(onRouteChange);
          return ret;
        };
      }
      if (typeof origReplaceState === 'function') {
        history.replaceState = function (...args) {
          const ret = origReplaceState.apply(this, args);
          queueMicrotask(onRouteChange);
          return ret;
        };
      }
      window.addEventListener('popstate', onRouteChange);
      document.addEventListener('visibilitychange', onVisChange);
      document.addEventListener('click', onDocClick);
      document.addEventListener('keydown', onKeyDown);
      pollTimer = window.setInterval(() => {
        if (!document.hidden) void refresh(false);
      }, 2000);
      ensureBar();
      void refresh(true);
    },
    onDomMutation() {
      ensureBar();
      if (hub.getConvId() !== lastConvId) void refresh(true);
    },
    unmount() {
      mounted = false;
      if (typeof hub.setConvStats === 'function') hub.setConvStats('', null);
      if (activeAbort) { try { activeAbort.abort(); } catch {} activeAbort = null; }
      if (pollTimer) { window.clearInterval(pollTimer); pollTimer = 0; }
      if (origPushState && history.pushState !== origPushState) history.pushState = origPushState;
      if (origReplaceState && history.replaceState !== origReplaceState) history.replaceState = origReplaceState;
      origPushState = null;
      origReplaceState = null;
      window.removeEventListener('popstate', onRouteChange);
      document.removeEventListener('visibilitychange', onVisChange);
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
      closePopover();
      const b = document.getElementById(BAR_ID);
      if (b && b.parentNode) b.parentNode.removeChild(b);
      if (document.documentElement) document.documentElement.removeAttribute('data-orb-input-stats');
      lastConv = null;
      lastConvId = '__init__';
    },
  });
})();
