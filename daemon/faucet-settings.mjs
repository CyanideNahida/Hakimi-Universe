// Shared by the disk sanitizer and the browser bundle. No host or storage access.
export const SKIN_FAUCETS = Object.freeze({
  layoutDensity: 'standard',
  dayNightEnabled: false,
  dayElement: 'hydrogen',
  nightElement: 'neon',
  toneTemp: 'familiar',
});

export const FEATURE_FAUCETS = Object.freeze({
  featCommandDeck: true,
  commandDeckHotkey: 'Alt+K',
});

export const FAUCET_DEFAULTS = Object.freeze({ ...SKIN_FAUCETS, ...FEATURE_FAUCETS });

export function sanitizeFaucets(raw = {}) {
  const settings = { ...FAUCET_DEFAULTS };
  for (const [key, fallback] of Object.entries(FAUCET_DEFAULTS)) {
    if (!Object.hasOwn(raw, key)) continue;
    const value = raw[key];
    if (typeof fallback === 'boolean') {
      if (typeof value === 'boolean') settings[key] = value;
    } else if (key === 'commandDeckHotkey') {
      if (['Alt+K', 'Ctrl+Shift+K', 'Alt+P'].includes(value)) settings[key] = value;
    } else {
      const allowed = key === 'layoutDensity' ? ['compact', 'standard', 'spacious']
        : key === 'toneTemp' ? ['minimal', 'familiar', 'intimate']
        : ['neon', 'helium', 'hydrogen', 'carbon', 'pixel', 'argon'];
      if (allowed.includes(value)) settings[key] = value;
    }
  }
  return settings;
}
