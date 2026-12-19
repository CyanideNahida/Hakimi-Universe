// Object URLs belong to one mounted stage. Never expose bridge credentials to image elements.
export function createResourceLoader({
  manifest = [], fallbackAvatar = '', getBridge = () => ({}),
  fetchImpl = globalThis.fetch, urlApi = globalThis.URL, timers = globalThis,
  limit = 8, skinActive = true,
} = {}) {
  const capacity = Number.isSafeInteger(limit) && limit > 0 ? limit : 8;
  const cache = new Map();
  const pending = new Map();
  const retryAfter = new Map();
  const records = new Map();
  let active = skinActive;
  for (const record of manifest) {
    if (!['sprites', 'avatars', 'guests', 'terminal'].includes(record.group)
        || !/^[a-z0-9][a-z0-9_-]{0,95}$/.test(record.id)) continue;
    records.set(record.group + '/' + record.id, record);
  }

  const fallback = group => group === 'avatars' ? fallbackAvatar : '';
  function peek(group, id) {
    const key = group + '/' + id;
    const url = cache.get(key);
    if (url) {
      cache.delete(key);
      cache.set(key, url);
    }
    return url;
  }

  function remove(key) {
    const url = cache.get(key);
    cache.delete(key);
    if (url) urlApi.revokeObjectURL(url);
  }

  function failed(group, id) {
    const key = group + '/' + id;
    if (!records.has(key)) return;
    remove(key);
    retryAfter.set(key, Date.now() + 15000);
  }

  function clear() {
    for (const { controller, timer } of pending.values()) {
      controller.abort();
      timers.clearTimeout(timer);
    }
    pending.clear();
    retryAfter.clear();
    for (const key of cache.keys()) remove(key);
  }

  function setSkinActive(value) {
    active = Boolean(value);
    if (!active) clear();
  }

  async function load(group, id) {
    const key = group + '/' + id;
    const record = records.get(key);
    if (!active || !record) return fallback(group);
    const hit = peek(group, id);
    if (hit) return hit;
    if (pending.has(key)) return pending.get(key).promise;
    const { apiBase, token } = getBridge() || {};
    if (!token || !/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/i.test(apiBase)
        || !fetchImpl || !urlApi?.createObjectURL || !urlApi.revokeObjectURL
        || retryAfter.get(key) > Date.now()) return fallback(group);

    const controller = new AbortController();
    const timer = timers.setTimeout(() => controller.abort(), 6000);
    const request = { controller, timer };
    pending.set(key, request);
    request.promise = (async () => {
      try {
        const response = await fetchImpl(apiBase + '/api/asset/' + key, {
          headers: { 'X-Universe-Token': token },
          cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Asset unavailable');
        const blob = await response.blob();
        if (record.mime !== blob.type || record.bytes !== blob.size) throw new Error('Unexpected asset');
        if (!active || controller.signal.aborted) return fallback(group);
        const url = urlApi.createObjectURL(blob);
        cache.set(key, url);
        retryAfter.delete(key);
        while (cache.size > capacity) remove(cache.keys().next().value);
        return url;
      } catch {
        if (pending.get(key) === request) failed(group, id);
        return fallback(group);
      } finally {
        timers.clearTimeout(timer);
        if (pending.get(key) === request) pending.delete(key);
      }
    })();
    return request.promise;
  }

  // A guest and a sprite may share a slot name. Group is always part of the key.
  function preload(current, next) {
    if (!active || !current) return Promise.resolve([]);
    const work = [load(current.group, current.id), load('avatars', current.id)];
    if (next) work.push(load(next.group, next.id));
    return Promise.all(work);
  }

  return { load, peek, preload, failed, clear, setSkinActive };
}
