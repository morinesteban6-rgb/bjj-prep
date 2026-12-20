'use strict';

/* ---------- Nutrition : conseils (entraînement, compétition, idées de repas) ---------- */

// Idées de repas faites d'aliments de la base : les macros sont calculées, pas recopiées.
const MEAL_IDEAS = [
  { id: 'porridge_banane', name: 'Porridge banane et miel', meal: 'petitdej', goals: ['maintien', 'masse'], items: [['flocons_avoine', 60], ['lait_demi', 250], ['banane', 120], ['miel', 10]] },
  { id: 'skyr_fruits', name: 'Skyr, myrtilles et flocons', meal: 'petitdej', goals: ['seche', 'maintien'], items: [['skyr', 150], ['myrtilles', 100], ['flocons_avoine', 30]] },
  { id: 'oeufs_pain', name: 'Deux œufs, pain complet et avocat', meal: 'petitdej', goals: ['seche', 'maintien'], items: [['oeuf', 110], ['pain_complet', 70], ['avocat', 40]] },
  { id: 'fromage_blanc_muesli', name: 'Fromage blanc, muesli et pomme', meal: 'petitdej', goals: ['seche', 'maintien'], items: [['fromage_blanc_0', 200], ['muesli', 40], ['pomme', 150]] },
  { id: 'tartines_masse', name: 'Tartines beurre de cacahuète, banane et lait', meal: 'petitdej', goals: ['masse'], items: [['pain_complet', 105], ['beurre_cacahuete', 30], ['banane', 120], ['lait_demi', 250]] },
  { id: 'pancakes_prot', name: 'Pancakes avoine, œufs et banane', meal: 'petitdej', goals: ['masse'], items: [['flocons_avoine', 50], ['oeuf', 110], ['banane', 120], ['whey', 30]] },
  { id: 'bol_riz_poulet', name: 'Bol riz, poulet et brocoli', meal: 'dejeuner', goals: ['maintien', 'masse'], items: [['riz_blanc', 200], ['poulet_blanc', 150], ['brocoli', 150], ['huile_olive', 5]] },
  { id: 'bol_seche', name: 'Poulet, haricots verts et un peu de riz', meal: 'dejeuner', goals: ['seche'], items: [['riz_blanc', 120], ['poulet_blanc', 150], ['haricots_verts', 200], ['huile_olive', 5]] },
  { id: 'pates_thon', name: 'Pâtes au thon et sauce tomate', meal: 'dejeuner', goals: ['maintien', 'masse'], items: [['pates', 250], ['thon', 100], ['sauce_tomate', 100], ['emmental', 20]] },
  { id: 'salade_quinoa', name: 'Salade quinoa, pois chiches et feta', meal: 'dejeuner', goals: ['seche', 'maintien'], items: [['quinoa', 150], ['pois_chiches', 80], ['feta', 40], ['tomate', 120], ['concombre', 100], ['huile_olive', 10]] },
  { id: 'steak_patate', name: 'Steak haché, patate douce et salade', meal: 'dejeuner', goals: ['seche', 'maintien'], items: [['steak_hache_5', 125], ['patate_douce', 250], ['salade_verte', 50], ['vinaigrette', 15]] },
  { id: 'wrap_masse', name: 'Wraps poulet, avocat et maïs', meal: 'dejeuner', goals: ['masse'], items: [['tortilla', 120], ['poulet_blanc', 150], ['avocat', 80], ['mais', 50], ['tomate', 60]] },
  { id: 'saumon_riz', name: 'Saumon, riz complet et épinards', meal: 'diner', goals: ['maintien', 'masse'], items: [['saumon', 130], ['riz_complet', 180], ['epinards', 150]] },
  { id: 'omelette_legumes', name: 'Omelette de 3 œufs et légumes poêlés', meal: 'diner', goals: ['seche', 'maintien'], items: [['oeuf', 165], ['legumes_poeles', 200], ['pain_complet', 35]] },
  { id: 'cabillaud_puree', name: 'Cabillaud, pommes de terre et haricots verts', meal: 'diner', goals: ['seche'], items: [['cabillaud', 150], ['pomme_de_terre', 250], ['haricots_verts', 150], ['beurre', 5]] },
  { id: 'tofu_saute', name: 'Tofu sauté aux légumes et riz', meal: 'diner', goals: ['seche', 'maintien'], items: [['tofu', 150], ['legumes_poeles', 200], ['riz_blanc', 150]] },
  { id: 'chili_maison', name: 'Chili maison et riz', meal: 'diner', goals: ['masse'], items: [['haricots_rouges', 150], ['steak_hache_5', 125], ['riz_blanc', 200], ['sauce_tomate', 100]] },
  { id: 'pates_bolo_maison', name: 'Pâtes complètes bolognaise maison', meal: 'diner', goals: ['masse'], items: [['pates_completes', 250], ['steak_hache_5', 125], ['sauce_tomate', 150], ['emmental', 20]] },
  { id: 'skyr_amandes', name: 'Skyr et amandes', meal: 'collation', goals: ['seche', 'maintien'], items: [['skyr', 150], ['amandes', 20]] },
  { id: 'fromage_blanc_fraises', name: 'Fromage blanc et fraises', meal: 'collation', goals: ['seche'], items: [['fromage_blanc_0', 150], ['fraises', 150]] },
  { id: 'galettes_jambon', name: 'Galettes de riz et jambon', meal: 'collation', goals: ['seche'], items: [['galette_riz', 27], ['jambon_blanc', 40]] },
  { id: 'banane_cacahuete', name: 'Banane et beurre de cacahuète', meal: 'collation', goals: ['maintien', 'masse'], items: [['banane', 120], ['beurre_cacahuete', 15]] },
  { id: 'pomme_comte', name: 'Pomme et comté', meal: 'collation', goals: ['maintien'], items: [['pomme', 150], ['comte', 30]] },
  { id: 'shaker_avoine', name: 'Shaker whey, lait et avoine', meal: 'collation', goals: ['masse'], items: [['whey', 30], ['lait_demi', 300], ['flocons_avoine', 40]] },
  { id: 'dattes_amandes', name: 'Dattes et amandes', meal: 'collation', goals: ['maintien', 'masse'], items: [['dattes', 24], ['amandes', 30]] },
];

