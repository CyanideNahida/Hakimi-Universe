(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;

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

  hub.registerModule('orbital-palette', {
    key: 'featOrbitalPalette', styleKey: 'orbitalPalette',
    mount(ctx) {
      let api, pending;
      function release() {
        api = pending = null;
        hub.unloadChunkCss('orbital-palette');
      }
      function close() {
        if (api) api.close();
        else release();
      }
      function open() {
        if (api || pending || blocked()) return;
        const ticket = pending = {};
        function ready(instance) {
          if (ticket !== pending) return;
          if (!instance || blocked()) return release();
          pending = null;
          api = instance;
          api.open();
        }
        try {
          const result = hub.loadChunk('orbital-palette', { hub, ctx, onClose: release }, { fresh: true });
          if (result?.then) result.then(ctx.guard(ready), () => { if (ticket === pending) release(); });
          else ready(result);
        } catch { close(); }
      }
      const toggle = () => api || pending ? close() : open();
      ctx.onCleanup(close);
      ctx.on('palette:open', open);
      ctx.on('palette:toggle', toggle);
      ctx.listen(window, 'keydown', e => {
        if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.repeat) return;
        const hot = e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key?.toLowerCase() === 'o';
        if (!api && !pending && (!hot || blocked())) return;
        if (!hot && !(api && ['Tab', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) && e.key !== 'Escape') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (hot) toggle();
        else if (e.key === 'Escape') close();
        else api.key(e);
      }, true);
    },
  });
})();
