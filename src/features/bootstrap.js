// Hakimi Universe — Features Bootstrap
(() => {
  if (window.__HAKIMI_UNIVERSE_FEATURES__ && typeof window.__HAKIMI_UNIVERSE_FEATURES__.sync === 'function') {
    try {
      window.__HAKIMI_UNIVERSE_FEATURES__.sync();
    } catch {}
  }
})();
