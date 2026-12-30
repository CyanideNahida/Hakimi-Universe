// Chronicle owns only local activity metadata. Never sample message or editor content.
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;
  const aliases = '白昼海 星炭港 折光湾 弦月岛 流萤谷 冰环城 曙光原 云帆座 银砂洲 潮汐井 长夜塔 雾蓝礁 星雨湖 暮光庭 琥珀岭 极光屿 霜花港 远星湾 夏至海 琉璃丘 风铃谷 双子桥 余晖原 深空岬'.split(' ');
  const badges = {
    first_ignition: ['✦', '初次点火', '旅途从一张空白的星图开始。', '打开空白新建会话，点亮星轨首页'],
    element_collector: ['⬡', '元素收藏家', '让五组光谱在轨道上相逢。', '体验氖霓虹 / 氦辉桃 / 氢星白 / 碳金晶 / 像素墨纸 5 套色板'],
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
    return { id: 'ws_' + hash.toString(16).padStart(8, '0'), alias: aliases[hash % aliases.length] };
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
        const { id, alias } = value;
        let p = s.projects[id];
        if (!p && Object.keys(s.projects).length < 64) {
          p = s.projects[id] = { alias, firstDate: day, lastDate: '', activeDays: 0, revivedCount: 0 };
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
    else if (event === 'element-change' && ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon'].includes(value)) {
      if (!s.elementsSeen.includes(value)) {
        s.elementsSeen.push(value);
        changed = true;
      }
      if (value === 'pixel') unlock('minimalist');
      if (['neon', 'helium', 'hydrogen', 'carbon', 'pixel'].every(e => s.elementsSeen.includes(e))) {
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

  function computeStreaks(sortedDates, today) {
    let best = 0, run = 0;
    for (let i = 0; i < sortedDates.length; i += 1) {
      if (i === 0 || Date.parse(sortedDates[i]) - Date.parse(sortedDates[i - 1]) === 86400000) run += 1;
      else run = 1;
      if (run > best) best = run;
    }
    let current = 0;
    if (sortedDates.length) {
      const last = sortedDates[sortedDates.length - 1];
      const gap = Math.round((Date.parse(today) - Date.parse(last)) / 86400000);
      if (gap === 0 || gap === 1) {
        current = 1;
        for (let i = sortedDates.length - 2; i >= 0; i -= 1) {
          if (Date.parse(sortedDates[i + 1]) - Date.parse(sortedDates[i]) === 86400000) current += 1;
          else break;
        }
      }
    }
    return { current, best };
  }

  function report(s, hostFirstRunDate, hostActiveDates = [], hostActivity = null) {
    const today = dateKey();
    const month = today.slice(0, 7);
    const mergedDates = s.activeDates.length
      ? [...new Set([...s.activeDates, ...(Array.isArray(hostActiveDates) ? hostActiveDates.filter(validDate) : [])])].sort()
      : [];
    const days = mergedDates.filter(d => d.startsWith(month)).length;
    const rows = [];
    if (days) {
      const { current, best } = computeStreaks(mergedDates, today);
      let activeVal = days + ' 天';
      if (current >= 2) activeVal += ' · 连续 ' + current + ' 天' + (best > current ? '（最长 ' + best + ' 天）' : '');
      else if (best >= 2) activeVal += ' · 最长连航 ' + best + ' 天';
      rows.push(['本月活跃', activeVal, '按本机活跃日期统计，含连续打卡记录']);
    }
    const totalConvs = Number(hostActivity?.totalConvs) || 0;
    const monthConvs = Number(hostActivity?.monthConvs) || 0;
    if (monthConvs > 0 || totalConvs > 0) {
      const convVal = monthConvs > 0
        ? (totalConvs > monthConvs ? `${monthConvs} 次（累计 ${totalConvs} 次）` : `${monthConvs} 次`)
        : `累计 ${totalConvs} 次`;
      rows.push(['本月对话', convVal, '仅统计本机新建与活跃会话目录数，不读取对话正文']);
    }
    const peakWindow = typeof hostActivity?.peakWindow === 'string' && /^\d{2}:\d{2}–\d{2}:\d{2}$/.test(hostActivity.peakWindow)
      ? hostActivity.peakWindow
      : '';
    const lateNight = Number(hostActivity?.monthLateNight) || 0;
    if (peakWindow || lateNight > 0) {
      const slotVal = peakWindow
        ? (lateNight > 0 ? `${peakWindow} · 深夜 ${lateNight} 次` : peakWindow)
        : `深夜出没 ${lateNight} 次`;
      rows.push(['常驻时段', slotVal, '按本机历史会话时间戳自动拟合最活跃 4 小时窗口与 23:00–05:00 深夜次数']);
    }
    const originDate = [hostFirstRunDate, s.firstSeenDate].filter(validDate).sort()[0];
    if (originDate) {
      const daysTogether = Math.floor((Date.parse(today) - Date.parse(originDate)) / 86400000) + 1;
      const duration = daysTogether >= 1 ? ' · 已相伴 ' + daysTogether + ' 天' : '';
      rows.push(['哈基米手记', '第一次出航是 ' + originDate + duration, '']);
    }
    return rows;
  }

  function draw(canvas, s, hostFirstRunDate, hostActiveDates, hostActivity) {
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
    report(s, hostFirstRunDate, hostActiveDates, hostActivity).forEach(([k, v], i) => {
      ctx.font = '16px sans-serif';
      ctx.fillStyle = accent;
      ctx.fillText(k, 46, 165 + i * 46);
      ctx.fillStyle = fg;
      ctx.fillText(v, 142, 165 + i * 46, 316);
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
  function mount(context) {
    let hostFirstRunDate = '';
    let hostActiveDates = [];
    let hostActivity = null;
    let state, revision, fab, dialog, timer, dirty, busy, inFlightSave, stopped, unread, queuedAction, attemptedKey;
    let lastInteraction = -Infinity, lastVisit = '', tab = 'report', warning = '', failed = false, retryDelay = 0;
    let localConsentFallback = null;
    let releaseDialog, releaseFab;
    const off = [], pending = [], unsavedEvents = [];
    let conflicts = 0, pendingBatch;
    function resetJournal() {
      pendingBatch = null;
      unsavedEvents.length = 0;
      conflicts = 0;
    }
    const deletionKey = 'hu-chronicle-deletion-pending';
    let generation = 0, activeRequest, consentEpoch = 0;
    let consented = hub.getSettings?.()?.chronicleConsent === true;
    let deletionPending = false;
    try { deletionPending = window.localStorage?.getItem(deletionKey) === '1'; } catch {}
    function setDeletionPending(value) {
      deletionPending = Boolean(value);
      try {
        if (deletionPending) window.localStorage?.setItem(deletionKey, '1');
        else window.localStorage?.removeItem(deletionKey);
      } catch {}
      hub.emit('chronicle:deletion-state', { pending: deletionPending, generation });
    }
    const isConsented = () => {
      if (deletionPending || localConsentFallback === false) return false;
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
              '<li>在本机记录交互次数、匿名项目哈希与成就，读取 Antigravity 安装与会话目录时间戳，用于统计本月活跃与连续天数、本月对话次数及常驻 4 小时活跃时段。</li>' +
              '<li>绝不读取任何聊天正文、代码内容或具体本地路径，所有统计仅保存在本机 <code>chronicle.json</code>，永不上传网络。</li>' +
              '<li>开启后你随时可在此弹窗底部或设置页一键「撤回授权」，撤回后立即停止统计，若本地服务离线，将在恢复连接后重试删除日志。</li>' +
            '</ul>' +
            '<footer>' + button('close', '暂不开启') + (deletionPending ? '等待本地日志删除确认' : button('consent-accept', '同意并开启航行日志')) + '</footer>' +
          '</div>';
        dialog.innerHTML = '<section><header><strong><span class="hc-head-star">✦</span>宇宙航行日志</strong>' +
          button('close', '×', 'class="hc-close" aria-label="关闭" title="关闭"') +
          '</header>' + consentHtml + '</section>';
        context?.ownTree(dialog);
        return;
      }
      const selected = key => 'aria-pressed="' + (tab === key) + '"';
      let content = '';
      if (state && tab === 'report') {
        content = report(state, hostFirstRunDate, hostActiveDates, hostActivity).map(([k, v, tip]) => {
          const tipAttr = tip ? ' title="' + hub.escHtml(tip) + '"' : '';
          return '<div class="hc-line"' + tipAttr + '><span>' + k + '</span><b>' + hub.escHtml(v) + '</b></div>';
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
      const openingReport = tab === 'report' && !dialog.querySelector?.('.hc-line');
      const statusHtml = warning
        ? '<p role="status"><span>' + warning + '</span>' + (failed ? button('retry', '立即重试') : '') + '</p>'
        : !state ? '<p>读取本地记录…</p>' : '';
      dialog.innerHTML = '<section><header><strong><span class="hc-head-star">✦</span>宇宙航行日志</strong>' +
        button('close', '×', 'class="hc-close" aria-label="关闭" title="关闭"') +
        '</header><nav>' + button('report', '航行月报', selected('report')) + button('badges', '隐藏成就', selected('badges')) +
        '</nav>' + content + statusHtml + '</section>';
      if (openingReport) dialog.querySelectorAll?.('.hc-line').forEach(row => {
        if (!['本月活跃', '本月对话'].includes(row.querySelector('span')?.textContent)) return;
        const el = row.querySelector('b');
        renderNumberFlow(el, el.textContent, {
          animateFrom: el.textContent.replace(/\d/g, '0'),
        });
      });
      context?.ownTree(dialog);
      if (tab === 'preview' && state) draw(dialog.querySelector('canvas'), state, hostFirstRunDate, hostActiveDates, hostActivity);
    }

    function close() {
      releaseDialog?.();
      releaseDialog = null;
      dialog?.close?.();
      dialog?.remove();
      dialog = null;
    }

    function resetActivity() {
      generation++;
      activeRequest?.abort();
      activeRequest = null;
      busy = inFlightSave = false;
      queuedAction = attemptedKey = null;
      revision = undefined;
      state = lastContext = null;
      lastVisit = '';
      hostActiveDates = [];
      hostFirstRunDate = '';
      hostActivity = null;
      window.clearTimeout(timer);
      timer = 0;
      retryDelay = 0;
      dirty = false;
      pending.length = 0;
      resetJournal();
      unread = false;
      warning = '';
      failed = false;
      fab?.removeAttribute('data-unread');
    }

    function revokeConsent() {
      resetActivity();
      consented = false;
      setDeletionPending(true);
      persistConsent(false);
      if (hub.getApiBase() && hub.getApiToken()) {
        void sync('revoke-clear');
      } else {
        retryDelay = 5000;
        schedule(retryDelay, 'revoke-clear');
      }
      render();
    }

    function open() {
      if (dialog) return;
      unread = false;
      fab?.removeAttribute('data-unread');
      tab = 'report';
      dialog = document.createElement('dialog');
      context?.own(dialog);
      dialog.id = 'hu-chronicle-modal';
      dialog.classList.add('notranslate');
      dialog.setAttribute('aria-label', '宇宙航行日志');
      document.body.appendChild(dialog);
      const onClick = e => {
        const btn = e.target.closest('[data-act]');
        const action = btn?.dataset.act || btn?.getAttribute?.('data-act');
        if (e.target === dialog || action === 'close') return close();
        if (action === 'consent-accept' && !deletionPending) {
          consented = true;
          persistConsent(true);
          tab = 'report';
          render();
          void sync('load');
          scan();
          heroVisible(false);
          return;
        }
        if (action === 'retry') { conflicts = 0; return void sync(syncAction()); }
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
          context?.own(a);
          a.href = dialog.querySelector('canvas').toDataURL('image/png');
          a.download = 'Hakimi-' + dateKey() + '.png';
          a.click();
          return;
        }
        tab = action;
        render();
      };
      if (context) releaseDialog = context.listen(dialog, 'click', onClick);
      else dialog.addEventListener('click', onClick);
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
      if (action === 'revoke-clear' ? !deletionPending : !isConsented()) return;
      window.clearTimeout(timer);
      const scheduled = generation;
      timer = window.setTimeout(() => {
        if (scheduled === generation) void sync(action);
      }, delayMs);
    }

    function record(event, value, now = Date.now()) {
      if (!isConsented()) return;
      if (!state) {
        if (pending.length < 64) pending.push([event, value, now]);
        return;
      }
      const before = Object.keys(state.achievements).length;
      if (!observe(state, event, value, now)) return;
      unsavedEvents.push([event, value, now]);
      if (unsavedEvents.length > 64) unsavedEvents.shift();
      if (!dialog && Object.keys(state.achievements).length > before) {
        unread = true;
        fab?.setAttribute('data-unread', '1');
      }
      dirty = true;
      if (conflicts < 3) schedule();
      if (dialog && tab !== 'preview') render();
    }

    async function sync(action) {
      if (stopped || !hub.getApiBase() || !hub.getApiToken()) return;
      if (action === 'revoke-clear' ? !deletionPending : !isConsented()) return;
      if (action === 'save' && conflicts >= 3) return;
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
        headers['X-Chronicle-Epoch'] = String(consentEpoch);
        body = JSON.stringify(action === 'pause' ? (state.paused ? { paused: false } : { ...state, paused: true }) : state);
      }
      const started = generation;
      activeRequest = new AbortController();
      busy = true;
      inFlightSave = action === 'save';
      // Events recorded after serialization belong to the next revision.
      let submitted = unsavedEvents.at(-1);
      if (inFlightSave) {
        // Retry the exact snapshot first, even if newer events have arrived.
        pendingBatch ??= {
          id: window.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2),
          body, submitted,
        };
        headers['X-Chronicle-Batch-Id'] = pendingBatch.id;
        ({ body, submitted } = pendingBatch);
      } else if (method === 'DELETE') pendingBatch = null;
      const wasDirty = dirty;
      const hadWarning = Boolean(warning);
      dirty = inFlightSave && submitted !== unsavedEvents.at(-1);
      try {
        if (method === 'GET' && window.__AGY_ORBITAL_INTERNAL__?.flushConsent) {
          const pendingSync = window.__AGY_ORBITAL_INTERNAL__.flushConsent();
          const synced = pendingSync === true || await pendingSync;
          if (stopped || started !== generation || !isConsented()) return;
          if (synced === false) throw Error();
        }
        const res = await fetch(hub.getApiBase() + '/api/chronicle', {
          method, headers, body, cache: 'no-store', signal: AbortSignal.any([activeRequest.signal, AbortSignal.timeout(6000)]),
        });
        const data = await res.json();
        if (stopped || started !== generation) return;
        consentEpoch = data.consentEpoch ?? data.state?.consentEpoch ?? consentEpoch;
        if (data.error === 'consent_epoch_mismatch') {
          resetActivity();
          if (isConsented()) void sync('load');
          return;
        }
        if (!data.ok && res.status !== 409) throw new Error();
        if (action === 'revoke-clear') {
          if (!res.ok || data?.ok !== true) throw Error();
          setDeletionPending(false);
        }
        if (action === 'save') pendingBatch = null;
        revision = data.revision;
        failed = false;
        retryDelay = 0;
        window.clearTimeout(timer);
        timer = 0;
        if (action === 'revoke-clear' || !isConsented()) {
          hostFirstRunDate = '';
          hostActiveDates = [];
          hostActivity = null;
          resetJournal();
          state = null;
          dirty = false;
          unread = false;
          warning = '';
          fab?.removeAttribute('data-unread');
          updateStar();
          render();
          return;
        }
        hostFirstRunDate = validDate(data.hostFirstRunDate) ? data.hostFirstRunDate : '';
        hostActiveDates = Array.isArray(data.hostActiveDates) ? data.hostActiveDates.filter(validDate) : [];
        hostActivity = data.hostActivity && typeof data.hostActivity === 'object' ? data.hostActivity : null;
        warning = res.status === 409 ? '另一窗口已更新，已重新载入。' : '';
        const wasPaused = state?.paused;
        if (action === 'save' && res.status === 409 && !data.state.paused && data.status !== 'paused') {
          state = data.state;
          dirty = false;
          for (const args of unsavedEvents) {
            if (observe(state, ...args)) dirty = true;
          }
          if (!dirty) resetJournal();
          else if (++conflicts >= 3) {
            failed = true;
            warning = '多个窗口持续更新，已暂停自动保存，请稍后重试。';
          } else warning = '另一窗口已更新，已合并本地活动，等待保存。';
        } else if (action === 'save' && dirty && !data.state.paused && data.status !== 'paused') {
          // A full journal may already have evicted the submitted prefix.
          unsavedEvents.splice(0, unsavedEvents.indexOf(submitted) + 1);
          if (data.duplicate) {
            state = data.state;
            dirty = false;
            for (const args of unsavedEvents) if (observe(state, ...args)) dirty = true;
            if (!dirty) resetJournal();
          }
          conflicts = 0;
        } else {
          state = data.state;
          dirty = false;
          resetJournal();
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
        if (stopped || started !== generation) return;
        if (action === 'revoke-clear' || !isConsented()) return;
        dirty ||= wasDirty;
        failed = true;
        warning = '本地日志暂时不可用，请稍后重试。';
        render();
      } finally {
        if (started !== generation) return;
        activeRequest = null;
        busy = false;
        inFlightSave = false;
        if (!stopped && queuedAction) {
          const next = queuedAction;
          queuedAction = null;
          void sync(next);
        } else if (!stopped && deletionPending) {
          retryDelay = retryDelay ? Math.min(30000, retryDelay * 3) : 5000;
          schedule(retryDelay, 'revoke-clear');
        } else if (!stopped && isConsented() && dirty && !failed) {
          schedule();
        } else if (!stopped && isConsented() && failed && conflicts < 3 && (dirty || !state) && retryDelay < 30000) {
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
        releaseFab?.();
        fab?.remove();
        fab = document.createElement('button');
        context?.own(fab);
        fab.id = 'hu-chronicle-fab';
        fab.classList.add('notranslate');
        fab.type = 'button';
        fab.textContent = '✦ 航行日志';
        if (unread) fab.setAttribute('data-unread', '1');
        if (context) releaseFab = context.listen(fab, 'click', open);
        else fab.addEventListener('click', open);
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
      if (deletionPending) activeRequest?.abort();
      stopped = true;
      if (observer) observer.disconnect();
      window.clearTimeout(timer);
      for (const unsubscribe of off) unsubscribe();
      window.removeEventListener('keydown', key, true);
      releaseFab?.();
      fab?.remove();
      close();
      scan = dispose = null;
    };
    window.addEventListener('keydown', key, true);
    off.push(hub.on('settings:changed', settings => {
      if (stopped || !Object.hasOwn(settings || {}, 'chronicleConsent')) return;
      const next = settings.chronicleConsent === true;
      if (next === consented) return;
      consented = localConsentFallback = next;
      resetActivity();
      if (next) {
        if (deletionPending) setDeletionPending(false);
        void sync('load');
        scan();
      }
      render();
    }));
    off.push(hub.on('bridge:updated', () => {
      if (stopped) return;
      if (deletionPending) {
        retryDelay = 0;
        window.clearTimeout(timer);
        timer = 0;
        return void sync('revoke-clear');
      }
      if (!isConsented()) return;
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
      if (!lastVisit.startsWith(dateKey())) scan();
      record('interaction', null, now);
    });
    off.push(hub.on('visibility:changed', () => { if (!document.hidden) scan(); }));
    if (deletionPending) {
      consented = false;
      setDeletionPending(true);
      persistConsent(false);
      if (hub.getApiBase() && hub.getApiToken()) void sync('revoke-clear');
      else {
        retryDelay = 5000;
        schedule(retryDelay, 'revoke-clear');
      }
    } else if (isConsented()) {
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
