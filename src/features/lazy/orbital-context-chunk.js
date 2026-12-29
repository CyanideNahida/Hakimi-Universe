function createOrbitalContext({ hub, ctx, onClose }) {
  const side = '[data-side-panel-focus-scope="true"],[data-testid="side-question-panel"]';
  const box = '[data-testid="agent-input-box"]';
  const editor = '[contenteditable="true"]';
  const main = selector => [...document.querySelectorAll(selector)].find(el => !el.closest(side));
  const read = el => String(el.value ?? el.textContent ?? '').replace(/\u200B/g, '').trim();
  const warn = message => hub.toast(message, { tone: 'warn' });
  const clipQuote = text => text.slice(0, 1200);
  let menu;
  const cleanup = [];

  function emptyComposer() {
    const ed = main(box + ' ' + editor + ',' + box + ' textarea');
    if (!ed) {
      warn('未找到主输入框');
      return null;
    }
    if (read(ed) || ed.querySelector('[contenteditable="false"],img')) {
      warn('主输入框有草稿，请先发送或清空');
      return null;
    }
    return ed;
  }

  function insert(ed, text) {
    ed.focus();
    if (ed.setSelectionRange) ed.setSelectionRange(ed.value.length, ed.value.length);
    else if (document.createRange) {
      const range = document.createRange();
      range.selectNodeContents(ed);
      range.collapse(false);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    const before = read(ed);
    try {
      if (document.execCommand?.('insertText', false, text)) return;
    } catch {}
    if (read(ed) !== before) return;
    if ('value' in ed) ed.value += text;
    else ed.appendChild(document.createTextNode(text));
    ed.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
  }

  function findStore() {
    const queue = [], seen = new Set();
    function storeAt(node) {
      const store = node.memoizedProps?.value?.store || node.pendingProps?.value?.store || node.memoizedProps?.store;
      if (typeof store?.dispatch === 'function' && typeof store.getState === 'function') return store;
    }
    for (const root of [document.querySelector('[data-testid="conversation-view"]'),
      document.getElementById('root'), document.body.firstElementChild, document.body]) {
      for (const key of Object.getOwnPropertyNames(root || {})) {
        if (!/^__react(?:Fiber|Container)\$/.test(key)) continue;
        const raw = root[key];
        let node = raw?.current || raw?.stateNode?.current || raw;
        for (let i = 0; node && i < 512; i++, node = node.return) {
          const store = storeAt(node);
          if (store) return store;
          queue.push(node);
        }
      }
    }
    for (let i = 0; i < queue.length && i < 4000; i++) {
      const node = queue[i];
      if (seen.has(node)) continue;
      seen.add(node);
      const store = storeAt(node);
      if (store) return store;
      if (node.child) queue.push(node.child);
      if (node.sibling) queue.push(node.sibling);
    }
  }

  function triggerBtw(selectedText) {
    const current = hub.getConvId();
    const cascadeId = current || document.querySelector('[data-testid="conversation-row-sidebar"][data-selected="true"]')
      ?.getAttribute('data-cascade-id');
    if (cascadeId) {
      try {
        const store = findStore();
        if (store) {
          const panelScope = { kind: 'cascadeId', cascadeId };
          const payload = { panelScope, content: { type: 'sideQuestionView', sideQuestionView: {} }, tabId: 'side_question__draft' };
          store.dispatch({ type: 'sidePanelV2/setContent', payload });
          store.dispatch({ type: 'sidePanel/setContent', payload });
          store.dispatch({ type: 'sidePanel/setSidePanelOpen', payload: { panelScope, isOpen: true } });
          if (selectedText) store.dispatch({ type: 'sideQuestion/enqueueDraftSideQuestionQuote',
            payload: { parentCascadeId: cascadeId, text: selectedText } });
          function focus(retries) {
            if (ctx.signal.aborted || current !== hub.getConvId()) return;
            const input = document.querySelector(side.split(',').map(s => s + ' ' + editor).join(','));
            if (input) input.focus();
            else if (retries) ctx.timeout(() => focus(retries - 1), 80);
          }
          ctx.timeout(() => focus(2), 40);
          return;
        }
      } catch { /* Host builds without compatible actions can use the native selection control. */ }
    }
    const button = selectedText && document.querySelector('[data-testid="selection-btw-button"]');
    if (button && !button.disabled && button.getAttribute('aria-disabled') !== 'true') return button.click();
    const ed = emptyComposer();
    if (ed) insert(ed, '/btw ' + clipQuote(selectedText));
  }

  function optionFor(cmd) {
    const selector = '[id^="typeahead-item-"][role="option"],[role="listbox"] [role="option"],[data-testid="slash-command-menu"] [role="option"]';
    return [...document.querySelectorAll(selector)].find(el => {
      if (el.closest(side + ',[data-testid="menu-category-row"],[aria-disabled="true"]') || el.disabled) return false;
      const label = el.querySelector?.('[data-testid="menu-option-label"]')?.textContent;
      return [label, el.textContent, el.firstElementChild?.textContent, el.getAttribute('aria-label')]
        .some(text => [cmd, '/' + cmd].includes(text?.trim()?.toLowerCase()));
    });
  }

  function triggerSlashCommand(cmd, selectedText) {
    // The mount context survives fresh menu instances during the polling window.
    if (ctx.slashBusy || ctx.signal.aborted) return;
    const ed = emptyComposer();
    if (!ed) return;
    const conv = hub.getConvId();
    const valid = () => !ctx.signal.aborted && ed.isConnected && hub.getConvId() === conv;
    const norm = '/' + cmd;
    ctx.slashBusy = true;
    let cancelled = false;
    const off = ctx.on('route:changed', () => { cancelled = true; });
    const finish = () => {
      off();
      ctx.slashBusy = false;
    };
    function poll(attempt) {
      if (cancelled || !valid() || read(ed) !== norm) return finish();
      const option = optionFor(cmd);
      if (!option && attempt < 10) return ctx.timeout(() => poll(attempt + 1), 40);
      try {
        option?.click();
        if (cancelled || !valid()) return;
        if (selectedText && cmd !== 'compact') insert(ed, '\n' + clipQuote(selectedText));
        if (cancelled || !valid()) return;
        const send = [...document.querySelectorAll('[data-testid="input-send-button"],[data-testid="send-button"],' + box + ' button[type="submit"]')]
          .find(el => !el.closest(side) && !el.disabled && el.getAttribute('aria-disabled') !== 'true');
        if (send) send.click();
        else ed.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', code: 'Enter' }));
      } finally { finish(); }
    }
    try {
      insert(ed, norm);
      ctx.timeout(() => poll(1), 40);
    } catch (error) {
      finish();
      throw error;
    }
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      if (ctx.signal.aborted) return;
      const tmp = document.createElement('textarea');
      tmp.value = text;
      tmp.readOnly = true;
      tmp.style.cssText = 'position:fixed;left:-9999px;opacity:0';
      const previous = document.activeElement;
      document.body.appendChild(tmp);
      try {
        tmp.select();
        if (!document.execCommand('copy')) return warn('复制失败');
      } catch { return warn('复制失败'); }
      finally { tmp.remove(); previous?.focus?.(); }
    }
    if (!ctx.signal.aborted) hub.toast('已复制选区', { tone: 'ok' });
  }

  const icons = {
    copy: 'M6 6h8v9H6zM3 11V2h8',
    btw: 'M2 2h12v9H8l-4 3v-3H2zM5 6h6',
    quote: 'M2 4h5v5l-3 4m-2-9v5h5m2-5h5v5l-3 4M9 4v5h5',
    plan: 'M2 4l1 1 2-3M7 4h7M2 10l1 1 2-3m2 2h7',
    compact: 'M2 2l5 5m-5 0h5V2m7 12L9 9m0 5V9h5',
    learn: 'M8 4Q5 2 1 3v10q4-1 7 1 3-2 7-1V3q-4-1-7 1v10',
    'grill-me': 'M5 5a3 3 0 1 1 4 3q-1 0-1 2m0 3v1',
  };

  function close() {
    if (!menu) return;
    for (const off of cleanup.splice(0)) off();
    menu.remove();
    menu = null;
    onClose();
  }

  function openAt(x, y, { selectedText: sel = '' } = {}) {
    if (ctx.signal.aborted) return;
    menu = document.createElement('div');
    ctx.own(menu);
    menu.id = 'hu-orbital-ctx-menu';
    menu.className = 'notranslate';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('tabindex', '-1');
    const items = [];
    let index = -1;
    function highlight(i) {
      index = (i + items.length) % items.length;
      items.forEach((item, j) => item.classList.toggle('is-active', j === index));
      items[index].scrollIntoView?.({ block: 'nearest' });
    }
    function row(key, title, hint = '/' + key) {
      const button = menu.appendChild(document.createElement('button'));
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      button.setAttribute('data-ctx-action', key);
      if (key === 'btw') button.className = 'is-primary';
      button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="' + icons[key] + '"/></svg>';
      button.appendChild(document.createElement('span')).textContent = title;
      if (hint) button.appendChild(document.createElement('kbd')).textContent = hint;
      const position = items.push(button) - 1;
      button.addEventListener('mouseenter', () => highlight(position));
      button.addEventListener('click', ctx.guard(() => {
        if (!menu) return;
        close();
        if (key === 'copy') return copy(sel);
        if (key === 'quote') return hub.emit('codexQuote:openNote', {
          quote: sel, rect: { left: x, top: y, width: 0, height: 0, bottom: y },
        });
        if (key === 'btw') return triggerBtw(sel);
        triggerSlashCommand(key, sel);
      }));
    }
    if (sel) {
      const preview = menu.appendChild(document.createElement('div'));
      preview.setAttribute('data-ctx-quote', '1');
      const line = sel.trim().replace(/\s+/g, ' ');
      preview.textContent = line.length > 44 ? line.slice(0, 44) + '…' : line;
      row('copy', '复制选区', '');
      row('btw', '侧边追问');
      if (hub.isFeatureEnabled('featCodexQuote')) row('quote', '加入划词批注', '批注');
      row('plan', '基于选区规划');
    } else row('btw', '打开侧边会话');
    menu.appendChild(document.createElement('div')).setAttribute('role', 'separator');
    row('compact', '压缩上下文');
    row('learn', '沉淀经验规则');
    row('grill-me', '对齐访谈');
    const foot = menu.appendChild(document.createElement('div'));
    foot.className = 'hu-ctx-foot';
    foot.textContent = 'Shift+右键 或 再次右键：原生菜单';
    document.body.appendChild(menu);
    const { width, height } = menu.getBoundingClientRect();
    const right = window.innerWidth - width - 8, bottom = window.innerHeight - height - 8;
    menu.style.left = Math.max(8, Math.min(right, x > right ? x - width : x)) + 'px';
    menu.style.top = Math.max(8, Math.min(bottom, y > bottom ? y - height : y)) + 'px';
    menu.style.transformOrigin = (x > right ? 'right' : 'left') + (y > bottom ? ' bottom' : ' top');

    function keyboard(e) {
      const last = items.length - 1;
      const keys = { ArrowDown: index + 1, ArrowUp: index < 0 ? last : index - 1, Home: 0, End: last };
      if (Object.hasOwn(keys, e.key)) highlight(keys[e.key]);
      else if (e.key === 'Escape') close();
      else if (['Enter', ' ', 'Space'].includes(e.key)) items[Math.max(0, index)].click();
      else return;
      e.preventDefault();
      e.stopPropagation();
    }
    function outside(e) {
      if (e.button !== 2 && (e.target === window || !menu.contains(e.target))) close();
    }
    menu.addEventListener('mousedown', e => e.preventDefault());
    cleanup.push(ctx.listen(document, 'mousedown', outside, true), ctx.listen(document, 'pointerdown', outside, true),
      ctx.listen(window, 'scroll', outside, true), ctx.listen(window, 'blur', close), ctx.listen(window, 'resize', close),
      ctx.listen(window, 'keydown', keyboard, true), ctx.on('route:changed', close));
  }
  return { openAt, close, destroy: close, isOpen: () => !!menu };
}
