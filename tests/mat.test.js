const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const M = () => loadScripts(['generator.js', 'mat.js'],
  ['cleanMat', 'loadMats', 'addMat', 'deleteMat', 'MAT_KEY', 'MAT_TYPES']);

test('cleanMat refuse les entrées invalides', () => {
  const { cleanMat } = M();
  const ok = { id: 'a', date: '2026-12-14', startedAt: 1, minutes: 90, type: 'cours' };
  assert.ok(cleanMat(ok));
  assert.strictEqual(cleanMat({ ...ok, date: '14/12/2026' }), null);
  assert.strictEqual(cleanMat({ ...ok, minutes: 0 }), null);
  assert.strictEqual(cleanMat({ ...ok, minutes: 601 }), null);
  assert.strictEqual(cleanMat({ ...ok, type: 'sieste' }), null);
  assert.strictEqual(cleanMat(null), null);
});

test('ajouter, relire puis supprimer un entraînement', () => {
  const m = M();
  const added = m.addMat({ minutes: 90, type: 'cours', date: '2026-12-14' }, new Date('2026-12-14T20:00:00'));
  const mats = m.loadMats();
  assert.strictEqual(mats.length, 1);
  assert.strictEqual(mats[0].minutes, 90);
  assert.strictEqual(mats[0].date, '2026-12-14');
  m.deleteMat(added.id);
  assert.strictEqual(m.loadMats().length, 0);
});

test('données abîmées → liste vide', () => {
  const m = M();
  m.__context.localStorage.setItem(m.MAT_KEY, '{pas du json');
  assert.deepStrictEqual(Array.from(m.loadMats()), []);
});
