'use strict';

/* ---------- Nutrition : journal des repas, objectifs du jour ---------- */

const FOOD_KEY = 'bjjprep.food';
const MEALS = [['petitdej', 'Petit-déjeuner'], ['dejeuner', 'Déjeuner'], ['diner', 'Dîner'], ['collation', 'Collation']];
const NUTRI_GOALS = [['seche', 'Sèche'], ['maintien', 'Maintien'], ['masse', 'Prise de masse']];
const FOOD_KEEP_DAYS = 180;
const RECENT_MAX = 12;
const AGE_OF = { lt18: 16, '18_29': 24, '30_39': 35, '40p': 47 };

// Texte comparable : minuscules, sans accents, œ → oe, ponctuation enlevée.
function normText(s) {
  return String(s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').trim();
}
const stem = (w) => (w.length > 3 && /[sx]$/.test(w) ? w.slice(0, -1) : w);

// Recherche : chaque mot tapé doit commencer un mot du nom (ou de ses mots en plus).
function searchFoods(query, foods = FOODS, limit = 30) {
  const q = normText(query).split(/\s+/).filter(Boolean).map(stem);
  if (!q.length) return [];
  const hits = [];
  for (const f of foods) {
    const shown = typeof trad === 'function' ? trad(f.name) : f.name; // nom affiché (français ou anglais)
    const name = normText(shown);
    const words = `${name} ${shown === f.name ? '' : normText(f.name)} ${normText(f.words || '')}`.split(/\s+/).map(stem);
    if (!q.every((t) => words.some((w) => w.startsWith(t)))) continue;
    const score = (name.startsWith(q[0]) ? 0 : name.split(' ').map(stem).some((w) => w.startsWith(q[0])) ? 1 : 2) + name.length / 1000;
    hits.push([score, f]);
  }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map(([, f]) => f);
}

const r1 = (n) => Math.round(n * 10) / 10;

/* ----- Aliments génériques : table Ciqual de l'Anses (data/ciqual.json, Licence Ouverte) ----- */

const CIQUAL_URL = 'data/ciqual.json';
const CIQUAL_EN_URL = 'data/ciqual-en.json'; // noms anglais officiels : { code: nom }
const CIQUAL_SOURCE = 'Anses. 2025. Table de composition nutritionnelle des aliments Ciqual';
let CIQUAL = null; // chargée à la première ouverture de la recherche d'aliments
let ciqualLoading = null;

// [code, nom, kcal, protéines, glucides, lipides, sucres, saturés, fibres, sel] -> aliment de l'appli (pour 100 g).
function ciqualFoods(data) {
  const rows = data && Array.isArray(data.foods) ? data.foods : [];
  return rows.map((row) => {
    const [code, name, kcal, p, c, f, sugars, sat, fiber, salt] = row;
    const food = { id: `cq:${code}`, name, kcal, p: p ?? 0, c: c ?? 0, f: f ?? 0, portion: { label: '100 g', g: 100 } };
    const more = cleanMore({ sugars, sat, fiber, salt });
    if (more) food.more = more;
    const micro = typeof ciqualMicro === 'function' ? ciqualMicro(row) : null;
    if (micro) food.micro = micro;
    food.src = 'ciqual';
    return food;
  });
}

function setCiqual(list) { CIQUAL = list; }

function loadCiqual() {
  if (CIQUAL || ciqualLoading || typeof fetch !== 'function') return ciqualLoading;
  ciqualLoading = fetch(CIQUAL_URL).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then(async (data) => {
      const names = typeof APP_LANG === 'string' && APP_LANG === 'en' ? await fetch(CIQUAL_EN_URL).then((r) => (r.ok ? r.json() : {})).catch(() => ({})) : {};
      CIQUAL = ciqualFoods(data).map((f) => ({ ...f, name: names[f.id.slice(3)] || f.name }));
    })
    .catch(() => { ciqualLoading = null; });
  return ciqualLoading;
}

// Aliments de base de l'appli (avec portions) d'abord, puis ceux de la table Ciqual.
function searchGeneric(query, base = FOODS, table = CIQUAL || [], limit = 60) {
  return [...searchFoods(query, base, 30), ...searchFoods(query, table, limit)];
}
function macrosFor(food, grams) {
  const k = grams / 100;
  return { kcal: Math.round(food.kcal * k), p: r1(food.p * k), c: r1(food.c * k), f: r1(food.f * k) };
}

// Besoins du jour : Mifflin-St Jeor × activité, puis l'objectif choisi.
function nutritionGoals({ sex, age, heightCm, weightKg, activeDays, goal }) {
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'f' ? -161 : 5);
  const factor = 1.375 + Math.min(7, Math.max(0, activeDays)) * 0.06;
  const mult = goal === 'seche' ? 0.85 : goal === 'masse' ? 1.1 : 1;
  const kcal = Math.round(bmr * factor * mult);
  const p = Math.round(weightKg * (goal === 'seche' ? 2.2 : 2));
  const f = Math.round((kcal * 0.27) / 9);
  const c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
  const water = Math.ceil((weightKg * 35) / 250);
  return { kcal, p, c, f, water };
}

// Ce que l'appli sait de toi pour les objectifs ; `estimated` si des valeurs manquent.
function goalInput(s, weights = []) {
  const female = s.standard === 'f';
  const last = weights.length ? weights[weights.length - 1].kg : null;
  const fromSettings = typeof s.bodyweight === 'number' ? (s.unit === 'lb' ? r1(s.bodyweight / 2.20462) : s.bodyweight) : null;
  const weightKg = last || fromSettings || (female ? 62 : 75);
  const heightCm = s.height || (female ? 165 : 178);
  return {
    sex: female ? 'f' : 'h',
    age: AGE_OF[s.ageGroup] || 28,
    heightCm,
    weightKg,
    activeDays: Math.max(Number(s.weeklyGoal) || 0, (s.bjjDays || []).length),
    goal: NUTRI_GOALS.some(([k]) => k === s.nutriGoal) ? s.nutriGoal : 'maintien',
    estimated: !(last || fromSettings) || !s.height,
  };
}

function dayTotals(entries = []) {
  const t = entries.reduce((a, e) => ({ kcal: a.kcal + e.kcal, p: a.p + e.p, c: a.c + e.c, f: a.f + e.f }), { kcal: 0, p: 0, c: 0, f: 0 });
  return { kcal: Math.round(t.kcal), p: r1(t.p), c: r1(t.c), f: r1(t.f) };
}

