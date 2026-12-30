// The deck reads context on explicit invocation. Only a confirmed snippet is saved.
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;
  const storeKey = 'hu-prompt-snippets:v1';
  const maxSnippets = 80, maxText = 16000;
  const selectors = hub.host.selectors;
  const editors = 'textarea, [contenteditable="true"], [contenteditable="plaintext-only"]';

  function snapshot() {
    const focus = document.activeElement;
    const selection = window.getSelection?.();
    const field = focus?.matches?.('textarea, input') && typeof focus.selectionStart === 'number';
    const start = field ? focus.selectionStart : null;
    const end = field ? focus.selectionEnd : null;
    const direction = field ? focus.selectionDirection : null;
    const range = !field && selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    const anchor = selection?.anchorNode, offset = selection?.anchorOffset;
    const tip = selection?.focusNode, extent = selection?.focusOffset;
    const text = field ? (focus.type === 'password' ? '' : focus.value.slice(start, end)) : String(selection || '');
    return {
      focus, text, start, end, draft: focus?.tagName === 'TEXTAREA' ? focus.value : null,
      restore() {
        if (focus?.isConnected !== false) focus?.focus?.({ preventScroll: true });
        // A host re-render may have detached the old range while the palette was open.
        try {
          if (field) focus.setSelectionRange(start, end, direction);
          else if (range && anchor?.isConnected !== false && tip?.isConnected !== false) {
            if (selection.setBaseAndExtent && anchor && tip) selection.setBaseAndExtent(anchor, offset, tip, extent);
            else { selection.removeAllRanges(); selection.addRange(range); }
          }
        } catch {}
      },
    };
  }

  function contextFor(previous) {
    const active = previous.focus;
    const anchor = window.getSelection?.()?.anchorNode;
    const origin = anchor?.nodeType === 1 ? anchor : anchor?.parentElement;
    const fileMatch = '[data-file-path], [data-active-file], a[href^="file:"]';
    const file = origin?.closest?.(fileMatch) || active?.closest?.(fileMatch) ||
      document.querySelector('[data-active-file], [data-testid="active-file"], [data-testid="file-tab"][aria-selected="true"], ' +
        '[data-file-path][data-active="true"], [data-file-path][aria-current="true"]');
    const projectMatch = '[data-cwd], [data-workspace-path], [data-project-path]';
    const project = active?.closest?.(projectMatch) || origin?.closest?.(projectMatch) ||
      document.querySelector('[data-cwd], [data-workspace-path][data-active="true"], [data-project-path][aria-current="true"]') ||
      document.querySelector('[data-workspace-path], [data-project-path][data-active="true"]');
    function read(node, names) {
      for (const name of names) {
        let value = node?.getAttribute(name)?.trim();
        if (!value || value === 'true' || value === 'false' || value.length > 4096) continue;
        if (/^file:/i.test(value)) {
          try { value = decodeURIComponent(new URL(value).pathname).replace(/^\/([a-z]:\/)/i, '$1'); }
          catch { continue; }
        }
        if (!/[\x00-\x1f]/.test(value)) return value;
      }
      return '';
    }
    return {
      selection: previous.text,
      file: read(file, ['data-file-path', 'data-active-file', 'data-path', 'href', 'title']) ||
        (file?.matches('[data-testid="file-tab"], [data-testid="active-file"]') ? file.textContent.trim().slice(0, 256) : ''),
      cwd: read(project, ['data-cwd', 'data-workspace-path', 'data-project-path']),
    };
  }

  const token = /\{\{(selection|file|cwd|date|time|clipboard|cursor)\}\}/;
  function expand(template, context, clipboard) {
    if (!token.test(template)) return { text: template };
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const values = { ...context, clipboard,
      date: [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-'),
      time: pad(now.getHours()) + ':' + pad(now.getMinutes()),
    };
    let text = '', cursor, last = 0;
    for (const match of template.matchAll(new RegExp(token, 'g'))) {
      text += template.slice(last, match.index);
      if (match[1] === 'cursor') cursor ??= text.length;
      else text += values[match[1]];
      last = match.index + match[0].length;
    }
    return { text: text + template.slice(last), cursor };
  }

  function insert(editor, text, previous, cursor, signal) {
    if (!editor || !text || editor.disabled || editor.readOnly || !editor.isConnected) return false;
    editor.focus({ preventScroll: true });
    if (editor.tagName === 'TEXTAREA') {
      const value = editor.value;
      if (previous.focus === editor && previous.draft !== value) return false;
      const start = previous.focus === editor ? previous.start : value.length;
      const end = previous.focus === editor ? previous.end : value.length;
      const next = value.slice(0, start) + text + value.slice(end);
      const setter = window.HTMLTextAreaElement &&
        Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
      if (setter) setter.call(editor, next);
      else editor.value = next;
      const caret = start + text.slice(0, cursor).replace(/\r\n?/g, '\n').length;
      editor.setSelectionRange(caret, caret);
      editor.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
    const sel = window.getSelection?.();
    if (!sel) return false;
    if (previous.focus !== editor || !editor.contains(sel.anchorNode) || !editor.contains(sel.focusNode)) {
      const end = document.createRange();
      end.selectNodeContents(editor);
      end.collapse(false);
      sel.removeAllRanges();
      sel.addRange(end);
    }
    const before = editor.textContent;
    function accepted() {
      // Only reposition a host-managed caret when the inserted text is identifiable.
      const node = sel.anchorNode, end = sel.anchorOffset;
      if (cursor != null && node?.nodeType === 3 && editor.contains(node) &&
          end >= text.length && node.data.slice(end - text.length, end) === text) {
        sel.collapse?.(node, end - text.length + cursor);
      }
      return true;
    }
    // Let rich text editors (including Lexical) apply their own plain-text paste transaction.
    if (typeof DataTransfer === 'function' && typeof ClipboardEvent === 'function') {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      const paste = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data });
      let input = false;
      const observe = () => { input = true; };
      const cleanup = () => editor.removeEventListener('input', observe);
      editor.addEventListener('input', observe);
      let canceled;
      try { canceled = editor.dispatchEvent(paste) === false || paste.defaultPrevented; }
      catch (error) { cleanup(); throw error; }
      const changed = () => input || editor.textContent !== before ||
        canceled && editor.dataset?.huAcceptsCanceledPaste === '1';
      if (!canceled || changed() || signal?.aborted) {
        cleanup();
        if (signal?.aborted) return false;
        if (changed()) return accepted();
      } else {
        // A canceled paste belongs to the host. Never insert a second copy.
        return new Promise(resolve => {
          const finish = () => {
            cleanup();
            signal?.removeEventListener('abort', finish);
            window.clearTimeout(timer);
            resolve(!signal?.aborted && editor.isConnected && changed() && accepted());
          };
          const timer = window.setTimeout(finish, 80);
          signal?.addEventListener('abort', finish, { once: true });
        });
      }
    }
    if (document.execCommand?.('insertText', false, text)) return accepted();
    if (!sel.rangeCount || !editor.contains(sel.anchorNode) || !editor.contains(sel.focusNode)) return false;
    const range = sel.getRangeAt(0);
    range.deleteContents();
    const content = document.createTextNode(text);
    range.insertNode(content);
    if (cursor != null && range.setStart) range.setStart(content, cursor);
    else range.setStartAfter(content);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  function blocked() {
    const candidates = document.querySelectorAll(selectors.blockedDialog +
      ', dialog[open], [aria-modal="true"], [role="dialog"], [data-testid="modal-backdrop"], ' +
      '[data-testid="approval-card"], [data-testid="permission-dialog"], .settings-modal-container');
    for (const node of candidates) {
      if (node.id === 'hu-command-deck' || node.closest('[hidden], [inert], [aria-hidden="true"], [data-hidden="1"], [data-open="0"]')) continue;
      const style = window.getComputedStyle(node);
      if (style.display !== 'none' && style.visibility !== 'hidden' &&
          (node.getClientRects?.().length ?? 1) > 0) return true;
    }
    return false;
  }

  const newId = () => window.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);

  async function withSnippetLock(fn) {
    return navigator.locks?.request ? navigator.locks.request(storeKey, fn) : fn();
  }

  function readSnippets(locked = false) {
    const entries = JSON.parse(window.localStorage.getItem(storeKey) || '[]');
    if (!Array.isArray(entries)) throw new Error('Invalid snippet store');
    // Assign legacy entries an identity once, before another window can reorder them.
    const ids = new Set();
    let migrated = false;
    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') continue;
      if (typeof entry.id !== 'string' || !entry.id || ids.has(entry.id)) {
        entry.id = newId();
        migrated = true;
      }
      ids.add(entry.id);
    }
    if (migrated) {
      if (!locked && navigator.locks?.request) return null;
      window.localStorage.setItem(storeKey, JSON.stringify(entries));
    }
    return entries.filter(s => typeof s?.title === 'string' && s.title.length <= 64 &&
      typeof s.text === 'string' && s.text.length <= maxText && s.text.trim()).slice(0, maxSnippets);
  }

  function mount(ctx) {
    const { create } = ctx;
    let dialog, search, results, status, title, body, previous, values, confirmDelete;
    let snippets = [], actions = [], visible = [], active = 0, composing = false, storageOk;
    let archiveItems = null, archiveState = 'idle', archiveController = null;
    let detachDrag, restoringId, restoreController;
    const archiveTrigger = /^(?:已?归档(?:对话|会话)?|恢复|arch(?:i(?:v(?:ed?)?)?)?\b|unarchive\b|gd\b)\s*/i;
    const canDrag = () => tactileEnabled(hub.getSettings(), document) && !hub.chatBusy?.();
    function locked(fn) {
      const owner = dialog, form = body;
      withSnippetLock(() => {
        if (owner === dialog && body === form) fn();
      }).catch(() => {
        if (owner === dialog) hint('未能保存片段，请检查本地存储空间。');
      });
    }
    function refresh(lockedRead = false) {
      try {
        const rows = readSnippets(lockedRead);
        if (!rows) return locked(() => refresh(true));
        snippets = rows;
        storageOk = true;
      } catch { storageOk = false; snippets = []; }
      if (search) { actions = commands(); filter(); }
    }
    function reorder(from, to) {
      const original = snippets;
      locked(() => {
        const latest = readSnippets(true);
        const locate = i => latest.findIndex(item => item.id === original[i].id);
        const a = locate(from), b = locate(to);
        if (a < 0 || b < 0 || Math.sign(a - b) !== Math.sign(from - to)) {
          snippets = latest;
          actions = commands();
          filter();
          return hint('片段顺序已在其他窗口更新，请重新拖拽。');
        }
        const next = reorderArray(latest, a, b);
        window.localStorage.setItem(storeKey, JSON.stringify(next));
        snippets = next;
        actions = commands();
        filter();
        hub.toast('已调整星图片段顺序', { tone: 'ok' });
      });
    }
    const release = [];
    const control = (key, label, name = '') => {
      const btn = create('button', name, label);
      btn.setAttribute('data-deck', key);
      return btn;
    };
    const hint = msg => { status.textContent = msg; };
    const toast = msg => hub.showToast(msg, 2200, ctx);
    const update = patch => window.__AGY_ORBITAL_INTERNAL__?.updateSettings(patch);

    function close() {
      detachDrag?.();
      detachDrag = null;
      archiveController?.abort();
      archiveController = null;
      restoreController?.abort();
      restoreController = restoringId = null;
      archiveItems = null;
      archiveState = 'idle';
      if (!dialog) return;
      for (const off of release.splice(0)) off();
      dialog.close?.();
      dialog.remove();
      previous?.restore();
      dialog = search = results = status = title = body = previous = values = confirmDelete = null;
      snippets = [];
      actions = [];
      visible = [];
      composing = false;
    }

    function save(id, value) {
      if (!storageOk) { hint('无法读取本地片段，暂时不能写入。'); return false; }
      locked(() => {
        const next = readSnippets(true);
        const index = next.findIndex(entry => entry.id === id);
        if (!id) {
          if (next.length >= maxSnippets) return hint('片段已满，请先删除不再使用的片段。');
          next.unshift({ ...value, id: newId() });
        } else if (index >= 0) {
          if (value) next[index] = { ...next[index], ...value, id };
          else next.splice(index, 1);
        }
        window.localStorage.setItem(storeKey, JSON.stringify(next));
        snippets = next;
        hub.toast(id ? '已删除星图片段' : '已保存星图片段', { tone: id ? 'info' : 'ok' });
        palette();
      });
    }

    function edit(text) {
      detachDrag?.();
      detachDrag = null;
      if (text.length > maxText) return hint('选区超过 16,000 个字符，请缩小选区后重试。');
      dialog.textContent = '';
      search = null;
      const head = dialog.appendChild(create('header'));
      head.appendChild(create('strong', '', '新建 Prompt 片段'));
      head.appendChild(control('back', '返回'));
      title = dialog.appendChild(create('input'));
      title.placeholder = '片段名称';
      title.setAttribute('aria-label', '片段名称');
      title.maxLength = 64;
      body = dialog.appendChild(create('textarea'));
      body.setAttribute('aria-label', '片段内容');
      body.placeholder = '请检查 {{file}} 中的代码：\n{{selection}}\n要求：{{cursor}}';
      body.maxLength = maxText;
      body.value = text;
      dialog.appendChild(create('p', '', '{{selection}} 选区 · {{clipboard}} 剪贴板 · {{file}} 文件 · {{cwd}} 目录 · {{date}} 日期 · {{time}} 时间 · {{cursor}} 光标'));
      const foot = dialog.appendChild(create('footer'));
      status = foot.appendChild(create('span', '', '仅保存在本机，可随时删除。'));
      status.setAttribute('role', 'status');
      foot.appendChild(control('save', '保存片段', 'hu-deck-save'));
      title.focus();
    }

    let applying = 0;
    async function applySnippet(snippet) {
      const owner = search, sequence = ++applying;
      const convId = hub.getConvId(), href = window.location?.href;
      const resolveEditor = () => {
        const usable = el => {
          if (!el?.isConnected || !el.matches(editors) || el.disabled || el.readOnly || el.type === 'password' ||
              el.closest('[hidden], [inert], [aria-hidden="true"], [aria-readonly="true"], [data-hu-owner]')) return false;
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && el.checkVisibility?.({ visibilityProperty: true }) !== false;
        };
        if (usable(previous.focus)) return previous.focus;
        const candidates = [...document.querySelectorAll(editors)].filter(el =>
          usable(el) && el.closest(selectors.conversation + ', ' + selectors.composer) &&
          !el.closest('[data-side-panel-focus-scope="true"], [data-testid="side-question-panel"]'));
        if (candidates.length > 1) {
          hint('有多个可用输入框，请先聚焦目标输入框再打开命令面板。');
          return null;
        }
        return candidates[0];
      };
      const editor = resolveEditor();
      if (editor === null) return;
      let clipboard = '';
      if (snippet.text.includes('{{clipboard}}')) {
        if (!editor?.isConnected) return hint('当前页面没有可用的对话输入框。');
        try { clipboard = await navigator.clipboard?.readText?.() || ''; } catch {}
        if (ctx.signal.aborted || sequence !== applying || search !== owner || hub.getConvId() !== convId ||
            window.location?.href !== href || !editor.isConnected || resolveEditor() !== editor) return;
      }
      const { text, cursor } = expand(snippet.text, values, clipboard);
      if (!editor || editor.disabled || editor.readOnly) return hint('当前页面没有可用的对话输入框。');
      if (!text.trim()) return hint('展开后没有内容，请检查选区或文件信息。');
      if (previous.focus === editor && previous.draft != null && previous.draft !== editor.value) {
        return hint('草稿已更改，请重新打开命令面板再插入。');
      }
      const source = previous;
      close();
      try {
        if (await insert(editor, text, source, cursor, ctx.signal)) return;
      } catch {}
      if (!ctx.signal.aborted) toast('未能插入片段，请检查输入框。');
    }

    function commands() {
      const s = hub.getSettings();
      const api = window.__AGY_ORBITAL__;
      const list = [];
      const add = (key, label, detail, run, snippet) => list.push({ key, label, detail, run, snippet });
      const done = fn => () => { close(); return fn(); };
      if (values.selection.trim()) {
        add('save-selection', '将选区保存为 Prompt 片段', '本机', () => edit(values.selection));
        add('copy-selection', '复制选区', '剪贴板', () => {
          const text = values.selection;
          close();
          return (async () => {
            try { await navigator.clipboard.writeText(text); }
            catch { if (!ctx.signal.aborted) toast('复制失败，请检查剪贴板权限。'); }
          })();
        });
      }
      for (const [i, snippet] of snippets.entries()) {
        add('insert-' + i, snippet.title, '插入片段', () => applySnippet(snippet), snippet);
      }
      const openLazy = (fn, disabledMsg, failedMsg) => done(() => {
        if (disabledMsg && hub.getSettings().enabled === false) {
          toast(disabledMsg);
          return false;
        }
        return (async () => {
          try {
            const ok = await Promise.resolve(fn?.());
            if (!ok && !ctx.signal.aborted) {
              toast(disabledMsg && hub.getSettings().enabled === false ? disabledMsg : failedMsg);
            }
            return Boolean(ok);
          } catch {
            if (!ctx.signal.aborted) toast(failedMsg);
            return false;
          }
        })();
      });
      add('new', '新建 Prompt 片段', '本机', () => edit(''));
      add('settings', '打开设置', 'Hakimi Universe', openLazy(() => api?.openSettings?.(), '', '未能加载设置面板，请稍后重试。'));
      add('chronicle', '打开航行日志', 'Chronicle', done(() => {
        if (s.featChronicle === false) toast('请先在「功能」中开启航行日志。');
        else hub.emit('chronicle:open');
      }));
      add('diagnostics', '打开诊断面板', 'Diagnostics', openLazy(
        () => api?.openDiagnostics?.(),
        '请先开启 Hakimi Orbit 皮肤。',
        '未能加载诊断面板，请稍后重试。',
      ));
      const palettes = AGY_ORBITAL_COPY.settings.palettes;
      for (const key of ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon']) {
        const label = key === 'pixel' ? '[Px] · 电子墨水' : palettes[key].name;
        const patch = key === 'pixel' ? { element: 'pixel', pixelPolarity: 'ink' } : { element: key };
        add('palette-' + key, label, '切换色板', done(() => update(patch)));
      }
      add('palette-pixel-blueprint', '[Px] · 工程蓝图', '切换色板', done(() => update({ element: 'pixel', pixelPolarity: 'blueprint' })));
      add('archived-browse', '查看与恢复已归档会话', '归档 /api/archived', () => {
        if (search) { search.value = '归档 '; filter(); search.focus(); }
      });
      add('toggle-skin', s.enabled === false ? '启用 Hakimi Orbit 皮肤' : '切换皮肤至待机模式', '皮肤状态', done(() => api?.setEnabled?.(s.enabled === false)));
      for (const [heroStageMode, label] of [['persona', '立绘'], ['terminal', '终端影院'], ['auto', '双生巡航']]) {
        add('stage-' + heroStageMode, '首页舞台 · ' + label, 'stage ' + heroStageMode, done(() => update({ heroStageMode })));
      }
      for (const [id, label] of [['compact', '紧凑'], ['standard', '标准'], ['spacious', '宽松']]) {
        add('density-' + id, '布局密度 · ' + label, id, done(() => update({ layoutDensity: id })));
      }
      for (const [id, label] of [['minimal', '清淡极客'], ['familiar', '熟悉默认'], ['intimate', '黑糖私藏']]) {
        add('tone-' + id, '语气温度 · ' + label, id, done(() => update({ toneTemp: id })));
      }
      for (const [key, label] of [
        ['dayNightEnabled', '昼夜双谱'],
        ['featOrbitalWorkbench', '星轨航道工作台'],
        ['featOrbitalFeel', '星轨流式质感'],
        ['featOrbitalPulse', '星轨脉冲灯带'],
        ['featCodexQuote', '划词多条批注'],
        ['featStatsBar', '输入栏统计条'],
        ['featFileCtx', '文件右键增强'],
        ['featCommandDeck', '星图指令舱'],
      ]) {
        add('toggle-' + key, (s[key] ? '关闭' : '开启') + label, '快捷开关', done(() => update({ [key]: !s[key] })));
      }
      return list;
    }

    async function archiveRequest(signal, id) {
      const base = hub.getApiBase?.();
      const tok = hub.getApiToken?.();
      if (typeof base !== 'string' || !/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !tok) throw Error('no_bridge');
      const headers = { Authorization: 'Bearer ' + tok };
      if (id) headers['Content-Type'] = 'application/json';
      const res = await fetch(base + '/api/archived' + (id ? '/unarchive' : ''), {
        method: id ? 'POST' : 'GET', signal, headers, redirect: 'error',
        body: id ? JSON.stringify({ id }) : undefined,
      });
      const data = await res.json();
      if (res.ok === false || !data?.ok) throw Error('bad_archive');
      return data;
    }

    function navigateConv({ id, projectId }) {
      const p = '/c/' + encodeURIComponent(id) + (projectId ? '?project=' + encodeURIComponent(projectId) : '');
      const cur = () => window.location.pathname + window.location.search;
      const before = cur();
      if (before === p) return;
      try {
        window.history.pushState({}, '', p);
        window.dispatchEvent(typeof PopStateEvent === 'function' ? new PopStateEvent('popstate') : new Event('popstate'));
        ctx.timeout(() => { if (cur() === before) window.location.assign?.(p); }, 120);
      } catch { window.location.assign?.(p); }
    }

    function loadArchived() {
      if (archiveState === 'loading' || archiveState === 'ready') return;
      archiveState = 'loading';
      archiveController?.abort();
      archiveController = new AbortController();
      const owner = dialog;
      archiveRequest(archiveController.signal).then(data => {
        if (ctx.signal.aborted || owner !== dialog) return;
        archiveItems = Array.isArray(data.items) ? data.items : [];
        archiveState = 'ready';
        if (search) filter();
      }, () => {
        if (ctx.signal.aborted || owner !== dialog) return;
        archiveState = 'error';
        if (search) filter();
      });
    }

    function restoreArchived(item) {
      if (restoringId || !dialog) return;
      const owner = dialog, originHref = window.location?.href, originConvId = hub.getConvId();
      restoringId = item.id;
      const ctrl = restoreController = new AbortController();
      hint('正在恢复归档对话…');
      archiveRequest(ctrl.signal, item.id).then(() => {
        if (ctx.signal.aborted || ctrl.signal.aborted) return;
        hub.toast('已恢复归档对话', { tone: 'ok' });
        if (owner !== dialog || window.location?.href !== originHref || hub.getConvId() !== originConvId) {
          if (owner === dialog) hint('已恢复归档对话');
          return;
        }
        close();
        navigateConv(item);
      }, () => {
        if (!ctx.signal.aborted && !ctrl.signal.aborted && owner === dialog) hint('恢复失败，请检查本机服务连接。');
      }).finally(() => {
        if (restoreController === ctrl) restoreController = restoringId = null;
      });
    }

    function select(i, scroll = true) {
      if (!visible.length) { search.removeAttribute('aria-activedescendant'); return; }
      active = (i + visible.length) % visible.length;
      for (let n = 0; n < results.children.length; n++) {
        results.children[n].setAttribute('aria-selected', String(n === active));
      }
      const row = results.children[active];
      search.setAttribute('aria-activedescendant', row.id);
      if (scroll) row.scrollIntoView?.({ block: 'nearest' });
    }

    function filter() {
      detachDrag?.();
      detachDrag = null;
      const rawQuery = search.value.trim();
      const query = rawQuery.toLowerCase();
      const inArchive = archiveTrigger.test(rawQuery);
      const draggable = !query && snippets.length >= 2 && tactileEnabled(hub.getSettings(), document);
      confirmDelete = null;
      if (inArchive) {
        if (archiveState === 'idle') loadArchived();
        const sub = rawQuery.replace(archiveTrigger, '').trim().toLowerCase();
        visible = (archiveItems || [])
          .filter(it => !sub || String(it.title || it.id || '').toLowerCase().includes(sub))
          .map(it => ({
            key: 'archived-' + it.id,
            label: it.title || it.id,
            detail: '恢复并打开',
            run: () => restoreArchived(it),
          }));
      } else {
        visible = actions.filter(({ key, label, detail }) => (label + ' ' + detail + ' ' + key).toLowerCase().includes(query));
      }
      results.textContent = '';
      for (const [i, item] of visible.entries()) {
        const row = results.appendChild(create('div', 'hu-deck-row'));
        row.setAttribute('role', 'option');
        row.id = 'hu-deck-row-' + i;
        if (draggable && item.snippet) {
          row.setAttribute('data-snippet', '1');
          const handle = row.appendChild(create('span', 'hu-drag-handle', '⋮⋮'));
          handle.setAttribute('aria-hidden', 'true');
          handle.title = '拖拽排序';
        }
        const btn = row.appendChild(control(item.key, '', 'hu-deck-action'));
        btn.tabIndex = -1;
        btn.appendChild(create('span', '', item.label));
        if (item.snippet && token.test(item.snippet.text)) btn.appendChild(create('small', 'hu-deck-token', '{{变量}}'));
        btn.appendChild(create('small', '', item.detail));
        if (item.snippet) {
          const del = row.appendChild(control('delete', '删除'));
          del.setAttribute('aria-label', '删除片段 ' + item.label);
          del.setAttribute('data-entry', item.key);
        }
      }
      hint(inArchive
        ? (archiveState === 'loading' ? '正在读取本机已归档会话…'
          : archiveState === 'error' ? '无法读取已归档会话，请检查本机服务连接。'
          : !visible.length ? '没有匹配的已归档会话。' : '↑ ↓ 选择　Enter 恢复并打开　Esc 关闭')
        : (!storageOk ? '本地片段暂时不可用。' : !visible.length ? '没有匹配的指令。' : '↑ ↓ 选择　Enter 执行　Esc 关闭'));
      if (draggable) detachDrag = attachFlipDragReorder(results, {
        itemSelector: '[data-snippet]', handleSelector: '.hu-drag-handle', enabled: canDrag,
        reducedMotion: () => !tactileMotion(window, document), onReorder: reorder,
      });
      select(0, false);
      results.scrollTop = 0;
    }

    function palette() {
      dialog.textContent = '';
      title = body = null;
      const head = dialog.appendChild(create('header'));
      head.appendChild(create('strong', '', '星图指令舱'));
      head.appendChild(control('close', '关闭'));
      search = dialog.appendChild(create('input'));
      search.type = 'text';
      search.value = '';
      search.autocomplete = 'off';
      search.placeholder = '搜索指令、色板、归档会话或 Prompt 片段';
      search.setAttribute('aria-label', '搜索指令与片段');
      search.setAttribute('role', 'combobox');
      search.setAttribute('aria-controls', 'hu-deck-results');
      search.setAttribute('aria-expanded', 'true');
      results = dialog.appendChild(create('div'));
      results.id = 'hu-deck-results';
      results.setAttribute('role', 'listbox');
      status = dialog.appendChild(create('footer'));
      status.setAttribute('role', 'status');
      actions = commands();
      filter();
      search.focus();
    }

    function click(e) {
      const btn = e.target.closest?.('button[data-deck]');
      if (!btn) return;
      e.stopPropagation();
      const key = btn.getAttribute('data-deck');
      if (key === 'close') return close();
      if (key === 'back') return palette();
      if (key === 'save') {
        const name = title.value.trim(), text = body.value;
        if (!name || !text.trim()) return hint('请填写片段名称和内容。');
        if (name.length > 64 || text.length > maxText) return hint('名称最多 64 字，内容最多 16,000 字。');
        save(null, { title: name, text });
        return;
      }
      if (key === 'delete') {
        const entry = visible.find(item => item.key === btn.getAttribute('data-entry'))?.snippet;
        if (!entry) return;
        if (confirmDelete !== btn) {
          if (confirmDelete) confirmDelete.textContent = '删除';
          confirmDelete = btn;
          btn.textContent = '确认删除';
        } else save(entry.id);
        return;
      }
      return visible.find(item => item.key === key)?.run();
    }

    function open() {
      if (!document.body || blocked()) return;
      previous = snapshot();
      values = contextFor(previous);
      storageOk = true;
      dialog = create('dialog', 'notranslate');
      dialog.id = 'hu-command-deck';
      dialog.setAttribute('aria-label', '星图指令舱');
      dialog.setAttribute('spellcheck', 'false');
      document.body.appendChild(dialog);
      release.push(
        ctx.listen(window, 'storage', e => { if (e.key === storeKey || e.key === null) refresh(); }),
        ctx.listen(dialog, 'click', click),
        ctx.listen(dialog, 'input', e => { if (e.target === search) filter(); }),
        ctx.listen(dialog, 'cancel', e => { e.preventDefault(); if (!composing) close(); }),
      );
      refresh();
      dialog.showModal();
      palette();
    }

    function keydown(e) {
      if (e.isComposing || composing || e.keyCode === 229 || e.defaultPrevented) return;
      const key = e.key;
      const letter = String(key || '').toUpperCase();
      const binding = hub.getSettings().commandDeckHotkey || 'Alt+K';
      const hotkey = !e.metaKey && (
        binding === 'Ctrl+Shift+K' ? e.ctrlKey && e.shiftKey && !e.altKey && letter === 'K' :
        (binding === 'Alt+K' || binding === 'Alt+P') && e.altKey && !e.ctrlKey && !e.shiftKey && letter === binding.slice(-1)
      );
      if (hotkey) {
        if (e.repeat || (!dialog && blocked())) return;
        e.preventDefault();
        e.stopImmediatePropagation?.();
        if (dialog) close();
        else open();
        return;
      }
      if (!dialog) return;
      if (key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        if (detachDrag?.cancel()) return;
        close();
      } else if (search && (e.target === search || !e.target) && ['ArrowUp', 'ArrowDown', 'Enter'].includes(key)) {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        if (key === 'Enter') { if (!e.repeat) return visible[active]?.run(); }
        else select(active + (key === 'ArrowUp' ? -1 : 1));
      }
    }

    ctx.on('deck:open', () => { if (!dialog && !blocked()) open(); });
    ctx.on('settings:changed', () => { if (dialog && search) filter(); });
    ctx.onCleanup(close);
    ctx.listen(window, 'compositionstart', () => { composing = true; }, true);
    ctx.listen(window, 'compositionend', () => { composing = false; }, true);
    ctx.listen(window, 'blur', () => { composing = false; });
    ctx.listen(window, 'keydown', keydown, true);
    ctx.on('route:changed', () => { if (dialog) close(); });
  }

  hub.registerModule('commandDeck', { key: 'featCommandDeck', mount });
})();
