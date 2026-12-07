// Feature 1: Media Modal Close Button Avoidance (featMediaModalFix)
(() => {
  const hub = window.__HAKIMI_UNIVERSE_HUB__;
  if (!hub) return;

  hub.registerModule('mediaModalFix', {
    key: 'featMediaModalFix',
    mount() {
      if (document.documentElement) {
        document.documentElement.setAttribute('data-hu-media-fix', '1');
      }
    },
    unmount() {
      if (document.documentElement) {
        document.documentElement.removeAttribute('data-hu-media-fix');
      }
    },
  });
})();