const isDay = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k);
const foodNum = (v, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;

function sanitizeEntry(e) {
  if (!e || typeof e !== 'object' || !MEALS.some(([k]) => k === e.meal)) return null;
  if (typeof e.id !== 'string' || typeof e.name !== 'string' || !e.name.trim()) return null;
  if (!foodNum(e.g, 5000) || e.g <= 0 || !foodNum(e.kcal, 20000) || !foodNum(e.p, 2000) || !foodNum(e.c, 2000) || !foodNum(e.f, 2000)) return null;
  const out = { id: e.id.slice(0, 40), meal: e.meal, name: e.name.slice(0, 80), g: Math.round(e.g), kcal: Math.round(e.kcal), p: r1(e.p), c: r1(e.c), f: r1(e.f) };
  if (typeof e.ref === 'string') out.ref = e.ref.slice(0, 40);
  const mi = typeof cleanEntryMicros === 'function' ? cleanEntryMicros(e.mi) : undefined;
  if (mi) out.mi = mi;
  return out;
}

function sanitizeFood(saved) {
  const s = { days: {}, water: {}, recent: [], custom: {} };
  if (!saved || typeof saved !== 'object') return s;
  for (const [k, list] of Object.entries(saved.days || {})) {
    if (!isDay(k) || !Array.isArray(list)) continue;
    const clean = list.map(sanitizeEntry).filter(Boolean).slice(0, 80);
    if (clean.length) s.days[k] = clean;
  }
  for (const [k, n] of Object.entries(saved.water || {})) if (isDay(k) && Number.isInteger(n) && n > 0 && n <= 40) s.water[k] = n;
  if (Array.isArray(saved.recent)) s.recent = saved.recent.filter((r) => typeof r === 'string').slice(0, RECENT_MAX);
  // aliments du commerce déjà choisis (pour les « récents »)
  for (const [k, f] of Object.entries(saved.custom || {})) {
    if (!/^(off:\d{4,20}|cq:\d{1,7})$/.test(k) || !f || typeof f.name !== 'string') continue;
    if (![f.kcal, f.p, f.c, f.f].every((v) => foodNum(v, 1000))) continue;
    const c = { id: k, name: f.name.slice(0, 80), brand: typeof f.brand === 'string' ? f.brand.slice(0, 40) : undefined, kcal: f.kcal, p: f.p, c: f.c, f: f.f, portion: f.portion && foodNum(f.portion.g, 2000) && f.portion.g > 0 ? { label: String(f.portion.label).slice(0, 30), g: f.portion.g } : { label: '100 g', g: 100 } };
    const more = cleanMore(f.more);
    if (more) c.more = more;
    const micro = typeof cleanMicro === 'function' ? cleanMicro(f.micro) : null;
    if (micro) c.micro = micro;
    if (/^[a-e]$/.test(f.nutriscore)) c.nutriscore = f.nutriscore;
    if (typeof f.image === 'string' && OFF_IMAGE.test(f.image)) c.image = f.image;
    if (f.mine === true) c.mine = true;
    if (f.src === 'ciqual' && k.startsWith('cq:')) c.src = 'ciqual';
    s.custom[k] = c;
  }
  return s;
}

function pruneFood(s, today = new Date()) {
  const limit = new Date(today);
  limit.setDate(limit.getDate() - FOOD_KEEP_DAYS);
  const min = dateKey(limit);
  const keep = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k >= min));
  return { ...s, days: keep(s.days), water: keep(s.water) };
}

function loadFood() {
  try { return sanitizeFood(JSON.parse(localStorage.getItem(FOOD_KEY))); } catch { return sanitizeFood(null); }
}

function saveFood(s) {
  try { localStorage.setItem(FOOD_KEY, JSON.stringify(pruneFood(s))); return true; } catch { return false; }
}

const foodUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function addFoodEntry(s, date, meal, food, grams, uid = foodUid) {
  const entry = { id: uid(), meal, name: food.brand ? `${food.name} (${food.brand})` : food.name, g: Math.round(grams), ...macrosFor(food, grams), ref: food.id };
  const mi = typeof microsFor === 'function' ? microsFor(food, grams) : undefined;
  if (mi) entry.mi = mi;
  const days = { ...s.days, [date]: [...(s.days[date] || []), entry] };
  const recent = [food.id, ...s.recent.filter((r) => r !== food.id)].slice(0, RECENT_MAX);
  const custom = /^(off|cq):/.test(String(food.id)) ? { ...s.custom, [food.id]: food } : s.custom;
  return { ...s, days, recent, custom };
}

function removeFoodEntry(s, date, id) {
  const list = (s.days[date] || []).filter((e) => e.id !== id);
  const days = { ...s.days };
  if (list.length) days[date] = list; else delete days[date];
  return { ...s, days };
}

// Produit d'Open Food Facts (produits du commerce) → aliment de l'appli.
// Valeurs en plus (pour 100 g) lues sur l'étiquette, quand le produit les donne.
const MORE_FIELDS = [['sat', 'saturated-fat_100g'], ['sugars', 'sugars_100g'], ['fiber', 'fiber_100g'], ['salt', 'salt_100g']];
const OFF_IMAGE = /^https:\/\/images\.openfoodfacts\.org\/[\w./-]+\.(jpg|png|webp)$/;
const r2 = (n) => Math.round(n * 100) / 100;

function cleanMore(m) {
  const out = {};
  for (const [k] of MORE_FIELDS) if (m && foodNum(m[k], 100)) out[k] = k === 'salt' ? r2(m[k]) : r1(m[k]);
  return Object.keys(out).length ? out : null;
}

// Le texte dans la langue voulue : chaîne simple, ou objet par langue (nouvelle recherche).
function offText(v) {
  if (typeof v === 'string') return v.trim();
  if (v && typeof v === 'object') return String(v.fr || v.main || v.en || Object.values(v).find((x) => typeof x === 'string') || '').trim();
  return '';
}

