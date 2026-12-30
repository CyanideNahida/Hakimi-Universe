// Feature 4: Codex Multi-Annotation Quotes (featCodexQuote)
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;

  const EXCLUDED_SEL_ROOT =
    '.surface-composer, [contenteditable="true"], textarea, input, select, ' +
    '[role="navigation"], [role="dialog"], [role="menu"], [role="listbox"], ' +
    '#agy-orbital-settings-view, #hu-cq-bar, #hu-cq-sel-pop, #hu-cq-note-pop, #hu-cq-card, #hu-cq-sent-pop, #hu-model-picker, #hu-file-ctx-menu';

  const ICO_BUBBLE =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>' +
    '<line x1="8" y1="9" x2="16" y2="9"></line><line x1="8" y1="13" x2="13" y2="13"></line></svg>';
  const ICO_X =
    '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">' +
    '<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
  const ICO_CHECK =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
    '<polyline points="20 6 9 17 4 12"></polyline></svg>';
  const ICO_EDIT =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>';
  const ICO_TRASH =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    '<polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>' +
    '<path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>';

  let mounted = false;
  let lifetime;
  let activeSentPopPill = null;

  const cqState = {
    items: [],
    nextId: 1,
    cardOpen: false,
    editingId: null,
    pendingQuote: '',
    pendingAnchorRect: null,
    replaying: false,
  };

  function formatPrompt(items, hasUserText) {
    if (!Array.isArray(items) || !items.length) return '';
    const lines = ['[引用注释]'];
    items.forEach((item, idx) => {
      const q = String(item.quote || '').replace(/\r\n?/g, '\n').trim();
      const n = String(item.note || '').replace(/\r\n?/g, '\n').trim();
      lines.push(`${idx + 1}. 引用：“${q}”`);
      if (n) lines.push(`   批注：${n}`);
    });
    return hasUserText ? `${lines.join('\n')}\n\n[补充说明]\n` : `${lines.join('\n')}\n`;
  }

  function clampPos(left, top, width, height) {
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    return {
      left: Math.max(12, Math.min(vw - width - 12, Math.round(left))),
      top: Math.max(48, Math.min(vh - height - 12, Math.round(top))),
    };
  }

  function hideSelPop() {
    const el = document.getElementById('hu-cq-sel-pop');
    if (el) el.classList.remove('open');
  }

  function hideNotePop() {
    const el = document.getElementById('hu-cq-note-pop');
    if (el) el.classList.remove('open');
    cqState.pendingQuote = '';
    cqState.pendingAnchorRect = null;
  }

  let detachDrag;
  function closeCard() {
    detachDrag?.();
    detachDrag = null;
    document.getElementById('hu-cq-list')?.querySelectorAll?.('.hu-drag-handle').forEach(el => el.remove());
    cqState.cardOpen = false;
    cqState.editingId = null;
    const card = document.getElementById('hu-cq-card');
    if (card) card.classList.remove('open');
  }

  function closeSentPop() {
    activeSentPopPill = null;
    const pop = document.getElementById('hu-cq-sent-pop');
    if (pop) pop.classList.remove('open');
  }

  function positionCard() {
    const card = document.getElementById('hu-cq-card');
    const pill = document.getElementById('hu-cq-pill');
    if (!card || !pill || !card.classList.contains('open')) return;
    const rect = pill.getBoundingClientRect();
    placeQuote(card, rect, 'top-start', 440);
  }

  function placeQuote(el, rect, placement, width, offset = 8) {
    const viewport = { width: window.innerWidth || 1280, height: window.innerHeight || 720 };
    const size = {
      width: el.offsetWidth || Math.min(width, viewport.width - 24),
      height: el.offsetHeight || (placement === 'top' ? 36 : 180),
    };
    const pos = computeFloatingPosition(rect, size, viewport, { placement, padding: 12, offset });
    el.style.left = pos.left + 'px';
    el.style.top = pos.top + 'px';
    el.style.bottom = 'auto';
    el.style.maxHeight = placement === 'top' ? pos.maxHeight + 'px' : 'min(380px, 52vh, ' + pos.maxHeight + 'px)';
  }

  function ensureElements() {
    let selPop = document.getElementById('hu-cq-sel-pop');
    if (!selPop) {
      selPop = document.createElement('div');
      lifetime?.own(selPop);
      selPop.id = 'hu-cq-sel-pop';
      selPop.className = 'notranslate';
      selPop.innerHTML =
        '<button type="button" class="hu-cq-sel-btn" data-cq-act="quote">引用</button>' +
        '<span class="hu-cq-sel-sep"></span>' +
        '<button type="button" class="hu-cq-sel-btn" data-cq-act="side">侧边对话</button>';
      selPop.addEventListener('mousedown', (e) => { e.preventDefault(); });
      selPop.addEventListener('click', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('button[data-cq-act]') : null;
        if (!btn) return;
        const act = btn.getAttribute('data-cq-act');
        const quote = cqState.pendingQuote;
        const rect = cqState.pendingAnchorRect;
        hideSelPop();
        if (!quote) return;
        if (act === 'side') {
          const nativeBtw = document.querySelector('button[data-testid="selection-btw-button"]');
          if (nativeBtw) nativeBtw.click();
          else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', ctrlKey: true, bubbles: true, cancelable: true }));
        } else {
          openNotePop(quote, rect);
        }
      });
      document.body.appendChild(selPop);
    }

    let notePop = document.getElementById('hu-cq-note-pop');
    if (!notePop) {
      notePop = document.createElement('div');
      lifetime?.own(notePop);
      notePop.id = 'hu-cq-note-pop';
      notePop.className = 'notranslate';
      notePop.innerHTML =
        '<div class="hu-cq-note-preview" id="hu-cq-note-preview"></div>' +
        '<div class="hu-cq-note-row">' +
          '<input type="text" class="hu-cq-note-input" id="hu-cq-note-input" placeholder="添加可选评论..." autocomplete="off" />' +
          `<button type="button" class="hu-cq-note-ok" id="hu-cq-note-ok" title="确认添加 (Enter)">${ICO_CHECK}</button>` +
        '</div>';
      const input = notePop.querySelector('#hu-cq-note-input');
      const okBtn = notePop.querySelector('#hu-cq-note-ok');
      const commit = () => {
        if (syncConversation()) return;
        const q = cqState.pendingQuote;
        const n = input ? input.value.trim() : '';
        hideNotePop();
        if (q) addAnnotation(q, n);
        try { window.getSelection() && window.getSelection().removeAllRanges(); } catch {}
      };
      if (okBtn) okBtn.addEventListener('click', commit);
      if (input) {
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') { e.preventDefault(); hideNotePop(); return; }
          if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); commit(); }
        });
      }
      document.body.appendChild(notePop);
    }

    let card = document.getElementById('hu-cq-card');
    if (!card) {
      card = document.createElement('div');
      lifetime?.own(card);
      card.id = 'hu-cq-card';
      card.className = 'notranslate';
      card.innerHTML = '<header><button type="button" class="hu-cq-mini-btn" data-cq-act="copy-md">复制 MD</button></header>' +
        '<div class="hu-cq-list" id="hu-cq-list"></div>';
      card.addEventListener('click', (e) => {
        if (syncConversation()) return;
        if (e.target.closest?.('[data-cq-act="copy-md"]')) return void copyReview();
        const btn = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
        if (!btn) return;
        const act = btn.getAttribute('data-act');
        const id = Number(btn.getAttribute('data-id'));
        if (!id) return;
        if (act === 'fold') {
          if (!expanded.delete(id)) expanded.add(id);
          renderCard();
        } else if (act === 'del') removeAnnotation(id);
        else if (act === 'edit') { cqState.editingId = cqState.editingId === id ? null : id; renderCard(); }
        else if (act === 'cancel-edit') { cqState.editingId = null; renderCard(); }
        else if (act === 'save-edit') {
          const ta = card.querySelector(`textarea[data-edit-id="${id}"]`);
          updateAnnotation(id, { note: ta ? ta.value.trim() : '' });
          cqState.editingId = null;
          renderCard();
        }
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          if (cqState.editingId !== null) { cqState.editingId = null; renderCard(); }
          else closeCard();
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && cqState.editingId !== null) {
          const ta = card.querySelector(`textarea[data-edit-id="${cqState.editingId}"]`);
          if (ta) {
            e.preventDefault();
            updateAnnotation(cqState.editingId, { note: ta.value.trim() });
            cqState.editingId = null;
            renderCard();
          }
        }
      });
      document.body.appendChild(card);
    }
    return { selPop, notePop, card };
  }

  function openNotePop(quote, anchorRect) {
    const { notePop } = ensureElements();
    cqState.pendingQuote = quote;
    const preview = notePop.querySelector('#hu-cq-note-preview');
    const input = notePop.querySelector('#hu-cq-note-input');
    if (preview) preview.textContent = quote;
    if (input) input.value = '';
    notePop.classList.add('open');
    const w = Math.min(380, (window.innerWidth || 1280) - 24);
    const h = notePop.offsetHeight || 96;
    const r = anchorRect || { left: (window.innerWidth - w) / 2, top: 180, width: 0, height: 24 };
    let top = r.top - h - 10;
    if (top < 52) top = (r.bottom || r.top + (r.height || 24)) + 10;
    const pos = clampPos(r.left + (r.width || 0) / 2 - w / 2, top, w, h);
    notePop.style.left = `${pos.left}px`;
    notePop.style.top = `${pos.top}px`;
    later(() => { if (input) input.focus(); }, 0);
  }

  const composerSelector = '.surface-composer, [data-testid="agent-input-box"]';
  const editorSelector = '[data-lexical-editor="true"], [contenteditable="true"], textarea';
  const draftKey = 'hu-cq-drafts:v1';
  const expanded = new Set();
  const ephemeral = new Map(), mutations = new Map();
  let memoryDrafts = [], localItems = [];

  function conversation() {
    const id = hub.getConvId()?.trim();
    if (id && id !== 'default') return id;
    const route = (window.location?.pathname || '') + (window.location?.search || '');
    if (!ephemeral.has(route)) ephemeral.set(route, { items: [] });
    return ephemeral.get(route);
  }

  function recentRows() {
    const rows = JSON.parse(window.localStorage.getItem(draftKey) || '[]');
    if (!Array.isArray(rows)) throw Error('Invalid quote storage');
    const cutoff = Date.now() - 7 * 86400000;
    const recent = rows.filter(row => typeof row?.id === 'string' && row.id.trim() && row.id !== 'default' &&
      Number.isFinite(row.at) && row.at >= cutoff && Array.isArray(row.items) && row.items.length &&
      row.items.every(item => typeof item?.quote === 'string' && typeof item.note === 'string')).slice(0, 12);
    for (const row of recent) {
      // Give legacy entries the same identity in windows opened before migration.
      row.items.forEach((item, i) => { item.uid ||= 'legacy-' + (item.timestamp ?? row.at) + '-' + (item.id ?? i); });
    }
    return { recent, prune: recent.length !== rows.length };
  }

  function mergeRows(rows) {
    for (const [id, change] of mutations) {
      const items = new Map(rows.find(row => row.id === id)?.items.map(item => [item.uid, item]));
      for (const uid of change.removedUids) items.delete(uid);
      for (const [uid, item] of change.edits) {
        if (change.added.has(uid) || items.has(uid)) items.set(uid, item);
      }
      const ordered = [];
      for (const uid of change.order) {
        if (items.has(uid)) ordered.push(items.get(uid));
        items.delete(uid);
      }
      ordered.push(...items.values());
      rows = rows.filter(row => row.id !== id);
      if (ordered.length) rows.unshift({ id, at: change.at, items: ordered });
    }
    return rows.slice(0, 12);
  }

  function flushDrafts() {
    const write = () => {
      try {
        const { recent, prune } = recentRows();
        memoryDrafts = mergeRows(recent);
        if (prune || mutations.size) window.localStorage.setItem(draftKey, JSON.stringify(memoryDrafts));
        mutations.clear();
      } catch { /* Retain outstanding edits until storage recovers. */ }
    };
    const locks = window.navigator?.locks;
    if (locks?.request) {
      try { Promise.resolve(locks.request(draftKey, write)).catch(write); }
      catch { write(); }
    } else write();
  }

  function drafts(save = false) {
    const snapshot = () => cqState.items.map(({ uid, quote, note, timestamp }) => ({ uid, quote, note, timestamp }));
    if (typeof currentId !== 'string') {
      if (save) currentId.items = snapshot();
      return currentId.items;
    }
    if (save) {
      const change = mutations.get(currentId) || { removedUids: new Set(), added: new Set(), edits: new Map() };
      const previous = new Map(localItems.map(item => [item.uid, item]));
      localItems = snapshot();
      for (const item of localItems) {
        const old = previous.get(item.uid);
        if (!old) change.added.add(item.uid);
        if (!old || old.quote !== item.quote || old.note !== item.note) change.edits.set(item.uid, item);
        previous.delete(item.uid);
      }
      for (const uid of previous.keys()) {
        change.removedUids.add(uid);
        change.edits.delete(uid);
      }
      change.order = localItems.map(item => item.uid);
      change.at = Date.now();
      mutations.set(currentId, change);
      memoryDrafts = mergeRows(memoryDrafts);
      flushDrafts();
    } else {
      try {
        const { recent, prune } = recentRows();
        memoryDrafts = mergeRows(recent);
        if (prune || mutations.size) flushDrafts();
      } catch { /* Continue with the last readable snapshot. */ }
      localItems = memoryDrafts.find(row => row.id === currentId)?.items || [];
    }
    return localItems;
  }

  async function copyReview() {
    const text = cqState.items.map(({ quote, note }, i) => {
      const prefix = (i + 1) + '. ', indent = ' '.repeat(prefix.length);
      return prefix + '> ' + quote.replace(/\r\n?|\n/g, '\n' + indent + '> ') +
        '\n' + indent + '- 批注：' + note.replace(/\r\n?|\n/g, '\n' + indent + '  ');
    }).join('\n\n');
    const owner = lifetime;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {}
    if (!mounted || lifetime !== owner) return;
    if (!copied) {
      const focus = document.activeElement;
      const field = document.createElement('textarea');
      try {
        field.value = text;
        field.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
        document.body.appendChild(field);
        field.select();
        copied = document.execCommand?.('copy');
      } catch {} finally {
        field.remove?.();
        focus?.focus?.({ preventScroll: true });
      }
    }
    if (copied) hub.toast('已复制评审 Markdown', { tone: 'ok' });
    else hub.toast('复制失败，请检查剪贴板权限。', { tone: 'error' });
  }
  const timers = new Set();
  let currentId, submitting = false;

  function later(fn, delay) {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      if (mounted && !syncConversation()) fn();
    }, delay);
    timers.add(timer);
  }

  function cancelPending() {
    for (const timer of timers) window.clearTimeout(timer);
    timers.clear();
    submitting = false;
    cqState.replaying = false;
  }

  function syncConversation() {
    const id = conversation();
    if (currentId === id) return false;
    cancelPending();
    currentId = id;
    expanded.clear();
    cqState.items = drafts().map(item => ({ ...item, id: cqState.nextId++ }));
    hideSelPop();
    hideNotePop();
    closeCard();
    closeSentPop();
    syncBarUI();
    return true;
  }

  function syncBarUI() {
    const bar = document.getElementById('hu-cq-bar');
    if (!bar) return;
    const count = cqState.items.length;
    const label = `${count} 条注释`;
    const txt = bar.querySelector('#hu-cq-pill-txt');
    if (txt && txt.textContent !== label) txt.textContent = label;
    const wantHas = mounted && count > 0;
    if (wantHas) {
      if (!bar.classList.contains('has-items')) bar.classList.add('has-items');
    } else {
      if (bar.classList.contains('has-items')) bar.classList.remove('has-items');
      if (cqState.cardOpen) closeCard();
    }
    if (cqState.cardOpen) positionCard();
  }

  function mountBar() {
    if (!mounted) return null;
    const composer = document.querySelector(composerSelector);
    if (!composer || !composer.parentElement) return null;
    let bar = document.getElementById('hu-cq-bar');
    if (!bar) {
      bar = document.createElement('div');
      lifetime?.own(bar);
      bar.id = 'hu-cq-bar';
      bar.className = 'notranslate';
      bar.innerHTML =
        '<div class="hu-cq-pill" id="hu-cq-pill" role="button" tabindex="0" title="点击展开或收起批注列表">' +
          `<span class="hu-cq-pill-ico">${ICO_BUBBLE}</span>` +
          '<span class="hu-cq-pill-txt" id="hu-cq-pill-txt">0 条注释</span>' +
          `<button type="button" class="hu-cq-pill-clear" id="hu-cq-pill-clear" title="清空全部注释">${ICO_X}</button>` +
        '</div>';
      const pill = bar.querySelector('#hu-cq-pill');
      const clearBtn = bar.querySelector('#hu-cq-pill-clear');
      if (clearBtn) clearBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); clearAnnotations(); });
      if (pill) {
        pill.addEventListener('click', (e) => {
          if (e.target && e.target.closest && e.target.closest('#hu-cq-pill-clear')) return;
          if (cqState.cardOpen) closeCard(); else openCard();
        });
        pill.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (cqState.cardOpen) closeCard(); else openCard();
          }
        });
      }
    }
    if (bar.parentElement !== composer.parentElement || bar.nextElementSibling !== composer) {
      composer.parentElement.insertBefore(bar, composer);
    }
    syncBarUI();
    return bar;
  }

  function renderCard() {
    const { card } = ensureElements();
    const list = card.querySelector('#hu-cq-list');
    if (!list) return;
    if (!cqState.items.length) { closeCard(); return; }
    detachDrag?.();
    detachDrag = null;
    const draft = card.querySelector(`textarea[data-edit-id="${cqState.editingId}"]`)?.value;
    const draggable = cqState.items.length >= 2 && tactileEnabled(hub.getSettings?.(), document);
    list.innerHTML = cqState.items.map((item, idx) => {
      const editing = cqState.editingId === item.id;
      const long = cqState.items.length >= 3 && (item.quote.length > 100 || /\n.*\n/.test(item.quote));
      const folded = long && !expanded.has(item.id);
      const noteBlock = editing
        ? '<div class="hu-cq-edit-box">' +
            `<textarea class="hu-cq-edit-ta" data-edit-id="${item.id}" placeholder="输入这条引用的批注（留空则为纯引用）...">${hub.escHtml(item.note || '')}</textarea>` +
            '<div class="hu-cq-edit-ops">' +
              `<button type="button" class="hu-cq-mini-btn" data-act="cancel-edit" data-id="${item.id}">取消</button>` +
              `<button type="button" class="hu-cq-mini-btn primary" data-act="save-edit" data-id="${item.id}">保存</button>` +
            '</div>' +
          '</div>'
        : item.note ? `<div class="hu-cq-comment">批注：${hub.escHtml(item.note)}</div>` : '';
      return (
        '<div class="hu-cq-item">' +
          (draggable ? '<span class="hu-drag-handle" aria-hidden="true" title="拖拽排序">⋮⋮</span>' : '') +
          `<div class="hu-cq-idx">${idx + 1}。</div>` +
          '<div class="hu-cq-body">' +
            '<div class="hu-cq-lbl">所选文本:</div>' +
            `<div class="hu-cq-quote${folded ? ' hu-cq-folded' : ''}">${hub.escHtml(item.quote)}</div>` +
            (long ? `<button type="button" class="hu-cq-mini-btn" data-act="fold" data-id="${item.id}" aria-expanded="${!folded}">${folded ? '展开' : '收起'}</button>` : '') +
            noteBlock +
          '</div>' +
          '<div class="hu-cq-actions">' +
            `<button type="button" class="hu-cq-act-btn" data-act="edit" data-id="${item.id}" title="编辑批注">${ICO_EDIT}</button>` +
            `<button type="button" class="hu-cq-act-btn" data-act="del" data-id="${item.id}" title="删除此条">${ICO_TRASH}</button>` +
          '</div>' +
        '</div>'
      );
    }).join('');
    if (draggable) detachDrag = attachFlipDragReorder(list, {
      itemSelector: '.hu-cq-item', handleSelector: '.hu-drag-handle',
      enabled: () => !hub.chatBusy?.() && tactileEnabled(hub.getSettings?.(), document),
      reducedMotion: () => !tactileMotion(window, document),
      onReorder(from, to) {
        const items = cqState.items;
        items.splice(0, items.length, ...reorderArray(items, from, to));
        drafts(true);
        renderCard();
        syncBarUI();
        hub.toast('已调整批注发送顺序', { tone: 'ok' });
      },
    });
    positionCard();
    if (cqState.editingId !== null) {
      const ta = card.querySelector(`textarea[data-edit-id="${cqState.editingId}"]`);
      if (ta && draft != null) ta.value = draft;
      if (ta) later(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0);
    }
  }

  function openCard() {
    if (!mounted || !cqState.items.length) return;
    const { card } = ensureElements();
    cqState.cardOpen = true;
    card.classList.add('open');
    renderCard();
  }

  function addAnnotation(quote, note) {
    const cleanQuote = String(quote || '').trim();
    if (!cleanQuote) return null;
    if (syncConversation()) return null;
    const uid = window.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
    const item = { id: cqState.nextId++, uid, quote: cleanQuote, note: String(note || '').trim(), timestamp: Date.now() };
    cqState.items.push(item);
    drafts(true);
    mountBar();
    syncBarUI();
    if (cqState.cardOpen) renderCard();
    return item;
  }

  function updateAnnotation(id, patch) {
    const target = cqState.items.find((x) => x.id === id);
    if (!target || !patch) return false;
    if (typeof patch.quote === 'string' && patch.quote.trim()) target.quote = patch.quote.trim();
    if (typeof patch.note === 'string') target.note = patch.note.trim();
    drafts(true);
    syncBarUI();
    if (cqState.cardOpen) renderCard();
    return true;
  }

  function removeAnnotation(id) {
    cqState.items = cqState.items.filter((x) => x.id !== id);
    drafts(true);
    expanded.delete(id);
    if (cqState.editingId === id) cqState.editingId = null;
    syncBarUI();
    if (cqState.cardOpen) renderCard();
  }

  function clearAnnotations(included = cqState.items) {
    expanded.clear();
    const retired = new Set(included.map(item => item.uid));
    cqState.items = cqState.items.filter(item => !retired.has(item.uid));
    drafts(true);
    cqState.editingId = null;
    closeCard();
    syncBarUI();
  }

  function findSendButton(composer) {
    const direct = composer.querySelector('button[data-testid="input-send-button"]');
    if (direct && !direct.disabled) return direct;
    const btns = Array.from(composer.querySelectorAll('button'));
    for (let i = btns.length - 1; i >= 0; i -= 1) {
      const b = btns[i];
      if (b.disabled) continue;
      const label = `${b.getAttribute('aria-label') || ''} ${b.getAttribute('title') || ''} ${b.getAttribute('data-testid') || ''}`.toLowerCase();
      if (/stop|cancel|voice|mic|record|attach|upload|model|permission|停止|语音|上传/.test(label)) continue;
      if (/send|submit|发送|提交/.test(label) || b.type === 'submit') return b;
    }
    return null;
  }

  function moveCaretToEditorEnd(editor) {
    if (!editor) return;
    try {
      editor.focus();
      if (editor.tagName === 'TEXTAREA') {
        const end = editor.value.length;
        editor.setSelectionRange(end, end);
        return;
      }
      const sel = window.getSelection ? window.getSelection() : null;
      if (!sel) return;
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
    } catch {}
  }

  function injectEditorText(editor, fullText) {
    if (!editor || !fullText) return false;
    try {
      if (editor.tagName === 'TEXTAREA') {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
        if (setter) setter.call(editor, fullText);
        else editor.value = fullText;
        editor.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      }
      if (typeof DataTransfer === 'function' && typeof ClipboardEvent === 'function') {
        const dt = new DataTransfer();
        dt.setData('text/plain', fullText);
        editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
        return true;
      }
      if (typeof document.execCommand === 'function') return document.execCommand('insertText', false, fullText);
      return false;
    } catch { return false; }
  }

  function editorText(editor) {
    return editor.tagName === 'TEXTAREA' ? editor.value : editor.innerText || editor.textContent || '';
  }

  // A host may keep the same editor alive across routes or feature toggles.
  const unconfirmed = new WeakMap();
  const normalize = text => text.replace(/\r\n?/g, '\n');
  let composing = null;
  const startComposition = e => { composing = e.target; };
  const endComposition = () => { composing = null; };
  const inComposition = editor => composing && (composing === editor || editor?.contains?.(composing));

  function interceptSubmit(event, composer, editor, button) {
    syncConversation();
    const prior = unconfirmed.get(editor);
    const retained = prior && normalize(editorText(editor)).includes(normalize(prior.block));
    if (!cqState.items.length && !retained) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (submitting || !editor || event.isComposing || inComposition(editor) || !cqState.items.length) return;
    const snapshot = cqState.items.map(item => ({ ...item }));
    const block = formatPrompt(snapshot, false).trimEnd();
    if (retained && (prior.id !== currentId || prior.block !== block)) return;
    const before = editorText(editor);
    const textarea = editor.tagName === 'TEXTAREA';
    const payload = (textarea ? before : '') + (before.trim() ? '\n\n' : '') + block;
    const deadline = Date.now() + 500;
    const id = currentId;
    const sameDraft = () => mounted && !syncConversation() && currentId === id &&
      snapshot.length === cqState.items.length && snapshot.every(({ id, quote, note }, i) => {
        const item = cqState.items[i];
        return id === item.id && quote === item.quote && note === item.note;
      });
    const origin = hub.getConvId();
    const sameEditor = () => mounted && hub.getConvId() === origin && composer.isConnected && editor.isConnected &&
      editor.closest(composerSelector) === composer && composer.querySelector(editorSelector) === editor;
    const valid = () => !inComposition(editor) && sameDraft() && Date.now() <= deadline && sameEditor();
    const expected = retained ? normalize(before) : normalize(before + (before.trim() ? '\n\n' : '') + block);
    submitting = true;

    function confirm() {
      if (!valid()) { submitting = false; return; }
      const actual = editorText(editor);
      if (!retained && actual === before && Date.now() + 55 <= deadline) {
        later(confirm, 55);
        return;
      }
      let awaitingHost = false;
      try {
        if (normalize(actual) !== expected) return;
        const send = button || findSendButton(composer);
        if (send && (!send.isConnected || send.disabled || !composer.contains(send))) return;
        const priorBubbles = [...document.querySelectorAll(bubbleSelector)];
        const acceptedTail = () => {
          const bubbles = document.querySelectorAll(bubbleSelector);
          const tail = bubbles[bubbles.length - 1];
          return bubbles.length > priorBubbles.length && !priorBubbles.includes(tail) &&
            normalize(tail.textContent || '').includes(normalize(block));
        };
        if (!valid() || conversation() !== id) return;
        cqState.replaying = true;
        if (send) send.click();
        else {
          editor.focus();
          if (!valid()) return;
          editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
        }
        const until = Date.now() + 500;
        function checkAcceptance() {
          if (sameEditor() && currentId === id && conversation() === id && !inComposition(editor) && Date.now() <= until) {
            if (!editorText(editor) || acceptedTail()) {
              unconfirmed.delete(editor);
              clearAnnotations(snapshot);
            } else {
              later(checkAcceptance, 50);
              return;
            }
          }
          submitting = false;
        }
        later(checkAcceptance, 0);
        awaitingHost = true;
      } finally {
        cqState.replaying = false;
        if (!awaitingHost) submitting = false;
      }
    }

    function paste() {
      if (!valid() || editorText(editor) !== before) { submitting = false; return; }
      unconfirmed.set(editor, { id, block });
      if (!injectEditorText(editor, payload) || !valid()) {
        submitting = false;
        return;
      }
      later(confirm, 55);
    }
    if (retained) later(confirm, 55);
    else if (textarea) paste();
    else {
      moveCaretToEditorEnd(editor);
      if (valid()) later(paste, 18);
      else submitting = false;
    }
  }

  function isQuotableNode(node) {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest) return false;
    if (el.closest(EXCLUDED_SEL_ROOT)) return false;
    return Boolean(el.closest('[data-quotable], [data-testid="planner-response-text"], .markdown-body, .prose, [class*="markdown"], main'));
  }

  function handleSelectionRelease() {
    if (!mounted) return;
    const sv = document.getElementById('agy-orbital-settings-view');
    if (sv && sv.getAttribute('data-open') === '1' && sv.getAttribute('data-hidden') !== '1') {
      hideSelPop();
      return;
    }
    const notePop = document.getElementById('hu-cq-note-pop');
    if (notePop && notePop.classList.contains('open')) return;
    const sel = window.getSelection ? window.getSelection() : null;
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) { hideSelPop(); return; }
    const text = sel.toString().trim();
    if (text.length < 2) { hideSelPop(); return; }
    if (!isQuotableNode(sel.anchorNode) || !isQuotableNode(sel.focusNode)) { hideSelPop(); return; }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) { hideSelPop(); return; }
    const { selPop } = ensureElements();
    cqState.pendingQuote = text;
    cqState.pendingAnchorRect = { left: rect.left, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
    selPop.classList.add('open');
    placeQuote(selPop, rect, 'top', 186, 10);
  }

  function parseSentQuoteText(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const text = raw.replace(/\r\n?/g, '\n');
    const startIdx = text.indexOf('[引用注释]');
    if (startIdx === -1) return null;
    const before = text.slice(0, startIdx).trim();
    const afterMarker = text.slice(startIdx + '[引用注释]'.length);
    const suppIdx = afterMarker.indexOf('[补充说明]');
    const bodyPart = (suppIdx !== -1 ? afterMarker.slice(0, suppIdx) : afterMarker).trim();
    const afterPart = suppIdx !== -1 ? afterMarker.slice(suppIdx + '[补充说明]'.length).trim() : '';

    // Parse numbered entries safely even when quote text itself contains quotation marks or multiple lines
    const items = [];
    const entryStarts = [];
    const startRx = /(?:^|\n)\s*(\d+)\.\s*引用：[“"]/g;
    let sm;
    while ((sm = startRx.exec(bodyPart)) !== null) {
      entryStarts.push({ blockStart: sm.index, quoteStart: sm.index + sm[0].length });
    }
    for (let i = 0; i < entryStarts.length; i += 1) {
      const segEnd = i + 1 < entryStarts.length ? entryStarts[i + 1].blockStart : bodyPart.length;
      const seg = bodyPart.slice(entryStarts[i].quoteStart, segEnd);
      const noteMatch = seg.match(/^([\s\S]*)[”"]\s*(?:\n[ \t]*|[ \t]+)批注：([\s\S]*)$/);
      let q = '';
      let n = '';
      if (noteMatch) {
        q = (noteMatch[1] || '').trim();
        n = (noteMatch[2] || '').trim();
      } else {
        const endQuoteIdx = Math.max(seg.lastIndexOf('”'), seg.lastIndexOf('"'));
        q = (endQuoteIdx >= 0 ? seg.slice(0, endQuoteIdx) : seg).trim();
      }
      if (q) items.push({ quote: q, note: n });
    }
    if (!items.length) return null;

    let cleanedAfter = afterPart;
    if (cleanedAfter.startsWith('[引用注释]')) {
      const lastSupp = cleanedAfter.lastIndexOf('[补充说明]');
      cleanedAfter = lastSupp !== -1 ? cleanedAfter.slice(lastSupp + '[补充说明]'.length).trim() : '';
    }
    const mainText = [before, cleanedAfter].filter(Boolean).join('\n').trim();
    return { items, mainText };
  }

  function toggleSentPop(pillEl, items) {
    let pop = document.getElementById('hu-cq-sent-pop');
    if (!pop) {
      pop = document.createElement('div');
      lifetime?.own(pop);
      pop.id = 'hu-cq-sent-pop';
      pop.className = 'notranslate';
      pop.innerHTML = '<div class="hu-cq-list"></div>';
      document.body.appendChild(pop);
    }
    if (activeSentPopPill === pillEl && pop.classList.contains('open')) { closeSentPop(); return; }
    activeSentPopPill = pillEl;
    const list = pop.querySelector('.hu-cq-list');
    if (list) {
      list.innerHTML = items.map((item, idx) =>
        '<div class="hu-cq-item">' +
          `<div class="hu-cq-idx">${idx + 1}。</div>` +
          '<div class="hu-cq-body">' +
            '<div class="hu-cq-lbl">所选文本:</div>' +
            `<div class="hu-cq-quote">${hub.escHtml(item.quote)}</div>` +
            (item.note ? `<div class="hu-cq-comment">批注：${hub.escHtml(item.note)}</div>` : '') +
          '</div>' +
        '</div>',
      ).join('');
    }
    pop.classList.add('open');
    placeQuote(pop, pillEl.getBoundingClientRect(), 'top-end', 440);
  }

  const bubbleSelector = '[data-testid="user-message-bubble"]';
  const pendingBubbles = new Set();
  let bubbleObserver;

  function collectBubbles(root) {
    if (root.matches?.(bubbleSelector)) pendingBubbles.add(root);
    else for (const bubble of root.querySelectorAll(bubbleSelector)) pendingBubbles.add(bubble);
  }

  function enhanceSentBubbles() {
    if (!mounted) return;
    const bubbles = Array.from(pendingBubbles);
    pendingBubbles.clear();
    for (let i = 0; i < bubbles.length; i += 1) {
      const bubble = bubbles[i];
      if (!bubble.isConnected || bubble.getAttribute('data-hu-cq-sent') === '1' || bubble.getAttribute('data-agy-cq-sent') === '1') continue;
      const tc = bubble.textContent || '';
      if (!tc.includes('[引用注释]')) continue;
      const parsed = parseSentQuoteText((bubble.innerText || tc).trim());
      if (!parsed) continue;

      bubble.setAttribute('data-hu-cq-sent', '1');
      Array.from(bubble.children).forEach((ch) => {
        if (ch.classList && (ch.classList.contains('hu-cq-sent-main') || ch.classList.contains('hu-cq-sent-row'))) return;
        if ((ch.innerText || ch.textContent || '').includes('[引用注释]')) ch.classList.add('hu-cq-raw-hidden');
      });

      const frame = bubble.closest('.agy-user-bubble-frame') || bubble;
      const hostParent = frame.parentElement;
      const row = document.createElement('div');
      lifetime?.own(row);
      row.className = 'hu-cq-sent-row notranslate';
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'hu-cq-sent-pill';
      pill.title = '点击查看已发送的引用与批注';
      pill.innerHTML = `<span class="hu-cq-pill-ico">${ICO_BUBBLE}</span><span>${parsed.items.length} 条注释</span>`;
      pill.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); toggleSentPop(pill, parsed.items); });
      row.appendChild(pill);

      if (hostParent) { hostParent.classList.add('hu-cq-sent-host'); hostParent.insertBefore(row, frame); }
      else bubble.insertBefore(row, bubble.firstChild);

      if (parsed.mainText) {
        const mainDiv = document.createElement('div');
        lifetime?.own(mainDiv);
        mainDiv.className = 'hu-cq-sent-main';
        mainDiv.textContent = parsed.mainText;
        bubble.appendChild(mainDiv);
      } else {
        frame.classList.add('hu-cq-sent-empty-bubble');
      }
    }
  }

  const onMouseUp = (e) => {
    if (!mounted) return;
    if (e.target && e.target.closest && e.target.closest('#hu-cq-sel-pop, #hu-cq-note-pop, #hu-cq-card, #hu-cq-bar')) return;
    syncConversation();
    later(handleSelectionRelease, 16);
  };
  const onMouseDown = (e) => {
    const t = e.target;
    if (t && t.closest) {
      if (!t.closest('#hu-cq-sel-pop')) hideSelPop();
      if (!t.closest('#hu-cq-note-pop, #hu-cq-sel-pop')) {
        const np = document.getElementById('hu-cq-note-pop');
        if (np && np.classList.contains('open')) hideNotePop();
      }
      if (!t.closest('#hu-cq-card, #hu-cq-bar') && cqState.cardOpen) closeCard();
      if (!t.closest('#hu-cq-sent-pop, .hu-cq-sent-pill')) closeSentPop();
    }
  };
  const onKeyDown = (e) => {
    if (!mounted || cqState.replaying) return;
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.isComposing || e.keyCode === 229) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    const editor = t.closest(editorSelector);
    const composer = editor?.closest(composerSelector);
    if (!composer) return;
    interceptSubmit(e, composer, editor);
  };
  const onClick = (e) => {
    if (!mounted || cqState.replaying) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    const btn = t.closest('.surface-composer button, [data-testid="agent-input-box"] button');
    if (!btn || btn.disabled) return;
    const composer = btn.closest(composerSelector);
    if (!composer) return;
    const sendBtn = findSendButton(composer);
    if (!sendBtn || (btn !== sendBtn && !sendBtn.contains(btn))) return;
    interceptSubmit(e, composer, composer.querySelector(editorSelector), sendBtn);
  };
  const onResize = () => { if (cqState.cardOpen) positionCard(); };

  hub.registerModule('codexQuote', {
    key: 'featCodexQuote',
    mount(context) {
      if (mounted) return;
      lifetime = context;
      context?.on?.('settings:changed', () => { if (cqState.cardOpen) renderCard(); });
      mounted = true;
      if (document.documentElement) document.documentElement.setAttribute('data-hu-codex-quote', '1');
      ensureElements();
      syncConversation();
      bubbleObserver = new MutationObserver(records => {
        for (const { target, addedNodes } of records) {
          const parent = target.nodeType === 1 ? target : target.parentElement;
          const bubble = parent?.closest(bubbleSelector);
          if (bubble) pendingBubbles.add(bubble);
          else for (const node of addedNodes) if (node.nodeType === 1) collectBubbles(node);
        }
      });
      bubbleObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
      collectBubbles(document);
      mountBar();
      enhanceSentBubbles();
      document.addEventListener('compositionstart', startComposition, true);
      document.addEventListener('compositionend', endComposition, true);
      document.addEventListener('mouseup', onMouseUp, true);
      document.addEventListener('mousedown', onMouseDown, true);
      document.addEventListener('keydown', onKeyDown, true);
      document.addEventListener('click', onClick, true);
      window.addEventListener('resize', onResize);
    },
    onDomMutation() {
      if (!mounted) return;
      if (syncConversation()) collectBubbles(document);
      mountBar();
      enhanceSentBubbles();
    },
    unmount() {
      mounted = false;
      currentId = undefined;
      cqState.items = [];
      expanded.clear();
      cancelPending();
      bubbleObserver?.disconnect();
      pendingBubbles.clear();
      lifetime = null;
      for (const bubble of document.querySelectorAll(bubbleSelector + '[data-hu-cq-sent="1"]')) {
        bubble.removeAttribute('data-hu-cq-sent');
        for (const raw of bubble.querySelectorAll('.hu-cq-raw-hidden')) raw.classList.remove('hu-cq-raw-hidden');
        const frame = bubble.closest('.agy-user-bubble-frame') || bubble;
        frame.classList.remove('hu-cq-sent-empty-bubble');
        frame.parentElement?.classList.remove('hu-cq-sent-host');
      }
      if (document.documentElement) document.documentElement.removeAttribute('data-hu-codex-quote');
      composing = null;
      document.removeEventListener('compositionstart', startComposition, true);
      document.removeEventListener('compositionend', endComposition, true);
      document.removeEventListener('mouseup', onMouseUp, true);
      document.removeEventListener('mousedown', onMouseDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('resize', onResize);
      closeCard();
      closeSentPop();
      hideSelPop();
      hideNotePop();
      for (const id of ['hu-cq-bar', 'hu-cq-sel-pop', 'hu-cq-note-pop', 'hu-cq-card', 'hu-cq-sent-pop']) {
        const el = document.getElementById(id);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      }
    },
  });
})();
