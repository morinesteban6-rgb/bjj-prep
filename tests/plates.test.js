const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const P = () => loadScripts(['exercises.js', 'plates.js'], ['platesFor', 'platesText', 'isBarbell']);

test('disques par côté : barre de 20 kg, du plus lourd au plus léger', () => {
  const { platesFor } = P();
  assert.strictEqual(JSON.stringify(platesFor(100, 'kg')), JSON.stringify({ bar: 20, plates: [25, 15], exact: true }));
  assert.strictEqual(JSON.stringify(platesFor(62.5, 'kg')), JSON.stringify({ bar: 20, plates: [20, 1.25], exact: true }));
  assert.strictEqual(JSON.stringify(platesFor(20, 'kg')), JSON.stringify({ bar: 20, plates: [], exact: true }));
  assert.strictEqual(platesFor(21, 'kg').exact, false, '0,5 kg par côté : pas de disque');
  assert.strictEqual(platesFor(15, 'kg'), null, 'sous la barre');
  assert.strictEqual(platesFor(0, 'kg'), null);
  assert.strictEqual(JSON.stringify(platesFor(135, 'lb')), JSON.stringify({ bar: 45, plates: [45], exact: true }));
  assert.strictEqual(JSON.stringify(platesFor(185, 'lb')), JSON.stringify({ bar: 45, plates: [45, 25], exact: true }));
});

test('texte des disques et exercices à la barre', () => {
  const { platesText, isBarbell } = P();
  assert.strictEqual(platesText(62.5, 'kg'), 'Par côté : 20 + 1,25 (barre de 20 kg)');
  assert.strictEqual(platesText(20, 'kg'), 'Barre seule (20 kg)');
  assert.strictEqual(platesText(21, 'kg'), '≈ Barre seule (20 kg)');
  assert.strictEqual(platesText(10, 'kg'), '');
  assert.strictEqual(platesText(103, 'kg'), 'Par côté : ≈ 25 + 15 + 1,25 (barre de 20 kg)');
  assert.ok(isBarbell('squat_barre'));
  assert.ok(isBarbell('souleve_terre'));
  assert.ok(!isBarbell('tractions'));
  assert.ok(!isBarbell('inconnu'));
});

test('séries d\'échauffement avant une charge lourde à la barre', () => {
  const { warmupSets } = loadScripts(['exercises.js', 'plates.js'], ['warmupSets']);
  const txt = (w, u) => warmupSets(w, u).map((s) => `${s.reps}x${s.weight}`).join(' ');
  assert.strictEqual(txt(100, 'kg'), '10x20 5x50 3x70 1x85');
  assert.strictEqual(txt(60, 'kg'), '10x20 5x30 3x42.5 1x50', 'arrondi à 2,5 kg');
  assert.strictEqual(txt(40, 'kg'), '10x20 3x27.5', 'charge légère : peu de séries, sans doublon ni charge trop proche');
  assert.strictEqual(txt(30, 'kg'), '', 'trop léger : pas d\'échauffement');
  assert.strictEqual(txt(225, 'lb'), '10x45 5x115 3x160 1x190', 'arrondi à 5 lb');
});
