// Hakimi Universe — Orbital Workbench (Lazy-Chunk Feature Stub)
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;
  const hasConv = () => Boolean(document.querySelector('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"]'));
  hub.registerModule('orbitalWorkbench', {
    key: 'featOrbitalWorkbench',
    mount(ctx) {
      const load = hub.loadChunk.mount('orbital-workbench',
        { hub, ctx, computeFloatingPosition, tactileMotion }, hasConv, api => api.onDomMutation());
      const check = ctx.refresh = () => load();
      ctx.on('route:changed', () => { load.cancelAction(); check(); });
      ctx.on('workbench:open', () => load(api => api.openPanel(true, true)));
      ctx.listen(window, 'keydown', e => {
        if (!e || e.isComposing) return;
        if (e.key === 'Escape' || e.key === 'Esc') {
          load.cancelAction();
          return load.active()?.onKeydown(e);
        }
        if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
            /^(g|ArrowUp|ArrowDown)$/i.test(e.key) && hasConv()) load(api => api.onKeydown(e));
      }, true);
      check();
    },
    onDomMutation(ctx) { ctx.refresh(); },
  });
})();
