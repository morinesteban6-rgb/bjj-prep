const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const F = () => loadScripts(['strength.js'], ['levelFor', 'e1rm', 'strengthLevels', 'STANDARDS', 'QUALITIES']);
const settings = (o = {}) => ({ unit: 'kg', bodyweight: 80, standard: 'h', ...o });
const entry = (unit, exercises) => [{ date: '2026-12-01', unit, exercises }];
const ex = (id, log, extra = {}) => ({ id, mode: 'reps', loaded: false, log, ...extra });

test('levelFor : bornes et milieu', () => {
  const { levelFor } = F();
  assert.strictEqual(levelFor(1, [1, 15]), 1);
  assert.strictEqual(levelFor(15, [1, 15]), 10);
  assert.strictEqual(levelFor(99, [1, 15]), 10);
  assert.strictEqual(levelFor(0, [1, 15]), 0);
  assert.strictEqual(levelFor(8, [1, 15]), 5);
  assert.strictEqual(levelFor(0.5, [1, 15]), 1); // en dessous du niveau 1 mais réalisé
});

test('1RM estimé (Epley)', () => {
  const { e1rm } = F();
  assert.strictEqual(e1rm(100, 1), 100);
  assert.ok(Math.abs(e1rm(100, 10) - 133.333) < 0.01);
});

test('tractions : barème hommes et femmes', () => {
  const { strengthLevels } = F();
  const h = entry('kg', [ex('tractions', [{ reps: 6 }, { reps: 8 }])]);
  assert.strictEqual(strengthLevels(h, settings()).tirage.level, 5);
  assert.strictEqual(strengthLevels(h, settings({ standard: 'f' })).tirage.level, 10);
});

test('charge rapportée au poids de corps, unités converties', () => {
  const { strengthLevels } = F();
  const h = entry('kg', [ex('developpe_couche', [{ reps: 10, weight: 60 }], { loaded: true })]);
  assert.strictEqual(strengthLevels(h, settings()).poussee.level, 5);
  assert.strictEqual(strengthLevels(h, settings({ unit: 'lb', bodyweight: 176.37 })).poussee.level, 5);
});

test('sans poids de corps : charges ignorées, poids du corps compté', () => {
  const { strengthLevels } = F();
  const loaded = entry('kg', [ex('developpe_couche', [{ reps: 10, weight: 60 }], { loaded: true })]);
  assert.strictEqual(strengthLevels(loaded, settings({ bodyweight: null })).poussee.level, 0);
  const pushups = entry('kg', [ex('pompes', [{ reps: 30 }])]);
  assert.ok(strengthLevels(pushups, settings({ bodyweight: null })).poussee.level > 0);
});

test('exercices en durée', () => {
  const { strengthLevels } = F();
  const h = entry('kg', [ex('planche', [{ seconds: 165 }], { mode: 'time' })]);
  assert.strictEqual(strengthLevels(h, settings()).gainage.level, 5);
});

test('historique vide : tout à 0', () => {
  const { strengthLevels, QUALITIES } = F();
  const lv = strengthLevels([], settings());
  for (const [q] of QUALITIES) assert.strictEqual(lv[q].level, 0);
});

test('chaque qualité a au moins un exercice au poids du corps', () => {
  const { STANDARDS, QUALITIES } = F();
  for (const [q] of QUALITIES) {
    assert.ok(Object.values(STANDARDS).some((s) => s.quality === q && s.measure !== 'ratio'), q);
  }
});

test('les barèmes correspondent à de vrais exercices de la bibliothèque', () => {
  const { STANDARDS, EXERCISES } = loadScripts(['exercises.js', 'strength.js'], ['STANDARDS', 'EXERCISES']);
  for (const [id, std] of Object.entries(STANDARDS)) {
    const ex = EXERCISES.find((e) => e.id === id);
    assert.ok(ex, id + ' introuvable');
    if (std.measure === 'seconds') assert.strictEqual(ex.mode, 'time', id);
    if (std.measure === 'reps') assert.strictEqual(ex.mode, 'reps', id);
    if (std.measure === 'ratio') assert.ok(ex.loaded, id);
  }
});
