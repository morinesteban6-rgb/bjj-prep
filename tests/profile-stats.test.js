const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const P = () => loadScripts(['settings.js', 'generator.js', 'history.js', 'summary.js', 'mat.js', 'ranks.js', 'strength.js', 'rewards.js'], ['xpByWeek', 'matXP']);

test('XP des 8 dernières semaines, de la plus ancienne à la semaine en cours', () => {
  const { xpByWeek, matXP } = P();
  const today = new Date(2026, 11, 17); // jeudi
  const mat = (date) => ({ id: date, date, startedAt: 0, minutes: 60, type: 'cours' });
  const mats = [mat('2026-12-15'), mat('2026-12-16'), mat('2026-12-08'), mat('2026-10-01')];
  const w = xpByWeek([], mats, today, 8);
  assert.strictEqual(w.length, 8);
  assert.strictEqual(w[7].week, '2026-12-14');
  assert.strictEqual(w[6].week, '2026-12-07');
  assert.strictEqual(w[0].week, '2026-10-26');
  const one = matXP(mat('2026-12-15'));
  assert.ok(one > 0);
  assert.ok(w[7].xp >= 2 * one, 'deux entraînements cette semaine');
  assert.ok(w[6].xp >= one);
  assert.strictEqual(w[5].xp, 0);
  assert.strictEqual(w.reduce((n, x) => n + x.xp, 0) >= 3 * one, true, 'octobre hors fenêtre');
  // un entraînement noté dans le futur ne compte pas
  assert.strictEqual(xpByWeek([], [mat('2026-12-30')], today, 8)[7].xp, 0);
});
