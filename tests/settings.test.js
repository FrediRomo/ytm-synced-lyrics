const test = require('node:test');
const assert = require('node:assert');
const { YTSL_DEFAULTS, YTSL_FONTS, normalizeSettings, fontStack } = require('../settings.js');

test('missing or empty settings give defaults', () => {
  assert.deepStrictEqual(normalizeSettings(undefined), YTSL_DEFAULTS);
  assert.deepStrictEqual(normalizeSettings({}), YTSL_DEFAULTS);
  assert.deepStrictEqual(normalizeSettings(null), YTSL_DEFAULTS);
});

test('font size is clamped, coerced and rounded', () => {
  assert.strictEqual(normalizeSettings({ fontSize: 5 }).fontSize, 14);
  assert.strictEqual(normalizeSettings({ fontSize: 99 }).fontSize, 40);
  assert.strictEqual(normalizeSettings({ fontSize: '22' }).fontSize, 22);
  assert.strictEqual(normalizeSettings({ fontSize: 'abc' }).fontSize, 28);
  assert.strictEqual(normalizeSettings({ fontSize: 21.6 }).fontSize, 22);
});

test('unknown fonts fall back to YouTube Sans', () => {
  assert.strictEqual(normalizeSettings({ fontFamily: 'Comic Sans' }).fontFamily, 'YouTube Sans');
  assert.strictEqual(normalizeSettings({ fontFamily: 'Georgia' }).fontFamily, 'Georgia');
});

test('bundled Figtree is offered, second after the default', () => {
  assert.strictEqual(YTSL_FONTS[1], 'Figtree');
  assert.strictEqual(normalizeSettings({ fontFamily: 'Figtree' }).fontFamily, 'Figtree');
  assert.strictEqual(fontStack('Figtree'), '"Figtree", Roboto, sans-serif');
});

test('fontStack builds a CSS font-family value', () => {
  assert.strictEqual(fontStack('Georgia'), '"Georgia", Roboto, sans-serif');
  assert.match(fontStack('Courier New'), /monospace$/);
});
