    const STATUSBAR_STATES =
      STATUSBAR_COPY.states && typeof STATUSBAR_COPY.states === 'object'
        ? STATUSBAR_COPY.states
        : {
            idle: '/ await input',
            module: '/ module standby',
            settings: '/ orbit.settings',
            reasoning: '/ reasoning',
            working: '/ working',
            streaming: '/ stream.write()',
            blocked: '/ blocked',
            signal_lost: '/ signal lost',
          };

    const STATUSBAR_BADGES =
      STATUSBAR_COPY.badges && typeof STATUSBAR_COPY.badges === 'object'
        ? STATUSBAR_COPY.badges
        : {
            idle: 'ONLINE',
            reasoning: 'ACTIVE',
            working: 'ACTIVE',
            streaming: 'STREAM',
            blocked: 'WAIT',
            signal_lost: 'LOST',
            full: 'TURBO',
          };

    const isNavigatorOffline = () => {
      try {
        if (document.documentElement && document.documentElement.getAttribute('data-orb-sim-offline') === '1') {
          return true;
        }
        if (typeof navigator !== 'undefined' && navigator && navigator.onLine === false) {
          return true;
        }
      } catch (err) {
        stageOrbCatch('statusbar.offlineCheck', err);
      }
      return false;
    };

    const isInsideComposerBanner = (node) => {
      if (!node || !lastComposerBannerNodes.length) return false;
      for (let i = 0; i < lastComposerBannerNodes.length; i += 1) {
        const b = lastComposerBannerNodes[i];
        if (!b) continue;
        if (b === node) return true;
        if (typeof b.contains === 'function' && b.contains(node)) return true;
      }
      return false;
    };

    const isInsideSidebarNav = (node) => {
      if (!node) return false;
      return Boolean(matchClosest(node, 'div[role="navigation"], [data-testid="conversation-list-sidebar"]'));
    };

    const isElementVisiblyRendered = (el, rect) => {
      if (!el || !rect || rect.width <= 0 || rect.height <= 0) return false;
      if (typeof window.getComputedStyle === 'function') {
        try {
          const cs = window.getComputedStyle(el);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0)) {
            return false;
          }
        } catch (err) {
          stageOrbCatch('layout.visibilityCheck', err);
        }
      }
      return true;
    };

    // Cache only observed scopes. Portal discovery stays live because portals can
    // appear outside main. Text mutations invalidate only the latest reply length.
    let statusObserver;
    let statusRoots = [];
    let latestResponse = null, latestLength;
    const statusNodes = new Map();
    const resetStatusNodes = () => {
      statusObserver?.disconnect();
      statusRoots = [];
      statusNodes.clear();
      latestResponse = latestLength = undefined;
    };
    const invalidateStatusNodes = records => {
      for (const rec of records) {
        if (latestResponse?.contains(rec.target)) {
          // Streaming and syntax highlighting do not change the turn list.
          if (rec.attributeName === 'class') continue;
          latestLength = undefined;
          if (rec.type === 'characterData') continue;
          statusNodes.delete(latestResponse);
          if (rec.type === 'childList') continue;
        }
        if (rec.type === 'attributes' || rec.addedNodes?.[0]?.nodeType === 1 ||
            rec.removedNodes?.[0]?.nodeType === 1 || rec.addedNodes?.length > 1 || rec.removedNodes?.length > 1) {
          for (const root of statusRoots) {
            if (root.contains(rec.target)) statusNodes.delete(root);
          }
          if (latestResponse && !latestResponse.isConnected) trackResponse(null);
        }
      }
    };
    const statusOptions = {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['data-testid', 'data-quotable', 'role', 'aria-label', 'data-state',
        'data-active', 'data-streaming', 'class'],
    };
    const bindStatusRoots = roots => {
      if (!skinActive || typeof MutationObserver !== 'function' || !MutationObserver.prototype.takeRecords) return;
      const next = [...new Set(roots.filter(Boolean))];
      if (next.length === statusRoots.length && next.every((node, i) => node === statusRoots[i])) return;
      resetStatusNodes();
      statusRoots = next;
      statusObserver ??= new MutationObserver(invalidateStatusNodes);
      for (const root of next) statusObserver.observe(root, statusOptions);
    };
    const trackResponse = node => {
      if (node === latestResponse || !statusObserver || !statusRoots.length) return;
      if (latestResponse) {
        statusObserver.disconnect();
        for (const root of statusRoots) statusObserver.observe(root, statusOptions);
        statusNodes.delete(latestResponse);
      }
      latestResponse = node;
      latestLength = undefined;
      if (node) statusObserver.observe(node, { ...statusOptions, characterData: true });
    };
    // Cache structural queries only. Activity inside a streaming reply can change independently.
    const statusQuery = (scope, selector, all = false) => {
      const read = () => all ? scope.querySelectorAll(selector) : scope.querySelector(selector);
      if (!skinActive || (!statusRoots.includes(scope) && scope !== latestResponse)) return read();
      invalidateStatusNodes(statusObserver.takeRecords());
      let cache = statusNodes.get(scope);
      if (!cache) statusNodes.set(scope, cache = new Map());
      const hit = cache.get(selector);
      if (hit && hit.all === all) return hit.value;
      const value = read();
      cache.set(selector, { all, value });
      return value;
    };

    const countConversationTurns = () => {
      try {
        let domCount = 0;
        if (typeof document.querySelectorAll === 'function') {
          const scope = statusView || document;
          const userSteps = statusQuery(scope, selectors.userStep, true);
          let uCount = 0;
          for (let i = 0; i < userSteps.length; i += 1) {
            if (userSteps[i] && !isOrbitalOwnedNode(userSteps[i]) && !isPluginOverlayNode(userSteps[i])) uCount += 1;
          }
          const navTurns = statusQuery(document, selectors.turn, true);
          let navCount = 0;
          for (let i = 0; i < navTurns.length; i += 1) {
            if (navTurns[i] && !isOrbitalOwnedNode(navTurns[i]) && !isPluginOverlayNode(navTurns[i])) navCount += 1;
          }
          const maxPrimary = Math.max(uCount, navCount);
          if (maxPrimary > 0) {
            domCount = maxPrimary;
          } else {
            const respSteps = statusQuery(scope, '[data-testid="planner-response-text"], [data-testid="agent-response"], [data-quotable="true"]', true);
            let rCount = 0;
            for (let i = 0; i < respSteps.length; i += 1) {
              if (respSteps[i] && !isOrbitalOwnedNode(respSteps[i]) && !isPluginOverlayNode(respSteps[i])) rCount += 1;
            }
            domCount = rCount;
          }
        }
        if (hub && typeof hub.getConvRounds === 'function') {
          const telemetryRounds = hub.getConvRounds();
          if (typeof telemetryRounds === 'number' && Number.isFinite(telemetryRounds) && telemetryRounds > 0) {
            return Math.max(telemetryRounds, domCount);
          }
        }
        return domCount;
      } catch (err) {
        stageOrbCatch('statusbar.countTurns', err);
        return 0;
      }
    };