// Première marque ; la recherche rapide renvoie des étiquettes (« xx:ferrero ») : préfixe retiré, majuscule remise.
function offBrand(p) {
  const brands = Array.isArray(p.brands) ? p.brands.join(',') : p.brands;
  const first = typeof brands === 'string' && brands.trim() ? brands.split(',')[0].trim() : '';
  const tag = first.match(/^[a-z]{2}:(.+)$/);
  return tag ? tag[1].charAt(0).toUpperCase() + tag[1].slice(1) : first || undefined;
}

// Produit présent dans Open Food Facts mais sans valeurs : on garde le nom et la marque pour le créer.
function offPartial(p) {
  if (!p || typeof p !== 'object') return null;
  return { name: (offText(p.product_name_fr) || offText(p.product_name)).slice(0, 80), brand: (offBrand(p) || '').slice(0, 40) };
}

function offToFood(p) {
  if (!p || !p.code) return null;
  const name = offText(p.product_name_fr) || offText(p.product_name);
  const n = p.nutriments || {};
  let kcal = n['energy-kcal_100g'];
  if (typeof kcal !== 'number' && typeof n.energy_100g === 'number') kcal = n.energy_100g / 4.184;
  const ok = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1000;
  const macros = [n.proteins_100g, n.carbohydrates_100g, n.fat_100g];
  // Une seule valeur oubliée sur la fiche (souvent les glucides d'une viande) : comptée à 0.
  if (!name || !ok(kcal) || macros.filter(ok).length < 2) return null;
  const [mp, mc, mf] = macros.map((v) => (ok(v) ? v : 0));
  const brand = offBrand(p);
  const serving = Number(p.serving_quantity);
  const food = {
    id: `off:${p.code}`,
    name: name.slice(0, 80),
    brand,
    kcal: Math.round(kcal),
    p: r1(mp),
    c: r1(mc),
    f: r1(mf),
    portion: serving > 0 && serving < 2000 ? { label: '1 portion', g: serving } : { label: '100 g', g: 100 },
  };
  const more = cleanMore(Object.fromEntries(MORE_FIELDS.map(([k, key]) => [k, n[key]])));
  if (more) food.more = more;
  const micro = typeof offMicros === 'function' ? offMicros(n) : null;
  if (micro) food.micro = micro;
  if (/^[a-e]$/.test(p.nutriscore_grade)) food.nutriscore = p.nutriscore_grade;
  const img = p.image_front_small_url || p.image_small_url;
  if (typeof img === 'string' && OFF_IMAGE.test(img)) food.image = img;
  return food;
}

// Étiquette : [nom, pour 100 g, pour la quantité] — seulement les lignes connues.
function nutritionLabel(food, grams) {
  const k = grams / 100;
  const num = (v) => {
    const x = v >= 100 ? Math.round(v) : v > 0 && v < 1 ? r2(v) : r1(v);
    return String(x).replace('.', ',');
  };
  const g = (v) => [`${num(v)} g`, `${num(v * k)} g`];
  const m = food.more || {};
  const rows = [['Énergie', `${fmtG(food.kcal)} kcal`, `${fmtG(food.kcal * k)} kcal`], ['Matières grasses', ...g(food.f)]];
  if (m.sat != null) rows.push(['dont acides gras saturés', ...g(m.sat)]);
  rows.push(['Glucides', ...g(food.c)]);
  if (m.sugars != null) rows.push(['dont sucres', ...g(m.sugars)]);
  if (m.fiber != null) rows.push(['Fibres', ...g(m.fiber)]);
  rows.push(['Protéines', ...g(food.p)]);
  if (m.salt != null) rows.push(['Sel', ...g(m.salt)]);
  return rows;
}

const OFF_FIELDS = 'code,product_name,product_name_fr,brands,nutriments,serving_quantity,nutriscore_grade,image_front_small_url';
// Recherche « au fil de la frappe » : Search-a-licious (l'ancienne recherche est limitée à 10 par minute).
// Produits les plus scannés d'abord (les marques connues), 50 par page.
const OFF_PAGE = 50;
function offSearchUrl(q, page = 1) {
  return `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=${typeof APP_LANG === 'string' && APP_LANG === 'en' ? 'en,fr' : 'fr,en'}&page_size=${OFF_PAGE}&page=${page}&sort_by=-unique_scans_n&fields=${OFF_FIELDS}`;
}

