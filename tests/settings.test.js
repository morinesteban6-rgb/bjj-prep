const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const S = () => loadScripts(['settings.js'], ['sanitizeSettings', 'DEFAULT_SETTINGS']);

test('valeurs par défaut des nouveaux réglages', () => {
  const s = S().sanitizeSettings(null);
  assert.strictEqual(s.bodyweight, null);
  assert.strictEqual(s.standard, 'h');
  assert.strictEqual(s.weeklyGoal, 2);
});

test('valeurs invalides rejetées', () => {
  const s = S().sanitizeSettings({ bodyweight: 'x', standard: 'z', weeklyGoal: 9 });
  assert.deepStrictEqual([s.bodyweight, s.standard, s.weeklyGoal], [null, 'h', 2]);
  assert.strictEqual(S().sanitizeSettings({ bodyweight: 5000 }).bodyweight, null);
});

test('valeurs valides gardées', () => {
  const s = S().sanitizeSettings({ bodyweight: 77.5, standard: 'f', weeklyGoal: 4, level: 'avance' });
  assert.deepStrictEqual([s.bodyweight, s.standard, s.weeklyGoal, s.level], [77.5, 'f', 4, 'avance']);
});
