const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const N = () => loadScripts(['settings.js', 'generator.js', 'foods.js', 'nutrition.js'],
  ['FOODS', 'searchFoods', 'macrosFor', 'nutritionGoals', 'goalInput', 'dayTotals', 'addFoodEntry', 'removeFoodEntry', 'sanitizeFood', 'offToFood', 'MEALS', 'loadFood', 'saveFood', 'FOOD_KEY', 'pruneFood']);

test('base d\'aliments : valeurs pour 100 g cohérentes et identifiants uniques', () => {
  const { FOODS } = N();
  assert.ok(FOODS.length >= 150, `${FOODS.length} aliments`);
  const ids = new Set();
  for (const f of FOODS) {
    assert.ok(!ids.has(f.id), `doublon ${f.id}`);
    ids.add(f.id);
    assert.ok(f.name && f.kcal >= 0 && f.p >= 0 && f.c >= 0 && f.f >= 0, f.id);
    // l'énergie annoncée colle aux macros (4/4/9 kcal par g), à 25 % près (alcool, fibres, arrondis)
    const calc = f.p * 4 + f.c * 4 + f.f * 9 + (f.a || 0) * 7;
    if (f.kcal > 40) assert.ok(Math.abs(calc - f.kcal) / f.kcal < 0.25, `${f.id} : ${f.kcal} annoncées, ${Math.round(calc)} calculées`);
    assert.ok(f.portion && f.portion.g > 0 && f.portion.label, `${f.id} : portion`);
  }
});

test('recherche : sans accents ni majuscules, au pluriel, par début de mot', () => {
  const { searchFoods } = N();
  const names = (q) => searchFoods(q).map((f) => f.name);
  assert.match(names('poulet')[0], /poulet/i);
  assert.ok(names('pates').some((n) => /^Pâtes/.test(n)), 'pâtes sans accent');
  assert.ok(names('OEUF').some((n) => /Œuf/.test(n)), 'œuf écrit oeuf');
  assert.ok(names('bananes').some((n) => /Banane/.test(n)), 'pluriel');
  assert.ok(names('pat bolo').some((n) => /bolognaise/i.test(n)), 'deux débuts de mots');
  assert.ok(names('kebab').length >= 1 && names('pizza').length >= 2 && names('sushi').length >= 1, 'plats du quotidien');
  assert.deepStrictEqual([...names('zzzz')], []);
  assert.strictEqual(searchFoods('').length, 0);
  // le nom qui commence par la recherche passe devant
  assert.match(names('riz')[0], /^Riz/);
});

test('macros pour une quantité', () => {
  const { macrosFor } = N();
  const m = macrosFor({ kcal: 130, p: 2.7, c: 28, f: 0.3 }, 250);
  assert.deepStrictEqual({ ...m }, { kcal: 325, p: 6.8, c: 70, f: 0.8 });
});

test('objectifs du jour : Mifflin-St Jeor, activité, objectif', () => {
  const { nutritionGoals } = N();
  const base = { sex: 'h', age: 24, heightCm: 180, weightKg: 80, activeDays: 4, goal: 'maintien' };
  const g = nutritionGoals(base);
  // BMR = 800 + 1125 - 120 + 5 = 1810 ; × (1.375 + 4 × 0.06) = 1.615 → 2923
  assert.strictEqual(g.kcal, 2923);
  assert.strictEqual(g.p, 160);                     // 2 g/kg
  assert.strictEqual(g.f, Math.round((2923 * 0.27) / 9));
  assert.strictEqual(g.c, Math.round((2923 - 160 * 4 - g.f * 9) / 4));
  assert.strictEqual(g.water, 12);                  // 35 ml/kg → 2,8 L ≈ 12 verres de 250 ml (arrondi au-dessus)
  assert.ok(nutritionGoals({ ...base, goal: 'seche' }).kcal < g.kcal * 0.9);
  assert.ok(nutritionGoals({ ...base, goal: 'seche' }).p > g.p, 'plus de protéines en sèche');
  assert.ok(nutritionGoals({ ...base, goal: 'masse' }).kcal > g.kcal);
  assert.ok(nutritionGoals({ ...base, sex: 'f' }).kcal < g.kcal);
  assert.ok(nutritionGoals({ ...base, activeDays: 0 }).kcal < g.kcal);
});

