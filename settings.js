// Lyrics display settings, shared by the popup and the content script (loaded as globals in both).
const YTSL_KEY = 'ytslSettings';
const YTSL_DEFAULTS = { fontSize: 28, fontFamily: 'YouTube Sans' };
const YTSL_SIZE = { min: 14, max: 40 };
// Figtree is bundled in fonts/ (bold only; @font-face in styles.css and popup.css); the rest are
// YT Music's own fonts or system fonts.
const YTSL_FONTS = ['YouTube Sans', 'Figtree', 'Roboto', 'Arial', 'Georgia', 'Verdana', 'Trebuchet MS', 'Courier New'];

// Stored values may be missing, stale or hand-edited: always return a valid { fontSize, fontFamily }.
function normalizeSettings(raw) {
  const size = Math.round(Number(raw?.fontSize));
  return {
    fontSize: Number.isFinite(size)
      ? Math.min(YTSL_SIZE.max, Math.max(YTSL_SIZE.min, size))
      : YTSL_DEFAULTS.fontSize,
    fontFamily: YTSL_FONTS.includes(raw?.fontFamily) ? raw.fontFamily : YTSL_DEFAULTS.fontFamily,
  };
}

const fontStack = (name) => `"${name}", ${name === 'Courier New' ? 'monospace' : 'Roboto, sans-serif'}`;

if (typeof module !== 'undefined') {
  module.exports = { YTSL_KEY, YTSL_DEFAULTS, YTSL_SIZE, YTSL_FONTS, normalizeSettings, fontStack };
}
