(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;
  const selector = '[data-testid="agent-input-box"] [contenteditable="true"], [data-testid="agent-input-box"] textarea';
  hub.registerModule('orbitalFeel', {
    key: 'featOrbitalFeel',
    mount(ctx) {
      let composing;
      const load = hub.loadChunk.mount('orbital-feel', { hub, ctx, selector },
        () => !document.hidden && (document.activeElement?.matches?.(selector) ||
          document.querySelector('[data-testid="conversation-view"]')),
        api => { api.sync(composing); composing = undefined; });
      const check = ctx.refresh = () => load();
      ctx.listen(document, 'focusin', e => { if (e.target.matches?.(selector)) check(); });
      ctx.listen(document, 'visibilitychange', check);
      ctx.listen(document, 'compositionstart', e => {
        if (e.target.matches?.(selector)) composing = e.target;
      }, true);
      ctx.listen(document, 'compositionend', () => { composing = undefined; }, true);
      ctx.listen(document, 'focusout', () => { composing = undefined; }, true);
      ctx.listen(window, 'blur', () => { composing = undefined; });
      ctx.on('route:changed', check);
      check();
    },
    onDomMutation(ctx) { ctx.refresh(); },
  });
})();
