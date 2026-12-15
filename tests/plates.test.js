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
