// Chronicle owns only local activity metadata. Never sample message or editor content.
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;
  const aliases = '白昼海 星炭港 折光湾 弦月岛 流萤谷 冰环城 曙光原 云帆座 银砂洲 潮汐井 长夜塔 雾蓝礁 星雨湖 暮光庭 琥珀岭 极光屿 霜花港 远星湾 夏至海 琉璃丘 风铃谷 双子桥 余晖原 深空岬'.split(' ');
  const badges = {
    first_ignition: ['✦', '初次点火', '旅途从一张空白的星图开始。', '打开空白新建会话，点亮星轨首页'],
    element_collector: ['⬡', '元素收藏家', '让四组光谱在轨道上相逢。', '体验氖霓虹 / 氢星白 / 碳金晶 / 像素墨纸 4 套色板'],
    minimalist: ['▦', '极简主义者', '当世界只剩下墨与纸。', '切换至 [Px] 像素墨纸 1-Bit 色板'],
    big_bang: ['✺', '宇宙大爆炸', '漫长的对话也会坍缩成一颗星。', '在单次会话中触发上下文自动压缩'],
    lost_civilization: ['◈', '失落的文明', '两周以后，旧港口仍留着灯。', '间隔 14 天以上重访同一工作区星球'],
    fourth_wall: ['◉', '第四面墙', '多和屏幕那边的伙伴打个招呼。', '与哈基米首页舞台累计互动 10 次'],
  };
  function dateKey(d = new Date()) {
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  }

  function activeProject(nav) {
    const sel = '[data-testid="project-header"]';
    const active = nav.querySelector(sel + '[aria-current="true"],' + sel + '[data-active="true"],' + sel + '[data-active="1"]');
    const headers = active ? [active] : nav.querySelectorAll(sel);
    // Virtualized sidebar rows are siblings. A pinned row above the first
    // project has no reliable owner, so never assign it to a random header.
    const selected = nav.querySelector('[data-cascade-id][data-selected="true"]')?.closest('[data-index]');
    let header = active;
    if (!header && selected) {
      const section = selected.getAttribute('data-sidebar-section-id');
      for (let row = selected.previousElementSibling; row; row = row.previousElementSibling) {
        const other = row.getAttribute('data-sidebar-section-id');
        if (other && other !== section) break;
        const candidate = row.querySelector(sel);
        if (candidate) {
          if (candidate.getAttribute('aria-expanded') !== 'false') header = candidate;
          break;
        }
      }
    }
    if (!header && !selected && headers.length === 1) header = headers[0];
    const label = (header?.getAttribute?.('data-project-label') || header?.textContent || '').trim();
    if (!label || label.length > 64 || /[^\p{L}\p{N} ._-]/u.test(label)) return null;
    let hash = 2166136261;
    for (const ch of label) hash = Math.imul(hash ^ ch.codePointAt(0), 16777619) >>> 0;
    return { id: 'ws_' + hash.toString(16).padStart(8, '0'), alias: aliases[hash % aliases.length],
      labelHint: Array.from(label).slice(0, 32).join('') };
  }

  function observe(s, event, value, now) {
    if (s.paused) return false;
    let changed = false;
    function unlock(id) {
      if (!s.achievements[id]) {
        s.achievements[id] = { unlockedAt: now };
        changed = true;
      }
    }
    if (event === 'visit') {
      const day = dateKey(new Date(now));
      if (!s.firstSeenDate) s.firstSeenDate = day;
      if (!s.activeDates.includes(day)) {
        s.activeDates = [...s.activeDates, day].sort().slice(-400);
        changed = true;
      }
      if (value) {
        const { id, alias, labelHint } = value;
        let p = s.projects[id];
        if (!p && Object.keys(s.projects).length < 64) {
          p = s.projects[id] = { alias, labelHint, firstDate: day, lastDate: '', activeDays: 0, revivedCount: 0 };
        }
        if (p && p.lastDate < day) {
          if (Date.parse(day) - Date.parse(p.lastDate) >= 14 * 86400000) {
            p.revivedCount++;
            unlock('lost_civilization');
          }
          p.lastDate = day;
          p.activeDays++;
          changed = true;
        }
      }
    } else if (event === 'hero-visible') unlock('first_ignition');
    else if (event === 'element-change' && ['neon', 'hydrogen', 'carbon', 'pixel', 'argon'].includes(value)) {
      if (!s.elementsSeen.includes(value)) {
        s.elementsSeen.push(value);
        changed = true;
      }
      if (value === 'pixel') unlock('minimalist');
      if (['neon', 'hydrogen', 'carbon', 'pixel'].every(e => s.elementsSeen.includes(e))) {
        unlock('element_collector');
      }
    } else if (event === 'compaction') {
      s.compactionsSeen++;
      changed = true;
      unlock('big_bang');
    } else if (event === 'interaction') {
      if (++s.interactionsCount >= 10) unlock('fourth_wall');
      changed = true;
    }
    return changed;
  }

  function validDate(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  }

  function report(s, hostFirstRunDate, hostActiveDates = []) {
    const today = dateKey();
    const month = today.slice(0, 7);
    const mergedDates = s.activeDates.length
      ? [...new Set([...s.activeDates, ...(Array.isArray(hostActiveDates) ? hostActiveDates.filter(validDate) : [])])]
      : [];
    const days = mergedDates.filter(d => d.startsWith(month)).length;
    const planets = Object.values(s.projects).sort((a, b) => b.activeDays - a.activeDays);
    const active = planets.filter(p => p.lastDate.startsWith(month)).length;
    const revived = planets.filter(p => p.revivedCount).length;
    const top = planets[0];
    const rows = [];
    if (days) rows.push(['本月活跃', days + ' 天', '']);
    if (active) rows.push(['本月活跃星球', active + ' 颗', '按本月打开过会话的不同工作区 / 项目目录计数']);
    if (top?.activeDays > 1) rows.push(['最常回访 · 累计', top.alias + ' · ' + top.activeDays + ' 天', '以匿名星域代号展示，不记录原始路径']);
    if (revived) rows.push(['重燃休眠星球 · 累计', revived + ' 颗', '间隔 14 天以上重新造访的工作区数']);
    const originDate = [hostFirstRunDate, s.firstSeenDate].filter(validDate).sort()[0];
    if (originDate) {
      const daysTogether = Math.floor((Date.parse(today) - Date.parse(originDate)) / 86400000) + 1;
      const duration = daysTogether >= 1 ? ' · 已相伴 ' + daysTogether + ' 天' : '';
      rows.push(['哈基米手记', '第一次出航是 ' + originDate + duration, '']);
    }
    return rows;
  }

  function draw(canvas, s, hostFirstRunDate, hostActiveDates) {
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const css = getComputedStyle(document.body);
    const ink = hub.getSettings().element === 'pixel';
    const color = (key, fallback) => css.getPropertyValue('--orb-' + key).trim() || fallback;
    const fg = ink ? '#161616' : color('text-primary', '#f7efff');
    const accent = ink ? fg : color('purple-bright', '#cfafff');
    const gold = ink ? fg : color('neon-gold', '#FFD16A');
    ctx.fillStyle = ink ? '#fff' : color('bg-base', '#090816');
    ctx.fillRect(0, 0, 720, 420);
    ctx.strokeStyle = ctx.fillStyle = accent;
    ctx.strokeRect(18, 18, 684, 384);
    for (let i = 0; i < 115; i++) ctx.fillRect(470 + i * 67 % 218, 30 + i * 43 % 358, 2, 2);
    for (const r of [56, 83, 108]) {
      ctx.beginPath();
      ctx.ellipse(577, 211, r, r * 0.52, -0.58, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(577, 211, 37, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 16px monospace';
    ctx.fillText('HAKIMI UNIVERSE  ·  ' + dateKey().slice(0, 7), 46, 60);
    ctx.font = 'bold 32px sans-serif';
    ctx.fillStyle = fg;
    ctx.fillText('宇宙航行日志', 44, 111);
    report(s, hostFirstRunDate, hostActiveDates).forEach(([k, v], i) => {
      ctx.font = '16px sans-serif';
      ctx.fillStyle = accent;
      ctx.fillText(k, 46, 165 + i * 43);
      ctx.fillStyle = fg;
      const x = k === '哈基米手记' ? 142 : 216;
      ctx.fillText(v, x, 165 + i * 43, 458 - x);
    });
    ctx.font = '15px monospace';
    ctx.fillStyle = gold;
    ctx.fillText('✦  ' + Object.keys(s.achievements).length + ' / 6     ·     LOCAL ORBIT', 46, 379);
    if (s.achievements.big_bang) {
      ctx.font = '48px sans-serif';
      ctx.fillStyle = gold;
      ctx.fillText('✺', 630, 85);
    }
    if (ink) {
      const pixels = ctx.getImageData(0, 0, 720, 420);
      const data = pixels.data;
      for (let i = 0; i < data.length; i += 4) data[i] = data[i+1] = data[i+2] = data[i] < 128 ? 0 : 255;
      ctx.putImageData(pixels, 0, 0);
    }
  }

  let dispose, scan;
  function mount() {
    let hostFirstRunDate = '';
    let hostActiveDates = [];
    let state, revision, fab, dialog, timer, dirty, busy, inFlightSave, stopped, unread, queuedAction, attemptedKey;
    let lastInteraction = -Infinity, lastVisit = '', tab = 'report', warning = '', failed = false, retryDelay = 0;
    let localConsentFallback = null;
    const off = [], pending = [];
    const isConsented = () => {
      const settings = hub.getSettings?.();
      if (settings && Object.prototype.hasOwnProperty.call(settings, 'chronicleConsent')) {
        return settings.chronicleConsent === true;
      }
      return localConsentFallback === true;
    };
    const persistConsent = (val) => {
      localConsentFallback = Boolean(val);
      try {
        window.__AGY_ORBITAL_INTERNAL__?.updateSettings?.({ chronicleConsent: Boolean(val) });
      } catch {}
    };
    const apiKey = () => (hub.getApiBase() || '') + '|' + (hub.getApiToken() || '');
    const syncAction = () => (state && (dirty || inFlightSave) ? 'save' : 'load');
    const subscribe = (event, fn) => off.push(hub.on('chronicle:' + event, fn));
    const button = (act, text, attrs = '') => '<button type="button" data-act="' + act + '" ' + attrs + '>' + text + '</button>';

    function render() {
      if (!dialog) return;
      if (!isConsented()) {
        const consentHtml =
          '<div class="hc-consent">' +
            '<h3>隐私与本地数据知情同意</h3>' +
            '<p>「宇宙航行日志」用于为你生成纯本地的活跃月报与隐藏成就。开启前请确认以下数据范围：</p>' +
            '<ul>' +
              '<li>仅在本地读取 Antigravity 安装与会话目录时间戳、本月活跃天数及打开过的不同工作区数量（即「活跃星球」数）。</li>' +
              '<li>绝不读取任何聊天正文、代码内容或具体本地路径，所有统计仅保存在本机 <code>chronicle.json</code>，永不上传网络。</li>' +
              '<li>开启后你随时可在此弹窗底部或设置页一键「撤回授权」，撤回将立即清空本机全部日志记录并停止统计。</li>' +
            '</ul>' +
            '<footer>' + button('close', '暂不开启') + button('consent-accept', '同意并开启航行日志') + '</footer>' +
          '</div>';
        dialog.innerHTML = '<section><header><strong><span class="hc-head-star">✦</span>宇宙航行日志</strong>' +
          button('close', '×', 'class="hc-close" aria-label="关闭" title="关闭"') +
          '</header>' + consentHtml + '</section>';
        return;
      }
      const selected = key => 'aria-pressed="' + (tab === key) + '"';
      let content = '';
      if (state && tab === 'report') {
        content = report(state, hostFirstRunDate, hostActiveDates).map(([k, v, tip]) => {
          const tipAttr = tip ? ' title="' + hub.escHtml(tip) + '"' : '';
          const sub = k === '本月活跃星球' ? '<span class="hc-sub-tag">不同工作区</span>' : '';
          return '<div class="hc-line"' + tipAttr + '><span>' + k + sub + '</span><b>' + hub.escHtml(v) + '</b></div>';
        }).join('') || '<p>还没有航行记录。</p>';
        if (state.paused) {
          content += '<p class="hc-paused-note">已暂停记录：不再统计新的活跃天数与隐藏成就，已有数据完好保留。</p>';
        }
        content += '<footer>' + button('pause', state.paused ? '恢复记录' : '暂停记录',
          'title="' + (state.paused ? '恢复统计活跃天数与隐藏成就' : '暂停统计新的活跃天数与隐藏成就，已有记录不受影响') + '"') +
          button('clear', '清空数据') +
          button('revoke', '撤回授权', 'title="撤回隐私同意、清空全部本地日志记录并停止统计"') +
          button('preview', '预览并导出纪念卡') + '</footer>';
      } else if (state && tab === 'badges') {
        content = '<div class="hc-grid">' + Object.entries(badges).map(([id, [icon, title, hint, how]]) => {
          const at = state.achievements[id]?.unlockedAt;
          return '<article class="' + (at ? 'lit' : '') + '"><i>' + icon + '</i><b>' +
            (at ? title + ' <span class="hc-star">✦</span>' : '未解锁') + '</b>' +
            (at ? '<p class="hc-how">' + how + '</p><small>' + dateKey(new Date(at)) + '</small>' : '<small>' + hint + '</small>') +
            '</article>';
        }).join('') + '</div>';
      } else if (state) {
        content = '<canvas></canvas><footer>' + button('report', '返回月报') + button('download', '导出 PNG') + '</footer>';
      }
      const statusHtml = warning
        ? '<p role="status"><span>' + warning + '</span>' + (failed ? button('retry', '立即重试') : '') + '</p>'
        : !state ? '<p>读取本地记录…</p>' : '';
      dialog.innerHTML = '<section><header><strong><span class="hc-head-star">✦</span>宇宙航行日志</strong>' +
        button('close', '×', 'class="hc-close" aria-label="关闭" title="关闭"') +
        '</header><nav>' + button('report', '航行月报', selected('report')) + button('badges', '隐藏成就', selected('badges')) +
        '</nav>' + content + statusHtml + '</section>';
      if (tab === 'preview' && state) draw(dialog.querySelector('canvas'), state, hostFirstRunDate, hostActiveDates);
    }

    function close() {
      dialog?.remove();
      dialog = null;
    }

    function revokeConsent() {
      window.clearTimeout(timer);
      timer = 0;
      dirty = false;
      pending.length = 0;
      unread = false;
      warning = '';
      failed = false;
      fab?.removeAttribute('data-unread');
      persistConsent(false);
      state = null;
      lastContext = null;
      lastVisit = '';
      if (hub.getApiBase() && hub.getApiToken()) {
        void sync('revoke-clear');
      }
      render();
    }

    function open() {
      if (dialog) return;
      unread = false;
      fab?.removeAttribute('data-unread');
      tab = 'report';
      dialog = document.createElement('dialog');
      dialog.id = 'hu-chronicle-modal';
      dialog.classList.add('notranslate');
      dialog.setAttribute('aria-label', '宇宙航行日志');
      document.body.appendChild(dialog);
      dialog.addEventListener('click', e => {
        const btn = e.target.closest('[data-act]');
        const action = btn?.dataset.act;
        if (e.target === dialog || action === 'close') return close();
        if (action === 'consent-accept') {
          persistConsent(true);
          tab = 'report';
          render();
          void sync('load');
          scan();
          heroVisible(false);
          return;
        }
        if (action === 'retry') return void sync(syncAction());
        if (!state || !action) return;
        if (action === 'clear') {
          btn.dataset.act = 'confirm';
          btn.textContent = '再次点击确认清空';
          return;
        }
        if (action === 'revoke') {
          btn.dataset.act = 'confirm-revoke';
          btn.textContent = '再次点击撤回并清空';
          return;
        }
        if (action === 'confirm-revoke') return void revokeConsent();
        if (action === 'pause' || action === 'confirm') return void sync(action);
        if (action === 'download') {
          const a = document.createElement('a');
          a.href = dialog.querySelector('canvas').toDataURL('image/png');
          a.download = 'Hakimi-' + dateKey() + '.png';
          a.click();
          return;
        }
        tab = action;
        render();
      });
      render();
      dialog.showModal();
      if (isConsented()) {
        if (!state) void sync('load');
        else if (failed || attemptedKey !== apiKey()) void sync(syncAction());
      }
    }

    function key(e) {
      if (dialog && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    }

    function schedule(delayMs = 1600, action = 'save') {
      if (!isConsented()) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void sync(action), delayMs);
    }

    function record(event, value, now = Date.now()) {
      if (!isConsented()) return;
      if (!state) {
        if (pending.length < 64) pending.push([event, value, now]);
        return;
      }
      const before = Object.keys(state.achievements).length;
      if (!observe(state, event, value, now)) return;
      if (!dialog && Object.keys(state.achievements).length > before) {
        unread = true;
        fab?.setAttribute('data-unread', '1');
      }
      dirty = true;
      schedule();
      if (dialog && tab !== 'preview') render();
    }

    async function sync(action) {
      if (stopped || !hub.getApiBase() || !hub.getApiToken()) return;
      if (action !== 'revoke-clear' && !isConsented()) return;
      if (busy) {
        if (action === 'pause' || action === 'confirm' || action === 'revoke-clear' || !queuedAction) queuedAction = action;
        return;
      }
      attemptedKey = apiKey();
      if (action === 'save' && !dirty) return;
      const method = action === 'load' ? 'GET' : (action === 'confirm' || action === 'revoke-clear') ? 'DELETE' : 'POST';
      const headers = { Authorization: 'Bearer ' + hub.getApiToken() };
      let body;
      if (method === 'POST') {
        headers['Content-Type'] = 'application/json';
        headers['If-Match'] = revision;
        body = JSON.stringify(action === 'pause' ? (state.paused ? { paused: false } : { ...state, paused: true }) : state);
      }
      busy = true;
      inFlightSave = action === 'save';
      const wasDirty = dirty;
      const hadWarning = Boolean(warning);
      dirty = false;
      try {
        const res = await fetch(hub.getApiBase() + '/api/chronicle', {
          method, headers, body, cache: 'no-store', signal: AbortSignal.timeout(6000),
        });
        const data = await res.json();
        if (stopped) return;
        if (!data.ok && res.status !== 409) throw new Error();
        revision = data.revision;
        hostFirstRunDate = validDate(data.hostFirstRunDate) ? data.hostFirstRunDate : '';
        hostActiveDates = Array.isArray(data.hostActiveDates) ? data.hostActiveDates.filter(validDate) : [];
        failed = false;
        retryDelay = 0;
        window.clearTimeout(timer);
        timer = 0;
        if (action === 'revoke-clear' || !isConsented()) {
          state = null;
          dirty = false;
          unread = false;
          warning = '';
          fab?.removeAttribute('data-unread');
          render();
          return;
        }
        warning = res.status === 409 ? '另一窗口已更新，已重新载入。' : '';
        const wasPaused = state?.paused;
        if (!dirty || action !== 'save' || data.status === 'paused' || warning) {
          state = data.state;
          dirty = false;
        }
        if (action === 'load') {
          for (const args of pending.splice(0)) record(...args);
        }
        if (wasPaused && !state.paused) {
          lastContext = null;
          lastVisit = '';
          scan();
        }
        if (action === 'confirm') {
          unread = false;
          fab?.removeAttribute('data-unread');
        }
        if (action !== 'save' || warning || hadWarning) render();
      } catch {
        if (stopped) return;
        if (action === 'revoke-clear' || !isConsented()) return;
        dirty ||= wasDirty;
        failed = true;
        warning = '本地日志暂时不可用，请稍后重试。';
        render();
      } finally {
        busy = false;
        inFlightSave = false;
        if (!stopped && queuedAction) {
          const next = queuedAction;
          queuedAction = null;
          void sync(next);
        } else if (!stopped && isConsented() && dirty && !failed) {
          schedule();
        } else if (!stopped && isConsented() && failed && (dirty || !state) && retryDelay < 30000) {
          retryDelay = retryDelay ? Math.min(30000, retryDelay * 3) : 5000;
          schedule(retryDelay, state && dirty ? 'save' : 'load');
        }
      }
    }

    function heroVisible(fromEvent = false) {
      if (fromEvent) record('hero-visible');
      const hero = document.getElementById('agy-orbital-hero-stage');
      if (!hero || hero.getAttribute('data-hidden') === '1') return;
      if (fab?.parentNode !== hero) {
        fab?.remove();
        fab = document.createElement('button');
        fab.id = 'hu-chronicle-fab';
        fab.classList.add('notranslate');
        fab.type = 'button';
        fab.textContent = '✦ 航行日志';
        if (unread) fab.setAttribute('data-unread', '1');
        fab.addEventListener('click', open);
        hero.appendChild(fab);
      }
      if (!fromEvent) record('hero-visible');
    }

    let lastContext = null, nav = null;
    const header = '[data-testid="project-header"]';
    const relevant = header + ', [data-cascade-id][data-selected="true"], [role="navigation"]';
    // Attribute changes alone do not wake the shared child-list observer.
    const observer = typeof MutationObserver === 'function' && new MutationObserver(records => {
      if (stopped || !isConsented() || state?.paused) return;
      const changed = records.some(({ type, target, addedNodes, removedNodes, oldValue, attributeName }) => {
        if (type === 'attributes') {
          if (target.getAttribute(attributeName) === oldValue) return false;
          return target.matches(header) || (target.hasAttribute('data-cascade-id') &&
            (attributeName === 'data-selected' || target.matches(relevant)));
        }
        if (target.closest?.(header)) return true;
        return [addedNodes, removedNodes].some(nodes => Array.from(nodes).some(node =>
          node.matches?.(relevant) || node.querySelector?.(relevant)));
      });
      if (changed) {
        lastContext = null;
        scan();
      }
    });
    scan = () => {
      if (!isConsented()) return;
      const curKey = apiKey();
      if (curKey !== '|' && attemptedKey !== curKey && (!state || failed || dirty || inFlightSave)) {
        void sync(syncAction());
      }
      if (document.hidden || state?.paused) return;
      const day = dateKey();
      const context = [day, hub.getConvId?.(), window.location?.href].join('|');
      if (lastContext === context && nav?.isConnected !== false) return;
      lastContext = context;
      const root = document.querySelector('[role="navigation"]') || document;
      if (nav !== root) {
        nav = root;
        if (observer) {
          observer.disconnect();
          observer.observe(nav, { subtree: true, childList: true, attributes: true, attributeOldValue: true,
            attributeFilter: ['data-selected', 'data-cascade-id', 'aria-current', 'data-active', 'data-project-label', 'aria-expanded'] });
        }
      }
      const project = activeProject(nav);
      const key = day + (project?.id || '');
      if (key === lastVisit) return;
      lastVisit = key;
      record('visit', project);
    };
    dispose = () => {
      if (isConsented() && dirty && !busy) void sync('save');
      stopped = true;
      if (observer) observer.disconnect();
      window.clearTimeout(timer);
      for (const unsubscribe of off) unsubscribe();
      window.removeEventListener('keydown', key, true);
      fab?.remove();
      close();
      scan = dispose = null;
    };
    window.addEventListener('keydown', key, true);
    off.push(hub.on('bridge:updated', () => {
      if (stopped || !isConsented()) return;
      if (!state || failed || dirty || inFlightSave) {
        retryDelay = 0;
        void sync(syncAction());
      }
    }));
    subscribe('open', open);
    subscribe('revoke', revokeConsent);
    subscribe('hero-visible', () => heroVisible(true));
    subscribe('element-change', ({ element }) => record('element-change', element));
    subscribe('compaction', () => record('compaction'));
    subscribe('interaction', () => {
      const now = Date.now();
      if (now - lastInteraction < 800 || !isConsented() || state?.paused) return;
      lastInteraction = now;
      record('interaction', null, now);
    });
    if (isConsented()) {
      void sync('load');
      scan();
    }
    heroVisible();
  }

  hub.registerModule('chronicle', {
    key: 'featChronicle', mount,
    onDomMutation() { scan?.(); },
    unmount() { dispose?.(); },
  });
})();