const foodById = (id) => FOODS.find((f) => f.id === id);

function ideaMacros(idea) {
  const t = idea.items.reduce((a, [id, g]) => {
    const m = macrosFor(foodById(id), g);
    return { kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f };
  }, { kcal: 0, p: 0, c: 0, f: 0 });
  return { kcal: Math.round(t.kcal), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f) };
}

function ideasFor(meal, goal) {
  return MEAL_IDEAS.filter((i) => i.meal === meal && i.goals.includes(goal)).map((i) => ({ ...i, macros: ideaMacros(i) }));
}

function addIdea(s, date, meal, idea, uid = foodUid) {
  return idea.items.reduce((acc, [id, g]) => addFoodEntry(acc, date, meal, foodById(id), g, uid), s);
}

// Autour de l'entraînement : quantités repères selon le poids.
function trainingFuel(kg) {
  return {
    beforeCarbs: Math.round(kg),
    afterProtein: Math.round(kg * 0.4),
    afterCarbs: Math.round(kg),
    waterPerHour: Math.round((kg * 7.5) / 50) * 50,
  };
}

// Perte de poids pour une catégorie : jamais plus de 1 % du poids par semaine.
function compWeightPlan({ currentKg, targetKg, days, ageGroup }) {
  if (!(days > 0)) return { status: 'jour' };
  const toLose = Math.round((currentKg - targetKg) * 10) / 10;
  if (toLose <= 0) return { status: -toLose <= 1.5 ? 'atteint' : 'prise', toLose };
  if (ageGroup === 'lt18') return { status: 'mineur', toLose };
  const weeks = days / 7;
  const perWeek = Math.round((toLose / weeks) * 10) / 10;
  return { status: perWeek / currentKg > 0.01 ? 'rapide' : 'ok', toLose, perWeek, weeks: Math.floor(weeks) };
}

