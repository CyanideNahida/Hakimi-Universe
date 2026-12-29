(function createDiagnostics(state) {
  const {
    getDiagnostics, SPRITES, AVATARS, GUESTS, setText, DIAG_PANEL_ID, STATUSBAR_COPY,
    escapeHtml, bindCopy, closeDiagnostics,
  } = state;

  const renderDiagPanel = () => {
    if (!state.diagPanel) return;
    const d = getDiagnostics();
    const cc = d.catchCounts || {};
    const catchText = `layout:${cc.layout || 0} mount:${cc.mount || 0} obs:${cc.observer || 0} store:${cc.storage || 0} inj:${cc.inject || 0} other:${cc.other || 0}`;
    const lastErrText = d.lastError ? `[${d.lastError.category}] ${d.lastError.scope}: ${d.lastError.message}` : 'none';
    const missingText = d.canary && d.canary.missing && d.canary.missing.length ? d.canary.missing.join(', ') : 'none';
    const perfText = `hb=${d.perf.heartbeatMs}ms rects=${d.perf.rectReadCount} skip=${d.perf.pollSkipCount} asciiSkip=${d.perf.asciiSkipCount}`;
    const storyText = `act=${d.storyState.act}/5 sessions=${d.storyState.sessionCount} seen=${d.storyState.seen.length} guests(cc:${d.storyState.guestProgress.claudeCode},cx:${d.storyState.guestProgress.codex},ds:${d.storyState.guestProgress.deepseek || 0})`;
    const guestsText = d.guestsLoaded && d.guestsLoaded.length ? d.guestsLoaded.join(', ') : 'none (0)';
    const rows = [
      ['version', d.version],
      ['mode', d.mode],
      ['statusBar', d.statusBarState],
      ['catchCounts', catchText],
      ['lastError', lastErrText],
      ['safeMode', String(d.canary.safeMode)],
      ['canary.missing', missingText],
      ['perf', perfText],
      ['storyState', storyText],
      ['assets', `sprites:${Object.keys(SPRITES).length} avatars:${Object.keys(AVATARS).length} guests:${Object.keys(GUESTS).length}`],
      ['guestsLoaded', guestsText],
    ];
    const grid = state.diagPanel.querySelector('.orb-diag-grid');
    if (!grid) return;
    for (const [key, value] of rows) {
      let cell = grid.querySelector('[data-diag-cell="' + key + '"]');
      if (!cell) {
        const label = document.createElement('span');
        label.className = 'orb-diag-k';
        label.textContent = key;
        grid.appendChild(label);
        cell = document.createElement('span');
        cell.className = 'orb-diag-v';
        cell.setAttribute('data-diag-cell', key);
        cell.setAttribute('data-diag-field', key);
        grid.appendChild(cell);
      }
      setText(cell, String(value));
    }
  };

  const openDiagnostics = () => {
    if (!state.mounted || !state.skinActive || !document.body) return false;
    let panel = document.getElementById(DIAG_PANEL_ID);
    if (!panel) {
      panel = document.createElement('aside');
      panel.id = DIAG_PANEL_ID;
      panel.className = 'notranslate';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', String(STATUSBAR_COPY.diagTitle || 'Hakimi Orbit Diagnostics'));
      panel.innerHTML =
        '<div class="orb-diag-head">' +
          `<span class="orb-diag-title">${escapeHtml(STATUSBAR_COPY.diagTitle || 'Hakimi Orbit Diagnostics')}</span>` +
          '<button type="button" class="orb-diag-close" data-diag-copy="1">复制诊断</button>' +
          `<button type="button" class="orb-diag-close" data-diag-close="1">${escapeHtml(STATUSBAR_COPY.diagClose || 'Close')}</button>` +
        '</div>' +
        '<div class="orb-diag-grid"></div>';
      bindCopy(panel.querySelector('[data-diag-copy="1"]'));
      const closeBtn = panel.querySelector('[data-diag-close="1"]');
      if (closeBtn) closeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeDiagnostics(); });
      document.body.appendChild(panel);
    }
    state.diagPanel = panel;
    state.diagPanelOpen = true;
    state.diagPanel.setAttribute('data-open', '1');
    renderDiagPanel();
    return true;
  };

  return { openDiagnostics, renderDiagPanel };
})
