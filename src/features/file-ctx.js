// Feature 2: Local File & Artifact Right-Click Context Menu (featFileCtx)
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;

  const MENU_ID = 'hu-file-ctx-menu';
  const artifactCache = new Map();
  let lifetime, releaseClick;
  let generation = 0;

  function normalizeClientFilePath(raw) {
    if (!raw || typeof raw !== 'string') return '';
    let s = raw.trim().replace(/^["'`]+|["'`]+$/g, '');
    if (!s) return '';
    if (/^file:\/\//i.test(s)) {
      s = s.split('#', 1)[0];
      try {
        const u = new URL(s);
        s = decodeURIComponent(u.pathname || '');
        if (/^\/[A-Za-z]:/.test(s)) s = s.slice(1);
      } catch {
        s = s.replace(/^file:\/\/\/?/i, '');
        try { s = decodeURIComponent(s); } catch {}
      }
    } else {
      s = s.replace(/#L\d+(?:-L?\d+)?$/i, '');
    }
    s = s.replace(/:(\d+)(?::\d+)?$/, '');
    if (/^[A-Za-z]:[\\/]/.test(s)) s = s.replace(/\//g, '\\');
    return s;
  }

  function detectFileContextTarget(target) {
    if (!(target instanceof Element)) return null;
    if (target.closest(`#${MENU_ID}, #agy-orbital-settings-view, #hu-model-picker`)) return null;

    const location = (raw, selText = '') => {
      const loc = { path: normalizeClientFilePath(raw) };
      return loc?.path ? { ...loc, label: loc.path.split(/[\\/]/).pop(), selText } : null;
    };
    const a = target.closest('a[href]');
    if (a) {
      const href = a.getAttribute('href') || '';
      if (/^file:\/\//i.test(href)) {
        return location(href);
      }
    }

    const selText = (window.getSelection ? String(window.getSelection()) : '').trim();
    const winPathRx = /^[A-Za-z]:[\\/][^<>:"|?*\r\n]{2,260}$/;
    if (selText && winPathRx.test(selText)) return location(selText, selText);
    const codeEl = target.closest('code');
    if (codeEl) {
      const ct = (codeEl.textContent || '').trim();
      if (winPathRx.test(ct)) return location(ct, selText);
    }

    const inChat = target.closest('main, [data-quotable="true"], [data-testid*="conversation"], [data-testid*="message"]');
    if (inChat) {
      let el = target;
      for (let depth = 0; depth < 7 && el && el !== inChat; depth += 1) {
        const attrPath = el.getAttribute('data-path') || el.getAttribute('data-file-path') || el.getAttribute('data-uri') || el.getAttribute('title') || '';
        if (/^file:\/\//i.test(attrPath) || winPathRx.test(attrPath.trim())) {
          return location(attrPath, selText);
        }
        const cls = String(el.className || '');
        const hasCardLook = /rounded-(?:lg|xl|2xl)|border|cursor-pointer/.test(cls);
        const hasSvg = Boolean(el.querySelector('svg'));
        if (hasCardLook && hasSvg && !el.closest('.surface-composer, [role="navigation"]') && !el.querySelector('pre, textarea, input')) {
          const rect = el.getBoundingClientRect();
          if (rect.width >= 180 && rect.width <= 960 && rect.height >= 44 && rect.height <= 260) {
            const lines = (el.innerText || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
            if (lines.length >= 1 && lines.length <= 8 && lines[0].length >= 2 && lines[0].length <= 90) {
              const firstLine = lines[0];
              if (!/^(Copy|复制|Working|Thought|思考)$/i.test(firstLine)) {
                return { artifactTitle: firstLine, convId: hub.getConvId(), label: firstLine, selText };
              }
            }
          }
        }
        el = el.parentElement;
      }
    }
    return null;
  }

  async function callLocalOpenApi(payload, owner = lifetime) {
    const base = hub.getApiBase();
    const token = hub.getApiToken();
    if (!/^https?:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(base) || !token) return { ok: false, error: 'no_bridge' };
    try {
      const res = await fetch(`${base}/api/local-open`, {
        method: 'POST',
        signal: owner.signal, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: {
          'Content-Type': 'application/json',
          'X-Universe-Token': token,
        },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  }

  function closeMenu() {
    generation++;
    releaseClick?.();
    releaseClick = null;
    const m = document.getElementById(MENU_ID);
    if (m) { m.classList.remove('open'); m.textContent = ''; }
  }

  function showMenu(x, y, resolved, selText) {
    const active = lifetime;
    let menu = document.getElementById(MENU_ID);
    if (!menu) {
      menu = active.own(document.createElement('div'));
      menu.id = MENU_ID;
      menu.className = 'notranslate';
      document.body.appendChild(menu);
    }
    const filePath = resolved.path;
    const isDir = Boolean(resolved.isDirectory);
    const titleName = resolved.name || filePath.split(/[\\/]/).pop() || filePath;

    const iconFolder = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>';
    const iconOpen = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';
    const iconApps = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>';
    const iconCopy = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';

    menu.innerHTML =
      `<div class="hu-fctx-head" title="${hub.escHtml(filePath)}">${hub.escHtml(titleName)}</div>` +
      `<button type="button" class="hu-fctx-item" data-act="reveal">${iconFolder}<span>${isDir ? '打开文件夹' : '在文件夹中显示'}</span></button>` +
      `<button type="button" class="hu-fctx-item" data-act="open">${iconOpen}<span>用默认程序打开</span></button>` +
      (isDir ? '' : `<button type="button" class="hu-fctx-item" data-act="open-with">${iconApps}<span>选择打开方式…</span></button>`) +
      '<div class="hu-fctx-sep"></div>' +
      `<button type="button" class="hu-fctx-item" data-act="copy-path">${iconCopy}<span>复制完整路径</span></button>` +
      (selText ? `<button type="button" class="hu-fctx-item" data-act="copy-sel">${iconCopy}<span>复制选中文字</span></button>` : '');

    menu.querySelectorAll('*').forEach(active.own);
    releaseClick?.();
    releaseClick = active.listen(menu, 'click', async (ev) => {
      const btn = ev.target.closest('[data-act]');
      if (!btn || btn.disabled) return;
      ev.stopPropagation();
      const act = btn.getAttribute('data-act');
      closeMenu();
      if (act === 'copy-path' || act === 'copy-sel') {
        try {
          await navigator.clipboard.writeText(act === 'copy-path' ? filePath : selText);
          if (!active.signal.aborted) hub.showToast(act === 'copy-path' ? '已复制路径' : '已复制选中文字', 1600, active);
        } catch {}
      } else if (act === 'reveal' || act === 'open' || act === 'open-with') {
        const res = await callLocalOpenApi({ action: act, path: filePath }, active);
        if (!active.signal.aborted && !res?.ok) hub.showToast('打开失败，文件可能已被移动', 2200, active);
      }
    });

    menu.classList.add('open');
    const mw = menu.offsetWidth || 224;
    const mh = menu.offsetHeight || 190;
    const left = Math.max(8, Math.min(window.innerWidth - mw - 8, x));
    const top = Math.max(8, Math.min(window.innerHeight - mh - 8, y));
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
  }

  function preResolveArtifact(title, convId) {
    const cacheKey = `${convId || ''}::${title}`;
    const hit = artifactCache.get(cacheKey);
    if (hit && Date.now() - hit.at < 8000) return hit;
    const entry = { at: Date.now(), pending: true, res: null };
    artifactCache.set(cacheKey, entry);
    void callLocalOpenApi({ action: 'resolve', artifactTitle: title, convId: convId || '' }).then((res) => {
      entry.pending = false;
      entry.res = res && res.ok && res.path ? res : null;
      entry.at = Date.now();
    });
    return entry;
  }

  const onMouseDown = (event) => {
    if (event.button !== 2 || !hub.getApiBase()) return;
    const info = detectFileContextTarget(event.target);
    if (info && info.artifactTitle && !info.path) {
      preResolveArtifact(info.artifactTitle, info.convId || '');
    }
  };

  const onContextMenu = (event) => {
    closeMenu();
    if (!hub.getApiBase()) return;
    const info = detectFileContextTarget(event.target);
    if (!info) return;

    if (info.path) {
      event.preventDefault();
      event.stopPropagation();
      const cx = event.clientX;
      const cy = event.clientY;
      const active = lifetime;
      const seq = generation;
      void callLocalOpenApi({ action: 'resolve', path: info.path }).then((res) => {
        if (active.signal.aborted || seq !== generation) return;
        const resolved = res?.ok && res.path ? res : { path: info.path, name: info.label, isDirectory: false };
        showMenu(cx, cy, resolved, info.selText || '');
      });
      return;
    }

    if (info.artifactTitle) {
      const cacheKey = `${info.convId || ''}::${info.artifactTitle}`;
      const entry = artifactCache.get(cacheKey);
      if (entry && entry.res && entry.res.path) {
        event.preventDefault();
        event.stopPropagation();
        showMenu(event.clientX, event.clientY, entry.res, info.selText || '');
      } else {
        preResolveArtifact(info.artifactTitle, info.convId || '');
      }
    }
  };

  const onPointerDown = (e) => {
    if (e.target instanceof Element && e.target.closest(`#${MENU_ID}`)) return;
    closeMenu();
  };
  const onKeyDown = (e) => { if (e.key === 'Escape') closeMenu(); };

  hub.registerModule('fileCtx', {
    key: 'featFileCtx',
    mount(context) {
      lifetime = context;
      context.listen(document, 'mousedown', onMouseDown, true);
      context.listen(document, 'contextmenu', onContextMenu, true);
      context.listen(document, 'pointerdown', onPointerDown, true);
      context.listen(document, 'keydown', onKeyDown, true);
      context.listen(window, 'scroll', closeMenu, true);
      context.listen(window, 'blur', closeMenu);
      context.on('route:changed', closeMenu);
    },
    unmount() {
      closeMenu();
      lifetime = null;
      artifactCache.clear();
    },
  });
})();
