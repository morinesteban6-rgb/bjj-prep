const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const D = () => loadScripts(['generator.js', 'daywatch.js'], ['dayRolled', 'NEW_DAY_SKIP']);

test('passage de minuit : le nouveau jour est détecté (heure locale)', () => {
  const { dayRolled } = D();
  assert.strictEqual(dayRolled('2026-12-19', new Date(2026, 11, 20, 0, 1)), '2026-12-20');
});

test('même jour : rien à redessiner', () => {
  const { dayRolled } = D();
  assert.strictEqual(dayRolled('2026-12-20', new Date(2026, 11, 20, 23, 59)), null);
});

test('séance en cours ou questions de départ : on ne coupe pas l\'écran', () => {
  const { NEW_DAY_SKIP } = D();
  assert.ok(NEW_DAY_SKIP.includes('workout'));
});
