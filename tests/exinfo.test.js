const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const X = () => loadScripts(['exercises.js', 'exinfo.js'], ['EXERCISES', 'EX_INFO', 'exGoal', 'exMuscles']);

test('fiche : chaque exercice a un objectif, chaque exercice musculaire ses muscles', () => {
  const { EXERCISES, EX_INFO, exGoal, exMuscles } = X();
  const ids = new Set(EXERCISES.map((e) => e.id));
  for (const id of Object.keys(EX_INFO)) assert.ok(ids.has(id), `inconnu ${id}`);
  for (const e of EXERCISES) {
    assert.ok(exGoal(e.id).length >= 8, `objectif ${e.id}`);
    if (e.cat !== 'mobilite') assert.ok(exMuscles(e.id).length >= 5, `muscles ${e.id}`);
  }
  assert.strictEqual(exMuscles('pigeon'), '');
  assert.match(exMuscles('tractions'), /Grand dorsal/);
});
