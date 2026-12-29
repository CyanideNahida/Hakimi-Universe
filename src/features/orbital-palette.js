(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;

  const categories = ['全部', '色板', '归档', '模块', '控制台'];
  const palettes = [
    ['neon', '[Ne] 10 · 氖霓虹', 'ne 氖紫金'],
    ['helium', '[He] 2 · 氦辉桃', 'he 桃金日冕'],
    ['hydrogen', '[H] 1 · 氢星白', 'h 氢冰白'],
    ['carbon', '[C] 6 · 碳金晶', 'c 碳熔金'],
    ['argon', '[Ar] 18 · 氩弧蓝', 'ar 氩冷蓝'],
    ['pixel', '[Px] · 电子墨水', 'px 黑曜墨纸', 'ink'],
    ['pixel', '[Px] · 工程蓝图', 'px 氰版蓝图', 'blueprint'],
  ];
  const switches = [
    ['featModelPicker', 'Codex 模型选择器', 'mp'],
    ['featCodexQuote', '划词多条批注', 'cq'],
    ['featCommandDeck', '星图指令舱', 'cd'],
    ['featFileCtx', '文件右键增强', 'file context'],
    ['featStatsBar', '输入栏统计条', 'stats bar'],
    ['featChronicle', '宇宙航行日志', 'log'],
    ['featMediaModalFix', '图片预览避让', 'media'],
    ['pixelSky', '像素天幕', 'sky'],
    ['crtEnhanced', 'CRT 电子束滤镜', 'crt'],
    ['liquidGlass', '液态玻璃 Beta', 'glass'],
  ];
  const archivePrefix = /^(?:已?归档(?:对话|会话)?|恢复|arch(?:i(?:v(?:ed?)?)?)?\b|unarchive\b|gd\b)\s*/i;
  const toast = (message, tone = 'ok') => hub.toast(message, { tone });

  function blocked() {
    if (!document.body || document.activeElement?.type === 'password') return true;
    const candidates = document.querySelectorAll(hub.host.selectors.blockedDialog +
      ', dialog[open], [aria-modal="true"], [role="dialog"], [data-testid="modal-backdrop"], ' +
      '[data-testid="approval-card"], [data-testid="permission-dialog"], .settings-modal-container');
    for (const node of candidates) {
      if (node.id === 'hu-orbital-palette' ||
          node.closest('[hidden], [inert], [aria-hidden="true"], [data-hidden="1"], [data-open="0"]')) continue;
      const style = window.getComputedStyle(node);
      if (style.display !== 'none' && style.visibility !== 'hidden' &&
          (node.getClientRects?.().length ?? 1) > 0) return true;
    }
    return false;
  }

  function matches(item, query) {
    if (!query) return true;
    const text = (item.label + ' ' + item.alias + ' ' + categories[item.category]).toLowerCase();
    return query.split(/\s+/).every(word => {
      let pos = -1;
      for (const letter of word) {
        pos = text.indexOf(letter, pos + 1);
        if (pos < 0) return false;
      }
      return true;
    });
  }

  async function archiveRequest(signal, id) {
    const base = window.__HAKIMI_UNIVERSE_API_BASE__;
    const token = window.__HAKIMI_UNIVERSE_API_TOKEN__;
    if (typeof base !== 'string' || !/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !token) throw Error();
    const headers = { Authorization: 'Bearer ' + token };
    if (id) headers['Content-Type'] = 'application/json';
    const response = await fetch(base + '/api/archived' + (id ? '/unarchive' : ''), {
      method: id ? 'POST' : 'GET', signal, headers, redirect: 'error',
      body: id ? JSON.stringify({ id }) : undefined,
    });
    const data = await response.json();
    if (response.ok === false || !data?.ok) throw Error();
    return data;
  }

  function navigate(ctx, { id, projectId }) {
    const path = '/c/' + encodeURIComponent(id) + (projectId ? '?project=' + encodeURIComponent(projectId) : '');
    const current = () => window.location.pathname + window.location.search;
    const before = current();
    if (before === path) return;
    try {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
      ctx.timeout(() => { if (current() === before) window.location.assign(path); }, 120);
    } catch {
      window.location.assign(path);
    }
  }

  function commands() {
    const api = window.__AGY_ORBITAL__;
    const update = patch => window.__AGY_ORBITAL_INTERNAL__.updateSettings(patch);
    const items = palettes.map(([element, label, names, pixelPolarity]) => {
      const patch = pixelPolarity ? { element, pixelPolarity } : { element };
      return {
        category: 1, label, patch, alias: [element, names, pixelPolarity, 'palette'].join(' '),
        run() {
          const saved = update(patch);
          if (saved?.element && saved.element !== element) return toast('当前版本不支持此色板', 'warn');
          toast('已切换至 ' + label);
        },
      };
    });
    for (const [key, label, names] of switches) {
      items.push({
        category: 3, key, label, alias: key + ' ' + names + ' boost',
        run() {
          const enabled = !hub.getSettings()[key];
          update({ [key]: enabled });
          toast(label + (enabled ? '已开启' : '已关闭'));
        },
      });
    }
    const add = (label, alias, run) => items.push({ category: 4, label, alias, run });
    const openPanel = async (method, warning) => {
      try {
        if (await api[method]() !== false) return;
      } catch {}
      toast(warning, 'warn');
    };
    const openSettings = () => openPanel('openSettings', '无法打开设置页，请检查本地连接');
    add('打开哈基米设置', 'settings', openSettings);
    add('切换皮肤在线 / 待机', 'skin standby', () => api.setEnabled(!hub.getSettings().enabled));
    for (const [heroStageMode, name] of [['persona', '立绘'], ['terminal', '终端影院'], ['auto', '双生巡航']]) {
      add('首页舞台 · ' + name, 'stage ' + heroStageMode, () => update({ heroStageMode }));
    }
    add('打开 F8 诊断浮层', 'diagnostics', () => openPanel('toggleDiagnostics', '请先开启皮肤或检查本地连接'));
    add('打开宇宙航行日志', 'open chronicle', () => {
      if (hub.getSettings().featChronicle === false) return toast('请先开启宇宙航行日志', 'warn');
      hub.emit('chronicle:open');
    });
    add('打开星图指令舱', 'open command deck', () => {
      const settings = hub.getSettings();
      if (settings.featCommandDeck === false) return toast('请先开启星图指令舱', 'warn');
      hub.emit('deck:open');
      if (!document.getElementById('hu-command-deck')) {
        toast('星图指令舱快捷键 · ' + (settings.commandDeckHotkey || 'Alt+K'), 'info');
      }
    });
    add('立即检查版本更新 · 打开设置', 'check update', openSettings);
    return items;
  }

  let session;
  function close() {
    const current = session;
    session = null;
    current?.dispose();
  }

  let sheet;
  function openDialog(ctx) {
    sheet ??= ctx.style(HU_MODULE_STYLES.orbitalPalette);
    const { create } = ctx;
    const previous = document.activeElement;
    const dialog = create('dialog', 'notranslate');
    dialog.id = 'hu-orbital-palette';
    dialog.setAttribute('aria-label', '星轨命令面板');
    dialog.setAttribute('spellcheck', 'false');
    const header = dialog.appendChild(create('header'));
    header.appendChild(create('strong', '', '星轨命令面板'));
    header.appendChild(create('small', '', 'ALT + O'));
    const search = dialog.appendChild(create('input'));
    search.type = 'text';
    search.autocomplete = 'off';
    search.value = '';
    search.placeholder = '搜索指令，输入「归档」查找对话';
    search.setAttribute('data-palette-search', '1');
    search.setAttribute('aria-label', '搜索指令或归档');
    search.setAttribute('role', 'combobox');
    search.setAttribute('aria-expanded', 'true');
    const nav = dialog.appendChild(create('nav'));
    const chips = categories.map((label, i) => {
      const chip = nav.appendChild(create('button', '', label));
      chip.setAttribute('data-category', i);
      return chip;
    });
    const list = dialog.appendChild(create('div'));
    list.id = 'hu-palette-results';
    list.setAttribute('role', 'listbox');
    search.setAttribute('aria-controls', list.id);
    const status = dialog.appendChild(create('footer'));
    status.setAttribute('role', 'status');

    const actions = commands();
    const release = [], undo = [];
    const restoring = new Set();
    let category = 0, active = 0, visible = [];
    let controller, archived = [], archiveHint = '';

    function resetPreview() {
      for (const restore of undo.splice(0)) restore();
    }

    function preview(patch) {
      resetPreview();
      if (!patch) return;
      for (const node of [document.documentElement, document.body]) {
        for (const [name, value] of [['data-orbital-element', patch.element], ['data-orb-px-polarity', patch.pixelPolarity]]) {
          if (!value) continue;
          const old = node.getAttribute(name);
          node.setAttribute(name, value);
          undo.push(() => {
            if (node.getAttribute(name) !== value) return;
            if (old === null) node.removeAttribute(name);
            else node.setAttribute(name, old);
          });
        }
      }
    }

    function select(index, scroll = true, live = true) {
      list.children[active]?.setAttribute('aria-selected', 'false');
      active = (index + visible.length) % visible.length;
      const row = list.children[active];
      row.setAttribute('aria-selected', 'true');
      search.setAttribute('aria-activedescendant', row.id);
      if (scroll) row.scrollIntoView?.({ block: 'nearest' });
      preview(live && visible[active].patch);
    }

    async function load() {
      controller = new AbortController();
      const { signal } = controller;
      archiveHint = '正在读取归档…';
      try {
        const data = await archiveRequest(signal);
        if (signal.aborted) return;
        archived = data.items.filter(it => typeof it?.id === 'string' && it.id).map(it => ({
          category: 2, label: String(it.title || '未命名对话'), alias: 'archive', id: it.id,
          run: () => navigate(ctx, it),
        }));
        archiveHint = data.truncated || data.truncatedReason ? '仅显示部分归档' : '';
      } catch {
        if (signal.aborted) return;
        archiveHint = '无法读取归档，请检查本地连接';
      }
      if (wantsArchive()) render();
    }

    async function restore(id) {
      if (restoring.has(id)) return;
      const { signal } = controller;
      restoring.add(id);
      render();
      try {
        await archiveRequest(signal, id);
        if (signal.aborted) return;
        archived = archived.filter(item => item.id !== id);
        toast('已恢复对话到侧边栏');
      } catch {
        if (signal.aborted) return;
        toast('恢复归档失败，请稍后重试', 'warn');
      }
      restoring.delete(id);
      if (wantsArchive()) render();
    }

    function wantsArchive() {
      return category === 2 || (!category && archivePrefix.test(search.value.trim()));
    }

    function refreshBadges() {
      const settings = hub.getSettings();
      visible.forEach((item, i) => {
        if (item.key) list.children[i].querySelector('small').textContent = settings[item.key] ? '[ON]' : '[OFF]';
      });
    }

    function render() {
      const archive = wantsArchive();
      if (archive && !controller) void load();
      const query = search.value.trim().toLowerCase();
      const term = archive ? query.replace(archivePrefix, '') : query;
      visible = (archive ? archived : actions).filter(item =>
        (!category || item.category === category) && matches(item, term));
      // Exact element symbols and shortcuts outrank incidental subsequences.
      if (term && !archive) {
        const rank = item => item.alias.toLowerCase().split(' ').includes(term) ? 0 :
          item.label.toLowerCase().includes(term) ? 1 : 2;
        visible.sort((a, b) => rank(a) - rank(b));
      }
      chips.forEach((chip, i) => chip.setAttribute('aria-pressed', String(i === category)));
      list.replaceChildren();
      list.scrollTop = 0;
      for (const [i, item] of visible.entries()) {
        const row = list.appendChild(create('div', 'hu-palette-row'));
        row.id = 'hu-palette-' + i;
        row.setAttribute('role', 'option');
        row.setAttribute('data-index', i);
        const button = row.appendChild(create('button'));
        button.tabIndex = -1;
        button.appendChild(create('span', '', item.label));
        button.appendChild(create('small', '', categories[item.category]));
        if (item.id) {
          const recover = row.appendChild(create('button', '', restoring.has(item.id) ? '恢复中…' : '恢复'));
          recover.setAttribute('data-archived-restore', item.id);
          recover.disabled = restoring.has(item.id);
        }
      }
      if (!archive) refreshBadges();
      status.textContent = (archive && archiveHint) ||
        (visible.length ? '↑ ↓ 选择　 Enter 执行　 Tab 分类　 Esc 关闭' : '没有匹配的结果');
      if (visible.length) select(0, false, !!term);
      else {
        resetPreview();
        search.removeAttribute('aria-activedescendant');
      }
    }

    function filter(index) {
      category = (index + categories.length) % categories.length;
      render();
      search.focus();
    }

    function execute(index) {
      const item = visible[index];
      if (!item) return;
      close(); // Return DOM control to the runtime before applying the persistent patch.
      item.run();
    }

    session = {
      key(e) {
        if (e.key === 'Tab') filter(category + (e.shiftKey ? -1 : 1));
        else if (e.key === 'Enter') execute(active);
        else if (visible.length) select(active + (e.key === 'ArrowUp' ? -1 : 1));
      },
      dispose() {
        controller?.abort();
        for (const off of release) off();
        resetPreview();
        dialog.close();
        dialog.remove();
        if (previous?.isConnected !== false) previous?.focus?.({ preventScroll: true });
      },
    };
    release.push(
      ctx.listen(dialog, 'cancel', e => { e.preventDefault(); close(); }),
      ctx.listen(dialog, 'input', render),
      ctx.listen(dialog, 'pointerover', e => {
        const row = e.target.closest('[data-index]');
        if (row && !row.contains(e.relatedTarget)) select(Number(row.getAttribute('data-index')), false);
      }),
      ctx.listen(dialog, 'click', e => {
        const chip = e.target.closest('[data-category]');
        if (chip) return filter(Number(chip.getAttribute('data-category')));
        const row = e.target.closest('[data-index]');
        if (!row) return;
        const recover = e.target.closest('[data-archived-restore]');
        if (!recover) return execute(Number(row.getAttribute('data-index')));
        search.focus();
        return restore(recover.getAttribute('data-archived-restore'));
      }),
      ctx.on('settings:changed', refreshBadges),
    );
    document.body.appendChild(dialog);
    render();
    dialog.showModal();
    search.focus();
  }

  function mount(ctx) {
    function open() {
      if (!session && !blocked()) openDialog(ctx);
    }
    function toggle() {
      if (session) close();
      else open();
    }
    function keydown(e) {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.repeat) return;
      const hot = e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key?.toLowerCase() === 'o';
      if (!session && (!hot || blocked())) return;
      if (!hot && !['Escape', 'Tab', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!session) openDialog(ctx);
      else if (hot || e.key === 'Escape') close();
      else session.key(e);
    }
    ctx.listen(window, 'keydown', keydown, true);
    ctx.on('palette:open', open);
    ctx.on('palette:toggle', toggle);
  }

  hub.registerModule('orbital-palette', {
    key: 'featOrbitalPalette', styleKey: 'orbitalPalette', mount, unmount() { close(); sheet = null; },
  });
})();
