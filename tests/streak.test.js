const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const S = () => loadScripts(['settings.js', 'generator.js', 'ranks.js', 'streak.js'], ['dayStreak', 'flameTier']);
const act = (...dates) => dates.map((date) => ({ date }));
const noPlan = { bjjDays: [], prepDays: [] };

test('flamme : jours d\'affilée avec une activité', () => {
  const { dayStreak } = S();
  const today = new Date(2026, 11, 17);
  const r = dayStreak(act('2026-12-14', '2026-12-15', '2026-12-16'), [], noPlan, today);
  assert.strictEqual(r.current, 3);
  assert.strictEqual(r.todayDone, false, 'aujourd\'hui reste à faire, la flamme tient encore');
  const r2 = dayStreak(act('2026-12-14', '2026-12-15', '2026-12-16'), act('2026-12-17'), noPlan, today);
  assert.strictEqual(r2.current, 4);
  assert.strictEqual(r2.todayDone, true);
  assert.strictEqual(dayStreak([], [], noPlan, today).current, 0);
});

test('un jour raté consomme un gel ; sans gel, la flamme s\'éteint', () => {
  const { dayStreak } = S();
  const today = new Date(2026, 11, 17);
  // un trou le 15 : le gel de départ le couvre
  const r = dayStreak(act('2026-12-13', '2026-12-14', '2026-12-16'), [], noPlan, today);
  assert.strictEqual(r.current, 4);
  assert.strictEqual(r.freezes, 1, 'le 3e jour actif en redonne un');
  assert.deepStrictEqual([...r.frozen], ['2026-12-15']);
  // deux trous : plus de gel au second
  const r2 = dayStreak(act('2026-12-10', '2026-12-12', '2026-12-14', '2026-12-16'), [], noPlan, today);
  assert.strictEqual(r2.current, 1, 'éteinte le 13 et le 15 : repart du 16');
  assert.strictEqual(r2.best, 3);
});

test('3 jours actifs rapportent un gel (2 au maximum)', () => {
  const { dayStreak } = S();
  const today = new Date(2026, 11, 17);
  const days = [];
  for (let d = 1; d <= 16; d++) days.push(`2026-12-${String(d).padStart(2, '0')}`);
  const r = dayStreak(act(...days), [], noPlan, today);
  assert.strictEqual(r.current, 16);
  assert.strictEqual(r.freezes, 2);
});

test('un jour de repos prévu ne casse pas la flamme et ne coûte pas de gel', () => {
  const { dayStreak } = S();
  // prépa lun/mer/ven, JJB mar/jeu : samedi 12 et dimanche 13 sont des repos prévus
  const plan = { bjjDays: ['mar', 'jeu'], prepDays: ['lun', 'mer', 'ven'] };
  const r = dayStreak(act('2026-12-10', '2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16'), [], plan, new Date(2026, 11, 17));
  assert.strictEqual(r.current, 7);
  assert.strictEqual(r.freezes, 2, 'gel de départ + 3 jours actifs');
  assert.strictEqual(r.frozen.length, 0);
});

test('taille de la flamme selon la série', () => {
  const { flameTier } = S();
  assert.deepStrictEqual([0, 1, 3, 7, 30].map(flameTier), [0, 1, 2, 3, 4]);
});
