const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const N = () => loadScripts(['settings.js', 'generator.js', 'foods.js', 'nutrition.js', 'nutritips.js'],
  ['compWeightPlan', 'MEAL_IDEAS', 'ideaMacros', 'ideasFor', 'FOODS', 'trainingFuel', 'addIdea', 'sanitizeFood']);

test('plan de poids pour la compète : rythme sûr, trop rapide, déjà atteint', () => {
  const { compWeightPlan } = N();
  const ok = compWeightPlan({ currentKg: 80, targetKg: 77, days: 56, ageGroup: '18_29' });
  assert.strictEqual(ok.status, 'ok');
  assert.strictEqual(ok.toLose, 3);
  assert.strictEqual(ok.perWeek, 0.4);              // 3 kg en 8 semaines ≈ 0,375 → 0,4
  const fast = compWeightPlan({ currentKg: 80, targetKg: 74, days: 21, ageGroup: '18_29' });
  assert.strictEqual(fast.status, 'rapide');        // 2 kg par semaine, plus de 1 % du poids
  assert.strictEqual(compWeightPlan({ currentKg: 76.5, targetKg: 77, days: 30, ageGroup: '30_39' }).status, 'atteint');
  assert.strictEqual(compWeightPlan({ currentKg: 70, targetKg: 74, days: 30, ageGroup: '30_39' }).status, 'prise');
  // moins de 18 ans : jamais de plan de perte, on renvoie vers un adulte / un médecin
  assert.strictEqual(compWeightPlan({ currentKg: 60, targetKg: 58, days: 60, ageGroup: 'lt18' }).status, 'mineur');
  // compète passée ou aujourd'hui : pas de plan
  assert.strictEqual(compWeightPlan({ currentKg: 80, targetKg: 77, days: 0, ageGroup: '18_29' }).status, 'jour');
});

test('idées de repas : ingrédients connus, macros additionnées', () => {
  const { MEAL_IDEAS, ideaMacros, FOODS } = N();
  assert.ok(MEAL_IDEAS.length >= 16);
  const ids = new Set(FOODS.map((f) => f.id));
  for (const idea of MEAL_IDEAS) {
    for (const [id, g] of idea.items) assert.ok(ids.has(id) && g > 0, `${idea.id} : ${id}`);
    const m = ideaMacros(idea);
    assert.ok(m.kcal > 80, `${idea.id} : ${m.kcal} kcal`);
  }
  const bowl = MEAL_IDEAS.find((i) => i.id === 'bol_riz_poulet');
  const riz = FOODS.find((f) => f.id === 'riz_blanc');
  const expectedRiz = Math.round(riz.kcal * bowl.items.find(([id]) => id === 'riz_blanc')[1] / 100);
  assert.ok(ideaMacros(bowl).kcal > expectedRiz);
});

test('idées : au moins deux par repas pour chaque objectif', () => {
  const { ideasFor } = N();
  for (const goal of ['seche', 'maintien', 'masse']) {
    for (const meal of ['petitdej', 'dejeuner', 'diner', 'collation']) {
      assert.ok(ideasFor(meal, goal).length >= 2, `${goal} / ${meal}`);
    }
  }
  // en sèche, les idées proposées sont plus légères en moyenne qu'en prise de masse
  const avg = (goal) => { const l = ideasFor('dejeuner', goal); return l.reduce((n, i) => n + i.macros.kcal, 0) / l.length; };
  assert.ok(avg('seche') < avg('masse'));
});

test('ajouter une idée au journal : un aliment par ingrédient', () => {
  const { addIdea, MEAL_IDEAS, sanitizeFood } = N();
  const idea = MEAL_IDEAS.find((i) => i.id === 'bol_riz_poulet');
  let n = 0;
  const s = addIdea(sanitizeFood(null), '2026-12-19', 'dejeuner', idea, () => `x${n++}`);
  assert.strictEqual(s.days['2026-12-19'].length, idea.items.length);
  assert.ok(s.days['2026-12-19'].every((e) => e.meal === 'dejeuner'));
});

test('carburant autour de l\'entraînement : grammes adaptés au poids', () => {
  const { trainingFuel } = N();
  const f = trainingFuel(80);
  assert.strictEqual(f.afterProtein, 32);           // 0,4 g/kg
  assert.strictEqual(f.afterCarbs, 80);             // 1 g/kg
  assert.strictEqual(f.waterPerHour, 600);          // 0,5 à 0,75 L par heure : on annonce 600 ml
  assert.strictEqual(trainingFuel(60).afterProtein, 24);
});
