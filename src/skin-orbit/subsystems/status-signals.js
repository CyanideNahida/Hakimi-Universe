    const measureLastReplyTextLength = () => {
      try {
        if (typeof document.querySelectorAll !== 'function') return 0;
        const convScope = statusView || document;
        const agentResps = statusQuery(convScope, selectors.response, true);
        let lastResp = null;
        for (let i = agentResps.length - 1; i >= 0; i -= 1) {
          const n = agentResps[i];
          if (n && !isOrbitalOwnedNode(n) && !isPluginOverlayNode(n)) {
            lastResp = n;
            break;
          }
        }
        trackResponse(lastResp);
        if (lastResp) {
          if (latestResponse === lastResp && latestLength !== undefined) return latestLength;
          let len = (lastResp.textContent || '').length;
          if (typeof lastResp.querySelectorAll === 'function') {
            const excludedSel =
              'h6.sr-only, [data-testid="tool-group-collapsible"], [data-testid="worked-for-collapsible"], [data-testid="step-plan"], [data-testid="turn-cards-container"]';
            const excluded = statusQuery(lastResp, excludedSel, true);
            for (let i = 0; i < excluded.length; i += 1) {
              const ex = excluded[i];
              if (!ex) continue;
              const parentEx = ex.parentNode ? matchClosest(ex.parentNode, excludedSel) : null;
              if (parentEx && lastResp.contains && lastResp.contains(parentEx)) continue;
              len -= (ex.textContent || '').length;
            }
          }
          if (latestResponse === lastResp) latestLength = Math.max(0, len);
          return Math.max(0, len);
        }
        const plannerResps = statusQuery(document, selectors.planner, true);
        for (let i = plannerResps.length - 1; i >= 0; i -= 1) {
          const n = plannerResps[i];
          if (n && !isOrbitalOwnedNode(n) && !isPluginOverlayNode(n)) {
            return (n.textContent || '').length;
          }
        }
        const quotables = statusQuery(document, '[data-quotable="true"]', true);
        for (let i = quotables.length - 1; i >= 0; i -= 1) {
          const n = quotables[i];
          if (
            n &&
            !isOrbitalOwnedNode(n) &&
            !isPluginOverlayNode(n) &&
            !matchClosest(n, '[data-testid="user-input-step"], [data-testid="user-message"]')
          ) {
            return (n.textContent || '').length;
          }
        }
      } catch (err) {
        stageOrbCatch('statusbar.lastReplyLen', err);
      }
      return 0;
    };

    const findExternalBusyNode = () => {
      try {
        if (typeof document.querySelectorAll === 'function') {
          const nodes = statusQuery(document, STOP_BUSY_SELECTOR, true);
          for (let i = 0; i < nodes.length; i += 1) {
            const n = nodes[i];
            if (!n || isOrbitalOwnedNode(n) || isPluginOverlayNode(n) || isInsideSidebarNav(n)) continue;
            if (n.disabled) continue;
            return n;
          }
        } else {
          const n = statusQuery(document, STOP_BUSY_SELECTOR);
          if (n && !isOrbitalOwnedNode(n) && !isPluginOverlayNode(n) && !isInsideSidebarNav(n) && !n.disabled) {
            return n;
          }
        }
      } catch (err) {
        stageOrbCatch('statusbar.findBusy', err);
      }
      return null;
    };

    const findExternalErrorNode = (pageKind = detectHostPageKind()) => {
      try {
        if (settingsOpen || pageKind === 'module') return null;
        const scope = statusQuery(document, selectors.conversation);
        if (!scope || typeof scope.querySelectorAll !== 'function') return null;
        const sel = '[role="alert"], [data-testid*="error"], [class*="text-destructive"]';
        const nodes = scope.querySelectorAll(sel);
        for (let i = 0; i < nodes.length; i += 1) {
          const n = nodes[i];
          if (!n || isOrbitalOwnedNode(n) || isPluginOverlayNode(n) || isInsideComposerBanner(n)) continue;
          if (matchClosest(n, 'button, [role="menuitem"], .pt-page, div[role="navigation"]')) continue;
          if (n.textContent && n.textContent.trim().length > 0) return n;
        }
      } catch (err) {
        stageOrbCatch('statusbar.findError', err);
      }
      return null;
    };

    let statusView, statusComposer;
    const collectStatusSignals = () => {
      const viewport = document.querySelector(selectors.conversation);
      statusView = viewport || document.querySelector('main');
      statusComposer = findComposer();
      const blockedNode = Array.from(document.querySelectorAll(BLOCKED_DIALOG_SELECTOR)).find(node =>
        !isOrbitalOwnedNode(node) && !isPluginOverlayNode(node) && !isInsideComposerBanner(node) &&
        !node.closest('[hidden], [aria-hidden="true"], [inert]') && (node.getClientRects?.().length ?? 1) > 0);
      bindStatusRoots([statusView, statusComposer, blockedNode]);
      const hostPageKind = detectHostPageKind({ hasComposer: !!statusComposer, hasMessages: !!viewport, hasConvView: !!viewport });
      currentHostPageKind = hostPageKind;
      const signals = {
        offline: false,
        blocked: false,
        running: false,
        streamingHint: false,
        thinking: true,
        lastReplyLen: 0,
        userStepCount: hostPageKind === 'module' ? 0 : countConversationTurns(),
        conversationKey: getLocationKey(),
      };
      if (isNavigatorOffline()) {
        signals.offline = true;
        return signals;
      }
      if (hostPageKind === 'module') {
        return signals;
      }
      try {
        const errNode = findExternalErrorNode(hostPageKind);
        if (errNode) {
          const errTxt = (errNode.textContent || '').trim();
          if (errTxt && (OFFLINE_ERROR_RX.test(errTxt) || consecutiveErrorCount >= 2)) {
            signals.offline = true;
            return signals;
          }
        }

        if (blockedNode) {
          signals.blocked = true;
          signals.blockedKind = coreClassifyBlockedKind({
            testId: blockedNode.getAttribute('data-testid') || '',
            role: blockedNode.getAttribute('role') || '',
            ariaLabel: blockedNode.getAttribute('aria-label') || '',
            text: String(blockedNode.textContent || '').slice(0, 240),
          });
          return signals;
        }

        const streamingNode = statusQuery(document,
          selectors.streaming,
        );
        if (streamingNode && !isOrbitalOwnedNode(streamingNode) && !isPluginOverlayNode(streamingNode)) {
          signals.streamingHint = true;
          signals.running = true;
          signals.lastReplyLen = measureLastReplyTextLength();
          return signals;
        }

        const busyNode = findExternalBusyNode();
        const shimmerScope = statusView || document;
        const activeShimmer =
          shimmerScope && typeof shimmerScope.querySelector === 'function'
            ? shimmerScope.querySelector(selectors.shimmer)
            : null;
        const hasActiveShimmer = Boolean(
          activeShimmer && !isOrbitalOwnedNode(activeShimmer) && !isPluginOverlayNode(activeShimmer) && !isInsideSidebarNav(activeShimmer),
        );

        if (busyNode || hasActiveShimmer) {
          signals.running = true;
          signals.lastReplyLen = measureLastReplyTextLength();

          const reasoningNode =
            shimmerScope && typeof shimmerScope.querySelector === 'function'
              ? shimmerScope.querySelector(THINKING_SELECTOR)
              : null;
          const hasReasoningNode = Boolean(
            reasoningNode && !isOrbitalOwnedNode(reasoningNode) && !isPluginOverlayNode(reasoningNode) && !isInsideSidebarNav(reasoningNode),
          );
          const isExplicitStopBtn = Boolean(
            busyNode &&
              busyNode.matches &&
              busyNode.matches(selectors.stop),
          );
          if (hasReasoningNode) {
            const lbl = `${reasoningNode.textContent || ''} ${reasoningNode.getAttribute('aria-label') || ''}`.trim();
            signals.thinking = isExplicitStopBtn || THINKING_LABEL_RX.test(lbl) || hasActiveShimmer;
          } else {
            signals.thinking = isExplicitStopBtn;
          }
        }
      } catch (err) {
        stageOrbCatch('statusbar.collectSignals', err);
      }
      return signals;
    };

    const resolveCurrentViewChrome = () => {
      const hostPageKind = detectHostPageKind();
      currentHostPageKind = hostPageKind;
      return coreResolveViewChrome({
        pageKind: hostPageKind,
        settingsOpen,
        historyLoading: historyLoadingActive,
        effectiveFullAccess,
        statusBarState,
        blockedKind: statusBarState === 'blocked' ? statusBlockedKind : 'none',
        realError: currentMood === 'error' && hostPageKind !== 'module' && !settingsOpen,
      });
    };

    const paintRightHeaderLabel = (chrome) => {
      setWaitDomAttr(skinActive && !effectiveFullAccess ? chrome.waitBorder : '');
      if (!frameOverlay) return;
      const rightLabel = frameOverlay.querySelector('.orb-frame-right .orb-frame-label');
      if (!rightLabel) return;
      const prefix = '/ orbital.core : ';
      const hasBadge = effectiveFullAccess;
      const label = hasBadge && chrome.headerSuffix === 'TURBO' ? '/ orbital.core' : `${prefix}${chrome.headerSuffix}`;
      startChromeDecode('header', rightLabel, label, Math.min(prefix.length, label.length));
      if (chrome.headerTone === 'alert') {
        if (rightLabel.getAttribute('data-orb-label-tone') !== 'alert') {
          rightLabel.setAttribute('data-orb-label-tone', 'alert');
        }
      } else if (rightLabel.hasAttribute('data-orb-label-tone')) {
        rightLabel.removeAttribute('data-orb-label-tone');
      }
    };

    const paintStatusBarFromContext = (now = Date.now(), turns) => {
      const chrome = resolveCurrentViewChrome();
      paintRightHeaderLabel(chrome);
      if (!statusBar) return;
      if (statusBar.getAttribute('data-sb-state') !== chrome.sbStateKey) {
        statusBar.setAttribute('data-sb-state', chrome.sbStateKey);
      }
      const sbCmd = statusBar.querySelector('.orb-sb-cmd');
      if (sbCmd) {
        const fallbackCmd =
          chrome.sbStateKey === 'settings'
            ? '/ orbit.settings'
            : chrome.sbStateKey === 'module'
              ? '/ module standby'
              : '/ await input';
        const nextCmd = String(STATUSBAR_STATES[chrome.sbStateKey] || STATUSBAR_STATES.idle || fallbackCmd);
        const cmdPrefixLen = nextCmd.startsWith('/ ') ? 2 : 0;
        startChromeDecode('sbCmd', sbCmd, nextCmd, cmdPrefixLen);
      }
      const sbStateText = statusBar.querySelector('.orb-sb-state-text');
      if (sbStateText) {
        const badge = STATUSBAR_BADGES[chrome.sbBadgeKey] || STATUSBAR_BADGES.idle || 'ONLINE';
        setText(sbStateText, String(badge));
      }

      const turnEl = statusBar.querySelector('.orb-sb-turn');
      const clockEl = statusBar.querySelector('.orb-sb-clock');
      const dateSpan = statusBar.querySelector('.orb-sb-date');
      const timeSpan = statusBar.querySelector('.orb-sb-time');
      const disp = coreResolveStatusTelemetryDisplay(statusCtx);
      const isLost = Boolean(disp.offline || chrome.sbStateKey === 'signal_lost');
      if (isLost) {
        if (turnEl) setText(turnEl, '--');
        if (dateSpan && timeSpan) {
          setText(dateSpan, '');
          setText(timeSpan, '--');
        } else if (clockEl) {
          setText(clockEl, '--');
        }
      } else {
        if (turnEl) {
          const nextTurnText = `TURN ${String(turns ?? countConversationTurns()).padStart(3, '0')}`;
          const prevTurnText = turnEl.textContent;
          setText(turnEl, nextTurnText);
          if (prevTurnText && prevTurnText !== nextTurnText && prevTurnText !== 'TURN 000' && turnEl.classList) {
            turnEl.classList.remove('orb-num-flip');
            turnEl.classList.add('orb-num-flip');
          }
        }
        const bj = coreFormatBeijingDateTime(now);
        if (dateSpan && timeSpan) {
          setText(dateSpan, bj.datePart);
          setText(timeSpan, bj.timePart);
        } else if (clockEl) {
          setText(clockEl, bj.full);
        }
      }
    };

    let pulsePhase = 'idle', pulseStep = 0;
    const updatePulse = () => {
      const phase = statusBarState === 'blocked' ? statusBlockedKind : statusBarState;
      const waiting = phase === 'choice' || phase === 'approval';
      if (phase !== pulsePhase && !(pulsePhase === 'done' && phase === 'idle' && pulseStep < 2)) {
        pulseStep = 0;
        pulsePhase = phase === 'idle' && !['idle', 'done'].includes(pulsePhase) ? 'done' : phase;
        syncHeartbeatLifecycle();
      }
      const t = pulseStep++;
      const on = isForegroundActive() && !isReducedMotion() && (pulsePhase === 'done' ? t < 2 :
        phase === 'reasoning' ? t % 10 === 0 :
        phase === 'working' ? t % 14 === 0 :
        phase === 'streaming' ? t % 24 === 0 :
        waiting && (t % 20 === 0 || t % 20 === (phase === 'choice' ? 5 : 2)));
      for (const node of [statusBar, brandCard]) {
        if (node && node.hasAttribute('data-pulse') !== on) {
          if (on) node.setAttribute('data-pulse', pulsePhase);
          else node.removeAttribute('data-pulse');
        }
      }
    };

    const setStatusBarState = (state) => {
      if (state === statusBarState) return;
      statusBarState = state;
      if (skinActive) {
        const area = lastChatPaneRect || lastRightBoxRect;
        syncWorkspacePixelSky(Boolean(area) && !settingsOpen && !hasActiveBrowserHole(), area);
      }
    };

    const updateStatusBarTelemetry = (now = Date.now()) => {
      if (!mounted || !skinActive || writingLayout) return;
      const signals = collectStatusSignals();
      const res = conversation.observe(signals, now);
      const prevState = statusBarState, prevKind = statusBlockedKind;
      statusCtx = res.ctx;
      setStatusBarState(res.displayState);
      statusBlockedKind = res.blockedKind;
      if (statusBarState !== prevState || statusBlockedKind !== prevKind) updatePulse();
      paintStatusBarFromContext(now, signals.userStepCount);

      if (currentMood === 'error' && errorActiveSince > 0 && now - errorActiveSince > ERROR_FOLLOWUP_MS && !errorFollowupActive) {
        paintErrorPersona(now);
      }

      if (diagPanelOpen && diagPanel) {
        diagnosticsUi?.renderDiagPanel();
      }
    };
