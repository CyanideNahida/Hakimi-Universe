(function createOrbitalFeel({ ctx, selector }) {
  const BATCH_MS = 52;
  const STEP_MS = 60;
  const MAX_RANGES = 48;
  const TYPING_HOLD_MS = 520;
  const INK_NAMES = ['hu-ink-0', 'hu-ink-1', 'hu-ink-2', 'hu-ink-3', 'hu-ink-4'];
  const SKIP_ANCESTOR = 'pre, code, table, script, style, [data-hu-owner], [id^="agy-orbital-"], [id^="hu-"]';
  const RESPONSE_SEL = '[data-testid="agent-response"], [data-testid="planner-response-text"]';

  let disposed = false;
  let composingEditor = null;

  const isReducedMotion = () => {
    const html = document.documentElement;
    if (html?.getAttribute('data-agy-motion') === 'off') return true;
    try { return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches); }
    catch { return false; }
  };

  const isOverlayBlocked = () => {
    const html = document.documentElement;
    if (!html || document.hidden || isReducedMotion()) return true;
    if (html.getAttribute('data-orb-settings-open') === '1') return true;
    if (html.getAttribute('data-agy-browser-hole') === '1' || html.getAttribute('data-orb-browser-hole') === '1') return true;
    const sv = document.getElementById('agy-orbital-settings-view');
    if (sv && !sv.hidden && sv.getAttribute('data-open') !== '0') {
      const disp = window.getComputedStyle?.(sv)?.display;
      if (disp && disp !== 'none') return true;
    }
    if (document.getElementById('hu-command-deck')) return true;
    return false;
  };

  // ==================== Engine A: CSS.highlights 5-Step Velvet Ink ====================
  const supportsHighlights = () =>
    typeof CSS !== 'undefined' && Boolean(CSS.highlights) &&
    typeof Highlight === 'function' && typeof document.createRange === 'function';

  let respObs = null;
  let watchedResp = null;
  let batchTimer = null;
  let stepTimer = null;
  let pendingRanges = [];
  const buckets = [[], [], [], [], []];

  const clearInkHighlights = () => {
    if (batchTimer) { batchTimer(); batchTimer = null; }
    if (stepTimer) { stepTimer(); stepTimer = null; }
    pendingRanges = [];
    for (let i = 0; i < buckets.length; i++) buckets[i] = [];
    if (typeof CSS !== 'undefined' && CSS.highlights) {
      for (const name of INK_NAMES) {
        try { CSS.highlights.delete(name); } catch {}
      }
    }
  };

  const disconnectRespObs = () => {
    if (respObs) {
      try { respObs.disconnect(); } catch {}
      respObs = null;
    }
    watchedResp = null;
  };

  const isEligibleText = (node) => {
    if (!node || node.nodeType !== 3) return false;
    const text = node.data ?? node.nodeValue ?? '';
    if (!text || !text.trim()) return false;
    const parent = node.parentElement;
    if (!parent || parent.closest?.(SKIP_ANCESTOR)) return false;
    return true;
  };

  const makeTextRange = (textNode, start, end) => {
    if (!textNode || end <= start) return null;
    try {
      const r = document.createRange();
      r.setStart(textNode, start);
      r.setEnd(textNode, end);
      return r;
    } catch { return null; }
  };

  const collectTextNodes = (root, out, limit) => {
    if (!root || out.length >= limit) return;
    if (root.nodeType === 3) {
      if (isEligibleText(root)) out.push(root);
      return;
    }
    if (root.nodeType !== 1 || root.matches?.(SKIP_ANCESTOR)) return;
    const kids = root.childNodes || [];
    for (let i = 0; i < kids.length && out.length < limit; i++) {
      collectTextNodes(kids[i], out, limit);
    }
  };

  const trimTotalRanges = () => {
    let total = 0;
    for (let i = 0; i < buckets.length; i++) total += buckets[i].length;
    for (let i = buckets.length - 1; i >= 0 && total > MAX_RANGES; i--) {
      const drop = Math.min(buckets[i].length, total - MAX_RANGES);
      if (drop > 0) {
        buckets[i].splice(0, drop);
        total -= drop;
      }
    }
  };

  const paintInkBuckets = () => {
    if (!supportsHighlights()) return false;
    let active = false;
    for (let i = 0; i < buckets.length; i++) {
      const live = buckets[i].filter(r => r && r.startContainer?.isConnected !== false);
      buckets[i] = live;
      if (live.length) {
        active = true;
        try { CSS.highlights.set(INK_NAMES[i], new Highlight(...live)); } catch {}
      } else {
        try { CSS.highlights.delete(INK_NAMES[i]); } catch {}
      }
    }
    return active;
  };

  const advanceInk = () => {
    stepTimer = null;
    if (disposed || isOverlayBlocked()) { clearInkHighlights(); return; }
    for (let i = buckets.length - 1; i > 0; i--) buckets[i] = buckets[i - 1];
    buckets[0] = [];
    trimTotalRanges();
    if (paintInkBuckets()) {
      stepTimer = ctx.timeout(advanceInk, STEP_MS);
    }
  };

  const flushPendingInk = () => {
    batchTimer = null;
    if (disposed || isOverlayBlocked()) { clearInkHighlights(); return; }
    if (!pendingRanges.length) return;
    const batch = pendingRanges.splice(0, MAX_RANGES);
    buckets[0].push(...batch);
    trimTotalRanges();
    if (paintInkBuckets() && !stepTimer) {
      stepTimer = ctx.timeout(advanceInk, STEP_MS);
    }
  };

  const queueInkRanges = (ranges) => {
    if (!ranges.length || disposed || isOverlayBlocked()) return;
    for (const r of ranges) {
      if (pendingRanges.length >= MAX_RANGES) pendingRanges.shift();
      pendingRanges.push(r);
    }
    if (!batchTimer) batchTimer = ctx.timeout(flushPendingInk, BATCH_MS);
  };

  const onRespMutations = (records) => {
    if (disposed || isOverlayBlocked() || !supportsHighlights()) return;
    const added = [];
    for (const rec of records) {
      if (rec.type === 'characterData') {
        const node = rec.target;
        if (!isEligibleText(node)) continue;
        const text = node.data ?? node.nodeValue ?? '';
        const oldLen = typeof rec.oldValue === 'string' ? rec.oldValue.length : 0;
        if (text.length > oldLen) {
          const r = makeTextRange(node, oldLen, text.length);
          if (r) added.push(r);
        }
      } else if (rec.type === 'childList' && rec.addedNodes?.length) {
        const texts = [];
        for (const n of rec.addedNodes) {
          collectTextNodes(n, texts, MAX_RANGES - added.length);
          if (texts.length >= MAX_RANGES - added.length) break;
        }
        for (const tn of texts) {
          const len = (tn.data ?? tn.nodeValue ?? '').length;
          const r = makeTextRange(tn, 0, len);
          if (r) added.push(r);
        }
      }
      if (added.length >= MAX_RANGES) break;
    }
    if (added.length) queueInkRanges(added);
  };

  const syncResponseObserver = () => {
    if (disposed || isOverlayBlocked() || !supportsHighlights() || typeof MutationObserver !== 'function') {
      clearInkHighlights();
      disconnectRespObs();
      return;
    }
    const conv = document.querySelector('[data-testid="conversation-view"]');
    if (!conv) { disconnectRespObs(); clearInkHighlights(); return; }
    const nodes = conv.querySelectorAll(RESPONSE_SEL);
    const latest = nodes.length ? nodes[nodes.length - 1] : null;
    if (latest === watchedResp) return;
    disconnectRespObs();
    if (!latest) return;
    watchedResp = latest;
    respObs = new MutationObserver(onRespMutations);
    respObs.observe(latest, { childList: true, subtree: true, characterData: true, characterDataOldValue: true });
  };

  // ==================== Engine B: FastDOM Smooth Composer Caret ====================
  let caretEl = null;
  let activeEditor = null;
  let caretRaf = null;
  let typingTimer = null;
  let caretVisible = false;
  let lastTypingAt = 0;

  const hideCaret = () => {
    if (caretRaf) { caretRaf(); caretRaf = null; }
    if (typingTimer) { typingTimer(); typingTimer = null; }
    if (activeEditor) {
      activeEditor.removeAttribute('data-hu-smooth-caret');
      activeEditor = null;
    }
    caretVisible = false;
    if (caretEl) {
      caretEl.removeAttribute('data-vis');
      caretEl.removeAttribute('data-typing');
    }
  };

  const ensureCaretEl = () => {
    if (caretEl?.isConnected) return caretEl;
    caretEl = ctx.create('div', 'notranslate');
    caretEl.id = 'hu-smooth-caret';
    caretEl.setAttribute('aria-hidden', 'true');
    document.body?.appendChild(caretEl);
    return caretEl;
  };

  const readCaretGeometry = (editor) => {
    if (!editor || editor.tagName === 'TEXTAREA' || editor.isConnected === false) return null;
    if (document.hasFocus?.() === false) return null;
    const edStyle = window.getComputedStyle?.(editor);
    if (edStyle && (edStyle.display === 'none' || edStyle.visibility === 'hidden' || edStyle.opacity === '0')) return null;
    const edRect = editor.getBoundingClientRect?.();
    if (!edRect || edRect.width <= 0 || edRect.height <= 0) return null;
    const sel = window.getSelection?.();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return null;
    const anchorNode = sel.anchorNode;
    if (!anchorNode || (anchorNode !== editor && !editor.contains?.(anchorNode))) return null;

    let rect = null;
    try {
      const range = sel.getRangeAt(0).cloneRange();
      range.collapse(true);
      const list = range.getClientRects?.();
      if (list && list.length && list[0].height > 0) rect = list[0];
      else {
        const br = range.getBoundingClientRect?.();
        if (br && br.height > 0) rect = br;
      }
    } catch {}

    let x, y, h;
    if (rect && rect.height > 0) {
      x = rect.left;
      y = rect.top;
      h = rect.height;
    } else {
      const hostEl = anchorNode.nodeType === 1 ? anchorNode : anchorNode.parentElement || editor;
      const hr = hostEl.getBoundingClientRect?.() || edRect;
      const cs = window.getComputedStyle?.(hostEl);
      const padL = hostEl === editor ? (parseFloat(cs?.paddingLeft) || 8) : 0;
      const padT = hostEl === editor ? (parseFloat(cs?.paddingTop) || 8) : 0;
      const fontSize = parseFloat(cs?.fontSize) || 14;
      const lineH = parseFloat(cs?.lineHeight);
      x = hr.left + padL;
      y = hr.top + padT;
      h = Number.isFinite(lineH) && lineH > 0 ? lineH : Math.round(fontSize * 1.4);
    }

    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(h) || h <= 0) return null;
    if (x < edRect.left - 2 || x > edRect.right + 2 || y + h < edRect.top || y > edRect.bottom) return null;
    if (typeof document.elementFromPoint === 'function') {
      const hit = document.elementFromPoint(Math.round(x + 1), Math.round(y + h / 2));
      if (hit && hit !== editor && !editor.contains?.(hit) && !hit.contains?.(editor)) return null;
    }
    return { x, y, h: Math.max(14, Math.min(32, Math.round(h))) };
  };

  const paintCaret = () => {
    caretRaf = null;
    if (disposed || isOverlayBlocked() || composingEditor) { hideCaret(); return; }
    const editor = document.activeElement;
    if (!editor?.matches?.(selector)) { hideCaret(); return; }

    // Phase 1: READ geometry before any DOM mutation
    const geom = readCaretGeometry(editor);
    if (!geom) { hideCaret(); return; }

    // Phase 2: WRITE single GPU layer transform + attribute
    const wasVisible = caretVisible && activeEditor === editor;
    if (activeEditor && activeEditor !== editor) activeEditor.removeAttribute('data-hu-smooth-caret');
    activeEditor = editor;
    const el = ensureCaretEl();
    if (!wasVisible) el.setAttribute('data-jump', '1');
    else el.removeAttribute('data-jump');
    el.style.transform = `translate3d(${Math.round(geom.x)}px, ${Math.round(geom.y)}px, 0)`;
    el.style.height = geom.h + 'px';
    el.setAttribute('data-vis', '1');
    editor.setAttribute('data-hu-smooth-caret', '1');
    caretVisible = true;

    if (Date.now() - lastTypingAt < TYPING_HOLD_MS) {
      el.setAttribute('data-typing', '1');
      if (typingTimer) typingTimer();
      typingTimer = ctx.timeout(() => {
        typingTimer = null;
        caretEl?.removeAttribute('data-typing');
      }, TYPING_HOLD_MS);
    }
  };

  const scheduleCaret = (markTyping = false) => {
    if (markTyping) lastTypingAt = Date.now();
    if (disposed || caretRaf) return;
    caretRaf = ctx.frame(paintCaret);
  };

  ctx.listen(document, 'focusin', (e) => {
    if (e.target?.matches?.(selector)) scheduleCaret(false);
  }, true);
  ctx.listen(document, 'focusout', (e) => {
    if (!e.target || e.target === activeEditor || e.target.matches?.(selector)) {
      composingEditor = null;
      hideCaret();
    }
  }, true);
  ctx.listen(document, 'compositionstart', (e) => {
    if (e.target?.matches?.(selector)) {
      composingEditor = e.target;
      hideCaret();
    }
  }, true);
  ctx.listen(document, 'compositionend', (e) => {
    if (!composingEditor || e.target === composingEditor) {
      composingEditor = null;
      scheduleCaret(true);
    }
  }, true);
  ctx.listen(document, 'input', (e) => {
    if (e.target?.matches?.(selector)) scheduleCaret(true);
  }, true);
  ctx.listen(document, 'keydown', (e) => {
    if (document.activeElement?.matches?.(selector)) scheduleCaret(true);
  }, true);
  ctx.listen(document, 'keyup', () => {
    if (document.activeElement?.matches?.(selector)) scheduleCaret(false);
  }, true);
  ctx.listen(document, 'pointerup', () => {
    if (document.activeElement?.matches?.(selector)) scheduleCaret(false);
  }, true);
  ctx.listen(document, 'selectionchange', () => {
    if (document.activeElement?.matches?.(selector)) scheduleCaret(false);
    else if (caretVisible) hideCaret();
  });
  ctx.listen(document, 'scroll', (e) => {
    if (activeEditor && (e.target === activeEditor || e.target?.contains?.(activeEditor))) scheduleCaret(false);
  }, true);
  ctx.listen(window, 'resize', () => { if (caretVisible) scheduleCaret(false); });
  ctx.listen(window, 'blur', () => { composingEditor = null; hideCaret(); });
  ctx.listen(document, 'visibilitychange', () => {
    if (document.hidden) { clearInkHighlights(); hideCaret(); }
    else { syncResponseObserver(); if (document.activeElement?.matches?.(selector)) scheduleCaret(false); }
  });
  ctx.on('route:changed', () => {
    clearInkHighlights();
    hideCaret();
    syncResponseObserver();
  });
  ctx.on('settings:changed', () => {
    if (isOverlayBlocked()) { clearInkHighlights(); hideCaret(); }
    else { syncResponseObserver(); if (document.activeElement?.matches?.(selector)) scheduleCaret(false); else hideCaret(); }
  });

  function sync(composing) {
    if (disposed) return;
    if (composing !== undefined) composingEditor = composing;
    if (isOverlayBlocked()) {
      clearInkHighlights();
      hideCaret();
      return;
    }
    syncResponseObserver();
    if (!composingEditor && document.activeElement?.matches?.(selector)) {
      scheduleCaret(false);
    } else {
      hideCaret();
    }
  }

  function destroy() {
    disposed = true;
    composingEditor = null;
    disconnectRespObs();
    clearInkHighlights();
    hideCaret();
    caretEl?.remove();
    caretEl = null;
  }

  return { sync, destroy };
})
