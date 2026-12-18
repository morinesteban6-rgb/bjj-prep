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

test('techniques à revoir : clés de texte propres, sans doublon, bornées', () => {
  const { sanitizeSettings } = S();
  assert.strictEqual(sanitizeSettings({}).toReview.length, 0);
  const s = sanitizeSettings({ toReview: ['kimura', 'kimura', '', 42, 'x'.repeat(81), ' toreando '] });
  assert.strictEqual(s.toReview.join('|'), 'kimura|toreando');
  const many = Array.from({ length: 60 }, (_, i) => 't' + i);
  assert.strictEqual(sanitizeSettings({ toReview: many }).toReview.length, 30);
  assert.strictEqual(sanitizeSettings({ toReview: 'kimura' }).toReview.length, 0);
});

test('réglage du son : activé par défaut, coupé si demandé', () => {
  const { sanitizeSettings } = S();
  assert.strictEqual(sanitizeSettings(null).sound, 'on');
  assert.strictEqual(sanitizeSettings({ sound: 'off' }).sound, 'off');
  assert.strictEqual(sanitizeSettings({ sound: 'fort' }).sound, 'on');
});
