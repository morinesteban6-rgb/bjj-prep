const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'history.js', 'summary.js', 'mat.js', 'ranks.js', 'strength.js', 'rewards.js', 'belt.js'];
const P = () => loadScripts(FILES, ['xpCurve', 'beltPromotions', 'nextStepEta', 'gameState', 'stepThreshold', 'beltFromXP']);
const mat = (date, minutes = 60) => ({ id: date, date, startedAt: 0, minutes, type: 'cours' });
const settings = { weeklyGoal: 2, equipment: [], bjjDays: [] };

test('courbe d\'XP cumulée par semaine, qui finit sur le total du profil', () => {
  const { xpCurve, gameState } = P();
  const today = new Date(2026, 11, 17);
  const mats = [mat('2026-06-01', 600), mat('2026-12-15'), mat('2026-12-08', 90), mat('2026-11-02')];
  const c = xpCurve([], mats, today, 12);
  assert.strictEqual(c.length, 12);
  assert.strictEqual(c[11].week, '2026-12-14');
  assert.ok(c[0].xp >= 600, 'ce qui est avant la fenêtre compte au départ');
  for (let i = 1; i < c.length; i++) assert.ok(c[i].xp >= c[i - 1].xp, 'jamais en baisse');
  assert.strictEqual(c[11].xp, Math.round(gameState(settings, [], mats, today).xp));
});

test('courbe : sans rien, tout est à zéro', () => {
  const { xpCurve } = P();
  const c = xpCurve([], [], new Date(2026, 11, 17), 4);
  assert.deepStrictEqual([...c.map((x) => x.xp)], [0, 0, 0, 0]);
});

test('dates de passage des barrettes et ceintures', () => {
  const { beltPromotions, stepThreshold } = P();
  // un entraînement de 95 min par semaine : palier 1 (95 XP) dès la première semaine
  const mats = [mat('2026-11-02', 95), mat('2026-11-09', 300)];
  const p = [...beltPromotions([], mats, new Date(2026, 11, 17))];
  assert.strictEqual(p[0].step, 1);
  assert.strictEqual(p[0].date, '2026-11-02');
  assert.strictEqual(p[0].label, 'Blanche · 1 barrette');
  assert.strictEqual(p[1].step, 2); // 380 XP le 9 novembre
  assert.strictEqual(p[1].date, '2026-11-09');
  assert.ok(stepThreshold(2) <= 395);
  assert.strictEqual(p.length, 2);
});

test('estimation de la prochaine barrette au rythme des 4 dernières semaines', () => {
  const { nextStepEta } = P();
  assert.strictEqual(nextStepEta({ xpToNext: 200 }, [100, 100, 100, 100]), 2);
  assert.strictEqual(nextStepEta({ xpToNext: 50 }, [0, 0, 0, 30]), 7);
  assert.strictEqual(nextStepEta({ xpToNext: 50 }, [0, 0, 0, 0]), null);
  assert.strictEqual(nextStepEta({ xpToNext: null }, [100, 100, 100, 100]), null);
});
