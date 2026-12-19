export function createEventBus(onError = () => {}) {
  const listeners = new Map();
  function report(name, error) {
    try { onError(name, error); } catch {}
  }
  function off(name, listener) {
    const set = listeners.get(name);
    if (set?.delete(listener) && !set.size) listeners.delete(name);
  }
  function on(name, listener) {
    if (typeof listener !== 'function') throw new TypeError('Expected an event listener');
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(listener);
    return () => off(name, listener);
  }
  function emit(name, payload) {
    for (const listener of [...(listeners.get(name) || [])]) {
      try {
        const result = listener(payload);
        if (result?.then) Promise.resolve(result).catch(error => report(name, error));
      } catch (error) {
        report(name, error);
      }
    }
  }
  return { on, off, emit, clear: () => listeners.clear() };
}
