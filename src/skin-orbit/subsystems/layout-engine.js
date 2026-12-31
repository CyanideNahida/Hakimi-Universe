    const findSidebarEntryAnchor = (sidebar) => {
      if (!sidebar || typeof sidebar.querySelectorAll !== 'function') {
        return { anchor: null, sectionHeader: null, topNavContainer: null };
      }

      let sectionHeader = sidebar.querySelector('[class*="group/section-header"]');
      if (!sectionHeader) {
        const headers = sidebar.querySelectorAll('h2, div, span');
        for (let i = 0; i < headers.length; i += 1) {
          const h = headers[i];
          if (!h || isOrbitalOwnedNode(h)) continue;
          const t = (h.textContent || '').trim();
          if (SECTION_HEADER_RX.test(t)) {
            sectionHeader = h;
            break;
          }
        }
      }
      const newConvBtn = sidebar.querySelector('[data-testid="new-conversation-button"]');
      const seed = newConvBtn || sidebar.querySelector('[data-testid="automations-button"], [data-testid="plugins-button"]');
      const sidebarChild = (node) => {
        while (node && node.parentNode !== sidebar) node = node.parentNode;
        return node;
      };
      const footerSelector = 'footer, [role="contentinfo"], [data-testid="agy-account-switcher-trigger"], [data-testid="settings-button"]';
      const excluded = footerSelector + ', [data-testid="conversation-list-sidebar"]';
      const container = sidebarChild(seed);
      const topNavContainer = container && container !== seed &&
        !(sectionHeader && container.contains(sectionHeader)) &&
        !container.matches(excluded) && !container.querySelector(excluded)
        ? container : null;

      // Both structural boundaries can arrive after the initial layout.
      if (
        !sidebarAnchorDirty && cachedAnchorSidebar === sidebar &&
        cachedAnchorResult.sectionHeader === sectionHeader &&
        cachedAnchorResult.topNavContainer === topNavContainer &&
        cachedAnchorResult.anchor && (topNavContainer || sidebar).contains(cachedAnchorResult.anchor)
      ) {
        return cachedAnchorResult;
      }

      const headerRect = topNavContainer ? null : readRect(sectionHeader);
      const newConvRect = readRect(newConvBtn);
      let lastTopNavBtn = null;
      let lastTopNavBottom = -1;

      const seenCandidates = new Set();
      const considerCandidate = (el) => {
        if (!el || seenCandidates.has(el) || isOrbitalOwnedNode(el)) return;
        seenCandidates.add(el);
        if (matchClosest(el, '[hidden]') || el.checkVisibility?.({ visibilityProperty: true }) === false) return;
        if (!topNavContainer) {
          const block = sidebarChild(el);
          if (matchClosest(el, footerSelector) || (block && block !== container && block.querySelector(footerSelector))) return;
        }
        if (matchClosest(el, '[data-testid="conversation-row-sidebar"]')) return;
        if (matchClosest(el, '[data-testid="conversation-list-sidebar"]')) return;
        if (sectionHeader && (el === sectionHeader || (el.contains && el.contains(sectionHeader)))) return;
        const r = readRect(el);
        if (!r || r.width < 60 || r.height < 18 || r.height > 56) return;
        // Skip Row-2 top icon bar above new-conversation button
        if (newConvRect && newConvRect.height > 0 && r.top < newConvRect.top - 2) return;
        // Skip anything positioned at or below the first section header (projects / conversations)
        if (headerRect && headerRect.top > 0 && r.top >= headerRect.top - 2) return;
        if (r.bottom > lastTopNavBottom) {
          lastTopNavBottom = r.bottom;
          lastTopNavBtn = el;
        }
      };

      const items = (topNavContainer || sidebar).querySelectorAll('a, button, [role="button"], [tabindex="0"]');
      for (let i = 0; i < items.length; i += 1) {
        considerCandidate(items[i]);
      }
      // Also scan direct visible row children inside topNavContainer in case a plugin injects a non-button nav row
      if (topNavContainer && topNavContainer.children) {
        for (let i = 0; i < topNavContainer.children.length; i += 1) {
          const child = topNavContainer.children[i];
          if (!child || child.nodeType !== 1 || isOrbitalOwnedNode(child)) continue;
          const innerInteractive =
            typeof child.querySelector === 'function'
              ? child.querySelector('a, button, [role="button"], [tabindex="0"]')
              : null;
          considerCandidate(innerInteractive || child);
        }
      }

      cachedAnchorSidebar = sidebar;
      cachedAnchorResult = {
        anchor: lastTopNavBtn,
        sectionHeader: sectionHeader || null,
        topNavContainer: topNavContainer || null,
      };
      sidebarAnchorDirty = false;
      return cachedAnchorResult;
    };

    const connectedNode = node => node && node.isConnected !== false ? node : null;
    const replaceObserved = (prev, next, observer) => {
      const target = connectedNode(next);
      if (prev === target) return prev;
      try {
        if (prev) observer?.unobserve(prev);
        if (target) observer?.observe(target);
        return target;
      } catch (err) {
        stageOrbCatch('resizeObs.replace', err);
        return null;
      }
    };

    const bindTopNavObserver = (container) => {
      container = container === document.body || container === document.documentElement ? null : connectedNode(container);
      if (container === observedTopNavContainer) return;
      if (topNavObs) {
        try { topNavObs.disconnect(); } catch (err) { stageOrbCatch('topNavObs.disconnect', err); }
        topNavObs = null;
      }
      observedTopNavContainer = replaceObserved(observedTopNavContainer, container, resizeObs);
      if (!container || typeof MutationObserver !== 'function') return;
      topNavObs = new MutationObserver((records) => {
        try {
          const list = Array.isArray(records) ? records : [];
          for (let i = 0; i < list.length; i += 1) {
            const rec = list[i];
            if (isOrbitalOwnedNode(rec?.target)) continue;
            // ResizeObserver handles descendant class/style changes that affect geometry.
            if (resizeObs && rec.target !== container && rec.type === 'attributes' &&
                ['class', 'style', 'data-state'].includes(rec.attributeName)) continue;
            if (resizeObs && rec.type === 'childList' && rec.target !== container &&
                cachedAnchorResult.anchor?.isConnected && !sidebarAnchorDirty) continue;
            sidebarAnchorDirty = true;
            layoutDirty = true;
            scheduleLayout(true);
            break;
          }
        } catch (err) {
          stageOrbCatch('topNavObs.callback', err);
        }
      });
      topNavObs.observe(container, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['hidden', 'style', 'class', 'aria-expanded', 'data-state'],
      });
    };

    // Wave 14 P0 #1: Strict sidebar visibility predicate (handles aria-expanded="false", width:0, translateX(-100%), offscreen left/right, display/visibility/opacity, clipping ancestor)
    const isSidebarVisible = (sidebar, sRect) => {
      if (!sidebar || !sRect) return false;
      if (getSidebarToggleExpandedState() === 'false') {
        return false;
      }
      if (
        sRect.width < MIN_SIDEBAR_WIDTH ||
        sRect.height < MIN_SIDEBAR_HEIGHT ||
        sRect.right < MIN_SIDEBAR_RIGHT ||
        sRect.left < MIN_SIDEBAR_LEFT
      ) {
        return false;
      }
      try {
        if (
          sidebar.getAttribute('data-sidebar-collapsed') === 'true' ||
          matchClosest(sidebar, '[data-sidebar-collapsed="true"]')
        ) {
          return false;
        }
      } catch (err) {
        stageOrbCatch('isSidebarVisible.attr', err);
      }
      if (typeof window.getComputedStyle === 'function') {
        try {
          const cs = window.getComputedStyle(sidebar);
          if (cs) {
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
            if (cs.opacity !== '' && !Number.isNaN(Number(cs.opacity)) && Number(cs.opacity) <= 0) {
              return false;
            }
          }
          // Walk up to 4 ancestors to catch split-pane collapse containers (e.g. overflow:hidden width:0)
          let cur = sidebar.parentNode;
          for (let depth = 0; depth < 4 && cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement; depth += 1) {
            const acs = window.getComputedStyle(cur);
            if (acs) {
              if (acs.display === 'none' || acs.visibility === 'hidden') return false;
              if (acs.opacity !== '' && !Number.isNaN(Number(acs.opacity)) && Number(acs.opacity) <= 0) {
                return false;
              }
              const clips =
                acs.display !== 'contents' &&
                (acs.overflow === 'hidden' || acs.overflowX === 'hidden' || acs.overflow === 'clip' || acs.overflowX === 'clip');
              if (clips) {
                const ar = readRect(cur);
                if (ar && (ar.width < MIN_SIDEBAR_RIGHT || ar.right < MIN_SIDEBAR_RIGHT)) {
                  return false;
                }
              }
            }
            cur = cur.parentNode;
          }
        } catch (err) {
          stageOrbCatch('isSidebarVisible.computedStyle', err);
        }
      }
      return true;
    };

    const findSidebarSplitPane = (sidebar) => {
      if (!sidebar) return null;
      let cur = sidebar.parentNode;
      for (let depth = 0; depth < 5 && cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement; depth += 1) {
        const parent = cur.parentNode;
        if (parent && parent.nodeType === 1 && parent.getAttribute && parent.getAttribute('data-testid') === 'sidebar-split') {
          return cur;
        }
        cur = parent;
      }
      return null;
    };

    const findPrimarySidebarToggle = () => {
      try {
        const btns = document.querySelectorAll('[data-testid="sidebar-toggle"]');
        if (!btns || !btns.length) return null;
        if (btns.length === 1) return btns[0];
        const outsideSplit = [];
        for (let i = 0; i < btns.length; i += 1) {
          const b = btns[i];
          if (!b) continue;
          if (!matchClosest(b, '[data-testid="sidebar-split"], [role="region"]')) outsideSplit.push(b);
        }
        const pool = outsideSplit.length ? outsideSplit : Array.from(btns);
        if (pool.length === 1) return pool[0];
        let best = pool[0];
        let bestScore = Infinity;
        for (let i = 0; i < pool.length; i += 1) {
          const r = readRect(pool[i]);
          if (!r || (r.width <= 0 && r.height <= 0)) continue;
          const score = r.left + r.top * 2;
          if (score < bestScore) {
            bestScore = score;
            best = pool[i];
          }
        }
        return best;
      } catch (err) {
        stageOrbCatch('layout.findPrimarySidebarToggle', err);
        return null;
      }
    };

    const getSidebarToggleExpandedState = () => {
      try {
        const btn = findPrimarySidebarToggle();
        return btn ? (btn.getAttribute('aria-expanded') || '') : '';
      } catch (err) {
        stageOrbCatch('layout.sidebarToggleState', err);
        return '';
      }
    };

    // Wave 14 P0 #2: Probe the true highest edge of Composer + its top context toolbar (`本机 / Gemini / Local Checkout`)
    const measureComposerTopEdge = (composer, rightBoxMetrics, heroTop) => {
      let topEdge = Infinity;
      const cRect = readRect(composer);
      const considerRect = (r) => {
        if (!r || r.width <= 0 || r.height <= 0) return;
        if (r.top <= heroTop + HERO_COMPOSER_CLEARANCE) return;
        if (rightBoxMetrics && r.right <= rightBoxMetrics.left) return;
        if (r.top < topEdge) topEdge = r.top;
      };

      considerRect(cRect);

      const inputBox =
        (composer ? matchClosest(composer, '[data-testid="agent-input-box"]') : null) ||
        document.querySelector('[data-testid="agent-input-box"]');
      const surfaceComposer =
        (composer ? matchClosest(composer, '.surface-composer') : null) ||
        document.querySelector('.surface-composer');

      considerRect(readRect(inputBox));
      considerRect(readRect(surfaceComposer));

      const ctxSelector =
        '[data-testid="input-box-bottom-toolbar"], [data-testid="location-selector-trigger"], [data-testid="project-selector-trigger"], [data-testid="workspace-selector-trigger"], [data-testid="branch-selector-trigger"], [data-testid="checkout-selector-trigger"]';
      const maxAnchorBottom = cRect && cRect.bottom > 0 ? cRect.bottom + 8 : (rightBoxMetrics ? rightBoxMetrics.bottom : Infinity);

      const scanScope = inputBox || surfaceComposer || document;
      if (scanScope && typeof scanScope.querySelectorAll === 'function') {
        const ctxNodes = scanScope.querySelectorAll(ctxSelector);
        for (let i = 0; i < ctxNodes.length; i += 1) {
          const n = ctxNodes[i];
          if (!n || isOrbitalOwnedNode(n)) continue;
          const nr = readRect(n);
          if (!nr || nr.width <= 0 || nr.height <= 0) continue;
          if (rightBoxMetrics && nr.left < rightBoxMetrics.left - 8) continue;
          if (nr.top > maxAnchorBottom) continue;
          considerRect(nr);
          const parent = n.parentNode;
          if (parent && parent.nodeType === 1 && parent !== document.body) {
            const pr = readRect(parent);
            if (pr && pr.height > 0 && pr.height <= 80 && pr.top <= nr.top && pr.bottom <= maxAnchorBottom) {
              considerRect(pr);
            }
          }
        }
      }

      // Check immediate preceding sibling toolbar above composer/inputBox (handles sibling-mounted top context rows)
      const isNonToolbarSibling = (el) => {
        if (!el || el.nodeType !== 1 || isOrbitalOwnedNode(el)) return true;
        try {
          if (typeof el.matches === 'function' && el.matches('[data-testid="autoscroll-viewport"], [data-testid="agent-response"], [data-testid="user-input-step"], [data-testid="home-greeting"], .markdown-body, [data-quotable="true"], [role="navigation"]')) {
            return true;
          }
          if (typeof el.querySelector === 'function' && el.querySelector('[data-testid="autoscroll-viewport"], [data-testid="agent-response"], [data-testid="user-input-step"], [data-testid="home-greeting"], .markdown-body, [data-quotable="true"], [role="navigation"]')) {
            return true;
          }
        } catch (err) {
          stageOrbCatch('layout.isNonToolbarSibling', err);
          return true;
        }
        return false;
      };

      const getPrevEl = (el) => {
        if (!el) return null;
        if (el.previousElementSibling) return el.previousElementSibling;
        const p = el.parentNode;
        if (!p || !p.children) return null;
        const idx = Array.prototype.indexOf.call(p.children, el);
        return idx > 0 ? p.children[idx - 1] : null;
      };

      const baseNodes = [surfaceComposer, composer, inputBox];
      const seenSibs = new Set();
      for (let i = 0; i < baseNodes.length; i += 1) {
        let cur = baseNodes[i];
        for (let depth = 0; depth < 2 && cur && cur.nodeType === 1 && cur !== document.body; depth += 1) {
          const prev = getPrevEl(cur);
          if (prev && !seenSibs.has(prev) && !isNonToolbarSibling(prev)) {
            seenSibs.add(prev);
            const pr = readRect(prev);
            if (
              pr &&
              pr.width > 40 &&
              pr.height > 0 &&
              pr.height <= 80 &&
              topEdge < Infinity &&
              pr.bottom >= topEdge - 24 &&
              pr.bottom <= topEdge + 12
            ) {
              considerRect(pr);
            }
          }
          cur = cur.parentNode;
        }
      }

      // Wave 19.1 P0 #1: Pure-geometry Composer-column preceding banner scan (quota cards, alerts, queue bars <= 240px, chained stacking)
      const detectedBanners = [];
      const seenBannerNodes = new Set();
      const composerRefRect = readRect(surfaceComposer) || cRect || readRect(inputBox);
      for (let i = 0; i < baseNodes.length; i += 1) {
        let cur = baseNodes[i];
        for (let depth = 0; depth < COMPOSER_BANNER_MAX_DEPTH && cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement; depth += 1) {
          if (
            typeof cur.matches === 'function' &&
            cur.matches('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"]')
          ) {
            break;
          }
          let sib = getPrevEl(cur);
          let sibSteps = 0;
          while (sib && sibSteps < 6) {
            sibSteps += 1;
            const prevSib = getPrevEl(sib);
            if (seenBannerNodes.has(sib) || isOrbitalOwnedNode(sib) || isPluginOverlayNode(sib)) {
              sib = prevSib;
              continue;
            }
            if (isNonToolbarSibling(sib)) {
              break;
            }
            const sr = readRect(sib);
            if (!isElementVisiblyRendered(sib, sr)) {
              // Skip empty/hidden placeholders (e.g. empty #agy-cq-bar or hidden-if-empty) and keep scanning upward
              sib = prevSib;
              continue;
            }
            let horizOk = sr.width > 40;
            if (horizOk && composerRefRect && composerRefRect.width > 0) {
              const overlapW = Math.min(sr.right, composerRefRect.right) - Math.max(sr.left, composerRefRect.left);
              horizOk = overlapW >= composerRefRect.width * 0.5;
            }
            if (!horizOk) break;
            if (sr.height > COMPOSER_BANNER_MAX_HEIGHT) break;
            if (topEdge < Infinity && sr.bottom >= topEdge - 24 && sr.bottom <= topEdge + 12) {
              seenBannerNodes.add(sib);
              detectedBanners.push(sib);
              considerRect(sr);
              sib = prevSib;
              continue;
            }
            break;
          }
          cur = cur.parentNode;
        }
      }
      lastComposerBannerNodes = detectedBanners;

      return topEdge < Infinity ? topEdge : null;
    };

    const resolveSidebarSpacerTarget = (sidebar, anchor, sectionHeader, topNavContainer) => {
      // Reserve the divider before the virtualized section header hydrates.
      const nextSib = topNavContainer?.nextElementSibling;
      const listSelector = '[data-testid="conversation-list-sidebar"]';
      if (nextSib && !nextSib.contains(anchor) && !nextSib.matches(listSelector) && !nextSib.querySelector(listSelector)) {
        const rect = readRect(nextSib);
        if (rect && rect.height >= 0 && rect.height <= 6) return { target: nextSib, mode: 'divider' };
      }
      if (!sectionHeader) return { target: null, mode: 'none' };
      if (!sidebar || !anchor) return { target: sectionHeader, mode: 'header' };
      // Wave 15 P0: NEVER attach margin-top spacer inside TanStack Virtualizer ([data-testid="conversation-list-sidebar"] / [data-index]).
      // Always space the outer direct-child divider or scroll container so Projects header, Gemini folder & conversation rows preserve exact virtualized flow.
      let sectionChild = sectionHeader;
      while (sectionChild && sectionChild.parentNode && sectionChild.parentNode !== sidebar) {
        sectionChild = sectionChild.parentNode;
      }
      if (sectionChild && sectionChild.parentNode === sidebar && sectionChild !== sectionHeader) {
        const prev = sectionChild.previousElementSibling || null;
        if (prev && prev !== anchor && (!prev.contains || !prev.contains(anchor))) {
          const pr = readRect(prev);
          if (pr && pr.height >= 0 && pr.height <= 6) {
            return { target: prev, mode: 'divider' };
          }
        }
        if (sectionChild !== anchor && (!sectionChild.contains || !sectionChild.contains(anchor))) {
          return { target: sectionChild, mode: 'container' };
        }
      }
      return { target: sectionHeader, mode: 'header' };
    };

    const measureSidebarEntry = (sidebar, leftBoxMetrics, holeHidden) => {
      const entry = { vars: [], rect: null, spacer: null, projects: [null, null, null] };
      if (!sidebarEntry || !sidebar || !leftBoxMetrics || holeHidden) {
        cachedAnchorSidebar = syncedSidebarMetricsAnchor = null;
        cachedAnchorResult = { anchor: null, sectionHeader: null, topNavContainer: null };
        syncedSidebarMetricsKey = '';
        bindTopNavObserver(null);
        observedSidebarEntryAnchor = replaceObserved(observedSidebarEntryAnchor, null, resizeObs);
      }
      if (!sidebarEntry || holeHidden || !sidebar || !leftBoxMetrics) return entry;
      const { anchor, sectionHeader, topNavContainer } = findSidebarEntryAnchor(sidebar);
      bindTopNavObserver(topNavContainer);
      observedSidebarEntryAnchor = replaceObserved(observedSidebarEntryAnchor, anchor, resizeObs);

      const aRect = readRect(anchor);
      if (!aRect || aRect.width < 60 || aRect.height <= 0 || aRect.right < MIN_SIDEBAR_RIGHT || aRect.left < MIN_SIDEBAR_LEFT) return entry;

      // Wave 20 + Wave 21 + Wave 22 P0 #4/#5: Mirror native top-nav (automations / plugins) geometry, typography, radius & color in BOTH ONLINE and STANDBY
      const autoNavBtn =
        sidebar && typeof sidebar.querySelector === 'function'
          ? sidebar.querySelector('[data-testid="automations-button"]')
          : null;
      const pluginsNavBtn =
        sidebar && typeof sidebar.querySelector === 'function'
          ? sidebar.querySelector('[data-testid="plugins-button"]')
          : null;
      const nativeNavBaseline = autoNavBtn || pluginsNavBtn;
      const metricsRef = nativeNavBaseline || anchor;
      const hostThemeNow = document.documentElement ? (document.documentElement.getAttribute('data-agy-theme') || '') : '';
      const metricsKey = `${skinActive ? 1 : 0}|${hostThemeNow}`;
      if (
        metricsRef &&
        (metricsRef !== syncedSidebarMetricsAnchor || metricsKey !== syncedSidebarMetricsKey) &&
        typeof window.getComputedStyle === 'function'
      ) {
        syncedSidebarMetricsAnchor = metricsRef;
        syncedSidebarMetricsKey = metricsKey;
        try {
          const cs = window.getComputedStyle(metricsRef);
          if (cs) {
            if (cs.paddingLeft && cs.paddingLeft !== '0px') {
              entry.vars.push(['sePadLeft', '--orb-se-pad-left', cs.paddingLeft]);
            }
            if (cs.paddingRight && cs.paddingRight !== '0px') {
              entry.vars.push(['sePadRight', '--orb-se-pad-right', cs.paddingRight]);
            }
            if (cs.columnGap && cs.columnGap !== 'normal' && cs.columnGap !== '0px') {
              entry.vars.push(['seGap', '--orb-se-gap', cs.columnGap]);
            } else if (cs.gap && cs.gap !== 'normal' && cs.gap !== '0px') {
              entry.vars.push(['seGap', '--orb-se-gap', cs.gap]);
            }
            if (cs.fontSize && cs.fontSize !== '0px') {
              entry.vars.push(['seFontSize', '--orb-se-font-size', cs.fontSize]);
            }
            if (cs.lineHeight && cs.lineHeight !== 'normal' && cs.lineHeight !== '0px') {
              entry.vars.push(['seLineHeight', '--orb-se-line-height', cs.lineHeight]);
            }
            if (cs.fontFamily) {
              entry.vars.push(['seFontFamily', '--orb-se-font-family', cs.fontFamily]);
            }
            if (cs.fontWeight) {
              entry.vars.push(['seFontWeight', '--orb-se-font-weight', cs.fontWeight]);
            }
            if (cs.borderRadius) {
              entry.vars.push(['seRadius', '--orb-se-radius', cs.borderRadius]);
            }
            entry.clearColor = true;
          }
        } catch (err) {
          stageOrbCatch('syncSidebarEntry.computedStyle', err);
        }
      }

      const autoNavRect = autoNavBtn ? readRect(autoNavBtn) : null;
      const pluginsNavRect = pluginsNavBtn ? readRect(pluginsNavBtn) : null;
      // Measure real native inter-item vertical gap (e.g. 4px between Automations & Plugins); preserve 6px fallback for minimal mock DOMs
      let nativeItemGap = 6;
      if (autoNavRect && pluginsNavRect && pluginsNavRect.top >= autoNavRect.bottom) {
        const measuredGap = Math.round(pluginsNavRect.top - autoNavRect.bottom);
        if (measuredGap >= 2 && measuredGap <= 8) nativeItemGap = measuredGap;
      }

      const baselineRect =
        nativeNavBaseline === autoNavBtn
          ? autoNavRect
          : nativeNavBaseline === pluginsNavBtn
            ? pluginsNavRect
            : null;
      const horizRect =
        baselineRect && baselineRect.width >= 60 && baselineRect.left >= MIN_SIDEBAR_LEFT
          ? baselineRect
          : aRect;

      const entryH = Math.max(28, Math.min(38, Math.round(aRect.height) || SIDEBAR_ENTRY_HEIGHT));
      entry.vars.push(['seHeight', '--orb-se-height', `${entryH}px`]);

      // Wave 23 P0 #3: Tight dual-mode divider spacer (divider.top - entry.bottom = 4-6px) and
      // adaptive post-divider compensation so real "Projects" text sits 8-12px below divider (12-18px below Hakimi Orbit)
      const spacerInfo = resolveSidebarSpacerTarget(sidebar, anchor, sectionHeader, topNavContainer);
      const spacerTarget = spacerInfo.target;
      if (spacerTarget) {
        entry.spacer = spacerTarget;
        const desiredGap =
          spacerInfo.mode === 'divider'
            ? Math.max(36, entryH + nativeItemGap + 5)
            : spacerInfo.mode === 'container'
              ? Math.max(40, entryH + nativeItemGap + 8)
              : Math.max(SIDEBAR_ENTRY_GAP, entryH + nativeItemGap + 16);
        entry.gap = desiredGap;

        if (spacerInfo.mode === 'divider') {
          let padTop = 2;
          let pullPx = 0;
          let subPullPx = 0;
          const firstSectionHeader =
            (sidebar && typeof sidebar.querySelector === 'function'
              ? sidebar.querySelector('[class*="group/section-header"]')
              : null) || sectionHeader;
          if (firstSectionHeader && typeof window.getComputedStyle === 'function') {
            try {
              const hcs = window.getComputedStyle(firstSectionHeader);
              if (hcs && (hcs.marginTop || hcs.paddingTop)) {
                const hdrMt = parseFloat(hcs.marginTop) || 0;
                const hdrPt = parseFloat(hcs.paddingTop) || 0;
                const hdrBt = parseFloat(hcs.borderTopWidth) || 0;
                const rawAbove = hdrMt + hdrPt + hdrBt;
                if (rawAbove > 9.5) {
                  padTop = 0;
                  pullPx = -Math.min(18, Math.round(rawAbove - 9.5));
                  // Shift outer Projects + following virtualizer rows uniformly to absorb both the 14px host spacer and extra user-origin header top air (never shrinking inner section-header height)
                  subPullPx = -(14 + Math.min(12, Math.round(rawAbove - 6.5)));
                } else {
                  padTop = Math.max(0, Math.min(8, Math.round(9.5 - rawAbove)));
                  pullPx = 0;
                  subPullPx = -14;
                }
              }
            } catch (err) {
              stageOrbCatch('syncSidebarEntry.projectsSpacing', err);
            }
          }
          entry.projects = [padTop, pullPx, subPullPx];
        }
      }


      // Align 1:1 horizontally with native top-nav axis & vertically (+nativeItemGap) below the bottom-most visible top-nav item
      const eLeft = Math.max(leftBoxMetrics.left + 2, Math.round(horizRect.left));
      const eRight = Math.min(leftBoxMetrics.left + leftBoxMetrics.width - 2, Math.round(horizRect.right));
      const eW = Math.max(100, eRight - eLeft);
      const eTop = Math.round(aRect.bottom + nativeItemGap);
      const eBottom = eTop + entryH;
      const minTop = skinActive ? leftBoxMetrics.top + BRAND_CARD_HEIGHT + 16 : leftBoxMetrics.top + 8;
      let maxBottom = leftBoxMetrics.bottom - 6;

      // Never overlap sidebar bottom settings footer (only treat nodes anchored in bottom 96px of sidebar as footer)
      const lastChild = sidebar.lastElementChild || (sidebar.children && sidebar.children[sidebar.children.length - 1]) || null;
      if (
        lastChild &&
        lastChild !== anchor &&
        (!lastChild.contains || !lastChild.contains(anchor)) &&
        !matchClosest(lastChild, '[data-testid="conversation-row-sidebar"]')
      ) {
        const fr = readRect(lastChild);
        if (fr && fr.height > 0 && fr.height <= 80 && fr.top >= leftBoxMetrics.bottom - 96 && fr.top > minTop && fr.top < maxBottom) {
          maxBottom = Math.min(maxBottom, Math.floor(fr.top) - 4);
        }
      }

      // Clip/hide cleanly if anchor scrolls out of any scrollable sidebar container
      let clippedByScroll = false;
      if (typeof window.getComputedStyle === 'function') {
        let cur = anchor.parentNode;
        while (cur && cur.nodeType === 1 && cur !== sidebar && cur !== document.body) {
          try {
            const cs = window.getComputedStyle(cur);
            if (cs && /(auto|scroll|hidden|clip)/.test(cs.overflowY || cs.overflow || '')) {
              const cr = readRect(cur);
              if (cr && cr.height > 0 && (aRect.top < cr.top - 2 || aRect.bottom > cr.bottom + 2 || eTop < cr.top - 2 || eBottom > cr.bottom + 2)) {
                clippedByScroll = true;
                break;
              }
            }
          } catch (err) {
            stageOrbCatch('syncSidebarEntry.scrollClip', err);
          }
          cur = cur.parentNode;
        }
      }

      if (!clippedByScroll && aRect.bottom > minTop && eTop >= minTop && eBottom <= maxBottom)
        entry.rect = { left: eLeft, top: eTop, width: eW, height: entryH };
      return entry;
    };

    const writeSidebarEntry = (entry, fallback, winH) => {
      for (const [key, prop, value] of entry.vars) applyCssVarDiff(key, sidebarEntry, prop, value);
      if (entry.clearColor && sidebarEntry.style.getPropertyValue('--orb-se-color'))
        sidebarEntry.style.removeProperty('--orb-se-color');
      const spacerTarget = entry.spacer;
      if (spacerTarget) {
        if (spacedSectionHeader && spacedSectionHeader !== spacerTarget) {
          try { spacedSectionHeader.removeAttribute('data-orb-entry-spacer'); } catch (err) { stageOrbCatch('spacer.removeAttr', err); }
        }
        if (spacerTarget.getAttribute('data-orb-entry-spacer') !== '1') {
          spacerTarget.setAttribute('data-orb-entry-spacer', '1');
        }
        spacedSectionHeader = spacerTarget;
        setSidebarEntryGap(entry.gap);
        setProjectsSpacing(...entry.projects);
      } else clearSidebarEntrySpacer();
      const rect = safeMode && fallback
        ? { left: 8, top: Math.max(48, winH - 80), width: 180, height: 34 }
        : entry.rect;
      lastSidebarEntryMounted = Boolean(rect && sidebarEntry?.isConnected);
      if (!sidebarEntry) return;
      applyHiddenDiff('sidebarEntry', sidebarEntry, !rect);
      if (rect) applyRectDiff('sidebarEntry', sidebarEntry, rect);
    };

    const syncSettingsViewRect = (rightBoxMetrics, holeHidden = false, viewport = window) => {
      if (!settingsView) return;
      if (safeMode && (!rightBoxMetrics || rightBoxMetrics.width <= 120 || rightBoxMetrics.height <= 120)) {
        rightBoxMetrics = { left: 8, top: 48, width: viewport.innerWidth - 16, height: viewport.innerHeight - 96 };
      }
      const wasHidden = geomCache.get('settingsView')?.hidden;
      if (settingsOpen && !holeHidden && rightBoxMetrics && rightBoxMetrics.width > 120 && rightBoxMetrics.height > 120) {
        const svLeft = skinActive ? rightBoxMetrics.left + 1 : rightBoxMetrics.left;
        const svTop = skinActive ? rightBoxMetrics.top + 1 : rightBoxMetrics.top;
        const svWidth = Math.max(0, skinActive ? rightBoxMetrics.width - 2 : rightBoxMetrics.width);
        const svHeight = Math.max(0, skinActive ? rightBoxMetrics.height - 2 : rightBoxMetrics.height);
        applyHiddenDiff('settingsView', settingsView, false);
        applyRectDiff('settingsView', settingsView, {
          left: svLeft,
          top: svTop,
          width: svWidth,
          height: svHeight,
        });
      } else {
        applyHiddenDiff('settingsView', settingsView, true);
      }
      if (settingsOpen && wasHidden !== geomCache.get('settingsView')?.hidden) syncSettingsPreviewEngines();
    };

    const bindSidebarScrollListener = (sidebar) => {
      if (sidebar === sidebarScrollContainer) return;
      if (sidebarScrollContainer && sidebarScrollHandler) {
        try { sidebarScrollContainer.removeEventListener('scroll', sidebarScrollHandler, true); } catch (err) { stageOrbCatch('sidebarScroll.remove', err); }
      }
      sidebarScrollContainer = sidebar || null;
      if (!sidebar) {
        sidebarScrollHandler = null;
        return;
      }
      sidebarScrollHandler = () => {
        try { scheduleLayout(false); } catch (err) { stageOrbCatch('sidebarScroll.handler', err); }
      };
      try {
        sidebar.addEventListener('scroll', sidebarScrollHandler, { capture: true, passive: true });
      } catch (err) {
        stageOrbCatch('sidebarScroll.add', err);
      }
    };


    // Phase 1: snapshot host geometry and computed style values before any overlay writes.
    const readLayoutMetrics = () => {
      const now = Date.now();
      const s = getSettings();
      const winW = window.innerWidth || 1280;
      const winH = window.innerHeight || 800;
      const bottomMargin = s.showStatusBar === false ? 8 : 32;
      const statusClearBottom = winH - bottomMargin;

      const sidebar = connectedNode(findSidebar());
      const probe = probeScreenState();
      const composer = connectedNode(probe.composer);
      const hostModalOpen = hasBlockingHostModal();
      const topToolbarBottom = measureTopToolbarBottom(sidebar);
      const sRect = readRect(sidebar);
      const sidebarVisible = isSidebarVisible(sidebar, sRect);
      const holeHidden = Boolean(probe.isHole);
      const metrics = { now, s, winW, winH, sidebar, composer, probe, hostModalOpen,
        viewport: { innerWidth: winW, innerHeight: winH }, topToolbarBottom, sidebarVisible, holeHidden };
      // Standby mode (Standalone plugin mounted, master skin switch OFF):
      // Keep ONLY Hakimi Orbit sidebar entry + main-pane settings view aligned with zero skin chrome.
      if (!skinActive) {
        const standbyLeft = sidebarVisible
          ? {
              left: Math.round(sRect.left),
              top: Math.round(sRect.top),
              width: Math.round(sRect.width),
              height: Math.round(sRect.height),
              bottom: Math.round(sRect.bottom),
            }
          : null;
        const rightPaneEl = document.querySelector('[data-testid="sidebar-split"] > div:last-child');
        const rpRect = rightPaneEl ? readRect(rightPaneEl) : null;
        const standbyRight = !holeHidden
          ? (rpRect && rpRect.width > 120 && rpRect.height > 120
              ? {
                  left: Math.round(rpRect.left),
                  top: Math.round(rpRect.top),
                  width: Math.round(rpRect.width),
                  height: Math.round(rpRect.height),
                  bottom: Math.round(rpRect.bottom),
                }
              : {
                  left: sidebarVisible ? Math.round(sRect.right) : 0,
                  top: 30,
                  width: Math.max(0, winW - (sidebarVisible ? Math.round(sRect.right) : 0)),
                  height: Math.max(0, winH - 30),
                  bottom: winH,
                })
          : null;
        metrics.entry = measureSidebarEntry(sidebarVisible ? sidebar : null, standbyLeft, holeHidden);
        return { ...metrics, standbyLeft, standbyRight };
      }

      const frameTop = topToolbarBottom + 6;
      let leftBoxMetrics = null;
      let rightBoxMetrics = null;

      if (frameOverlay) {
        const leftBox = frameOverlay.querySelector('.orb-frame-left');
        const rightBox = frameOverlay.querySelector('.orb-frame-right');

        if (leftBox) {
          if (sidebarVisible) {
            const lLeft = Math.max(6, Math.round(sRect.left + 6));
            const lRight = Math.round(sRect.right - 4);
            const lTop = Math.max(Math.round(sRect.top + 6), frameTop);
            const lBottom = Math.min(Math.round(sRect.bottom - 4), statusClearBottom);
            const lW = Math.max(80, lRight - lLeft);
            const lH = Math.max(80, lBottom - lTop);
            leftBoxMetrics = { left: lLeft, top: lTop, width: lW, height: lH, bottom: lBottom };
          }
        }

        if (rightBox) {
          if (!holeHidden) {
            const rLeft = (sidebarVisible ? Math.round(sRect.right) : 0) + 8;
            const rTop = frameTop;
            const rW = Math.max(0, winW - rLeft - 8);
            const rH = Math.max(0, winH - rTop - bottomMargin);
            if (rW > 0 && rH > 0) {
              rightBoxMetrics = { left: rLeft, top: rTop, width: rW, height: rH, bottom: rTop + rH };
            }
          }
        }
      }

      // Clamp chat-scoped layers (Hero Stage & Pixel Sky) to the active conversation column so they NEVER bleed onto right split panes (e.g. Powertools, Editor)
      const convViewEl = rightBoxMetrics && !holeHidden ? document.querySelector(selectors.conversation) : null;
      const convRect = convViewEl ? readRect(convViewEl) : null;
      let chatPaneMetrics = rightBoxMetrics ? { ...rightBoxMetrics } : null;
      if (rightBoxMetrics && !holeHidden) {
        const rightEnd = rightBoxMetrics.left + rightBoxMetrics.width;
        let splitRect = convRect && convRect.width >= 200 && convRect.height >= 160 ? convRect : null;
        if (!splitRect && composer) {
          let anc = composer.parentElement;
          let depth = 0;
          while (anc && anc !== document.body && depth < 10) {
            const ar = readRect(anc);
            if (
              ar &&
              ar.width >= 260 &&
              ar.width < rightBoxMetrics.width - 40 &&
              ar.height >= Math.min(240, rightBoxMetrics.height * 0.5) &&
              ar.left >= rightBoxMetrics.left - 16 &&
              ar.right <= rightEnd - 24
            ) {
              splitRect = ar;
              break;
            }
            anc = anc.parentElement;
            depth += 1;
          }
        }
        if (splitRect) {
          const cLeft = Math.max(rightBoxMetrics.left, Math.round(splitRect.left) + 2);
          const cRight = Math.min(rightEnd, Math.round(splitRect.right) - 2);
          if (cRight - cLeft >= 200) {
            chatPaneMetrics = {
              left: cLeft,
              top: rightBoxMetrics.top,
              width: cRight - cLeft,
              height: rightBoxMetrics.height,
              bottom: rightBoxMetrics.bottom,
            };
          }
        }
      }
      const showBrand = Boolean(!holeHidden && sidebarVisible && leftBoxMetrics && sRect && sRect.width >= MIN_SIDEBAR_WIDTH);
      const newConvBtn = showBrand ? sidebar.querySelector('a[data-testid="new-conversation-button"]') : null;
      const newConvParentRect = readRect(newConvBtn?.parentElement);
      const entry = measureSidebarEntry(sidebarVisible ? sidebar : null, leftBoxMetrics, holeHidden);
      // Compute shared chat-pane upper stage box (clamped to chatPaneMetrics so Hero never overlaps right split panes)
      // Wave 14 P0 #2: Always clear composer AND its top context toolbar (`本机 / Gemini / Local Checkout`) by >= 12px
      let stageBox = null;
      if (chatPaneMetrics && !holeHidden) {
        const composerTopEdge = measureComposerTopEdge(composer, chatPaneMetrics, chatPaneMetrics.top + 20);
        const heroLeft = chatPaneMetrics.left + 2;
        const heroTop = chatPaneMetrics.top + 20;
        const heroWidth = Math.max(0, chatPaneMetrics.width - 4);
        const maxBoxH = Math.max(0, chatPaneMetrics.bottom - heroTop - 2);
        let heroHeight;
        if (composerTopEdge !== null && composerTopEdge > heroTop + HERO_COMPOSER_CLEARANCE) {
          const availAboveComposer = Math.floor(composerTopEdge) - heroTop - HERO_COMPOSER_CLEARANCE;
          heroHeight = Math.min(maxBoxH, Math.max(0, availAboveComposer));
        } else {
          heroHeight = Math.min(maxBoxH, Math.max(260, chatPaneMetrics.bottom - heroTop - 160));
        }
        stageBox = { left: heroLeft, top: heroTop, width: heroWidth, height: heroHeight };
      }

      return { ...metrics, leftBoxMetrics, rightBoxMetrics, convRect, chatPaneMetrics,
        showBrand, newConvParentRect, entry, stageBox };
    };

    // Phase 2: use only the snapshot for dimensions, offsets and visibility.
    const writeLayout = metrics => {
      const { now, s, winW, winH, sidebar, composer, probe, hostModalOpen, viewport,
        topToolbarBottom, sidebarVisible, holeHidden, standbyLeft, standbyRight,
        leftBoxMetrics, rightBoxMetrics, convRect, chatPaneMetrics, showBrand,
        newConvParentRect, entry, stageBox } = metrics;
      runCanaryProbe();
      if (skinActive) {
        syncContextMeterGuard();
      } else {
        clearContextMeterGuard();
      }
      bindSidebarScrollListener(sidebar);
      if (statusComposer && !statusComposer.isConnected) statusComposer = null;
      if (!composer) lastComposerBannerNodes = [];
      bindComposerPermissionObserver(composer);

      // Detect URL / selected sidebar row switch or messages->empty drop (prevents Hero flash on history switch)
      const locKey = getLocationKey();
      const selRowKey = getSelectedHistoryRowKey();
      const locChanged = Boolean(lastLocationKey && locKey && locKey !== lastLocationKey);
      const selRowChanged = Boolean(selRowKey && selRowKey !== lastSelectedRowKey);
      const droppedFromMessages = Boolean(lastProbeHasMessages && !probe.hasMessages);
      lastLocationKey = locKey;
      lastSelectedRowKey = selRowKey;

      // Auto-dismiss first-class settings page ONLY on actual host route change (locChanged).
      // Explicit clicks on sidebar conversation rows already close Settings in pointerdown/click capture,
      // so background sidebar DOM updates / screenshot focus shifts / timestamp ticks never kick the user out!
      if (locChanged) {
        if (settingsRequested()) closeSettings();
        if (diagnosticsRequested()) closeDiagnostics();
      }

      const hostPageKindNow = detectHostPageKind(probe);
      currentHostPageKind = hostPageKindNow;
      const isExplicitNew = now < explicitNewSessionUntil;
      const hasHomeGreeting = Boolean(!probe.hasMessages && document.querySelector('[data-testid="home-greeting"]'));
      if (hostPageKindNow === 'module') {
        if (historyLoadingActive) exitHistoryLoading();
      } else if (probe.hasMessages) {
        // Only clear explicitNewSession window when messages newly arrive (false -> true)
        if (!lastProbeHasMessages) explicitNewSessionUntil = 0;
        if (historyLoadingActive) exitHistoryLoading();
      } else if (hasHomeGreeting) {
        if (historyLoadingActive) exitHistoryLoading();
      } else if (!isExplicitNew && (selRowChanged || (droppedFromMessages && !probe.isHole) || (locChanged && selRowKey))) {
        enterHistoryLoading(now, HISTORY_LOADING_SWITCH_MS);
      }
      lastProbeHasMessages = probe.hasMessages;

      const isLoadingHistory = hostPageKindNow === 'module' ? false : refreshHistoryLoadingState(now, probe);

      const wasEmpty = isEmptyScreen;
      isEmptyScreen = probe.isEmptyScreen && !isLoadingHistory;
      if (skinActive && s.dayNightEnabled) {
        const homeRoute = () => !/\/(?:c|conversations?)\/[^/?#]+/i.test(
          (window.location?.pathname || '') + (window.location?.hash || ''));
        const eligible = isEmptyScreen && hostPageKindNow === 'blank_chat' && homeRoute() &&
          (!selRowKey || hasHomeGreeting || isExplicitNew);
        craft.home(eligible, () => mounted && skinActive && homeRoute() && probeScreenState().isEmptyScreen &&
          !historyLoadingActive && !conversation.snapshot().running && !readComposerEditorText() &&
          !document.querySelector(selectors.userStep + ', ' + selectors.response + ', ' + selectors.stop));
      }

      if (isEmptyScreen && !wasEmpty) {
        shuffleWelcome();
        portraitEntry = null;
        heroBootPlayed = false;
        if (getSettings().pixelSkyMode === 'random' && heroPixelSky && typeof heroPixelSky.rerollRandom === 'function') {
          heroPixelSky.rerollRandom();
        }
      }

      const nextFullAccess = resolveEffectiveFullAccess();
      const accessChanged = nextFullAccess !== effectiveFullAccess;
      if (accessChanged) terminalFrame = undefined;
      effectiveFullAccess = nextFullAccess;
      setAccessDomAttr(skinActive && effectiveFullAccess);

      if (resizeObs) {
        observedSidebar = replaceObserved(observedSidebar, sidebar, resizeObs);
        observedSidebarSplitPane = replaceObserved(observedSidebarSplitPane, findSidebarSplitPane(sidebar), resizeObs);
        observedComposer = replaceObserved(observedComposer, composer, resizeObs);
        const inputBoxNode =
          (composer ? matchClosest(composer, '[data-testid="agent-input-box"]') : null) ||
          document.querySelector('[data-testid="agent-input-box"]');
        observedInputBox = replaceObserved(observedInputBox, inputBoxNode === composer ? null : inputBoxNode, resizeObs);
        const toolbarNode = document.querySelector('[data-testid="input-box-bottom-toolbar"]');
        observedComposerToolbar = replaceObserved(observedComposerToolbar, toolbarNode, resizeObs);
        // Wave 19.1: Observe single Composer column wrapper (skipping display:contents) so dynamic banner height changes trigger immediate relayout
        let colWrapper = inputBoxNode ? inputBoxNode.parentNode : (composer ? composer.parentNode : null);
        if (colWrapper && colWrapper.nodeType === 1 && typeof colWrapper.className === 'string' && /\bcontents\b/.test(colWrapper.className)) {
          colWrapper = colWrapper.parentNode;
        }
        const validColumn = colWrapper?.nodeType === 1 && colWrapper !== document.body && colWrapper !== document.documentElement;
        observedComposerColumn = replaceObserved(observedComposerColumn, validColumn ? colWrapper : null, resizeObs);
      }

      lastTopToolbarBottom = topToolbarBottom;
      lastSidebarVisible = sidebarVisible;
      try {
        if (document.documentElement) {
          if (holeHidden) {
            if (document.documentElement.getAttribute('data-orb-browser-hole') !== '1') {
              document.documentElement.setAttribute('data-orb-browser-hole', '1');
            }
          } else if (document.documentElement.hasAttribute('data-orb-browser-hole')) {
            document.documentElement.removeAttribute('data-orb-browser-hole');
          }
        }
      } catch (err) {
        stageOrbCatch('layoutAll.syncBrowserHoleAttr', err);
      }

      if (!skinActive) {
        lastRightBoxRect = standbyRight
          ? { left: standbyRight.left, top: standbyRight.top, width: standbyRight.width, height: standbyRight.height }
          : null;
        writeSidebarEntry(entry, !holeHidden && !standbyLeft, winH);
        syncSettingsViewRect(standbyRight, holeHidden, viewport);
        syncMoodObserverScope();
        lastPolledSidebarRef = sidebar || null;
        lastPolledComposerRef = composer || null;
        const toggleExpanded = getSidebarToggleExpandedState();
        const hostThemeSig = document.documentElement ? (document.documentElement.getAttribute('data-agy-theme') || '') : '';
        lastPollSignature = `standby|${winW}x${winH}|${holeHidden ? 1 : 0}|${toggleExpanded}|${hostThemeSig}|${locKey}|${selRowKey}`;
        return;
      }

      for (const [key, selector, rect] of [['leftBox', '.orb-frame-left', leftBoxMetrics],
          ['rightBox', '.orb-frame-right', rightBoxMetrics]]) {
        const box = frameOverlay?.querySelector(selector);
        if (!box) continue;
        applyHiddenDiff(key, box, !rect);
        if (rect) applyRectDiff(key, box, rect);
      }
      lastRightBoxRect = rightBoxMetrics
        ? { left: rightBoxMetrics.left, top: rightBoxMetrics.top, width: rightBoxMetrics.width, height: rightBoxMetrics.height }
        : null;

      lastChatPaneRect = chatPaneMetrics
        ? { left: chatPaneMetrics.left, top: chatPaneMetrics.top, width: chatPaneMetrics.width, height: chatPaneMetrics.height }
        : null;
      syncWorkspacePixelSky(!holeHidden && !settingsOpen && Boolean(chatPaneMetrics), chatPaneMetrics);

      // BUG-001 Unified Hole Guard + Wave 14 P0 #1 Collapse Guard: hide Brand Card & Sidebar Entry whenever sidebar is collapsed or browser hole is active
      lastBrandCardVisible = showBrand;
      if (brandCard) {
        if (showBrand && leftBoxMetrics) {
          const bLeft = leftBoxMetrics.left + 8;
          const bTop = leftBoxMetrics.top + 12;
          const bW = Math.max(120, leftBoxMetrics.width - 16);
          applyHiddenDiff('brandCard', brandCard, false);
          applyRectDiff('brandCard', brandCard, { left: bLeft, top: bTop, width: bW });
          // Dynamically clear Brand Card bottom in both standard (titlebar+toolbar) and compact/frameless (toolbar-only) window modes
          const brandBottom = bTop + BRAND_CARD_HEIGHT;
          const requiredGap = newConvParentRect && newConvParentRect.height > 0
            ? Math.max(BRAND_CARD_HEIGHT + 16, Math.ceil(brandBottom - newConvParentRect.top + 10))
            : BRAND_CARD_HEIGHT + 24;
          setBrandGap(requiredGap);
        } else {
          applyHiddenDiff('brandCard', brandCard, true);
          setBrandGap(0);
        }
      }

      // Dedicated native-aligned Sidebar Settings Entry ("Hakimi Orbit") anchored below Powertools (also guarded by !holeHidden)
      writeSidebarEntry(entry, !holeHidden && !leftBoxMetrics, winH);
      syncSettingsViewRect(rightBoxMetrics, holeHidden, viewport);

      // Wave 16 P0 #1 Fix: Keep [data-testid="conversation-view"] scroll viewport >= 6px below `/ orbital.core` label bottom
      if (rightBoxMetrics && !holeHidden) {
        // .orb-frame-right .orb-frame-label extends ~8-9px below rightBoxMetrics.top; +18px guarantees >= 9px clear gap
        const targetTop = rightBoxMetrics.top + 18;
        const inset = convRect && convRect.height > 0
          ? Math.max(20, Math.min(56, Math.ceil(targetTop - convRect.top)))
          : 28;
        setConvTopInset(inset);
      } else {
        setConvTopInset(0);
      }

      // History Loading Anti-Flash Guard: show quiet minimal terminal hint & strictly suppress Hero
      if (loadingHint) {
        if (mounted && isLoadingHistory && !probe.hasMessages && !holeHidden && stageBox) {
          applyHiddenDiff('loadingHint', loadingHint, false);
          applyRectDiff('loadingHint', loadingHint, stageBox);
        } else {
          applyHiddenDiff('loadingHint', loadingHint, true);
        }
      }

      const syncHeroDensityAttrs = (nextDensity) => {
        if (!heroStage) return;
        const wantCompact = nextDensity === 'compact' || nextDensity === 'tight';
        const wantTight = nextDensity === 'tight';
        if (wantCompact !== heroStage.hasAttribute('data-stage-compact')) {
          terminalFrame = terminalPrevious = terminalTransition = undefined;
        }
        if (wantCompact) {
          if (heroStage.getAttribute('data-stage-compact') !== '1') {
            heroStage.setAttribute('data-stage-compact', '1');
            layoutWriteCount += 1;
          }
        } else if (heroStage.hasAttribute('data-stage-compact')) {
          heroStage.removeAttribute('data-stage-compact');
          layoutWriteCount += 1;
        }
        if (wantTight) {
          if (heroStage.getAttribute('data-stage-tight') !== '1') {
            heroStage.setAttribute('data-stage-tight', '1');
            layoutWriteCount += 1;
          }
        } else if (heroStage.hasAttribute('data-stage-tight')) {
          heroStage.removeAttribute('data-stage-tight');
          layoutWriteCount += 1;
        }
      };

      // Empty-Screen Hero Stage (strictly suppressed during historyLoading OR when showHero === false OR holeHidden OR insufficient fit height)
      const prevHeroVisible = lastHeroVisible;
      const canFitHero = Boolean(stageBox && stageBox.height >= HERO_MIN_FIT_HEIGHT);
      const showHero = Boolean(
        mounted && !safeMode &&
          s.showHero !== false &&
          isEmptyScreen &&
          hostPageKindNow !== 'module' &&
          !settingsOpen &&
          !hostModalOpen &&
          !isLoadingHistory &&
          !holeHidden &&
          canFitHero,
      );
      if (!showHero || !prevHeroVisible) idleSince = now;
      if (!isEmptyScreen && heroSource === 'idle') resetHeroSession();
      if (probe.hasMessages && heroSource !== 'default') resetHeroSession();
      if (prevHeroVisible && !showHero) {
        cancelPortrait();
        terminalCanvasRenderer?.reset();
        terminalFrame = undefined;
      }
      lastHeroVisible = showHero;
      syncTerminalClock(now);
      setHtmlEmptyAttr(showHero);

      if (heroStage) {
        if (showHero && stageBox) {
          const nextDensity = coreResolveStageDensity(stageBox.height, stageDensity);
          stageDensity = nextDensity;
          syncHeroDensityAttrs(nextDensity);

          // DEF-002 + Wave 19.1: Scale 16:9 (1080x608) portrait using density-aware chrome reserve so it never clips under banner compression
          const chromeReserve = nextDensity === 'tight' ? 96 : nextDensity === 'compact' ? 128 : 176;
          const fluidCap = Math.max(440, Math.min(540, Math.round(stageBox.width * 0.34)));
          const maxWByWidth = Math.min(fluidCap, Math.round(stageBox.width - 40));
          const maxWByHeight = Math.round((Math.max(100, stageBox.height - chromeReserve) * 16) / 9);
          const minStageW = nextDensity === 'tight' ? 160 : 220;
          const stageW = Math.max(minStageW, Math.min(maxWByWidth, Math.max(minStageW, maxWByHeight)));

          if (!prevHeroVisible && !heroBootPlayed) {
            heroBootPlayed = true;
            heroStage.setAttribute('data-hero-boot', '1');
            heroBootTimer = clearTimer(heroBootTimer, false);
            heroBootTimer = window.setTimeout(() => {
              heroBootTimer = null;
              if (heroStage && heroStage.getAttribute('data-hero-boot') === '1') {
                heroStage.setAttribute('data-hero-boot', 'done');
              }
            }, 520);
          }

          applyHiddenDiff('heroStage', heroStage, false);
          if (!prevHeroVisible) window.__HAKIMI_UNIVERSE_HUB__?.emit('chronicle:hero-visible');
          applyRectDiff('heroStage', heroStage, stageBox);
          applyCssVarDiff('heroStageW', heroStage, '--orb-hero-stage-w', `${stageW}px`);

          syncWorkspacePixelSky(Boolean(lastChatPaneRect || lastRightBoxRect) && !settingsOpen && !hasActiveBrowserHole(), lastChatPaneRect || lastRightBoxRect);
          updateWelcomeAndTerminal(now);
        } else {
          if (!isEmptyScreen) {
            stageDensity = 'normal';
            syncHeroDensityAttrs('normal');
          }
          if (carousel) removeCarousel();
          applyHiddenDiff('heroStage', heroStage, true);
          syncWorkspacePixelSky(Boolean(lastChatPaneRect || lastRightBoxRect) && !settingsOpen && !hasActiveBrowserHole(), lastChatPaneRect || lastRightBoxRect);
          stopWelcomeFrame();
          clearWelcomeGlitch();
          welcomePlaying = false;
          if (safeMode || !isEmptyScreen) {
            terminalSince = undefined;
            terminalFrame = undefined;
            terminalPrevious = undefined;
            terminalTransition = undefined;
            terminalPowerState = 'off';
            const rt = terminalNode;
            if (rt && rt.getAttribute('data-power') !== 'off') {
              rt.setAttribute('data-power', 'off');
            }
          }
          // Wave 20 + Wave 21 P0 #1: Whenever Hero is hidden (any loaded/non-empty conversation), ALWAYS lock top-left avatar synchronously to default
          if (brandCard && (brandCard.getAttribute('data-mood') !== 'default' || brandLoadedUri === null)) {
            syncBrandAvatar('default');
          }
        }
      } else if (!showHero && brandCard && (brandCard.getAttribute('data-mood') !== 'default' || brandLoadedUri === null)) {
        syncBrandAvatar('default');
      }

      // Wave 20 + Wave 21 P0 #6: Suspend 125ms Hero heartbeat & narrow MutationObserver scope when in loaded conversation
      syncHeartbeatLifecycle();
      syncMoodObserverScope();

      lastPolledSidebarRef = sidebar || null;
      lastPolledComposerRef = composer || null;
      scheduleTrackLastSession();
      const toggleExpanded = getSidebarToggleExpandedState();
      const hasInputStatsSig = document.getElementById('agy-input-stats-bar') ? 1 : 0;
      lastPollSignature = `${winW}x${winH}|${probe.hasComposer ? 1 : 0}|${probe.hasMessages ? 1 : 0}|${holeHidden ? 1 : 0}|${effectiveFullAccess ? 1 : 0}|${s.showStatusBar === false ? 0 : 1}|${s.showHero === false ? 0 : 1}|${toggleExpanded}|${hasInputStatsSig}|${locKey}|${selRowKey}`;

      if (accessChanged) {
        syncChromeMood();
      }
    };


    let writingLayout = false;
    const layoutAll = () => {
      if (!mounted || writingLayout) return;
      perfLayoutCallCount++;
      layoutDirty = false;
      layoutRects = new Map();
      try {
        const metrics = readLayoutMetrics();
        writingLayout = true;
        writeLayout(metrics);
      } finally {
        writingLayout = false;
        layoutRects = undefined;
      }
    };
