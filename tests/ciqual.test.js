const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadScripts } = require('./helpers/load');

const N = () => loadScripts(['settings.js', 'generator.js', 'foods.js', 'nutrition.js', 'scan.js'],
  ['ciqualFoods', 'searchGeneric', 'sanitizeFood', 'addFoodEntry', 'knownFood', 'setCiqual', 'FOODS']);
const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'ciqual.json'), 'utf8'));
const plain = (x) => JSON.parse(JSON.stringify(x));

test('table Ciqual : plus de 3 000 aliments, valeurs plausibles, source citée', () => {
  assert.match(DATA.source, /^Anses\. 2025\. .*Ciqual/);
  assert.ok(DATA.foods.length > 3000, String(DATA.foods.length));
  for (const [code, name, kcal, p, c, f] of DATA.foods) {
    assert.ok(Number.isInteger(code) && name.length > 1, name);
    assert.ok(kcal >= 0 && kcal <= 950, name);
    for (const v of [p, c, f]) assert.ok(v === null || (v >= 0 && v <= 100), name);
  }
  const egg = DATA.foods.find((r) => r[1] === 'Oeuf cru');
  assert.deepStrictEqual(egg.slice(2, 6), [140, 12.8, 0.06, 9.8]);
});

test('aliment Ciqual converti : identifiant cq:, 100 g, valeurs détaillées, macro absente = 0', () => {
  const { ciqualFoods } = N();
  const [egg, odd] = ciqualFoods({ foods: [[22000, 'Oeuf cru', 140, 12.8, 0.06, 9.8, 0.06, 2.6, 0, 0.31], [1, 'Bouillon', 5, null, 0.5, 0.2, null, null, null, 0.9]] });
  assert.deepStrictEqual(plain(egg), { id: 'cq:22000', name: 'Oeuf cru', kcal: 140, p: 12.8, c: 0.06, f: 9.8, portion: { label: '100 g', g: 100 }, more: { sugars: 0.1, sat: 2.6, fiber: 0, salt: 0.31 }, src: 'ciqual' });
  assert.strictEqual(odd.p, 0);
  assert.deepStrictEqual(plain(odd.more), { salt: 0.9 });
});

test('recherche : aliments de base de l\'appli d\'abord, puis la table Ciqual (les plus simples en tête)', () => {
  const { ciqualFoods, searchGeneric, FOODS } = N();
  const cq = ciqualFoods(DATA);
  const eggs = searchGeneric('oeuf', FOODS, cq);
  const names = eggs.map((f) => f.name);
  assert.ok(names.indexOf('Oeuf cru') !== -1 && names.indexOf('Oeuf cru') < 6, names.slice(0, 8).join(' | '));
  assert.ok(searchGeneric('pomme crue', FOODS, cq).some((f) => f.name === 'Pomme, chair et peau, crue'));
  assert.ok(searchGeneric('poulet filet grille', FOODS, cq).some((f) => f.id === 'cq:36018'));
  const riz = searchGeneric('riz', FOODS, cq);
  assert.ok(riz[0].id.startsWith('cq:') === false, 'aliment de l\'appli en premier');
  assert.ok(riz.length > 10);
});

test('un aliment Ciqual choisi est gardé (récents, hors ligne) et retrouvé', () => {
  const { ciqualFoods, sanitizeFood, addFoodEntry, knownFood, setCiqual } = N();
  const [egg] = ciqualFoods({ foods: [[22000, 'Oeuf cru', 140, 12.8, 0.06, 9.8, 0.06, 2.6, 0, 0.31]] });
  const s = addFoodEntry(sanitizeFood(null), '2026-12-19', 'diner', egg, 50, () => 'x');
  const back = sanitizeFood(plain(s));
  assert.deepStrictEqual(plain(back.recent), ['cq:22000']);
  assert.strictEqual(back.custom['cq:22000'].name, 'Oeuf cru');
  assert.strictEqual(back.custom['cq:22000'].src, 'ciqual');
  setCiqual([egg]);
  assert.strictEqual(knownFood('cq:22000', sanitizeFood(null)).kcal, 140);
});
