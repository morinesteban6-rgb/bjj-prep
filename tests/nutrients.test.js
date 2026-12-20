const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'foods.js', 'nutrition.js', 'nutrients.js', 'scan.js', 'premium.js'];
const N = () => loadScripts(FILES, ['NUTRIENTS', 'ciqualFoods', 'offToFood', 'addFoodEntry', 'sanitizeFood', 'dayNutrients', 'nutrientRows',
  'isPremium', 'sanitizePremium', 'startTrial', 'PREMIUM_PLANS', 'premiumPrice', 'PREMIUM_TRIAL_DAYS']);
const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'ciqual.json'), 'utf8'));
const plain = (x) => JSON.parse(JSON.stringify(x));

test('le fichier Ciqual suit l\'ordre des nutriments de l\'appli', () => {
  const { NUTRIENTS } = N();
  assert.deepStrictEqual(DATA.fields.slice(10), plain(NUTRIENTS.filter((n) => n.cq).map((n) => n.key)));
});

test('aliment Ciqual : vitamines et minéraux pour 100 g', () => {
  const { ciqualFoods } = N();
  const egg = ciqualFoods(DATA).find((f) => f.id === 'cq:22000');
  assert.strictEqual(egg.micro.chol, 372);
  assert.strictEqual(egg.micro.iron, 1.8);
  assert.strictEqual(egg.micro.vitD, 2);
  assert.ok(!('selenium' in egg.micro) || egg.micro.selenium >= 0);
});

test('produit du commerce : unités Open Food Facts (g) converties en mg et µg', () => {
  const { offToFood } = N();
  const f = offToFood({ code: '3017620422003', product_name: 'Lait', nutriments: { 'energy-kcal_100g': 46, proteins_100g: 3.2, carbohydrates_100g: 4.8, fat_100g: 1.6,
    calcium_100g: 0.12, 'vitamin-d_100g': 0.0000012, cholesterol_100g: 0.006, sodium_100g: 0.04, 'monounsaturated-fat_100g': 0.4, iron_100g: 50 } });
  assert.deepStrictEqual(plain(f.micro), { mono: 0.4, chol: 6, sodium: 40, vitD: 1.2, calcium: 120 });
});

test('repas : nutriments gardés pour la quantité mangée, puis totaux du jour avec % des apports de référence', () => {
  const { ciqualFoods, addFoodEntry, sanitizeFood, dayNutrients, nutrientRows } = N();
  const egg = ciqualFoods(DATA).find((f) => f.id === 'cq:22000');
  let s = addFoodEntry(sanitizeFood(null), '2026-12-19', 'diner', egg, 100, () => 'a');
  s = addFoodEntry(s, '2026-12-19', 'diner', { id: 'riz_blanc', name: 'Riz', kcal: 130, p: 2.7, c: 28, f: 0.3, portion: { label: '100 g', g: 100 } }, 200, () => 'b');
  const back = sanitizeFood(plain(s));
  const [e1, e2] = back.days['2026-12-19'];
  assert.strictEqual(e1.mi.iron, 1.8);
  assert.strictEqual(e2.mi, undefined, 'aliment sans détail');
  const day = dayNutrients(back.days['2026-12-19']);
  assert.strictEqual(day.known, 1);
  assert.strictEqual(day.count, 2);
  const iron = nutrientRows(day).find((r) => r.key === 'iron');
  assert.deepStrictEqual(plain(iron), { key: 'iron', group: 'Minéraux', label: 'Fer', value: '1,8 mg', pct: 13 });
  const k = nutrientRows(dayNutrients([])).find((r) => r.key === 'vitK');
  assert.strictEqual(k.value, '-');
});

test('Premium : essai de 7 jours, puis fin ; données abîmées refusées', () => {
  const { isPremium, sanitizePremium, startTrial, PREMIUM_TRIAL_DAYS } = N();
  const now = new Date('2026-12-19T12:00:00Z');
  assert.strictEqual(PREMIUM_TRIAL_DAYS, 7);
  assert.strictEqual(isPremium(sanitizePremium(null), now), false);
  const t = startTrial(sanitizePremium(null), now);
  assert.strictEqual(isPremium(t, now), true);
  assert.strictEqual(isPremium(t, new Date('2026-12-26T11:00:00Z')), true);
  assert.strictEqual(isPremium(t, new Date('2026-12-26T13:00:00Z')), false);
  assert.strictEqual(startTrial(t, new Date('2027-02-01')).trialUsed, true, 'un seul essai');
  assert.strictEqual(isPremium(startTrial(t, new Date('2027-02-01')), new Date('2027-02-01')), false);
  assert.deepStrictEqual(plain(sanitizePremium({ until: 'demain', plan: 'gratuit' })), { until: 0, plan: null, trialUsed: false, test: false, coinsMonth: null });
  assert.strictEqual(isPremium(sanitizePremium({ test: true }), now), true, 'interrupteur de test');
});

test('Premium : 4,99 € par mois ou 29,99 € par an', () => {
  const { PREMIUM_PLANS, premiumPrice } = N();
  assert.deepStrictEqual(plain(PREMIUM_PLANS.map((p) => [p.id, p.cents])), [['year', 2999], ['month', 499]]);
  assert.strictEqual(premiumPrice(PREMIUM_PLANS[0]), '29,99 € par an');
  assert.strictEqual(premiumPrice(PREMIUM_PLANS[1]), '4,99 € par mois');
});