/* ---------- Affichage ---------- */

let ideaMeal = null;

function mealOfHour(h = new Date().getHours()) {
  if (h < 10) return 'petitdej';
  if (h < 15) return 'dejeuner';
  if (h < 18) return 'collation';
  return 'diner';
}

function fuelCard(input) {
  const f = trainingFuel(input.weightKg);
  const today = DAY_KEYS[new Date().getDay()];
  const bjj = (settings.bjjDays || []).includes(today);
  const card = el('div', 'card tips-card');
  card.id = 'tipsFuel';
  card.append(el('h2', null, 'Autour de l\'entraînement'));
  card.append(el('p', 'muted small', bjj ? 'Aujourd\'hui c\'est JJB : voilà de quoi tenir les rounds.' : 'Pour tes jours de JJB et de prépa.'));
  const ol = el('ol', 'tips-time');
  for (const [when, what] of [
    ['2 à 3 h avant', `Un vrai repas riche en glucides (environ ${f.beforeCarbs} g : riz, pâtes, pain), avec un peu de protéines, peu de gras et de fibres pour ne pas être lourd.`],
    ['30 à 60 min avant', 'Si tu as faim : quelque chose de léger et sucré (banane, compote, galettes de riz).'],
    ['Pendant', `Environ ${f.waterPerHour} ml d'eau par heure. Une boisson isotonique si ça dure plus de 1 h 30 ou s'il fait très chaud.`],
    ['Dans les 2 h après', `Environ ${f.afterProtein} g de protéines et ${f.afterCarbs} g de glucides pour récupérer (skyr et banane, ou un vrai repas).`],
  ]) {
    const li = el('li');
    li.append(el('strong', null, when), el('span', null, what));
    ol.append(li);
  }
  card.append(ol);
  return card;
}

// Ingrédients d'une idée de repas, quantités d'abord : « 150 g Cabillaud cuit · 250 g Pomme de terre ».
function ideaIngredients(idea) {
  return idea.items.map(([id, g]) => `${g}\u00a0g ${foodById(id).name}`).join(' · ');
}

