(function createSettings(state) {
  const {
    fetchUpdate, ORB_STAGE_VERSION, SETTINGS_VIEW_ID, hub, clearTimer, closeSettings, escapeHtml,
    getSettings, craft, boostModules, setText, SETTINGS_COPY, getAvailableGuests, GUEST_CATALOG,
    isReducedMotion, STATUSBAR_COPY, markChronicleDeletePending, getInternalBridge,
    runChronicleFallbackDelete, bindCopy, toggleDiagnostics, readRect, playBootIntro, syncCanaryBadge,
  } = state;

  let revokeChronArmTimer = null;
  let settingsView = null;
  let updateBusy = false;
  let updateSequence = 0;
  const requestUpdate = async (action, force = false) => {
    if (!settingsView || updateBusy) return;
    const check = settingsView.querySelector('[data-settings-check-update]');
    const apply = settingsView.querySelector('[data-settings-apply-update]');
    const hint = settingsView.querySelector('[data-update-hint]');
    if (!check || !apply || !hint) return;
    const installing = action === 'apply';
    const version = apply.getAttribute('data-version');
    if (installing && !version) return;
    const seq = ++updateSequence;
    if (action !== 'status') {
      updateBusy = check.disabled = apply.disabled = true;
      if (installing) apply.textContent = '更新中…';
      else check.textContent = '检查中…';
    }
    try {
      const result = await fetchUpdate(action, force, version);
      const formatInstalledText = (res) => {
        const hot = res.hotReloaded !== false;
        const base = '已更新至 v' + res.version + (hot ? (res.restartRequired ? ' 并热重载前端' : ' 并热重载') : '，等待窗口重载');
        return res.restartRequired
          ? base + '（后台服务仍为 v' + (res.runningVersion || ORB_STAGE_VERSION) + '，重启客户端后生效）'
          : base;
      };
      // Injection replaces this stage before the apply response arrives.
      if (seq !== updateSequence) {
        if (installing && result.ok && window.__HAKIMI_UNIVERSE_VERSION__ === result.version) {
          const msg = formatInstalledText(result);
          const liveHint = document.getElementById(SETTINGS_VIEW_ID)?.querySelector('[data-update-hint]');
          window.__HAKIMI_UNIVERSE_HUB__?.toast(msg, { tone: 'ok' });
          if (liveHint) liveHint.textContent = msg;
        }
        return;
      }
      if (!result.ok) throw Error();
      if (installing) {
        hint.textContent = formatInstalledText(result);
      } else if (result.latestVersion) {
        hint.textContent = result.updateAvailable === true ? '发现新版本 v' + result.latestVersion : '已是最新 v' + ORB_STAGE_VERSION;
      }
      if (installing) hub.toast(hint.textContent, { tone: 'ok' });
      else if (action === 'check' && force && result.latestVersion) {
        if (result.updateAvailable === true) hub.toast('发现新版本 v' + result.latestVersion, { tone: 'info' });
        else hub.toast('已是最新版本 v' + ORB_STAGE_VERSION, { tone: 'ok' });
      }
      if (!installing && result.updateAvailable === true) {
        apply.setAttribute('data-version', result.latestVersion);
        apply.textContent = '更新至 v' + result.latestVersion;
        apply.removeAttribute('data-hidden');
      } else {
        apply.removeAttribute('data-version');
        apply.setAttribute('data-hidden', '1');
      }
    } catch {
      if (seq !== updateSequence || action === 'status') return;
      hint.textContent = installing ? '更新失败，请检查网络、校验文件和安装权限' : '检查失败：网络受限或服务未连接';
      if (installing || force) hub.toast(hint.textContent, { tone: 'warn' });
      if (installing) apply.textContent = '更新至 v' + version;
      else {
        apply.removeAttribute('data-version');
        apply.setAttribute('data-hidden', '1');
      }
    } finally {
      if (seq === updateSequence) {
        updateBusy = check.disabled = apply.disabled = false;
        check.textContent = '检查更新';
      }
    }
  };

  let archivedItems = [];
  let archivedTruncated = false;
  let archivedStatus = 'idle', archivedError = '';
  let archivedPagesScanned = 0, archivedTruncatedReason = '';
  let archivedMutationRev = 0, archivedLoadSeq = 0;
  let archiveController = null;
  let archiveNavTimer = null;
  let archiveSearchTimer = null;

  let glassRaf = null;

  const archiveSignal = () => (archiveController ??= new AbortController()).signal;
  const cancelSettingsWork = () => {
    archiveController?.abort();
    archiveController = null;
    archivedStatus = 'idle';
    archivedError = '';
    archivedPagesScanned = 0;
    archivedTruncatedReason = '';
    archivedTruncated = false;
    archiveNavTimer = clearTimer(archiveNavTimer, false);
    archiveSearchTimer = clearTimer(archiveSearchTimer, false);
    updateSequence++;
    revokeChronArmTimer = clearTimer(revokeChronArmTimer, false);
    if (glassRaf !== null) window.cancelAnimationFrame(glassRaf);
    glassRaf = null;
  };

  const formatArchivedTime = (raw) => {
    if (!raw) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    const now = new Date();
    if (d.getFullYear() === now.getFullYear()) {
      return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const openConversationPath = (id, projectId) => {
    const targetUrl = '/c/' + encodeURIComponent(id) + (projectId ? '?project=' + encodeURIComponent(projectId) : '');
    closeSettings();
    try {
      const before = window.location.pathname + window.location.search;
      window.history.pushState({}, '', targetUrl);
      window.dispatchEvent(new PopStateEvent('popstate'));
      archiveNavTimer = clearTimer(archiveNavTimer, false);
      archiveNavTimer = window.setTimeout(() => {
        archiveNavTimer = null;
        const cur = window.location.pathname + window.location.search;
        if (cur === before) window.location.assign(targetUrl);
      }, 120);
    } catch {
      try { window.location.assign(targetUrl); } catch {}
    }
  };

  const formatArchivedHint = () => archivedTruncated
    ? `已扫描${archivedPagesScanned ? `前 ${archivedPagesScanned} 页` : '部分历史'}找到 ${archivedItems.length} 条已归档会话（部分结果，可点右侧「宿主搜索」查找全部）`
    : `共找到 ${archivedItems.length} 条已归档历史会话，点击直达或恢复到侧边栏`;

  const renderArchivedList = (view) => {
    if (!view) return;
    const listEl = view.querySelector('[data-archived-list="1"]');
    const countEl = view.querySelector('[data-archived-count="1"]');
    const filterEl = view.querySelector('[data-archived-filter="1"]');
    if (!listEl || !countEl) return;
    if (archivedStatus === 'loading') {
      countEl.textContent = '读取中';
      listEl.innerHTML = '<div class="orb-archived-empty">正在读取已归档对话…</div>';
      return;
    }
    if (archivedStatus === 'error') {
      countEl.textContent = '不可用';
      listEl.innerHTML = `<div class="orb-archived-empty">${escapeHtml(archivedError)}</div>`;
      return;
    }
    const q = String(filterEl?.value || '').trim().toLowerCase();
    const shown = q ? archivedItems.filter((it) => it.title.toLowerCase().includes(q)) : archivedItems;
    countEl.textContent = archivedTruncated ? `已载入 ${shown.length} 条（部分）` : `共 ${shown.length} 条`;
    if (!shown.length) {
      const emptyMsg = archivedItems.length
        ? '没有匹配的归档对话'
        : (archivedTruncated ? `${archivedPagesScanned ? `前 ${archivedPagesScanned} 页` : '当前扫描范围内'}未找到已归档对话，请点击右上角「宿主搜索」查看全部历史` : '当前没有已归档的对话');
      listEl.innerHTML = `<div class="orb-archived-empty">${emptyMsg}</div>`;
      return;
    }
    listEl.innerHTML = shown.map((it) =>
      '<div class="orb-archived-item">' +
        `<button type="button" class="orb-archived-open" data-archived-open="${escapeHtml(it.id)}" data-archived-project="${escapeHtml(it.projectId || '')}">` +
          `<span class="orb-archived-title">${escapeHtml(it.title)}</span>` +
          `<span class="orb-archived-time">${escapeHtml(formatArchivedTime(it.updateTime))}</span>` +
        '</button>' +
        `<button type="button" class="orb-sv-btn orb-sv-btn-sm" data-archived-restore="${escapeHtml(it.id)}">恢复</button>` +
      '</div>'
    ).join('');
  };

  const loadArchivedConversations = async (view) => {
    if (!view) return;
    const hint = view.querySelector('[data-archived-hint="1"]');
    const signal = archiveSignal();
    const reqSeq = ++archivedLoadSeq;
    const startMutRev = archivedMutationRev;
    const stale = () => {
      if (signal.aborted || reqSeq !== archivedLoadSeq) return true;
      if (archivedMutationRev === startMutRev) return false;
      if (state.settingsOpen && view.querySelector('[data-archived-panel="1"]')?.getAttribute('data-hidden') !== '1') {
        void loadArchivedConversations(view);
      }
      return true;
    };
    archivedStatus = 'loading';
    if (hint) hint.textContent = '';
    renderArchivedList(view);
    try {
      const base = window.__HAKIMI_UNIVERSE_API_BASE__;
      const token = window.__HAKIMI_UNIVERSE_API_TOKEN__;
      if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !token) throw Error('本地桥接未连接');
      const res = await fetch(base + '/api/archived', {
        signal,
        method: 'GET',
        headers: { Authorization: 'Bearer ' + token },
        redirect: 'error',
      });
      if (signal.aborted) return;
      const data = await res.json();
      if (stale()) return;
      if (!data?.ok || res.ok === false) throw Error(data?.error || '读取失败');
      archivedStatus = 'loaded';
      archivedError = '';
      archivedPagesScanned = Number.isSafeInteger(data.pagesScanned) && data.pagesScanned > 0 ? data.pagesScanned : 0;
      archivedTruncatedReason = data.truncatedReason || '';
      archivedItems = Array.isArray(data.items) ? data.items : [];
      archivedTruncated = Boolean(data.truncated || archivedTruncatedReason);
      if (hint) hint.textContent = formatArchivedHint();
      renderArchivedList(view);
    } catch (err) {
      if (stale()) return;
      archivedStatus = 'error';
      archivedError = err?.message || '无法读取已归档对话，请点击右侧「宿主搜索」查看';
      renderArchivedList(view);
    }
  };

  const bindArchivedControls = (view) => {
    const toggleBtn = view.querySelector('[data-settings-archived-toggle="1"]');
    const searchBtn = view.querySelector('[data-settings-archived-search="1"]');
    const panel = view.querySelector('[data-archived-panel="1"]');
    const filterEl = view.querySelector('[data-archived-filter="1"]');
    const refreshBtn = view.querySelector('[data-archived-refresh="1"]');
    const listEl = view.querySelector('[data-archived-list="1"]');

    toggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!panel) return;
      const opening = panel.getAttribute('data-hidden') === '1';
      if (opening) {
        panel.removeAttribute('data-hidden');
        toggleBtn.textContent = '收起列表';
        loadArchivedConversations(view);
      } else {
        panel.setAttribute('data-hidden', '1');
        toggleBtn.textContent = '查看已归档';
      }
    });

    searchBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeSettings();
      archiveSearchTimer = clearTimer(archiveSearchTimer, false);
      archiveSearchTimer = window.setTimeout(() => {
        archiveSearchTimer = null;
        const btn = document.querySelector('[data-testid="sidebar-search-button"]');
        if (btn && typeof btn.click === 'function') btn.click();
      }, 40);
    });

    filterEl?.addEventListener('input', () => renderArchivedList(view));
    refreshBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      loadArchivedConversations(view);
    });

    listEl?.addEventListener('click', async (e) => {
      const restoreBtn = e.target?.closest?.('[data-archived-restore]');
      if (restoreBtn) {
        e.stopPropagation();
        const id = restoreBtn.getAttribute('data-archived-restore');
        if (!id) return;
        const signal = archiveSignal();
        restoreBtn.disabled = true;
        restoreBtn.textContent = '恢复中…';
        try {
          const base = window.__HAKIMI_UNIVERSE_API_BASE__;
          const token = window.__HAKIMI_UNIVERSE_API_TOKEN__;
          const res = await fetch(base + '/api/archived/unarchive', {
            signal,
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
            redirect: 'error',
            body: JSON.stringify({ id }),
          });
          if (signal.aborted) return;
          const data = await res.json();
          if (signal.aborted) return;
          if (!data?.ok) throw Error(data?.error || '恢复失败');
          archivedMutationRev++;
          archivedItems = archivedItems.filter((it) => it.id !== id);
          renderArchivedList(view);
          const hint = view.querySelector('[data-archived-hint="1"]');
          if (hint && archivedStatus === 'loaded') hint.textContent = formatArchivedHint();
          hub.toast('已恢复对话到侧边栏', { tone: 'ok' });
        } catch {
          if (signal.aborted) return;
          restoreBtn.disabled = false;
          restoreBtn.textContent = '恢复';
          hub.toast('恢复归档失败，请稍后重试', { tone: 'warn' });
        }
        return;
      }
      const openBtn = e.target?.closest?.('[data-archived-open]');
      if (openBtn) {
        e.stopPropagation();
        openConversationPath(openBtn.getAttribute('data-archived-open'), openBtn.getAttribute('data-archived-project') || '');
      }
    });
  };

  const bindUpdateButtons = view => {
    view.querySelector('[data-settings-check-update]')?.addEventListener('click', () => requestUpdate('check', true));
    view.querySelector('[data-settings-apply-update]')?.addEventListener('click', () => requestUpdate('apply'));
  };

  const syncTabLens = (instant = false) => {
    if (!settingsView) return;
    const nav = settingsView.querySelector('.hu-sv-tabs');
    const lens = nav && nav.querySelector('.hu-tab-lens');
    const activeBtn = nav && nav.querySelector('.hu-sv-tab[data-active="1"]');
    if (!nav || !lens || !activeBtn) return;
    const x = activeBtn.offsetLeft;
    const w = activeBtn.offsetWidth;
    if (w <= 0) return;
    if (instant) lens.classList.add('is-instant');
    lens.style.setProperty('--hu-lens-x', `${x}px`);
    lens.style.setProperty('--hu-lens-w', `${w}px`);
    lens.setAttribute('data-ready', '1');
    if (instant) {
      void lens.offsetWidth;
      lens.classList.remove('is-instant');
    }
  };

  const syncSettingsViewUi = () => {
    if (!settingsView) return;
    const s = getSettings();

    const activeElement = craft.selectedElement();
    const elCards = settingsView.querySelectorAll('.orb-element-card');
    for (let i = 0; i < elCards.length; i += 1) {
      const card = elCards[i];
      const want = card.getAttribute('data-el') === activeElement ? '1' : '0';
      if (card.getAttribute('data-active') !== want) card.setAttribute('data-active', want);
    }

    const toggles = settingsView.querySelectorAll('.orb-toggle-switch[data-setting]');
    for (let i = 0; i < toggles.length; i += 1) {
      const btn = toggles[i];
      const key = btn.getAttribute('data-setting');
      const on =
        key === 'enabled'
          ? s.enabled !== false
          : key === 'resumeLastSession'
            ? s.resumeLastSession !== false
            : key && key.startsWith('feat')
              ? s[key] !== false
              : Boolean(s[key]);
      const checked = on ? 'true' : 'false';
      if (btn.getAttribute('aria-checked') !== checked) btn.setAttribute('aria-checked', checked);
    }

    const featKeys = boostModules;
    const logBtn = settingsView.querySelector('[data-chronicle-open]');
    if (logBtn) logBtn.disabled = s.featChronicle === false;
    const featOnCount = featKeys.reduce((acc, k) => acc + (s[k] !== false ? 1 : 0), 0);
    const featCountBadge = settingsView.querySelector('[data-hu-feat-count="1"]');
    if (featCountBadge) setText(featCountBadge, `${featOnCount}/${featKeys.length}`);
    const featStatusPill = settingsView.querySelector('[data-hu-feat-status="1"]');
    if (featStatusPill) {
      setText(featStatusPill, featOnCount > 0 ? `${featOnCount} / ${featKeys.length} ACTIVE` : 'ALL OFF');
      featStatusPill.setAttribute('data-online', featOnCount > 0 ? '1' : '0');
    }

    const masterBadge = settingsView.querySelector('[data-master-state="1"]');
    if (masterBadge) {
      const on = state.skinActive && s.enabled !== false;
      setText(masterBadge, on ? 'ONLINE' : 'STANDBY');
      masterBadge.setAttribute('data-online', on ? '1' : '0');
    }

    const getEffectiveSkyMode = (cfg) => {
      const raw = (cfg && cfg.pixelSkyMode) || 'starfield';
      return raw === 'auto' && !(cfg && cfg.weatherConsent === true) ? 'starfield' : raw;
    };
    const segBtns = settingsView.querySelectorAll('.orb-seg-btn[data-setting]');
    for (let i = 0; i < segBtns.length; i += 1) {
      const btn = segBtns[i];
      const key = btn.getAttribute('data-setting');
      const curVal =
        ['accessMode', 'heroStageMode', 'terminalRenderer', 'pixelPolarity',
          'layoutDensity', 'toneTemp', 'commandDeckHotkey'].includes(key)
          ? s[key]
          : key === 'pixelSkyCombined'
            ? (s.pixelSky === false ? 'off' : getEffectiveSkyMode(s))
            : key === 'bootIntroStyle'
              ? (s.bootIntroStyle === 'pixel-globe' ? 'pixel-globe' : 'crt')
              : '';
      const want = btn.getAttribute('data-val') === curVal ? '1' : '0';
      if (btn.getAttribute('data-active') !== want) btn.setAttribute('data-active', want);
      btn.setAttribute('aria-pressed', String(want === '1'));
    }
    for (const select of settingsView.querySelectorAll('select[data-setting]')) {
      const value = s[select.getAttribute('data-setting')];
      if (select.value !== value) select.value = value;
      select.disabled = !s.dayNightEnabled;
    }
    const dayNightPair = settingsView.querySelector('[data-day-night-pair="1"]');
    if (dayNightPair) dayNightPair.setAttribute('data-hidden', s.dayNightEnabled ? '0' : '1');
    const pxPolarityRow = settingsView.querySelector('[data-px-polarity-row="1"]');
    if (pxPolarityRow) pxPolarityRow.setAttribute('data-hidden', s.element === 'pixel' ? '0' : '1');
    const revokeWeatherBtn = settingsView.querySelector('[data-revoke-weather="1"]');
    if (revokeWeatherBtn) revokeWeatherBtn.setAttribute('data-hidden', s.weatherConsent === true ? '0' : '1');
    const weatherConsentBox = settingsView.querySelector('[data-consent="weather"]');
    if (weatherConsentBox && s.weatherConsent === true) weatherConsentBox.setAttribute('data-hidden', '1');
    const revokeChronicleBtn = settingsView.querySelector('[data-revoke-chronicle="1"]');
    if (revokeChronicleBtn) revokeChronicleBtn.setAttribute('data-hidden', s.chronicleConsent === true ? '0' : '1');

    updateSettingsLiveStageUi();

    const permHint = settingsView.querySelector('[data-perm-hint="1"]');
    if (permHint) {
      const np = state.lastNativePermission;
      const nativeText = np.detected
        ? `${SETTINGS_COPY.accessDetectedPrefix || 'Detected: '}${np.label}${SETTINGS_COPY.accessDetectedSuffix || ' -> '}${np.tier === 'full' ? 'TURBO' : 'STD'}`
        : String(SETTINGS_COPY.accessModeDefaultHint || 'Auto-syncs with native permission mode');
      setText(permHint, nativeText);
    }

    const guestHint = settingsView.querySelector('[data-guest-hint="1"]');
    if (guestHint) {
      const avail = getAvailableGuests();
      const availLabels = avail.map((id) => (GUEST_CATALOG[id] && GUEST_CATALOG[id].name) || id);
      setText(
        guestHint,
        avail.length > 0
          ? `${SETTINGS_COPY.guestLoadedPrefix || ''}${avail.length}${SETTINGS_COPY.guestLoadedMid || ' ('}${availLabels.join(' / ')}${SETTINGS_COPY.guestLoadedSuffix || ')'}`
          : String(SETTINGS_COPY.guestEmptyHint || 'Drop guest-claude*.webp / guest-gpt*.webp / guest-deepseek*.webp into assets/guests/'),
      );
    }
  };

  let stopDemo = () => {};
  let svPreviewSky = null;
  let svPreviewGlobe = null;

  const destroySettingsPreviewEngines = () => {
    stopDemo();
    stopDemo = () => {};
    if (svPreviewSky && typeof svPreviewSky.destroy === 'function') {
      try { svPreviewSky.destroy(); } catch {}
    }
    svPreviewSky = null;
    if (svPreviewGlobe && typeof svPreviewGlobe.destroy === 'function') {
      try { svPreviewGlobe.destroy(); } catch {}
    }
    svPreviewGlobe = null;
  };


  const updateSettingsLiveStageUi = () => {
    if (!settingsView) return;
    const stage = settingsView.querySelector('[data-sv-live-stage="1"]');
    if (!stage) return;
    const s = getSettings();
    const skyOff = s.pixelSky === false;
    stage.setAttribute('data-sky-off', skyOff ? '1' : '0');
    const palMap = SETTINGS_COPY.palettes || {};
    const palEl = stage.querySelector('[data-sv-live-palette="1"]');
    if (palEl) {
      const baseName = palMap[s.element]?.name || '[Ne] 10 · 氖霓虹';
      const polarityLabels = {
        ink: SETTINGS_COPY.pixelPolarityInk || '黑曜墨纸',
        blueprint: SETTINGS_COPY.pixelPolarityBlueprint || '氰版蓝图',
      };
      const suffix = s.element === 'pixel' ? ` · ${polarityLabels[s.pixelPolarity] || polarityLabels.ink}` : '';
      setText(palEl, `${baseName}${suffix}`);
    }
    const skyEl = stage.querySelector('[data-sv-live-sky="1"]');
    if (skyEl) {
      const skyLabel = skyOff
        ? 'SKY: OFF'
        : `SKY: ${(svPreviewSky && typeof svPreviewSky.getLabel === 'function' ? svPreviewSky.getLabel() : String(s.pixelSkyMode || 'starfield').toUpperCase())}`;
      setText(skyEl, skyLabel);
    }
  };

  const syncSettingsPreviewEngines = () => {
    const s = getSettings();
    const motionOk = !isReducedMotion();
    const activeTab = settingsView ? (settingsView.getAttribute('data-hu-active-tab') || 'skin') : 'skin';
    if (!state.settingsOpen || activeTab !== 'skin') stopDemo();
    const previewVisible = Boolean(state.mounted && state.settingsOpen && settingsView &&
      settingsView.getAttribute('data-hidden') !== '1' && activeTab === 'skin' && motionOk);
    if (svPreviewSky) {
      const skyOn = Boolean(previewVisible && s.pixelSky !== false);
      if (skyOn && typeof svPreviewSky.setSize === 'function') {
        const pw = state.lastRightBoxRect ? Math.min(820, Math.max(320, state.lastRightBoxRect.width - 64)) : 720;
        svPreviewSky.setSize(pw, 162);
        if (typeof svPreviewSky.refreshColors === 'function') svPreviewSky.refreshColors();
      }
      if (typeof svPreviewSky.setActive === 'function') svPreviewSky.setActive(skyOn);
      if (!skyOn && typeof svPreviewSky.clear === 'function') svPreviewSky.clear();
    }
    if (svPreviewGlobe) {
      if (previewVisible && typeof svPreviewGlobe.refreshColors === 'function') svPreviewGlobe.refreshColors();
      if (typeof svPreviewGlobe.setActive === 'function') svPreviewGlobe.setActive(previewVisible);
    }
    updateSettingsLiveStageUi();
  };


  const ensureSettingsView = () => {
    let view = document.getElementById(SETTINGS_VIEW_ID);
    if (!view && document.body) {
      const sc = SETTINGS_COPY;
      const pal = sc.palettes && typeof sc.palettes === 'object' ? sc.palettes : {};
      const pairSelect = (key, label) =>
        `<label>${label}<select data-setting="${key}" aria-label="${label}色板">` +
        ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon'].map(id =>
          `<option value="${id}">${escapeHtml(pal[id]?.name || id)}</option>`).join('') + '</select></label>';
      view = document.createElement('section');
      view.id = SETTINGS_VIEW_ID;
      view.className = 'notranslate';
      view.setAttribute('role', 'region');
      view.setAttribute('aria-label', String(sc.ariaLabel || 'Hakimi Orbit Settings'));
      view.setAttribute('aria-hidden', 'true');
      view.setAttribute('data-hidden', '1');
      view.innerHTML =
        '<header class="orb-sv-header">' +
          '<div class="orb-sv-title-group">' +
            '<span class="orb-sv-logo" aria-hidden="true">' +
              '<svg viewBox="0 0 64 64" width="22" height="22" fill="none">' +
                '<defs>' +
                  '<linearGradient id="huSvRing" x1="10" y1="42" x2="54" y2="22" gradientUnits="userSpaceOnUse">' +
                    '<stop offset="0%" stop-color="#b084ff"/>' +
                    '<stop offset="55%" stop-color="#e3a8ff"/>' +
                    '<stop offset="100%" stop-color="#ffba52"/>' +
                  '</linearGradient>' +
                  '<linearGradient id="huSvStar" x1="22" y1="18" x2="42" y2="46" gradientUnits="userSpaceOnUse">' +
                    '<stop offset="0%" stop-color="#ffdd8c"/>' +
                    '<stop offset="100%" stop-color="#ffba52"/>' +
                  '</linearGradient>' +
                '</defs>' +
                '<ellipse cx="32" cy="32" rx="22" ry="9.5" transform="rotate(-26 32 32)" stroke="url(#huSvRing)" stroke-width="3.2"/>' +
                '<path d="M32 16 L35.2 26.8 L46 30 L35.2 33.2 L32 44 L28.8 33.2 L18 30 L28.8 26.8 Z" fill="url(#huSvStar)"/>' +
                '<circle cx="48.5" cy="21" r="3" fill="#b084ff"/>' +
                '<circle cx="17" cy="43.5" r="2.2" fill="#ffba52"/>' +
              '</svg>' +
            '</span>' +
            '<div class="orb-sv-title-meta">' +
              '<div class="orb-sv-title-row">' +
                `<h1 class="orb-sv-title">${escapeHtml(sc.title || 'Hakimi Universe')}</h1>` +
                `<span class="orb-sv-badge">v${escapeHtml(String(window.__HAKIMI_UNIVERSE_VERSION__ || '1.0.0'))}</span>` +
              '</div>' +
              `<p class="orb-sv-sub">${escapeHtml(sc.sub || 'Hakimi Universe control center')}</p>` +
            '</div>' +
          '</div>' +
          '<div class="orb-sv-actions">' +
            `<button type="button" class="orb-sv-btn" data-settings-reset="1">${escapeHtml(sc.reset || 'Reset')}</button>` +
            `<button type="button" class="orb-sv-btn orb-sv-btn-close" data-settings-close="1" aria-label="${escapeHtml(sc.closeAria || 'Close')}">${escapeHtml(sc.close || 'Close')}</button>` +
          '</div>' +
        '</header>' +
        '<nav class="hu-sv-tabs" role="tablist" aria-label="Hakimi Universe 分区">' +
          '<span class="hu-tab-lens" aria-hidden="true"></span>' +
          '<button type="button" class="hu-sv-tab" role="tab" data-hu-tab="skin" data-active="1" aria-selected="true">' +
            `<span class="hu-tab-title">${escapeHtml(sc.tabSkin || '皮肤')}</span>` +
            `<span class="hu-tab-sub">${escapeHtml(sc.tabSkinSub || 'Hakimi Orbit')}</span>` +
          '</button>' +
          '<button type="button" class="hu-sv-tab" role="tab" data-hu-tab="features" data-active="0" aria-selected="false">' +
            `<span class="hu-tab-title">${escapeHtml(sc.tabFeatures || '功能')}</span>` +
            `<span class="hu-tab-sub">${escapeHtml(sc.tabFeaturesSub || 'Hakimi Boost')}</span>` +
            '<span class="hu-tab-count" data-hu-feat-count="1"></span>' +
          '</button>' +
        '</nav>' +
        '<div class="orb-sv-scroll">' +
          '<div class="orb-sv-container">' +
            '<div class="hu-sv-pane" data-hu-pane="skin" data-active="1">' +
            '<section class="orb-sv-section orb-sv-master">' +
              `<div class="orb-sv-sec-head"><h2 class="orb-sv-sec-title">${escapeHtml(sc.masterSecTitle || 'Master Switch')}</h2><span class="orb-sv-sec-tag orb-sv-master-pill" data-master-state="1" data-online="1">ONLINE</span></div>` +
              '<div class="orb-setting-row">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.masterName || 'Enable Orbital Skin')}</span><span class="orb-setting-hint">${escapeHtml(sc.masterHint || 'Standalone plugin channel')}</span></div>` +
                `<button type="button" class="orb-toggle-switch" role="switch" data-setting="enabled" aria-checked="true" aria-label="${escapeHtml(sc.masterName || 'Enable Orbital Skin')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
              '</div>' +
            '</section>' +
            '<section class="orb-sv-section">' +
              '<details class="orb-sv-details" open>' +
              `<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">${escapeHtml(sc.paletteSecTitle || 'Live Preview & Palette')}</h2></span><span class="orb-sv-sec-tag">01 / LIVE PREVIEW</span></summary>` +
              '<div class="orb-sv-sec-body">' +
              '<div class="orb-sv-live-stage" data-sv-live-stage="1" data-sky-off="0">' +
                '<div class="orb-sv-live-sky" aria-hidden="true"></div>' +
                '<div class="orb-sv-live-hud">' +
                  '<div class="orb-sv-live-badges">' +
                    '<span class="orb-sv-live-pill" data-sv-live-palette="1">[Ne] 10 · 氖霓虹</span>' +
                    '<span class="orb-sv-live-pill" data-accent="b" data-sv-live-sky="1">SKY: STARFIELD</span>' +
                    '<span class="orb-sv-live-meter" aria-hidden="true"></span>' +
                  '</div>' +
                  '<p class="orb-sv-live-title">实时交互预览台 · 无需退出设置</p>' +
                  '<p class="orb-sv-live-hint">移动鼠标吹动雨雪或点亮星芒 · 点击天幕发射流星或落雷 · 拖拽右侧 3D 点阵星体旋转</p>' +
                  '<div class="orb-sv-live-actions">' +
                    '<button type="button" class="orb-sv-live-btn" data-sv-demo="1">播放演示</button>' +
                    '<button type="button" class="orb-sv-live-btn" data-sv-live-ping="1">▶ 触发一次互动反馈</button>' +
                  '</div>' +
                '</div>' +
                '<div class="orb-sv-live-globe-col">' +
                  '<canvas class="orb-sv-live-globe" width="120" height="120" aria-label="Interactive 3D Dot-Matrix Orbital Planet"></canvas>' +
                  '<span class="orb-sv-live-coords" data-sv-live-coords="1">N 18° · E 028°</span>' +
                '</div>' +
              '</div>' +
              '<div class="orb-element-grid">' +
                ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon'].map(id => {
                  const p = pal[id] || {};
                  const deprecated = id === 'argon';
                  const badgeHtml = p.badge ? `<span class="orb-element-badge">${escapeHtml(p.badge)}</span>` : '';
                  const titleAttr = p.title ? ` title="${escapeHtml(p.title)}"` : '';
                  return `<button type="button" class="orb-element-card" data-el="${id}"${deprecated ? ' data-deprecated="1"' : ''}${titleAttr}>` +
                    '<span class="orb-element-strip"><i class="orb-swatch-bar"></i><i class="orb-swatch-bar"></i></span>' +
                    `<span class="orb-element-label"><span class="orb-element-name">${escapeHtml(p.name || id)}</span><span class="orb-element-desc">${escapeHtml(p.desc || '')}${badgeHtml}</span></span>` +
                  '</button>';
                }).join('') +
              '</div>' +
              '<div class="orb-setting-row orb-setting-row-wrap orb-px-polarity-row" data-px-polarity-row="1" data-hidden="1">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.pixelPolarityName || '[Px] 像素制版')}</span><span class="orb-setting-hint">${escapeHtml(sc.pixelPolarityHint || '黑曜墨纸与氰版蓝图两种 1-Bit 工艺，均配 Bayer 点阵投影')}</span></div>` +
                '<div class="orb-seg-group">' +
                  `<button type="button" class="orb-seg-btn" data-setting="pixelPolarity" data-val="ink">${escapeHtml(sc.pixelPolarityInk || '黑曜墨纸')}</button>` +
                  `<button type="button" class="orb-seg-btn" data-setting="pixelPolarity" data-val="blueprint">${escapeHtml(sc.pixelPolarityBlueprint || '氰版蓝图')}</button>` +
                '</div>' +
              '</div>' +
              '<div class="orb-setting-row">' +
                '<div class="orb-setting-info"><span class="orb-setting-name">昼夜双谱</span><span class="orb-setting-hint">开启后仅在空白首页或新会话按本地时间切换日夜色板，关闭后保持当前选择</span></div>' +
                '<button type="button" class="orb-toggle-switch" role="switch" data-setting="dayNightEnabled" aria-checked="false" aria-label="昼夜双谱"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
              '</div>' +
              '<div class="orb-pair" data-day-night-pair="1" data-hidden="1">' +
                pairSelect('dayElement', '白天 06:00–18:59') + pairSelect('nightElement', '夜间 19:00–05:59') +
              '</div>' +
              '<div class="orb-setting-row orb-setting-row-wrap">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.pixelSkyName || '2px Pixel Sky')}<button type="button" class="orb-consent-revoke" data-revoke-weather="1" data-hidden="1">撤回天气权限</button></span><span class="orb-setting-hint">${escapeHtml(sc.pixelSkyHint || 'Updates the live preview above and workspace sky in real time')}</span></div>` +
                '<div class="orb-seg-group">' +
                  '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="off">关闭</button>' +
                  '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="starfield">星雨</button>' +
                  '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="rain">像素雨</button>' +
                  '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="snow">像素雪</button>' +
                  '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="cloudy">像素云</button>' +
                  '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="storm">雷暴</button>' +
                  '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="random">随机</button>' +
                  '<button type="button" class="orb-seg-btn" data-setting="pixelSkyCombined" data-val="auto">本地天气</button>' +
                '</div>' +
              '</div>' +
              '<div class="orb-consent-box" data-consent="weather" data-hidden="1">' +
                '<span class="orb-consent-title">本地天气网络与位置授权说明</span>' +
                '<p class="orb-consent-desc">启用「本地天气」后，将通过本机出口 IP 向 ipwho.is 查询大致城市经纬度，并向 api.open-meteo.com 获取实时气象驱动像素天幕（结果仅在本地缓存 30 分钟，不上传任何个人身份或对话内容）。你随时可点击上方「撤回天气权限」立即停止请求并清除本地缓存。</p>' +
                '<div class="orb-consent-actions">' +
                  '<button type="button" class="orb-sv-btn" data-weather-consent="accept">同意并启用本地天气</button>' +
                  '<button type="button" class="orb-sv-btn" data-weather-consent="cancel">暂不启用</button>' +
                '</div>' +
              '</div>' +
              '</div>' +
              '</details>' +
            '</section>' +
            '<section class="orb-sv-section">' +
              '<details class="orb-sv-details" open>' +
              `<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">${escapeHtml(sc.stageSecTitle || 'Stage')}</h2></span><span class="orb-sv-sec-tag">02 / STAGE</span></summary>` +
              '<div class="orb-sv-sec-body">' +
              '<div class="orb-setting-row">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.showHeroName || 'Hero Stage')}</span><span class="orb-setting-hint">${escapeHtml(sc.showHeroHint || 'Show mascot stage on empty sessions')}</span></div>` +
                `<button type="button" class="orb-toggle-switch" role="switch" data-setting="showHero" aria-checked="true" aria-label="${escapeHtml(sc.showHeroName || 'Hero Stage')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
              '</div>' +
              '<div class="orb-setting-row">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.guestNetworkName || 'Guest Network')}</span><span class="orb-setting-hint" data-guest-hint="1">${escapeHtml(sc.guestNetworkDefaultHint || 'Claude Code / Codex guest visits')}</span></div>` +
                `<button type="button" class="orb-toggle-switch" role="switch" data-setting="guestNetwork" aria-checked="true" aria-label="${escapeHtml(sc.guestNetworkName || 'Guest Network')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
              '</div>' +
              '<div class="orb-setting-row">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.showStatusBarName || 'Status Bar')}</span><span class="orb-setting-hint">${escapeHtml(sc.showStatusBarHint || 'Show bottom TUI status bar')}</span></div>` +
                `<button type="button" class="orb-toggle-switch" role="switch" data-setting="showStatusBar" aria-checked="true" aria-label="${escapeHtml(sc.showStatusBarName || 'Status Bar')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
              '</div>' +
              '<div class="orb-setting-row">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.resumeLastSessionName || 'Resume Last Session')}</span><span class="orb-setting-hint">${escapeHtml(sc.resumeLastSessionHint || 'Auto-resume last conversation on cold start')}</span></div>` +
                `<button type="button" class="orb-toggle-switch" role="switch" data-setting="resumeLastSession" aria-checked="true" aria-label="${escapeHtml(sc.resumeLastSessionName || 'Resume Last Session')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
              '</div>' +
              [
                ['layoutDensity', '布局密度', '仅调整侧栏行高、消息间距与阅读宽度，字号保持不变', [['compact', '紧凑'], ['standard', '标准'], ['spacious', '宽松']]],
                ['toneTemp', '语气温度', '仅调整首页欢迎语与终端字幕，按钮与错误提示保持客观', [['minimal', '清淡极客'], ['familiar', '熟悉默认'], ['intimate', '黑糖私藏']]],
                ['heroStageMode', sc.heroStageModeName || '首页双生舞台', sc.heroStageModeHint || '双生巡航首屏展示随机立绘，空闲 45 秒自动切入异瞳终端且左上角可手动翻面；选「仅立绘」或「仅终端」则锁定单一舞台', [['auto', '双生巡航'], ['persona', '仅立绘'], ['terminal', '仅终端']]],
                ['terminalRenderer', sc.terminalRendererName || '终端渲染', sc.terminalRendererHint || '双层点阵 Canvas 以硬件点阵与原生高分标注实时演核算力星图；可随时切回经典 5 层 ASCII 字符终端', [['canvas', '点阵终端'], ['ascii', '经典字符']]],
              ].map(([key, label, hint, choices]) =>
                `<div class="orb-setting-row orb-setting-row-wrap"><div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(label)}</span><span class="orb-setting-hint">${escapeHtml(hint)}</span></div><div class="orb-seg-group">` +
                choices.map(([value, name]) => `<button type="button" class="orb-seg-btn" data-setting="${key}" data-val="${value}">${name}</button>`).join('') +
                '</div></div>'
              ).join('') +
              '<div class="orb-setting-row orb-setting-row-wrap">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.accessModeName || 'Access Mode')}</span><span class="orb-setting-hint" data-perm-hint="1">${escapeHtml(sc.accessModeDefaultHint || 'Sync with native permission')}</span></div>` +
                '<div class="orb-seg-group">' +
                  `<button type="button" class="orb-seg-btn" data-setting="accessMode" data-val="auto">${escapeHtml(sc.accessAuto || 'Auto')}</button>` +
                  `<button type="button" class="orb-seg-btn" data-setting="accessMode" data-val="standard">${escapeHtml(sc.accessStd || 'Standard')}</button>` +
                  `<button type="button" class="orb-seg-btn" data-setting="accessMode" data-val="full">${escapeHtml(sc.accessFull || '强制 Turbo')}</button>` +
                '</div>' +
              '</div>' +
              '</div>' +
              '</details>' +
            '</section>' +
            '<section class="orb-sv-section">' +
              '<details class="orb-sv-details orb-adv-lab" open>' +
              '<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">进阶实验舱</h2></span><span class="orb-sv-sec-tag">03 / LAB</span></summary>' +
              '<div class="orb-sv-sec-body">' +
              '<div class="orb-setting-row">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.crtScanlinesName || 'Scanlines')}</span><span class="orb-setting-hint">${escapeHtml(sc.crtScanlinesHint || 'Subtle CRT scanlines')}</span></div>` +
                `<button type="button" class="orb-toggle-switch" role="switch" data-setting="crtScanlines" aria-checked="true" aria-label="${escapeHtml(sc.crtScanlinesName || 'Scanlines')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
              '</div>' +
              '<div class="orb-setting-row">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.crtEnhancedName || 'Enhanced Glow')}</span><span class="orb-setting-hint">${escapeHtml(sc.crtEnhancedHint || 'CRT border glow')}</span></div>` +
                `<button type="button" class="orb-toggle-switch" role="switch" data-setting="crtEnhanced" aria-checked="false" aria-label="${escapeHtml(sc.crtEnhancedName || 'Enhanced Glow')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
              '</div>' +
              '<div class="orb-setting-row">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.liquidGlassName || 'Liquid Glass (Beta)')}</span><span class="orb-setting-hint">${escapeHtml(sc.liquidGlassHint || 'Optical lens slider, gliding tabs and spring switches')}</span></div>` +
                `<button type="button" class="orb-toggle-switch" role="switch" data-setting="liquidGlass" aria-checked="false" aria-label="${escapeHtml(sc.liquidGlassName || 'Liquid Glass (Beta)')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
              '</div>' +
              '<div class="orb-setting-row orb-setting-row-wrap">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.bootIntroName || 'Boot Ignition Intro')}</span><span class="orb-setting-hint">${escapeHtml(sc.bootIntroHint || 'Choose between 4.2s CRT 5-act sequence or 3D Dot-Matrix Planet sequence (click or Esc to skip)')}</span></div>` +
                '<div class="orb-boot-controls">' +
                  '<div class="orb-seg-group">' +
                    '<button type="button" class="orb-seg-btn" data-setting="bootIntroStyle" data-val="crt">4.2s CRT</button>' +
                    '<button type="button" class="orb-seg-btn" data-setting="bootIntroStyle" data-val="pixel-globe">3D 点阵</button>' +
                  '</div>' +
                  `<button type="button" class="orb-sv-btn orb-sv-btn-sm" data-orb-preview-boot="1">${escapeHtml(sc.bootIntroPreview || 'Preview')}</button>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="bootIntro" aria-checked="true" aria-label="${escapeHtml(sc.bootIntroName || 'Boot Ignition Intro')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
              '</div>' +
              '</div>' +
              '</details>' +
            '</section>' +
            '<section class="orb-sv-section">' +
              '<details class="orb-sv-details" open>' +
              `<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">${escapeHtml(sc.assetsSecTitle || '归档、更新与系统诊断')}</h2></span><span class="orb-sv-sec-tag">04 / SYSTEM</span></summary>` +
              '<div class="orb-sv-sec-body">' +
              '<div class="orb-setting-row">' +
                '<div class="orb-setting-info"><span class="orb-setting-name">已归档对话</span><span class="orb-setting-hint" data-archived-hint="1">一键查看、直达或恢复被归档的历史会话</span></div>' +
                '<button type="button" class="orb-sv-btn" data-settings-archived-toggle="1">查看已归档</button>' +
                '<button type="button" class="orb-sv-btn" data-settings-archived-search="1" title="打开宿主搜索面板">宿主搜索</button>' +
              '</div>' +
              '<div class="orb-archived-panel" data-archived-panel="1" data-hidden="1">' +
                '<div class="orb-archived-bar">' +
                  '<input type="search" class="orb-archived-filter" data-archived-filter="1" placeholder="筛选归档标题…" autocomplete="off" />' +
                  '<span class="orb-archived-count" data-archived-count="1">共 0 条</span>' +
                  '<button type="button" class="orb-sv-btn orb-sv-btn-sm" data-archived-refresh="1">刷新</button>' +
                '</div>' +
                '<div class="orb-archived-list" data-archived-list="1"></div>' +
              '</div>' +
              '<div class="orb-setting-row">' +
                '<div class="orb-setting-info"><span class="orb-setting-name">版本更新</span><span class="orb-setting-hint" data-update-hint="1">当前 v' + escapeHtml(ORB_STAGE_VERSION) + ' · 点击检查 GitHub 最新版本</span></div>' +
                '<button type="button" class="orb-sv-btn" data-settings-check-update="1">检查更新</button>' +
                '<button type="button" class="orb-sv-btn" data-settings-apply-update="1" data-hidden="1">立即更新</button>' +
              '</div>' +
              '<div class="orb-setting-row">' +
                '<div class="orb-setting-info"><span class="orb-setting-name">自动检查更新</span><span class="orb-setting-hint">每 12 小时向 GitHub Releases 检查一次新版本（仅提醒，不自动下载）</span></div>' +
                '<button type="button" class="orb-toggle-switch" role="switch" data-setting="autoCheckUpdate" aria-checked="false" aria-label="自动检查更新"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
              '</div>' +
              '<div class="orb-setting-row">' +
                `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.diagRowName || 'Diagnostics')}</span><span class="orb-setting-hint">${escapeHtml(sc.diagRowHint || 'Toggle diagnostics overlay (F8)')}</span></div>` +
                '<button type="button" class="orb-sv-btn" data-settings-copy-diag="1">复制诊断</button>' +
                `<button type="button" class="orb-sv-btn" data-settings-diag="1" data-canary-drift="0">${escapeHtml(STATUSBAR_COPY.diagOpenButton || 'Diagnostics (F8)')}</button>` +
              '</div>' +
              '</div>' +
              '</details>' +
            '</section>' +
            '</div>' +
            '<div class="hu-sv-pane" data-hu-pane="features" data-active="0">' +
              '<section class="orb-sv-section">' +
                '<details class="orb-sv-details" open>' +
                `<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">${escapeHtml(sc.featInteractionSecTitle || '交互与体验增强')}</h2></span><span class="orb-sv-sec-tag orb-sv-master-pill" data-hu-feat-status="1" data-online="1"></span></summary>` +
                '<div class="orb-sv-sec-body">' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.featModelPickerName || 'Codex 分类模型选择器')}</span><span class="orb-setting-hint">${escapeHtml(sc.featModelPickerHint || 'Gemini / 其他模型双分类 + 药丸思考滑条与编排器三级联动')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="featModelPicker" aria-checked="true" aria-label="${escapeHtml(sc.featModelPickerName || 'Codex 分类模型选择器')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.featCodexQuoteName || 'Codex 划词多条批注')}</span><span class="orb-setting-hint">${escapeHtml(sc.featCodexQuoteHint || '划词添加可选评论，归入输入框上方胶囊与悬浮多行卡片，不与正文并列')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="featCodexQuote" aria-checked="true" aria-label="${escapeHtml(sc.featCodexQuoteName || 'Codex 划词多条批注')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.featMediaModalFixName || '图片预览关闭按钮避让')}</span><span class="orb-setting-hint">${escapeHtml(sc.featMediaModalFixHint || '将图片预览右上角操作条下移避开 Windows 标题栏并放大点击热区')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="featMediaModalFix" aria-checked="true" aria-label="${escapeHtml(sc.featMediaModalFixName || '图片预览关闭按钮避让')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.featFileCtxName || '聊天文件右键本地增强')}</span><span class="orb-setting-hint">${escapeHtml(sc.featFileCtxHint || '右键交付文件链接或卡片直达文件夹 / 用默认程序打开 / 选择打开方式')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="featFileCtx" aria-checked="true" aria-label="${escapeHtml(sc.featFileCtxName || '聊天文件右键本地增强')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row orb-setting-row-wrap">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">星图指令舱</span><span class="orb-setting-hint">按热键呼出指令舱与本地 Prompt 片段（保留原生 Ctrl+K，输入法与审批弹窗期间不响应）</span></div>' +
                  '<div class="orb-inline-controls">' +
                    '<div class="orb-seg-group">' +
                      '<button type="button" class="orb-seg-btn" data-setting="commandDeckHotkey" data-val="Alt+K">Alt+K</button>' +
                      '<button type="button" class="orb-seg-btn" data-setting="commandDeckHotkey" data-val="Ctrl+Shift+K">Ctrl+Shift+K</button>' +
                      '<button type="button" class="orb-seg-btn" data-setting="commandDeckHotkey" data-val="Alt+P">Alt+P</button>' +
                    '</div>' +
                    '<button type="button" class="orb-toggle-switch" role="switch" data-setting="featCommandDeck" aria-checked="true" aria-label="星图指令舱"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
                  '</div>' +
                '</div>' +
                '<div class="orb-setting-row">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">星轨命令面板 (Alt+O)</span><span class="orb-setting-hint">搜索色板、归档会话和模块开关</span></div>' +
                  '<button type="button" class="orb-toggle-switch" role="switch" data-setting="featOrbitalPalette" aria-checked="true" aria-label="星轨命令面板 (Alt+O)"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
                '</div>' +
                '<div class="orb-setting-row">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">星轨航道工作台 (Alt+G)</span><span class="orb-setting-hint">全会话提问目录速搜、Alt+↑/↓ 声呐瞬跳、长代码块吸顶折叠与一键收起步骤</span></div>' +
                  '<button type="button" class="orb-toggle-switch" role="switch" data-setting="featOrbitalWorkbench" aria-checked="true" aria-label="星轨航道工作台 (Alt+G)"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
                '</div>' +
                '<div class="orb-setting-row">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">星轨流式质感</span><span class="orb-setting-hint">让新回复逐渐显色，输入时光标平滑跟随</span></div>' +
                  '<button type="button" class="orb-toggle-switch" role="switch" data-setting="featOrbitalFeel" aria-checked="true" aria-label="星轨流式质感"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
                '</div>' +
                '<div class="orb-setting-row">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">星轨右键菜单与 /btw</span><span class="orb-setting-hint">对话区右键速启原生 /btw 侧边追问、划词批注与常用斜杠指令（Shift+右键或再次右键回退原生菜单）</span></div>' +
                  '<button type="button" class="orb-toggle-switch" role="switch" data-setting="featOrbitalContext" aria-checked="true" aria-label="星轨右键菜单与 /btw"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
                '</div>' +
                '<div class="orb-setting-row">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">星轨脉冲灯带</span><span class="orb-setting-hint">侧边栏多会话运行/待审批微光与完成未读提示，生成时输入框贴边 1px 细光束（空闲零帧）</span></div>' +
                  '<button type="button" class="orb-toggle-switch" role="switch" data-setting="featOrbitalPulse" aria-checked="true" aria-label="星轨脉冲灯带"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>' +
                '</div>' +
                '</div>' +
                '</details>' +
              '</section>' +
              '<section class="orb-sv-section">' +
                '<details class="orb-sv-details" open>' +
                `<summary class="orb-sv-sec-head"><span class="orb-sv-sec-left"><span class="orb-sv-sec-chev" aria-hidden="true">▾</span><h2 class="orb-sv-sec-title">${escapeHtml(sc.featTelemetrySecTitle || '状态与上下文监测')}</h2></span><span class="orb-sv-sec-tag">02 / TELEMETRY</span></summary>` +
                '<div class="orb-sv-sec-body">' +
                '<div class="orb-setting-row">' +
                  `<div class="orb-setting-info"><span class="orb-setting-name">${escapeHtml(sc.featStatsBarName || '输入栏上下文统计条')}</span><span class="orb-setting-hint">${escapeHtml(sc.featStatsBarHint || '输入框下方紧凑显示轮次、速度、总 Token、缓存命中率与上下文占用')}</span></div>` +
                  `<button type="button" class="orb-toggle-switch" role="switch" data-setting="featStatsBar" aria-checked="true" aria-label="${escapeHtml(sc.featStatsBarName || '输入栏上下文统计条')}"><span class="orb-toggle-thumb" aria-hidden="true"></span></button>` +
                '</div>' +
                '<div class="orb-setting-row">' +
                  '<div class="orb-setting-info"><span class="orb-setting-name">宇宙航行日志<button type="button" class="orb-consent-revoke" data-revoke-chronicle="1" data-hidden="1">撤回日志授权</button></span><span class="orb-setting-hint">仅在本机记录活跃日期、工作区数量与成就（首次需同意隐私说明，可随时撤回并清空）</span></div>' +
                  '<button type="button" data-chronicle-open>打开航行日志</button>' +
                  '<button type="button" class="orb-toggle-switch" role="switch" data-setting="featChronicle" aria-label="宇宙航行日志" aria-checked="true"><span class="orb-toggle-thumb"></span></button>' +
                '</div>' +
                '</div>' +
                '</details>' +
              '</section>' +
            '</div>' +
          '</div>' +
        '</div>';

      view.querySelector('[data-chronicle-open]')?.addEventListener('click', () => window.__HAKIMI_UNIVERSE_HUB__?.emit('chronicle:open'));
      const revokeChronBtn = view.querySelector('[data-revoke-chronicle="1"]');
      revokeChronBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (revokeChronBtn.getAttribute('data-armed') !== '1') {
          revokeChronBtn.setAttribute('data-armed', '1');
          setText(revokeChronBtn, '再次点击撤回并清空');
          revokeChronArmTimer = clearTimer(revokeChronArmTimer, false);
          revokeChronArmTimer = window.setTimeout(() => {
            revokeChronArmTimer = null;
            if (revokeChronBtn) {
              revokeChronBtn.removeAttribute('data-armed');
              setText(revokeChronBtn, '撤回日志授权');
            }
          }, 4000);
          return;
        }
        revokeChronArmTimer = clearTimer(revokeChronArmTimer, false);
        revokeChronBtn.removeAttribute('data-armed');
        setText(revokeChronBtn, '撤回日志授权');
        markChronicleDeletePending(true);
        getInternalBridge()?.updateSettings?.({ chronicleConsent: false });
        if (getSettings().featChronicle) {
          window.__HAKIMI_UNIVERSE_HUB__?.emit('chronicle:revoke');
        } else {
          state.chronicleFallbackDeleteDelay = 0;
          void runChronicleFallbackDelete();
        }
      });
      view.querySelector('[data-revoke-weather="1"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const bridge = getInternalBridge();
        const cur = getSettings();
        if (bridge && typeof bridge.updateSettings === 'function') {
          bridge.updateSettings({
            weatherConsent: false,
            ...(cur.pixelSkyMode === 'auto' ? { pixelSkyMode: 'starfield' } : {}),
          });
        }
        const box = view.querySelector('[data-consent="weather"]');
        if (box) box.setAttribute('data-hidden', '1');
      });
      view.querySelector('[data-weather-consent="accept"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const bridge = getInternalBridge();
        const box = view.querySelector('[data-consent="weather"]');
        if (box) box.setAttribute('data-hidden', '1');
        if (bridge && typeof bridge.updateSettings === 'function') {
          bridge.updateSettings({ weatherConsent: true, pixelSky: true, pixelSkyMode: 'auto' });
        }
        const engines = typeof window !== 'undefined' ? window.__AGY_PIXEL_ENGINES__ : null;
        if (svPreviewSky && typeof svPreviewSky.triggerBurst === 'function') svPreviewSky.triggerBurst(0.55, 0.36);
        if (engines && typeof engines.playPixelMicroSound === 'function') engines.playPixelMicroSound('tick');
      });
      view.querySelector('[data-weather-consent="cancel"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const box = view.querySelector('[data-consent="weather"]');
        if (box) box.setAttribute('data-hidden', '1');
      });
      const switchUniverseTab = (tabId) => {
        const targetTab = tabId === 'features' ? 'features' : 'skin';
        view.setAttribute('data-hu-active-tab', targetTab);
        const tabBtns = view.querySelectorAll('.hu-sv-tab[data-hu-tab]');
        for (let i = 0; i < tabBtns.length; i += 1) {
          const on = tabBtns[i].getAttribute('data-hu-tab') === targetTab;
          tabBtns[i].setAttribute('data-active', on ? '1' : '0');
          tabBtns[i].setAttribute('aria-selected', on ? 'true' : 'false');
        }
        const panes = view.querySelectorAll('.hu-sv-pane[data-hu-pane]');
        for (let i = 0; i < panes.length; i += 1) {
          const on = panes[i].getAttribute('data-hu-pane') === targetTab;
          panes[i].setAttribute('data-active', on ? '1' : '0');
        }
        const scrollEl = view.querySelector('.orb-sv-scroll');
        if (scrollEl) scrollEl.scrollTop = 0;
        syncTabLens(false);
        syncSettingsPreviewEngines();
      };
      view.setAttribute('data-hu-active-tab', 'skin');
      const tabBtns = view.querySelectorAll('.hu-sv-tab[data-hu-tab]');
      for (let i = 0; i < tabBtns.length; i += 1) {
        tabBtns[i].addEventListener('click', (e) => {
          e.stopPropagation();
          switchUniverseTab(tabBtns[i].getAttribute('data-hu-tab'));
        });
      }

      const closeBtn = view.querySelector('[data-settings-close="1"]');
      if (closeBtn) closeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeSettings(); });

      bindCopy(view.querySelector('[data-settings-copy-diag="1"]'));
      bindArchivedControls(view);
      bindUpdateButtons(view);
      const diagBtn = view.querySelector('[data-settings-diag="1"]');
      if (diagBtn) diagBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleDiagnostics(); });

      const elCards = view.querySelectorAll('.orb-element-card');
      for (let i = 0; i < elCards.length; i += 1) {
        elCards[i].addEventListener('click', (e) => {
          e.stopPropagation();
          const val = elCards[i].getAttribute('data-el');
          const bridge = getInternalBridge();
          if (bridge && typeof bridge.updateSettings === 'function') {
            bridge.updateSettings({ element: val });
          }
        });
      }

      const toggles = view.querySelectorAll('.orb-toggle-switch[data-setting]');
      for (let i = 0; i < toggles.length; i += 1) {
        toggles[i].addEventListener('click', (e) => {
          e.stopPropagation();
          const btn = toggles[i];
          const key = btn.getAttribute('data-setting');
          const cur = getSettings();
          const bridge = getInternalBridge();
          btn.classList.add('is-flipping');
          if (btn._huFlipTimer) window.clearTimeout(btn._huFlipTimer);
          btn._huFlipTimer = window.setTimeout(() => {
            btn._huFlipTimer = 0;
            btn.classList.remove('is-flipping');
          }, 260);
          if (bridge && typeof bridge.updateSettings === 'function') {
            bridge.updateSettings({ [key]: !cur[key] });
            if (key === 'liquidGlass') {
              if (glassRaf !== null) window.cancelAnimationFrame(glassRaf);
              glassRaf = window.requestAnimationFrame(() => {
                glassRaf = null;
                syncTabLens(true);
              });
            }
          }
        });
      }

      const segBtns = view.querySelectorAll('.orb-seg-btn[data-setting]');
      for (let i = 0; i < segBtns.length; i += 1) {
        segBtns[i].addEventListener('click', (e) => {
          e.stopPropagation();
          const key = segBtns[i].getAttribute('data-setting');
          const val = segBtns[i].getAttribute('data-val');
          const bridge = getInternalBridge();
          if (!key || !bridge || typeof bridge.updateSettings !== 'function') return;
          const engines = typeof window !== 'undefined' ? window.__AGY_PIXEL_ENGINES__ : null;
          if (key === 'pixelSkyCombined') {
            const consentBox = view.querySelector('[data-consent="weather"]');
            if (val === 'auto' && getSettings().weatherConsent !== true) {
              if (consentBox) consentBox.setAttribute('data-hidden', '0');
              return;
            }
            if (consentBox) consentBox.setAttribute('data-hidden', '1');
            if (val === 'off') {
              bridge.updateSettings({ pixelSky: false });
            } else {
              const alreadyRandom = val === 'random' && getSettings().pixelSky !== false && getSettings().pixelSkyMode === 'random';
              bridge.updateSettings({ pixelSky: true, pixelSkyMode: val });
              if (alreadyRandom) {
                const rolled = svPreviewSky && typeof svPreviewSky.rerollRandom === 'function' ? svPreviewSky.rerollRandom() : '';
                if (state.heroPixelSky && typeof state.heroPixelSky.rerollRandom === 'function') state.heroPixelSky.rerollRandom(rolled);
              } else if (val === 'random' && svPreviewSky && state.heroPixelSky && typeof svPreviewSky.getEffectiveMode === 'function' && typeof state.heroPixelSky.rerollRandom === 'function') {
                state.heroPixelSky.rerollRandom(svPreviewSky.getEffectiveMode());
              }
              if (svPreviewSky && typeof svPreviewSky.triggerBurst === 'function') {
                svPreviewSky.triggerBurst(0.55, 0.36);
              }
              if (engines && typeof engines.playPixelMicroSound === 'function') {
                engines.playPixelMicroSound(val === 'storm' ? 'bolt' : 'tick');
              }
            }
          } else {
            bridge.updateSettings({ [key]: val });
          }
        });
      }

      const selects = view.querySelectorAll('select[data-setting]');
      for (let i = 0; i < selects.length; i += 1) {
        selects[i].addEventListener('change', () => {
          const key = selects[i].getAttribute('data-setting');
          const bridge = getInternalBridge();
          if (key && bridge && typeof bridge.updateSettings === 'function') {
            bridge.updateSettings({ [key]: selects[i].value });
          }
        });
      }

      const liveStageEl = view.querySelector('[data-sv-live-stage="1"]');
      const demo = view.querySelector('[data-sv-demo="1"]');
      const label = view.querySelector('.orb-sv-live-title');
      const original = label?.textContent;
      let demoTimer = null;
      const stopLiveDemo = () => {
        if (demoTimer === null) return;
        window.clearInterval(demoTimer);
        demoTimer = null;
        setText(demo, '播放演示');
        setText(label, original);
        liveStageEl.removeAttribute('data-demo');
      };
      demo?.addEventListener('click', e => {
        e.stopPropagation();
        stopDemo = stopLiveDemo;
        if (demoTimer !== null) return stopDemo();
        const phases = ['待命', '思考', '执行', '输出', '完成'];
        let i = 0;
        const advance = () => {
          const phase = phases[i++ % phases.length];
          setText(label, '实时交互预览台 · ' + phase);
          liveStageEl.setAttribute('data-demo', phase);
          if (phase === '完成' && !isReducedMotion()) svPreviewGlobe?.ping?.();
        };
        setText(demo, '停止演示');
        advance();
        demoTimer = window.setInterval(advance, 1500);
      });
      view.addEventListener('click', e => { if (e.target !== demo) stopDemo(); }, true);
      liveStageEl?.addEventListener('pointerdown', e => { if (e.target !== demo) stopDemo(); });
      const liveSkyHost = view.querySelector('.orb-sv-live-sky');
      const liveGlobeCanvas = view.querySelector('.orb-sv-live-globe');
      const liveCoordsEl = view.querySelector('[data-sv-live-coords="1"]');
      const livePingBtn = view.querySelector('[data-sv-live-ping="1"]');
      const engines = typeof window !== 'undefined' ? window.__AGY_PIXEL_ENGINES__ : null;
      if (engines && liveSkyHost && typeof engines.createPixelSky === 'function') {
        const curS = getSettings();
        svPreviewSky = engines.createPixelSky(liveSkyHost, {
          mode: curS.pixelSkyMode === 'auto' && curS.weatherConsent !== true ? 'starfield' : (curS.pixelSkyMode || 'starfield'),
          canFetchWeather: () => getSettings().weatherConsent === true,
          pixelSize: 2,
          interactive: true,
          onLabelChange: () => updateSettingsLiveStageUi(),
        });
      }
      if (engines && liveGlobeCanvas && typeof engines.createPixelOrbitalGlobe === 'function') {
        svPreviewGlobe = engines.createPixelOrbitalGlobe(liveGlobeCanvas, {
          size: 120,
          spinSpeed: 14,
          interactive: true,
          onViewChange: (lat, lon) => {
            if (!liveCoordsEl) return;
            const ns = lat >= 0 ? 'N' : 'S';
            const ew = lon >= 0 ? 'E' : 'W';
            const latStr = String(Math.round(Math.abs(lat))).padStart(2, '0');
            const lonStr = String(Math.round(Math.abs(lon))).padStart(3, '0');
            setText(liveCoordsEl, `${ns} ${latStr}° · ${ew} ${lonStr}°`);
          },
          onPing: () => {
            if (engines && typeof engines.playPixelMicroSound === 'function') engines.playPixelMicroSound('ping');
          },
        });
      }
      if (liveStageEl) {
        liveStageEl.addEventListener('pointermove', (e) => {
          if (!svPreviewSky || typeof svPreviewSky.setPointer !== 'function') return;
          const rect = readRect(liveStageEl);
          if (!rect || rect.width <= 0 || rect.height <= 0) return;
          const nx = (e.clientX - rect.left) / rect.width;
          const ny = (e.clientY - rect.top) / rect.height;
          svPreviewSky.setPointer(nx, ny, true);
        });
        liveStageEl.addEventListener('pointerleave', () => {
          if (svPreviewSky && typeof svPreviewSky.setPointer === 'function') svPreviewSky.setPointer(0.5, 0.5, false);
        });
        liveStageEl.addEventListener('click', (e) => {
          if (e.target && typeof e.target.closest === 'function' && (e.target.closest('canvas.orb-sv-live-globe') || e.target.closest('button'))) return;
          const rect = readRect(liveStageEl);
          const nx = rect && rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
          const ny = rect && rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.4;
          if (svPreviewSky && typeof svPreviewSky.triggerBurst === 'function') svPreviewSky.triggerBurst(nx, ny);
          if (svPreviewGlobe && typeof svPreviewGlobe.ping === 'function') svPreviewGlobe.ping();
          if (engines && typeof engines.playPixelMicroSound === 'function') {
            const cur = getSettings();
            engines.playPixelMicroSound(cur.pixelSkyMode === 'storm' ? 'bolt' : 'ping');
          }
        });
      }
      if (livePingBtn) {
        livePingBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          stopDemo();
          const cur = getSettings();
          if (cur.pixelSky === false) {
            const bridge = getInternalBridge();
            if (bridge && typeof bridge.updateSettings === 'function') bridge.updateSettings({ pixelSky: true });
          }
          if (svPreviewSky && typeof svPreviewSky.triggerBurst === 'function') svPreviewSky.triggerBurst(0.46, 0.34);
          if (svPreviewGlobe && typeof svPreviewGlobe.ping === 'function') svPreviewGlobe.ping();
          if (engines && typeof engines.playPixelMicroSound === 'function') {
            engines.playPixelMicroSound(cur.pixelSkyMode === 'storm' ? 'bolt' : 'ping');
          }
        });
      }

      const previewBootBtn = view.querySelector('[data-orb-preview-boot="1"]');
      if (previewBootBtn) {
        previewBootBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          stopDemo();
          playBootIntro(true);
        });
      }

      const resetBtn = view.querySelector('[data-settings-reset="1"]');
      if (resetBtn) {
        resetBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const bridge = getInternalBridge();
          const activeTab = view.getAttribute('data-hu-active-tab') || 'skin';
          if (activeTab === 'features' && bridge && typeof bridge.resetFeatureSettings === 'function') {
            bridge.resetFeatureSettings();
          } else if (bridge && typeof bridge.resetSkinSettings === 'function') {
            bridge.resetSkinSettings();
          } else if (bridge && typeof bridge.resetSettings === 'function') {
            bridge.resetSettings();
          } else return;
          hub.toast('已恢复默认设置', { tone: 'info' });
        });
      }

      document.body.appendChild(view);
    }
    settingsView = state.settingsView = view;
    syncSettingsViewUi();
    syncCanaryBadge();
  };

  return { ensureSettingsView, requestUpdate, syncTabLens, syncSettingsViewUi, cancelSettingsWork,
    syncSettingsPreviewEngines, updateSettingsLiveStageUi, destroySettingsPreviewEngines,
    stopDemo: () => stopDemo(), refreshColors() { svPreviewSky?.refreshColors?.(); svPreviewGlobe?.refreshColors?.(); },
    setMode: mode => svPreviewSky?.setMode?.(mode) };
})
