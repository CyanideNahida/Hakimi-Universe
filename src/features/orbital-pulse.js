(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;
  const CHUNK = 'orbital-pulse';
  const ACTIVE_SEL = '[data-testid="status-loading-spinner"],[data-testid="status-task-running"],[data-testid*="waiting"],[data-testid*="approval"],[data-testid*="needs-input"],[data-testid*="permission"],[data-testid*="attention"],[data-testid*="question"],button[data-testid="input-cancel-button"],button[data-testid="input-stop-button"],[data-streaming="true"],[data-testid="planner-response-text"][data-state="streaming"],[aria-label*="审批"],[aria-label*="等待确认"],[aria-label*="approval"],[aria-label*="waiting"],.agy-row-status [class*="animate-"]';
  hub.registerModule('orbitalPulse', {
    key: 'featOrbitalPulse',
    mount(ctx) {
      const load = hub.loadChunk.mount(CHUNK, { hub, ctx },
        () => !document.hidden && document.querySelector(ACTIVE_SEL), api => api.sync());
      const sync = () => load();
      ctx.refresh = sync;
      for (const ev of ['route:changed', 'visibility:changed', 'focus:changed', 'settings:changed']) ctx.on(ev, sync);
      sync();
    },
    onDomMutation(ctx) { ctx.refresh(); },
  });
})();
