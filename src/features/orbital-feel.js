(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;
  const selector = '[data-testid="agent-input-box"] [contenteditable="true"], [data-testid="agent-input-box"] textarea';
  let check;
  hub.registerModule('orbitalFeel', {
    key: 'featOrbitalFeel',
    mount(ctx) {
      let api, loading = false, composing;
      check = () => {
        if (api) return api.sync();
        if (loading || !hub.loadChunk || document.hidden ||
            !(document.activeElement?.matches?.(selector) || document.querySelector('[data-testid="conversation-view"]'))) return;
        loading = true;
        const ready = ctx.guard(value => {
          loading = false;
          api = value;
          api.sync(composing);
        });
        const failed = () => { loading = false; };
        try {
          const result = hub.loadChunk('orbital-feel', { ctx, selector }, { fresh: true });
          if (result?.then) result.then(ready, failed);
          else ready(result);
        } catch { failed(); }
      };
      ctx.listen(document, 'focusin', e => { if (e.target.matches?.(selector)) check(); });
      ctx.listen(document, 'visibilitychange', check);
      ctx.listen(document, 'compositionstart', e => {
        if (e.target.matches?.(selector)) composing = e.target;
      }, true);
      ctx.listen(document, 'compositionend', () => { composing = null; }, true);
      ctx.listen(document, 'focusout', () => { composing = null; }, true);
      ctx.on('route:changed', check);
      ctx.onCleanup(() => {
        api?.destroy();
        hub.unloadChunkCss?.('orbital-feel');
        check = null;
      });
      check();
    },
    onDomMutation() { check?.(); },
  });
})();
