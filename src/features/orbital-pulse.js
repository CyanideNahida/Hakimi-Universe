(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;
  const CHUNK = 'orbital-pulse';
  const ACTIVE_SEL = '[data-testid="status-loading-spinner"],[data-testid="status-task-running"],[data-testid*="waiting"],[data-testid*="approval"],[data-testid="status-needs-input"],button[data-testid="input-cancel-button"],button[data-testid="input-stop-button"],[data-streaming="true"],[data-testid="planner-response-text"][data-state="streaming"],.agy-row-status [class*="animate-"]';
  let refresh;
  hub.registerModule('orbitalPulse', {
    key: 'featOrbitalPulse',
    mount(ctx) {
      let api, loading = false;
      const sync = () => {
        if (api) return api.sync();
        if (loading || document.hidden || !hub.loadChunk || !document.querySelector(ACTIVE_SEL)) return;
        loading = true;
        const ready = ctx.guard(v => { loading = false; api = v; api?.sync(); });
        const fail = () => { loading = false; };
        try { const r = hub.loadChunk(CHUNK, { hub, ctx }, { fresh: true }); r?.then ? r.then(ready, fail) : ready(r); } catch { fail(); }
      };
      refresh = sync;
      for (const ev of ['route:changed', 'visibility:changed', 'focus:changed', 'settings:changed']) ctx.on(ev, sync);
      ctx.onCleanup(() => { refresh = null; loading = false; api?.destroy(); api = null; hub.unloadChunkCss?.(CHUNK); });
      sync();
    },
    onDomMutation() { refresh?.(); },
  });
})();
