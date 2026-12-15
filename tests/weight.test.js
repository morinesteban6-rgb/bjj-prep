const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const W = () => loadScripts(['settings.js', 'generator.js', 'weight.js'],
  ['cleanWeight', 'recordWeight', 'weightTrend', 'toKg', 'fromKg', 'fmtWeight', 'sanitizeSettings']);
const list = (pairs) => pairs.map(([date, kg]) => ({ date, kg }));
const txt = (l) => l.map((w) => `${w.date}=${w.kg}`).join(',');

test('cleanWeight : date valide et poids raisonnable', () => {
  const { cleanWeight } = W();
  assert.strictEqual(JSON.stringify(cleanWeight({ date: '2026-12-01', kg: 77.46 })), '{"date":"2026-12-01","kg":77.5}');
  for (const bad of [null, { date: '2026-13-01', kg: 70 }, { date: '2026-12-01', kg: 10 }, { date: '2026-12-01', kg: '70' }, { date: '2026-12-01', kg: 500 }]) {
    assert.strictEqual(cleanWeight(bad), null, JSON.stringify(bad));
  }
});

test('recordWeight : un poids par jour, liste triée', () => {
  const { recordWeight } = W();
  let l = recordWeight([], '2026-12-10', 78);
  l = recordWeight(l, '2026-12-01', 79);
  l = recordWeight(l, '2026-12-10', 77.8);
  assert.strictEqual(txt(l), '2026-12-01=79,2026-12-10=77.8');
});

test('weightTrend : poids actuel et évolution sur 30 jours', () => {
  const { weightTrend } = W();
  const today = new Date(2026, 11, 16);
  assert.strictEqual(weightTrend([], today), null);
  const t = weightTrend(list([['2026-10-20', 81], ['2026-11-10', 80], ['2026-11-20', 79.5], ['2026-12-14', 78.3]]), today);
  assert.strictEqual([t.kg, t.date, t.delta, t.since].join('|'), '78.3|2026-12-14|-1.7|2026-11-10');
  // historique court : comparaison avec la première pesée si elle a au moins 7 jours
  const s = weightTrend(list([['2026-12-05', 80], ['2026-12-15', 79]]), today);
  assert.strictEqual([s.delta, s.since].join('|'), '-1|2026-12-05');
  const r = weightTrend(list([['2026-12-12', 80], ['2026-12-15', 79]]), today);
  assert.strictEqual(r.delta, null);
});

test('conversions et affichage', () => {
  const { toKg, fromKg, fmtWeight } = W();
  assert.strictEqual(toKg(176.4, 'lb'), 80);
  assert.strictEqual(toKg(80, 'kg'), 80);
  assert.strictEqual(fromKg(80, 'lb'), 176.4);
  assert.strictEqual(fmtWeight(77.5, 'kg'), '77,5 kg');
  assert.strictEqual(fmtWeight(80, 'lb'), '176,4 lb');
  assert.strictEqual(fmtWeight(78, 'kg'), '78 kg');
});

test('poids visé dans les réglages', () => {
  const { sanitizeSettings } = W();
  assert.strictEqual(sanitizeSettings({}).targetWeight, null);
  assert.strictEqual(sanitizeSettings({ targetWeight: 76 }).targetWeight, 76);
  assert.strictEqual(sanitizeSettings({ targetWeight: 5 }).targetWeight, null);
});