function compCardNutri(input) {
  const card = el('div', 'card tips-card');
  card.id = 'tipsComp';
  card.append(el('h2', null, 'Spécial compétition'));
  if (!settings.compDate) {
    card.append(el('p', 'muted', 'Pas de compète prévue. Ajoute sa date et ton poids de catégorie dans les réglages pour avoir ton plan.'));
    const b = el('button', 'btn btn-small', 'Ajouter ma compète');
    b.type = 'button';
    b.dataset.goto = 'reglages';
    card.append(b);
    return card;
  }
  const days = daysUntil(settings.compDate, new Date());
  card.append(el('p', 'tips-big', days > 1 ? `Compète dans ${days} jours` : days === 1 ? 'Compète demain' : days === 0 ? 'Compète aujourd\'hui' : 'Compète passée'));
  if (settings.targetWeight) {
    const targetKg = settings.unit === 'lb' ? settings.targetWeight / 2.20462 : settings.targetWeight;
    const plan = compWeightPlan({ currentKg: input.weightKg, targetKg, days, ageGroup: settings.ageGroup });
    const fmt = (kg) => fmtWeight(kg, settings.unit);
    const text = {
      ok: () => `${fmt(plan.toLose)} à perdre : environ ${fmt(plan.perWeek)} par semaine. C'est un rythme sûr, garde les entraînements et mange un peu moins (objectif Sèche).`,
      rapide: () => `${fmt(plan.toLose)} à perdre, soit ${fmt(plan.perWeek)} par semaine : c'est trop rapide (plus de 1 % de ton poids par semaine). Vise la catégorie au-dessus ou une compète plus tard, plutôt que de te priver ou de te déshydrater.`,
      atteint: () => 'Tu es dans ta catégorie : garde ton alimentation habituelle et ne change rien d\'ici la pesée.',
      prise: () => `Tu es ${fmt(-plan.toLose)} sous ta catégorie : tu peux manger à ta faim, voire viser la catégorie en dessous.`,
      mineur: () => 'Moins de 18 ans : pas de régime pour faire une catégorie. Combats à ton poids, et parle-en à ton coach et à un adulte si besoin.',
      jour: () => 'Jour J : mange ce que tu connais déjà, et bois régulièrement.',
    }[plan.status]();
    card.append(el('p', `tips-plan tips-${plan.status}`, text));
  } else {
    card.append(el('p', 'muted small', 'Ajoute ton poids de catégorie dans les réglages pour savoir si ton rythme est bon.'));
  }
  const ul = el('ul', 'tips-list');
  for (const t of [
    'La semaine de la compète : rien de nouveau dans l\'assiette, des repas que tu digères bien.',
    'La veille : un repas riche en glucides (pâtes, riz), sans excès.',
    'Après la pesée : bois, puis mange léger et sucré entre les combats (banane, compote, pain d\'épices).',
    'Jamais de sudation forcée ni d\'arrêt de boire pour faire le poids.',
  ]) ul.append(el('li', null, t));
  card.append(ul);
  return card;
}

function ideasCard(input) {
  const meal = ideaMeal || mealOfHour();
  const card = el('div', 'card tips-card');
  card.id = 'tipsIdeas';
  const goalName = NUTRI_GOALS.find(([k]) => k === input.goal)[1].toLowerCase();
  card.append(el('h2', null, 'Idées de repas'), el('p', 'muted small', `Pour ton objectif : ${goalName}.`));
  const chips = el('div', 'chips');
  for (const [k, label] of MEALS) {
    const c = el('button', 'chip', label);
    c.type = 'button';
    c.dataset.ideaMeal = k;
    c.setAttribute('aria-pressed', String(meal === k));
    chips.append(c);
  }
  card.append(chips);
  const ul = el('ul', 'ideas');
  for (const idea of ideasFor(meal, input.goal)) {
    const li = el('li', 'idea');
    li.append(el('p', 'idea-name', idea.name));
    li.append(el('p', 'idea-macros', `${idea.macros.kcal} kcal · P ${idea.macros.p} g · G ${idea.macros.c} g · L ${idea.macros.f} g`));
    li.append(el('p', 'muted small', ideaIngredients(idea)));
    const add = el('button', 'btn btn-small', 'Ajouter à mon journal');
    add.type = 'button';
    add.dataset.idea = idea.id;
    li.append(add);
    ul.append(li);
  }
  card.append(ul);
  return card;
}

function nutriTipsCards() {
  const input = goalInput(settings, loadWeights());
  return [fuelCard(input), compCardNutri(input), ideasCard(input)];
}

// Clics propres aux conseils ; renvoie true si traité.
function nutriTipsClick(t) {
  const m = t.closest('[data-idea-meal]');
  if (m) { ideaMeal = m.dataset.ideaMeal; renderNutrition(); return true; }
  const b = t.closest('[data-idea]');
  if (b) {
    const idea = MEAL_IDEAS.find((i) => i.id === b.dataset.idea);
    const meal = ideaMeal || mealOfHour();
    if (!saveFood(addIdea(loadFood(), dateKey(new Date()), meal, idea))) { toast('Impossible d\'enregistrer'); return true; }
    toast(`Ajouté au ${MEALS.find(([k]) => k === meal)[1].toLowerCase()} d'aujourd'hui`);
    return true;
  }
  return false;
}
