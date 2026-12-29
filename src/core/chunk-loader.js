// Each stage owns the factories, styles and pending requests of one injection.
export function createChunkLoader() {
  const loaded = new Map();
  const pending = new Map();
  const styles = new Map();

  function unloadChunkCss(name) {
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
    if (!['settings', 'diagnostics', 'boot-intro', 'orbital-workbench', 'orbital-palette', 'orbital-feel', 'orbital-context', 'orbital-pulse'].includes(name)) throw Error('Unknown chunk');
    if (loaded.has(name)) {
      const entry = loaded.get(name);
      if (options.fresh) entry.api = entry.factory(context);
      return activate(name, entry);
    }
    if (pending.has(name)) return pending.get(name).promise;
    const local = window.__HAKIMI_UNIVERSE_CHUNK_RESOLVER__?.(name);
    if (local) return install(name, local, context);

    const base = window.__HAKIMI_UNIVERSE_API_BASE__;
    const token = window.__HAKIMI_UNIVERSE_API_TOKEN__;
    if (typeof base !== 'string' || !/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || !token)
      throw Error('Missing loopback bridge');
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
      signal.throwIfAborted();
      return install(name, { js, css }, context);
    }).finally(() => {
      controller.abort();
      if (pending.get(name)?.controller === controller) pending.delete(name);
    });
    pending.set(name, { controller, promise });
    return promise;
  }

  function teardownChunks() {
    for (const { controller } of pending.values()) controller.abort();
    pending.clear();
    for (const name of styles.keys()) unloadChunkCss(name);
    loaded.clear();
  }
  return { loadChunk, unloadChunkCss, teardownChunks };
}
