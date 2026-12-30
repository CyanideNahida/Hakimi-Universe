// Each stage owns the factories, styles and pending requests of one injection.
export function createChunkLoader() {
  const loaded = new Map();
  const pending = new Map();
  const styles = new Map();

  const owners = new Map();
  const failures = new Map();
  let bridgeBase, bridgeToken, bridgeGeneration = 0;

  function refreshBridge() {
    const base = window.__HAKIMI_UNIVERSE_API_BASE__;
    const token = window.__HAKIMI_UNIVERSE_API_TOKEN__;
    if (base === bridgeBase && token === bridgeToken) return;
    bridgeGeneration++;
    bridgeBase = base;
    bridgeToken = token;
    failures.clear();
    for (const request of pending.values()) request.controller.abort();
    pending.clear();
  }

  function unloadChunkCss(name, expectedTicket) {
    if (expectedTicket && owners.get(name) !== expectedTicket) return;
    if (owners.has(name) && loaded.has(name)) loaded.get(name).api = null;
    owners.delete(name);
    pending.get(name)?.controller.abort();
    pending.delete(name);
    styles.get(name)?.remove();
    styles.delete(name);
  }

  function activate(name, entry) {
    if (!styles.has(name)) {
      const style = document.createElement('style');
      style.setAttribute('data-hu-chunk', name);
      style.textContent = entry.css;
      document.head.appendChild(style);
      styles.set(name, style);
    }
    return entry.api;
  }

  function install(name, { js, css }, context) {
    if (!js?.trim() || !css?.trim()) throw Error('Empty chunk ' + name);
    const factory = new Function('"use strict"; return ' + js)();
    const entry = { factory, api: factory(context), css };
    loaded.set(name, entry);
    return activate(name, entry);
  }

  function loadChunk(name, context, options = {}) {
    if (!['settings', 'diagnostics', 'boot-intro', 'orbital-workbench', 'orbital-feel', 'orbital-pulse'].includes(name)) throw Error('Unknown chunk');
    refreshBridge();
    if (options.ticket && owners.get(name) !== options.ticket) {
      unloadChunkCss(name);
      owners.set(name, options.ticket);
    }
    if (loaded.has(name)) {
      const entry = loaded.get(name);
      if (options.fresh || !entry.api) entry.api = entry.factory(context);
      return activate(name, entry);
    }
    if (pending.has(name)) return pending.get(name).promise;
    const local = window.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__?.(name);
    if (local) return install(name, local, context);

    const base = window.__HAKIMI_UNIVERSE_API_BASE__;
    const token = window.__HAKIMI_UNIVERSE_API_TOKEN__;
    if (typeof base !== 'string' || !/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !token)
      throw Error('Missing loopback bridge');
    const failure = failures.get(name);
    if (failure?.until > Date.now()) throw Error('Chunk retry cooldown');
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]);
    const read = async ext => {
      const res = await fetch(base + '/api/chunk/' + name + '.' + ext, {
        headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', redirect: 'error', signal,
      });
      if (!res.ok) throw Error('Chunk HTTP ' + res.status);
      return res.text();
    };
    const promise = Promise.all([read('js'), read('css')]).then(([js, css]) => {
      refreshBridge();
      signal.throwIfAborted();
      failures.delete(name);
      return install(name, { js, css }, context);
    }, error => {
      if (!controller.signal.aborted && pending.get(name)?.controller === controller) {
        const level = Math.min(3, (failure?.level ?? -1) + 1);
        failures.set(name, { level, until: Date.now() + [2000, 6000, 15000, 30000][level] });
      }
      throw error;
    }).finally(() => {
      controller.abort();
      if (pending.get(name)?.controller === controller) pending.delete(name);
    });
    pending.set(name, { controller, promise });
    return promise;
  }

  // Each mount owns its activation, including callbacks waiting for a bridge.
  loadChunk.mount = (name, context, eligible, sync) => {
    const { hub, ctx } = context;
    const ticket = {};
    let api, loading, requested, generation;
    function ensureLoaded(action) {
      if (ctx.signal.aborted) return;
      if (api) return action ? action(api) : sync(api);
      if (action) requested = action;
      refreshBridge();
      if (loading && generation === bridgeGeneration) return;
      if (!requested && !eligible()) return;
      generation = bridgeGeneration;
      if (!window.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__ &&
          (!/^http:\/\/127\.0\.0\.1:\d+$/.test(hub.getApiBase()) || !hub.getApiToken())) return;
      if (failures.get(name)?.until > Date.now()) return;
      let result;
      try { result = hub.loadChunk(name, context, { fresh: true, ticket }); }
      catch { return; }
      const ready = ctx.guard(value => {
        if (loading !== result) return;
        api = value;
        loading = null;
        sync(api);
        requested?.(api);
        requested = null;
      });
      loading = result;
      if (result?.then) result.then(ready, () => {
        if (loading === result) loading = null;
      });
      else ready(result);
    }
    ensureLoaded.cancelAction = () => { requested = null; };
    ensureLoaded.active = () => api;
    ctx.on('bridge:updated', () => ensureLoaded());
    ctx.onCleanup(() => {
      loading = requested = null;
      try {
        // The factory may have completed just before the promise reaction.
        if (owners.get(name) === ticket) (api || loaded.get(name)?.api)?.destroy();
      } finally { unloadChunkCss(name, ticket); }
    });
    return ensureLoaded;
  };

  function teardownChunks() {
    failures.clear();
    owners.clear();
    for (const { controller } of pending.values()) controller.abort();
    pending.clear();
    for (const name of styles.keys()) unloadChunkCss(name);
    loaded.clear();
  }
  return { loadChunk, unloadChunkCss, teardownChunks };
}
