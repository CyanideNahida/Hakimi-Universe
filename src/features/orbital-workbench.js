// Hakimi Universe — Orbital Workbench (Lazy-Chunk Feature Stub)
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;
  let inst = null, loading = null;
  const hasConv = () => Boolean(document.querySelector('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"]'));
  function load(ctx, cb) {
    if (inst) { cb?.(inst); return; }
    if (loading) { if (cb) loading.then(api => { if (api && !ctx.signal.aborted) cb(api); }); return; }
    if (ctx.signal.aborted || typeof hub.loadChunk !== 'function') return;
    const res = hub.loadChunk('orbital-workbench', { hub, ctx, computeFloatingPosition, tactileMotion }, { fresh: true });
    if (res?.then) {
      loading = res.then(api => {
        loading = null;
        if (ctx.signal.aborted) { api?.destroy?.(); hub.unloadChunkCss?.('orbital-workbench'); return null; }
        inst = api; cb?.(api); return api;
      }).catch(() => { loading = null; hub.unloadChunkCss?.('orbital-workbench'); return null; });
    } else if (res) { inst = res; cb?.(res); }
  }
  hub.registerModule('orbitalWorkbench', {
    key: 'featOrbitalWorkbench',
    mount(ctx) {
      const check = () => inst ? inst.onDomMutation?.() : hasConv() && load(ctx);
      ctx.on('route:changed', check);
      ctx.on('workbench:open', () => load(ctx, api => api.openPanel?.(true, true)));
      ctx.listen(window, 'keydown', e => {
        if (!e || e.isComposing) return;
        if (inst && (e.key === 'Escape' || e.key === 'Esc')) return inst.onKeydown?.(e);
        if (e.ctrlKey || e.metaKey || e.shiftKey || !e.altKey) return;
        if (inst) return inst.onKeydown?.(e);
        if (e.key === 'g' || e.key === 'G' || e.key === 'ArrowUp' || e.key === 'ArrowDown') load(ctx, api => api.onKeydown?.(e));
      }, true);
      check();
      ctx.onCleanup(() => {
        loading = null;
        try { inst?.destroy?.(); } catch {}
        inst = null;
        hub.unloadChunkCss?.('orbital-workbench');
      });
    },
    onDomMutation(ctx) { inst ? inst.onDomMutation?.() : hasConv() && load(ctx); },
  });
})();