// Ceux dont le nom ou la marque contient tous les mots tapés passent devant ; doublons (même nom, même marque) retirés.
function rankOff(list, q) {
  const words = normText(q).split(/\s+/).filter(Boolean).map(stem);
  const seen = new Set();
  const full = [];
  const rest = [];
  for (const f of list) {
    const key = `${normText(f.name)}|${normText(f.brand || '')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const have = `${normText(f.name)} ${normText(f.brand || '')}`.split(/\s+/).map(stem);
    (words.every((t) => have.some((w) => w.startsWith(t))) ? full : rest).push(f);
  }
  return [...full, ...rest];
}

// Mes produits (créés à la main ou déjà choisis) qui correspondent à la recherche.
function searchMine(s, q) {
  const mine = Object.values(s.custom).filter((f) => f.id.startsWith('off:'));
  return searchFoods(q, mine.map((f) => ({ ...f, words: f.brand || '' })), 10).map((f) => s.custom[f.id]);
}

// Produit créé à la main pour un code-barres absent d'Open Food Facts (valeurs pour 100 g).
function ownFood(code, form) {
  if (!validBarcode(String(code))) return null;
  const num = (v) => Number(String(v ?? '').replace(',', '.').trim());
  const name = String(form.name || '').trim().slice(0, 80);
  const [kcal, p, c, f] = [form.kcal, form.p, form.c, form.f].map(num);
  if (!name || !Number.isFinite(kcal) || kcal < 0 || kcal > 950) return null;
  if (![p, c, f].every((v) => Number.isFinite(v) && v >= 0 && v <= 100) || p + c + f > 100) return null;
  const brand = String(form.brand || '').trim().slice(0, 40);
  const food = { id: `off:${code}`, name };
  if (brand) food.brand = brand;
  return Object.assign(food, { kcal: Math.round(kcal), p: r1(p), c: r1(c), f: r1(f), portion: { label: '100 g', g: 100 }, mine: true });
}
function offProductUrl(code) {
  return `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`;
}

/* ---------- Affichage ---------- */

const MACRO_ROWS = [['p', 'Protéines', '#5b9dff'], ['c', 'Glucides', '#d4833f'], ['f', 'Lipides', '#b86ce8']];
let nutriDay = null;                 // jour affiché, 'YYYY-MM-DD' (null : aujourd'hui)
const foodSheet = { meal: null, food: null, query: '', off: null, offState: 'idle', timer: null, ctrl: null, offShown: 20, cqShown: 8, offPage: 1, offPages: 1, ownCode: null };
const offCache = new Map();

const fmtG = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}`;
const fmtL = (glasses) => `${String(glasses * 0.25).replace('.', ',')} L`;

function nutriDate() {
  return nutriDay || dateKey(new Date());
}

function dayLabel(key) {
  const today = dateKey(new Date());
  const d = toLocalDate(key);
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (key === today) return 'Aujourd\'hui';
  if (key === dateKey(y)) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

function nutriSummaryCard(goals, totals, input) {
  const card = el('div', 'card nutri-sum');
  card.id = 'nutriSum';
  const top = el('div', 'nutri-top');
  const ring = el('div', 'ring-wrap nutri-ring');
  ring.innerHTML = ringSvg(goals.kcal ? totals.kcal / goals.kcal : 0, { size: 132, width: 13, color: totals.kcal > goals.kcal * 1.05 ? '#d4833f' : 'var(--ring)', cls: 'ring-kcal' });
  const mid = el('div', 'nutri-ring-mid');
  mid.append(el('strong', null, fmtG(totals.kcal)), el('span', null, `/ ${fmtG(goals.kcal)} kcal`));
  ring.append(mid);
  ring.setAttribute('role', 'img');
  ring.setAttribute('aria-label', `${totals.kcal} kilocalories sur ${goals.kcal}`);
  const side = el('div', 'nutri-side');
  const left = goals.kcal - totals.kcal;
  side.append(el('p', 'nutri-left', left >= 0 ? `Reste ${fmtG(left)} kcal` : `${fmtG(-left)} kcal au-dessus`));
  const chips = el('div', 'chips nutri-goals');
  for (const [k, label] of NUTRI_GOALS) {
    const c = el('button', 'chip', label);
    c.type = 'button';
    c.dataset.ngoal = k;
    c.setAttribute('aria-pressed', String(input.goal === k));
    chips.append(c);
  }
  side.append(el('p', 'muted small', 'Calculé pour ton profil et tes entraînements.'));
  chips.classList.add('nutri-goals-row');
  top.append(ring, side);
  card.append(top, chips);
  const macros = el('div', 'nutri-macros');
  for (const [k, label, color] of MACRO_ROWS) {
    const row = el('div', 'nutri-macro');
    row.style.setProperty('--macro', color);
    const head = el('p', 'nutri-macro-head');
    head.append(el('span', null, label), el('span', 'nutri-macro-num', `${fmtG(totals[k])} / ${goals[k]} g`));
    const bar = el('div', 'nutri-bar');
    const fill = el('span');
    fill.style.width = `${Math.min(100, goals[k] ? (totals[k] / goals[k]) * 100 : 0)}%`;
    bar.append(fill);
    row.append(head, bar);
    macros.append(row);
  }
  card.append(macros);
  if (input.estimated) {
    const note = el('button', 'nutri-estimate', 'Objectifs estimés : ajoute ta taille et ton poids dans les réglages pour qu\'ils collent à toi.');
    note.type = 'button';
    note.dataset.goto = 'reglages';
    card.append(note);
  }
  return card;
}

function waterCard(goals, count) {
  const card = el('div', 'card nutri-water');
  card.id = 'nutriWater';
  const head = el('div', 'nutri-water-head');
  head.append(el('h2', null, 'Eau'), el('span', 'muted', `${fmtL(count)} / ${fmtL(goals.water)}`));
  const row = el('div', 'water-row');
  for (let i = 0; i < Math.max(goals.water, count); i++) {
    const g = el('button', `water-glass${i < count ? ' on' : ''}`);
    g.type = 'button';
    g.dataset.water = String(i);
    g.setAttribute('aria-label', `${i + 1} verre${i ? 's' : ''}`);
    g.setAttribute('aria-pressed', String(i < count));
    row.append(g);
  }
  card.append(head, row);
  return card;
}

function mealCard(meal, label, entries) {
  const card = el('div', 'nutri-meal');
  card.dataset.meal = meal;
  const head = el('div', 'nutri-meal-head');
  const t = dayTotals(entries);
  const titles = el('div');
  titles.append(el('h2', null, label), el('p', 'muted small', entries.length ? `${fmtG(t.kcal)} kcal · P ${fmtG(t.p)} g · G ${fmtG(t.c)} g · L ${fmtG(t.f)} g` : 'Rien pour l\'instant'));
  const add = el('button', 'nutri-add', '+');
  add.type = 'button';
  add.setAttribute('aria-label', `Ajouter au ${label.toLowerCase()}`);
  head.append(titles, add);
  card.append(head);
  if (entries.length) {
    const ul = el('ul', 'nutri-items');
    for (const e of entries) {
      const li = el('li');
      const txt = el('div', 'nutri-item-txt');
      txt.append(el('span', 'nutri-item-name', e.name), el('span', 'muted small', `${e.g} g · ${fmtG(e.kcal)} kcal`));
      const del = el('button', 'nutri-del', '×');
      del.type = 'button';
      del.dataset.del = e.id;
      del.setAttribute('aria-label', `Retirer ${e.name}`);
      li.append(txt, del);
      ul.append(li);
    }
    card.append(ul);
  }
  return card;
}

let nutriTab = 'journal';

function nutriTabs() {
  const tabs = el('div', 'profile-tabs nutri-tabs');
  tabs.setAttribute('role', 'tablist');
  for (const [id, label] of [['journal', 'Mon journal'], ['conseils', 'Conseils']]) {
    const t = el('button', 'profile-tab', label);
    t.type = 'button';
    t.dataset.ntab = id;
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-selected', String(nutriTab === id));
    tabs.append(t);
  }
  return tabs;
}

// Pro (premium.js) ; sans ce fichier (tests), tout est ouvert.
const premiumOk = () => typeof isPremium !== 'function' || isPremium();

// Carte « réservé à Pro » à la place d'une fonction.
function premiumTeaser(perk, title, text) {
  const card = el('div', 'card premium-teaser');
  const h = el('h2');
  h.append(icon('cadenas', 'premium-lock'), document.createTextNode(` ${title}`));
  const b = el('button', 'btn btn-primary', 'Passer à Pro');
  b.type = 'button';
  b.dataset.premium = perk;
  card.append(h, el('p', 'muted', text), b);
  return card;
}

function nutriDetailButton() {
  const b = el('button', 'btn nutri-detail-btn');
  b.type = 'button';
  b.id = 'nutriDetail';
  b.append(icon('stats'), document.createTextNode('Vitamines, minéraux et détail'));
  if (!premiumOk()) b.append(icon('cadenas', 'premium-lock'));
  return b;
}

function nutriDetailView(date, entries) {
  const back = el('button', 'btn btn-ghost nutri-back', '‹ Mon journal');
  back.type = 'button';
  back.dataset.ntab = 'journal';
  const head = el('div', 'nutri-detail-head');
  head.append(el('h2', null, 'Détail des nutriments'), el('p', 'muted small', dayLabel(date)));
  const day = dayNutrients(entries);
  const note = el('p', 'muted small nutri-cover');
  note.textContent = !day.count ? 'Ajoute un repas pour voir le détail de ta journée.'
    : day.known === day.count ? `Détail connu pour tous tes aliments (${day.count}).`
      : `Détail connu pour ${day.known} aliment${day.known > 1 ? 's' : ''} sur ${day.count} : les autres n'ont que les calories et les macros. Les aliments de la liste « Tous les aliments » sont les plus complets.`;
  const card = el('div', 'card nutri-detail');
  let group = null;
  for (const r of nutrientRows(day)) {
    if (r.group !== group) { group = r.group; card.append(el('h3', 'nutri-detail-group', group)); }
    const row = el('div', 'nutri-detail-row');
    row.dataset.nutrient = r.key;
    const val = el('span', 'nutri-detail-val', r.value);
    row.append(el('span', 'nutri-detail-label', r.label), val);
    if (r.pct !== null) {
      row.append(el('span', 'nutri-detail-pct', `${r.pct} %`));
      const bar = el('span', 'nutri-detail-bar');
      const fill = el('span');
      fill.style.width = `${Math.min(100, r.pct)}%`;
      bar.append(fill);
      row.append(bar);
    }
    card.append(row);
  }
  const src = el('p', 'muted small', '% : apports de référence pour un adulte (règlement européen). Valeurs : Anses (table Ciqual 2025) et Open Food Facts.');
  return [back, head, note, card, src];
}

function renderNutrition() {
  const nutri = document.getElementById('nutri');
  if (nutriTab === 'conseils') {
    nutri.replaceChildren(nutriTabs(), ...(premiumOk() ? nutriTipsCards()
      : [premiumTeaser('tips', 'Conseils nutrition', 'Quoi manger avant et après l\'entraînement, des idées de repas, et ton plan pour faire le poids avant une compétition.')]));
    return;
  }
  if (nutriTab === 'detail' && !premiumOk()) nutriTab = 'journal';
  if (nutriTab === 'detail') { nutri.replaceChildren(...nutriDetailView(nutriDate(), loadFood().days[nutriDate()] || [])); return; }
  const date = nutriDate();
  const s = loadFood();
  const input = goalInput(settings, loadWeights());
  const goals = nutritionGoals(input);
  const entries = s.days[date] || [];
  const bar = el('div', 'nutri-date');
  const prev = el('button', 'nutri-nav', '‹');
  prev.type = 'button';
  prev.dataset.nday = '-1';
  prev.setAttribute('aria-label', 'Jour d\'avant');
  const next = el('button', 'nutri-nav', '›');
  next.type = 'button';
  next.dataset.nday = '1';
  next.setAttribute('aria-label', 'Jour d\'après');
  next.disabled = date >= dateKey(new Date());
  bar.append(prev, el('p', null, dayLabel(date)), next);
  const meals = MEALS.map(([k, label]) => mealCard(k, label, entries.filter((e) => e.meal === k)));
  const mealsCard = el('div', 'card nutri-meals');
  mealsCard.append(...meals);
  nutri.replaceChildren(nutriTabs(), bar, nutriSummaryCard(goals, dayTotals(entries), input), nutriDetailButton(), mealsCard, waterCard(goals, s.water[date] || 0));
}

/* ----- Ajout d'un aliment ----- */

function knownFood(id, s = loadFood()) {
  return FOODS.find((f) => f.id === id) || s.custom[id] || (CIQUAL && String(id).startsWith('cq:') ? CIQUAL.find((f) => f.id === id) : null) || null;
}

function foodRow(f) {
  const li = el('li');
  const b = el('button', 'food-row');
  b.type = 'button';
  b.dataset.food = f.id;
  const txt = el('span', 'food-row-txt');
  txt.append(el('span', 'food-row-name', f.name), el('span', 'muted small', `${f.brand ? `${f.brand} · ` : ''}${fmtG(f.kcal)} kcal pour 100 g`));
  b.append(txt, el('span', 'food-row-plus', '+'));
  li.append(b);
  return li;
}

function renderFoodResults() {
  const box = document.getElementById('foodResults');
  if (!box) return;
  const q = foodSheet.query.trim();
  const nodes = [];
  if (!q) {
    const s = loadFood();
    const recent = s.recent.map((id) => knownFood(id, s)).filter(Boolean);
    if (recent.length) nodes.push(el('li', 'food-group', 'Récents'), ...recent.map(foodRow));
    else nodes.push(el('li', 'food-empty muted', 'Tape un aliment, un plat ou une marque, ou scanne le code-barres d\'un produit.'));
  } else if (typeof barcodeIn === 'function' && barcodeIn(q)) {
    const st = foodSheet.offState;
    if (st === 'loading') nodes.push(el('li', 'food-off-note muted small', 'Recherche du code-barres…'));
    else if (st === 'error') nodes.push(el('li', 'food-off-note muted small', 'Produits du commerce indisponibles (hors ligne ?).'));
    else if (foodSheet.off && foodSheet.off.length) nodes.push(el('li', 'food-group', 'Produit scanné'), ...foodSheet.off.map(foodRow), el('li', 'food-off-note muted small', 'Source : Open Food Facts'));
    else {
      const part = offPartials.get(barcodeIn(q));
      const known = part && part.name ? `« ${part.name} » est dans Open Food Facts, mais sans valeurs nutritionnelles.` : 'Ce produit n\'est pas encore dans Open Food Facts.';
      const li = el('li', 'food-empty muted', `${known} Crée-le avec les valeurs de l'étiquette (pour 100 g) : il sera reconnu au prochain scan.`);
      const b = el('button', 'btn btn-primary own-create', 'Créer ce produit');
      b.type = 'button';
      b.id = 'ownCreate';
      const bl = el('li');
      bl.append(b);
      nodes.push(li, bl);
    }
  } else {
    const local = searchFoods(q);
    if (local.length) nodes.push(el('li', 'food-group', 'Aliments et plats'), ...local.map(foodRow));
    const table = CIQUAL ? searchFoods(q, CIQUAL, 120) : [];
    if (table.length) {
      nodes.push(el('li', 'food-group', 'Tous les aliments'), ...table.slice(0, foodSheet.cqShown).map(foodRow));
      if (table.length > foodSheet.cqShown) {
        const b = el('button', 'chip', 'Plus d\'aliments');
        b.type = 'button';
        b.id = 'cqMore';
        const li = el('li', 'food-more');
        li.append(b);
        nodes.push(li);
      }
      nodes.push(el('li', 'food-off-note muted small', 'Source : Anses, table Ciqual 2025'));
    }
    const mine = searchMine(loadFood(), q);
    if (mine.length) nodes.push(el('li', 'food-group', 'Mes produits'), ...mine.map(foodRow));
    if (q.length >= 3) {
      const st = foodSheet.offState;
      const mineIds = new Set(mine.map((f) => f.id));
      const off = (foodSheet.off || []).filter((f) => !mineIds.has(f.id));
      if (st === 'loading') nodes.push(el('li', 'food-off-note muted small', 'Recherche dans les produits du commerce…'));
      else if (st === 'error') nodes.push(el('li', 'food-off-note muted small', 'Produits du commerce indisponibles (hors ligne ?) : les aliments de base marchent quand même.'));
      else if (off.length) {
        nodes.push(el('li', 'food-group', 'Produits du commerce'), ...off.slice(0, foodSheet.offShown).map(foodRow));
        if (st === 'more') nodes.push(el('li', 'food-off-note muted small', 'Chargement…'));
        else if (off.length > foodSheet.offShown || foodSheet.offPage < foodSheet.offPages) {
          const b = el('button', 'chip off-more', 'Plus de produits');
          b.type = 'button';
          b.id = 'offMore';
          const li = el('li', 'food-more');
          li.append(b);
          nodes.push(li);
        }
        nodes.push(el('li', 'food-off-note muted small', 'Source : Open Food Facts. Pas trouvé ? Scanne le code-barres.'));
      }
    }
    if (!nodes.length) nodes.push(el('li', 'food-empty muted', 'Aucun aliment trouvé. Essaie un mot plus simple.'));
  }
  box.replaceChildren(...nodes);
}

/* ----- Créer un produit absent d'Open Food Facts ----- */

const OWN_FIELDS = [['name', 'Nom du produit', 'text'], ['brand', 'Marque (facultatif)', 'text'], ['kcal', 'Énergie (kcal)', 'decimal'], ['p', 'Protéines (g)', 'decimal'], ['c', 'Glucides (g)', 'decimal'], ['f', 'Matières grasses (g)', 'decimal']];

function ownFoodForm(code) {
  if (!code) return;
  foodSheet.ownCode = code;
  const sheet = document.getElementById('foodSheet');
  const head = el('div', 'food-head');
  const back = el('button', 'food-close', '‹');
  back.type = 'button';
  back.id = 'ownBack';
  back.setAttribute('aria-label', 'Retour');
  const title = el('h2', null, 'Créer ce produit');
  title.id = 'foodSheetTitle';
  head.append(back, title);
  const form = el('div', 'own-form');
  form.append(el('p', 'muted small', `Code-barres ${code}. Recopie l'étiquette : valeurs pour 100 g.`));
  for (const [k, label, mode] of OWN_FIELDS) {
    const lab = el('label', 'own-field');
    const input = el('input', 'input');
    input.id = `own_${k}`;
    input.type = 'text';
    input.inputMode = mode;
    input.autocomplete = 'off';
    if (k === 'name') input.maxLength = 80;
    if (k === 'brand') input.maxLength = 40;
    lab.append(el('span', null, label), input);
    form.append(lab);
  }
  const err = el('p', 'own-err small');
  err.id = 'ownErr';
  err.setAttribute('role', 'alert');
  const save = el('button', 'btn btn-primary btn-big', 'Enregistrer le produit');
  save.type = 'button';
  save.id = 'ownSave';
  form.append(err, save);
  sheet.replaceChildren(head, form);
  const part = offPartials.get(code);
  if (part) {
    document.getElementById('own_name').value = part.name;
    document.getElementById('own_brand').value = part.brand;
  }
  document.getElementById(part && part.name ? 'own_kcal' : 'own_name').focus();
}

function saveOwnFood() {
  const code = foodSheet.ownCode;
  const form = Object.fromEntries(OWN_FIELDS.map(([k]) => [k, document.getElementById(`own_${k}`).value]));
  const food = ownFood(code, form);
  if (!food) {
    document.getElementById('ownErr').textContent = !form.name.trim() ? 'Donne un nom au produit.' : 'Vérifie les valeurs : pour 100 g, au plus 950 kcal et 100 g de protéines, glucides et matières grasses en tout.';
    return;
  }
  const s = loadFood();
  if (!saveFood({ ...s, custom: { ...s.custom, [food.id]: food } })) { toast('Impossible d\'enregistrer'); return; }
  offCache.set('code:' + code, [food]);
  openFoodSheet(foodSheet.meal);
  document.getElementById('foodSearch').value = code;
  foodSheet.query = code;
  showFoodQty(food);
  toast('Produit enregistré : il sera reconnu au prochain scan');
}

const offPartials = new Map(); // code-barres -> { name, brand } des produits sans valeurs
const OFF_SHOW = 20;
const CQ_SHOW = 8;

// Recherche par pages de 50 ; les résultats déjà reçus sont gardés (offCache) et affichés 20 par 20.
async function searchOff(q, page = 1) {
  const cached = offCache.get(q);
  if (cached && cached.page >= page) {
    Object.assign(foodSheet, { off: cached.list, offState: 'done', offPages: cached.pages, offPage: cached.page });
    renderFoodResults();
    return;
  }
  if (foodSheet.ctrl) foodSheet.ctrl.abort();
  const ctrl = new AbortController();
  foodSheet.ctrl = ctrl;
  foodSheet.offState = page === 1 ? 'loading' : 'more';
  renderFoodResults();
  try {
    const res = await fetch(offSearchUrl(q, page), { signal: ctrl.signal });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    const got = (data.hits || data.products || []).map(offToFood).filter(Boolean);
    const list = rankOff([...(page > 1 && cached ? cached.list : []), ...got], q);
    const pages = Number(data.page_count) || page;
    offCache.set(q, { list, page, pages });
    if (foodSheet.query.trim() !== q) return;
    Object.assign(foodSheet, { off: list, offState: 'done', offPages: pages, offPage: page });
  } catch (e) {
    if (e.name === 'AbortError') return;
    if (foodSheet.query.trim() !== q) return;
    foodSheet.offState = page === 1 ? 'error' : 'done';
  }
  renderFoodResults();
}

function moreOff() {
  const q = foodSheet.query.trim();
  foodSheet.offShown += OFF_SHOW;
  if (foodSheet.offShown > (foodSheet.off || []).length && foodSheet.offPage < foodSheet.offPages) searchOff(q, foodSheet.offPage + 1);
  else renderFoodResults();
}

function onFoodSearch(value) {
  foodSheet.query = value;
  foodSheet.off = null;
  foodSheet.offState = 'idle';
  foodSheet.offShown = OFF_SHOW;
  foodSheet.cqShown = CQ_SHOW;
  clearTimeout(foodSheet.timer);
  const q = value.trim();
  const code = typeof barcodeIn === 'function' ? barcodeIn(q) : null;
  if (code) {
    foodSheet.offState = 'loading';
    foodSheet.timer = setTimeout(() => lookupBarcode(code), 300);
  } else if (q.length >= 3) {
    foodSheet.offState = 'loading';
    foodSheet.timer = setTimeout(() => searchOff(q), 350);
  }
  renderFoodResults();
}

function openFoodSheet(meal) {
  foodSheet.meal = meal;
  foodSheet.food = null;
  foodSheet.query = '';
  foodSheet.off = null;
  foodSheet.offState = 'idle';
  // Table Ciqual chargée une fois (gardée hors ligne par le service worker), puis la liste se met à jour.
  const cq = loadCiqual();
  if (cq) cq.then(() => { if (CIQUAL && document.getElementById('foodResults') && foodSheet.query.trim() && !barcodeIn(foodSheet.query)) renderFoodResults(); });
  const label = MEALS.find(([k]) => k === meal)[1].toLowerCase();
  const sheet = document.getElementById('foodSheet');
  const head = el('div', 'food-head');
  const title = el('h2', null, `Ajouter au ${label}`);
  title.id = 'foodSheetTitle';
  const close = el('button', 'food-close', '×');
  close.type = 'button';
  close.id = 'foodClose';
  close.setAttribute('aria-label', 'Fermer');
  head.append(title, close);
  const input = el('input', 'input food-search');
  input.id = 'foodSearch';
  input.type = 'search';
  input.placeholder = 'Aliment ou code-barres';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'Chercher un aliment');
  const scan = el('button', 'btn food-scan-btn');
  scan.type = 'button';
  scan.id = 'foodScan';
  scan.append(icon('scan'), el('span', 'food-scan-txt', 'Scanner'));
  if (!premiumOk()) scan.append(icon('cadenas', 'premium-lock'));
  scan.setAttribute('aria-label', 'Scanner un code-barres');
  const bar = el('div', 'food-search-row');
  bar.append(input, scan);
  const results = el('ul', 'food-results');
  results.id = 'foodResults';
  sheet.replaceChildren(head, bar, results);
  sheet.hidden = false;
  document.body.classList.add('sheet-open');
  renderFoodResults();
  input.focus();
}

function closeFoodSheet() {
  if (typeof stopScan === 'function') stopScan();
  clearTimeout(foodSheet.timer);
  if (foodSheet.ctrl) foodSheet.ctrl.abort();
  document.getElementById('foodSheet').hidden = true;
  document.body.classList.remove('sheet-open');
}

function foodPreviewText(food, grams) {
  const m = macrosFor(food, grams);
  return `${fmtG(m.kcal)} kcal · P ${fmtG(m.p)} g · G ${fmtG(m.c)} g · L ${fmtG(m.f)} g`;
}

function showFoodQty(food) {
  foodSheet.food = food;
  const sheet = document.getElementById('foodSheet');
  const head = el('div', 'food-head');
  const back = el('button', 'food-close', '‹');
  back.type = 'button';
  back.id = 'foodBack';
  back.setAttribute('aria-label', 'Retour à la recherche');
  const title = el('h2', null, food.name);
  title.id = 'foodSheetTitle';
  head.append(back, title);
  const box = el('div', 'food-qty');
  box.id = 'foodQty';
  if (food.brand || food.image || food.nutriscore) {
    const prod = el('div', 'food-prod');
    if (food.image) {
      const img = el('img', 'food-img');
      img.src = food.image;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => img.remove());
      prod.append(img);
    }
    const txt = el('div', 'food-prod-txt');
    if (food.brand) txt.append(el('p', 'muted small', food.brand));
    if (food.nutriscore) {
      const ns = el('span', 'nutriscore', `Nutri-Score ${food.nutriscore.toUpperCase()}`);
      ns.dataset.grade = food.nutriscore;
      txt.append(ns);
    }
    prod.append(txt);
    box.append(prod);
  }
  box.append(el('p', 'food-q', 'Quelle quantité ?'));
  const chips = el('div', 'chips food-portions');
  const same = food.portion.label === `${food.portion.g} g`;
  const portions = [[same ? food.portion.label : `${food.portion.label} (${food.portion.g} g)`, food.portion.g]];
  if (food.portion.g !== 100) portions.push(['100 g', 100]);
  if (food.portion.g * 2 <= 2000) portions.push([`× 2 (${food.portion.g * 2} g)`, food.portion.g * 2]);
  for (const [label, g] of portions) {
    const c = el('button', 'chip', label);
    c.type = 'button';
    c.dataset.grams = String(g);
    chips.append(c);
  }
  const row = el('label', 'food-grams');
  const input = el('input', 'input');
  input.id = 'foodGrams';
  input.type = 'number';
  input.inputMode = 'numeric';
  input.min = '1';
  input.max = '2000';
  input.value = String(food.portion.g);
  row.append(input, el('span', null, 'grammes'));
  const preview = el('p', 'food-preview');
  preview.id = 'foodPreview';
  preview.textContent = foodPreviewText(food, food.portion.g);
  const add = el('button', 'btn btn-primary btn-big', 'Ajouter');
  add.type = 'button';
  add.id = 'foodAdd';
  const label = el('table', 'food-label');
  label.id = 'foodLabel';
  box.append(chips, row, preview, add, label);
  if (/^off:/.test(food.id)) box.append(el('p', 'food-off-note muted small', 'Source : Open Food Facts'));
  sheet.replaceChildren(head, box);
  renderFoodLabel(food.portion.g);
}

// Étiquette nutritionnelle (pour 100 g et pour la quantité choisie).
function renderFoodLabel(grams) {
  const t = document.getElementById('foodLabel');
  if (!t || !foodSheet.food) return;
  const g = grams || 0;
  const head = el('tr');
  head.append(el('th', null, 'Valeurs'), el('th', null, '100 g'), el('th', null, `${fmtG(g)} g`));
  const rows = nutritionLabel(foodSheet.food, g).map(([name, a, b]) => {
    const tr = el('tr', /^dont/.test(name) ? 'sub' : null);
    tr.append(el('td', null, name), el('td', null, a), el('td', null, b));
    return tr;
  });
  const thead = el('thead');
  thead.append(head);
  const tbody = el('tbody');
  tbody.append(...rows);
  t.replaceChildren(thead, tbody);
}

function updateFoodQty() {
  document.getElementById('foodPreview').textContent = foodPreviewText(foodSheet.food, gramsValue());
  renderFoodLabel(gramsValue());
}

function gramsValue() {
  const v = Number(document.getElementById('foodGrams').value);
  return Number.isFinite(v) && v > 0 && v <= 2000 ? v : 0;
}

function addSelectedFood() {
  const g = gramsValue();
  if (!g) { toast('Indique une quantité entre 1 et 2 000 g'); return; }
  const s = addFoodEntry(loadFood(), nutriDate(), foodSheet.meal, foodSheet.food, g);
  if (!saveFood(s)) { toast('Impossible d\'enregistrer'); return; }
  closeFoodSheet();
  renderNutrition();
  toast(`${foodSheet.food.name} ajouté`);
}

if (typeof document !== 'undefined' && document.getElementById('nutri')) {
  document.getElementById('nutri').addEventListener('click', (e) => {
    const t = e.target;
    const tab = t.closest('[data-ntab]');
    if (tab) { nutriTab = tab.dataset.ntab; renderNutrition(); return; }
    if (t.closest('#nutriDetail')) {
      if (typeof premiumGate !== 'function' || premiumGate('nutrients')) { nutriTab = 'detail'; renderNutrition(); window.scrollTo(0, 0); }
      return;
    }
    if (typeof nutriTipsClick === 'function' && nutriTipsClick(t)) return;
    const day = t.closest('[data-nday]');
    if (day) {
      const d = toLocalDate(nutriDate());
      d.setDate(d.getDate() + Number(day.dataset.nday));
      const key = dateKey(d);
      nutriDay = key >= dateKey(new Date()) ? null : key;
      renderNutrition();
      return;
    }
    const goal = t.closest('[data-ngoal]');
    if (goal) { settings.nutriGoal = goal.dataset.ngoal; saveSettings(); renderNutrition(); return; }
    const add = t.closest('.nutri-add');
    if (add) { openFoodSheet(add.closest('.nutri-meal').dataset.meal); return; }
    const del = t.closest('[data-del]');
    if (del) { saveFood(removeFoodEntry(loadFood(), nutriDate(), del.dataset.del)); renderNutrition(); return; }
    const w = t.closest('[data-water]');
    if (w) {
      const s = loadFood();
      const date = nutriDate();
      const i = Number(w.dataset.water);
      const now = s.water[date] || 0;
      const n = now === i + 1 ? i : i + 1;
      if (n) s.water[date] = n; else delete s.water[date];
      saveFood(s);
      if (n > now) playSfx('coin');
      renderNutrition();
    }
  });
  const sheet = document.getElementById('foodSheet');
  sheet.addEventListener('input', (e) => {
    if (e.target.id === 'foodSearch') onFoodSearch(e.target.value);
    if (e.target.id === 'foodGrams' && foodSheet.food) updateFoodQty();
    if (e.target.id.startsWith('own_')) document.getElementById('ownErr').textContent = '';
  });
  sheet.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('#foodClose') || t === sheet) { closeFoodSheet(); return; }
    if (t.closest('#foodBack')) { const q = foodSheet.query; openFoodSheet(foodSheet.meal); document.getElementById('foodSearch').value = q; onFoodSearch(q); return; }
    const row = t.closest('[data-food]');
    if (row) {
      const id = row.dataset.food;
      const food = knownFood(id) || (foodSheet.off || []).find((f) => f.id === id);
      if (food) showFoodQty(food);
      return;
    }
    const chip = t.closest('[data-grams]');
    if (chip) {
      document.getElementById('foodGrams').value = chip.dataset.grams;
      updateFoodQty();
      return;
    }
    if (t.closest('#foodAdd')) addSelectedFood();
    if (t.closest('#foodScan') && (typeof premiumGate !== 'function' || premiumGate('scan'))) startScan();
    if (t.closest('#scanStop')) stopScan();
    if (t.closest('#scanTorch')) toggleTorch();
    if (t.closest('#offMore')) moreOff();
    if (t.closest('#cqMore')) { foodSheet.cqShown += 30; renderFoodResults(); }
    if (t.closest('#ownCreate')) ownFoodForm(barcodeIn(foodSheet.query));
    if (t.closest('#ownSave')) saveOwnFood();
    if (t.closest('#ownBack')) backToSearch(foodSheet.ownCode || '');
    if (t.closest('#scanType')) { stopScan(); document.getElementById('foodSearch').focus(); }
  });
  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeFoodSheet();
    if (e.key === 'Enter' && e.target.id === 'foodGrams') addSelectedFood();
  });
}
