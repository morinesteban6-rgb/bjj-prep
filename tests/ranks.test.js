const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const R = () => loadScripts(['generator.js', 'ranks.js'],
  ['sessionXP', 'matXP', 'stepThreshold', 'beltFromXP', 'weekKey', 'weeklyStreak', 'BELTS']);

test('points d\'une séance de prépa', () => {
  const { sessionXP } = R();
  assert.strictEqual(sessionXP({ type: 'moderee', exercises: [{ sets: 4, log: [{}, {}] }] }), 35);
  assert.strictEqual(sessionXP({ exercises: [{ log: [{}] }] }), 100); // ancienne séance sans type ni séries prévues
  assert.strictEqual(sessionXP({ type: 'legere', exercises: [{ sets: 10, log: [{}] }] }), 20); // minimum
  assert.strictEqual(sessionXP({ type: 'complete', exercises: [] }), 20);
});

test('points d\'un entraînement de JJB', () => {
  const { matXP } = R();
  assert.strictEqual(matXP({ minutes: 90, type: 'cours' }), 90);
  assert.strictEqual(matXP({ minutes: 60, type: 'compet' }), 160);
});

test('ceinture selon les points', () => {
  const { beltFromXP } = R();
  const w = beltFromXP(0);
  assert.deepStrictEqual([w.step, w.belt, w.stripes], [0, 'blanche', 0]);
  const b = beltFromXP(2375);
  assert.deepStrictEqual([b.step, b.belt, b.stripes], [5, 'bleue', 0]);
  assert.strictEqual(beltFromXP(2374).step, 4);
  assert.strictEqual(beltFromXP(2374).stripes, 4);
  const max = beltFromXP(1e9);
  assert.deepStrictEqual([max.step, max.belt, max.stripes, max.xpToNext], [24, 'noire', 4, null]);
  const mid = beltFromXP(190); // un tiers du chemin entre le palier 1 (95) et le 2 (380)
  assert.strictEqual(mid.step, 1);
  assert.ok(Math.abs(mid.progress - 1 / 3) < 1e-9);
  assert.strictEqual(mid.xpToNext, 190);
});

test('semaine = lundi', () => {
  const { weekKey } = R();
  assert.strictEqual(weekKey('2026-12-20'), '2026-12-14'); // dimanche
  assert.strictEqual(weekKey('2026-12-21'), '2026-12-21'); // lundi
  assert.strictEqual(weekKey(new Date(2026, 11, 20, 23, 30)), '2026-12-14');
});

const act = (dates) => dates.map((date) => ({ date }));

test('série : semaine ratée au milieu', () => {
  const { weeklyStreak } = R();
  const history = act(['2026-11-23', '2026-11-25', '2026-11-30', '2026-12-02', '2026-12-08', '2026-12-14']);
  const mats = act(['2026-12-15']);
  const s = weeklyStreak(history, mats, 2, new Date(2026, 11, 16));
  assert.deepStrictEqual([s.current, s.best, s.thisWeek], [1, 2, 2]);
});

test('série : semaine passée ratée → 0', () => {
  const { weeklyStreak } = R();
  const history = act(['2026-11-30', '2026-12-02', '2026-12-08']);
  const s = weeklyStreak(history, [], 2, new Date(2026, 11, 16));
  assert.strictEqual(s.current, 0);
});

test('série : la semaine en cours inachevée ne casse rien', () => {
  const { weeklyStreak } = R();
  const history = act(['2026-11-30', '2026-12-02', '2026-12-08', '2026-12-10']);
  const s = weeklyStreak(history, [], 2, new Date(2026, 11, 16));
  assert.deepStrictEqual([s.current, s.best, s.thisWeek], [2, 2, 0]);
});

test('série : aucune activité', () => {
  const { weeklyStreak } = R();
  const s = weeklyStreak([], [], 2, new Date(2026, 11, 16));
  assert.deepStrictEqual([s.current, s.best, s.thisWeek], [0, 0, 0]);
});