test('objectifs : ce qu\'on sait du profil (dernière pesée, taille, âge, jours)', () => {
  const { goalInput } = N();
  const s = { standard: 'f', ageGroup: '30_39', height: 168, bodyweight: 140, unit: 'lb', bjjDays: ['lun', 'jeu'], weeklyGoal: 3, nutriGoal: 'seche' };
  const a = goalInput(s, [{ date: '2026-12-01', kg: 61 }, { date: '2026-12-10', kg: 60.4 }]);
  assert.deepStrictEqual({ ...a }, { sex: 'f', age: 35, heightCm: 168, weightKg: 60.4, activeDays: 3, goal: 'seche', estimated: false });
  const b = goalInput({ ...s, height: null }, []);
  assert.strictEqual(b.weightKg, 63.5, 'poids des réglages converti en kg');
  assert.strictEqual(b.estimated, true);
  assert.strictEqual(b.heightCm, 165);
  const c = goalInput({ standard: 'h', bjjDays: [], weeklyGoal: 2 }, []);
  assert.strictEqual(c.goal, 'maintien');
  assert.strictEqual(c.age, 28);
});

test('journal : ajouter, totaliser, retirer, nettoyer', () => {
  const { addFoodEntry, removeFoodEntry, dayTotals, sanitizeFood, FOODS, MEALS } = N();
  assert.deepStrictEqual([...MEALS.map((m) => m[0])], ['petitdej', 'dejeuner', 'diner', 'collation']);
  const riz = FOODS.find((f) => f.id === 'riz_blanc');
  let s = sanitizeFood(null);
  s = addFoodEntry(s, '2026-12-19', 'dejeuner', riz, 200, () => 'a1');
  s = addFoodEntry(s, '2026-12-19', 'diner', riz, 100, () => 'a2');
  const day = s.days['2026-12-19'];
  assert.strictEqual(day.length, 2);
  assert.strictEqual(day[0].name, riz.name);
  const t = dayTotals(day);
  assert.strictEqual(t.kcal, Math.round(riz.kcal * 3));
  assert.strictEqual(s.recent[0], 'riz_blanc', 'aliment récent');
  s = removeFoodEntry(s, '2026-12-19', 'a1');
  assert.strictEqual(s.days['2026-12-19'].length, 1);
  // données abîmées ou inventées : écartées
  const clean = sanitizeFood({ days: { '2026-12-19': [{ id: 'x', meal: 'goûter', name: 'A', g: 10, kcal: 1, p: 0, c: 0, f: 0 }, { id: 'y', meal: 'diner', name: 'B', g: -5, kcal: 1, p: 0, c: 0, f: 0 }, { id: 'z', meal: 'diner', name: 'C', g: 50, kcal: 80, p: 1, c: 2, f: 3 }], nope: [] }, water: { '2026-12-19': 5, bad: 3, '2026-12-18': 999 }, recent: ['riz_blanc', 7] });
  assert.deepStrictEqual([...clean.days['2026-12-19'].map((e) => e.id)], ['z']);
  assert.deepStrictEqual(Object.keys(clean.days), ['2026-12-19']);
  assert.deepStrictEqual({ ...clean.water }, { '2026-12-19': 5 });
  assert.deepStrictEqual([...clean.recent], ['riz_blanc']);
});

test('journal : on garde 180 jours', () => {
  const { pruneFood } = N();
  const s = { days: { '2026-01-01': [], '2026-12-01': [] }, water: { '2026-01-01': 2, '2026-12-01': 3 }, recent: [] };
  const p = pruneFood(s, new Date(2026, 11, 19));
  assert.deepStrictEqual(Object.keys(p.days), ['2026-12-01']);
  assert.deepStrictEqual(Object.keys(p.water), ['2026-12-01']);
});

test('produit Open Food Facts → aliment', () => {
  const { offToFood } = N();
  const f = offToFood({ code: '3017620422003', product_name_fr: 'Nutella', brands: 'Ferrero,Nutella', serving_quantity: 15, nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 } });
  assert.deepStrictEqual({ ...f, portion: { ...f.portion } }, { id: 'off:3017620422003', name: 'Nutella', brand: 'Ferrero', kcal: 539, p: 6.3, c: 57.5, f: 30.9, portion: { label: '1 portion', g: 15 } });
  // énergie en kJ seulement
  assert.strictEqual(offToFood({ code: '1', product_name: 'X', nutriments: { energy_100g: 418.4, proteins_100g: 1, carbohydrates_100g: 1, fat_100g: 1 } }).kcal, 100);
  // sans nom ou sans valeurs : ignoré
  assert.strictEqual(offToFood({ code: '2', nutriments: {} }), null);
  assert.strictEqual(offToFood({ code: '3', product_name: 'Y', nutriments: { proteins_100g: 1 } }), null);
});
