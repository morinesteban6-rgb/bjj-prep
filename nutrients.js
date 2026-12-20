'use strict';

/*
  Détail des nutriments (Premium) : graisses, vitamines, minéraux… pour chaque repas et pour la journée.
  Valeurs pour 100 g : table Ciqual (food.micro) et Open Food Facts quand la fiche les donne.
  % : valeurs nutritionnelles de référence de l'adulte (règlement UE 1169/2011, annexe XIII ;
  fibres : 25 g, référence de l'EFSA).
  cq: true = colonne du fichier data/ciqual.json (même ordre que tools/ciqual_build.py).
  off = [champ Open Food Facts, facteur] : Open Food Facts donne tout en grammes.
*/
const NUTRIENTS = [
  { key: 'sugars', label: 'Sucres', unit: 'g', group: 'Glucides', vnr: 90 },
  { key: 'fiber', label: 'Fibres', unit: 'g', group: 'Glucides', vnr: 25 },
  { key: 'sat', label: 'Graisses saturées', unit: 'g', group: 'Graisses', vnr: 20 },
  { key: 'mono', label: 'Graisses mono-insaturées', unit: 'g', group: 'Graisses', cq: true, off: ['monounsaturated-fat_100g', 1] },
  { key: 'poly', label: 'Graisses polyinsaturées', unit: 'g', group: 'Graisses', cq: true, off: ['polyunsaturated-fat_100g', 1] },
  { key: 'chol', label: 'Cholestérol', unit: 'mg', group: 'Autre', cq: true, off: ['cholesterol_100g', 1000], max: 3000 },
  { key: 'sodium', label: 'Sodium', unit: 'mg', group: 'Autre', cq: true, off: ['sodium_100g', 1000], max: 40000 },
  { key: 'salt', label: 'Sel', unit: 'g', group: 'Autre', vnr: 6 },
  { key: 'water', label: 'Eau', unit: 'g', group: 'Autre', cq: true },
  { key: 'alcohol', label: 'Alcool', unit: 'g', group: 'Autre', cq: true },
  { key: 'vitA', label: 'Vitamine A', unit: 'µg', group: 'Vitamines', vnr: 800, cq: true, off: ['vitamin-a_100g', 1e6] },
  { key: 'b1', label: 'Vitamine B1 (thiamine)', unit: 'mg', group: 'Vitamines', vnr: 1.1, cq: true, off: ['vitamin-b1_100g', 1000] },
  { key: 'b2', label: 'Vitamine B2 (riboflavine)', unit: 'mg', group: 'Vitamines', vnr: 1.4, cq: true, off: ['vitamin-b2_100g', 1000] },
  { key: 'b3', label: 'Vitamine B3 (niacine)', unit: 'mg', group: 'Vitamines', vnr: 16, cq: true, off: ['vitamin-pp_100g', 1000] },
  { key: 'b5', label: 'Vitamine B5', unit: 'mg', group: 'Vitamines', vnr: 6, cq: true, off: ['pantothenic-acid_100g', 1000] },
  { key: 'b6', label: 'Vitamine B6', unit: 'mg', group: 'Vitamines', vnr: 1.4, cq: true, off: ['vitamin-b6_100g', 1000] },
  { key: 'b9', label: 'Vitamine B9 (folates)', unit: 'µg', group: 'Vitamines', vnr: 200, cq: true, off: ['vitamin-b9_100g', 1e6] },
  { key: 'b12', label: 'Vitamine B12', unit: 'µg', group: 'Vitamines', vnr: 2.5, cq: true, off: ['vitamin-b12_100g', 1e6] },
  { key: 'vitC', label: 'Vitamine C', unit: 'mg', group: 'Vitamines', vnr: 80, cq: true, off: ['vitamin-c_100g', 1000] },
  { key: 'vitD', label: 'Vitamine D', unit: 'µg', group: 'Vitamines', vnr: 5, cq: true, off: ['vitamin-d_100g', 1e6] },
  { key: 'vitE', label: 'Vitamine E', unit: 'mg', group: 'Vitamines', vnr: 12, cq: true, off: ['vitamin-e_100g', 1000] },
  { key: 'vitK', label: 'Vitamine K', unit: 'µg', group: 'Vitamines', vnr: 75, cq: true, off: ['vitamin-k_100g', 1e6] },
  { key: 'calcium', label: 'Calcium', unit: 'mg', group: 'Minéraux', vnr: 800, cq: true, off: ['calcium_100g', 1000] },
  { key: 'iron', label: 'Fer', unit: 'mg', group: 'Minéraux', vnr: 14, cq: true, off: ['iron_100g', 1000] },
  { key: 'magnesium', label: 'Magnésium', unit: 'mg', group: 'Minéraux', vnr: 375, cq: true, off: ['magnesium_100g', 1000] },
  { key: 'phosphorus', label: 'Phosphore', unit: 'mg', group: 'Minéraux', vnr: 700, cq: true, off: ['phosphorus_100g', 1000] },
  { key: 'potassium', label: 'Potassium', unit: 'mg', group: 'Minéraux', vnr: 2000, cq: true, off: ['potassium_100g', 1000] },
  { key: 'zinc', label: 'Zinc', unit: 'mg', group: 'Minéraux', vnr: 10, cq: true, off: ['zinc_100g', 1000] },
  { key: 'selenium', label: 'Sélénium', unit: 'µg', group: 'Minéraux', vnr: 55, cq: true, off: ['selenium_100g', 1e6] },
  { key: 'iodine', label: 'Iode', unit: 'µg', group: 'Minéraux', vnr: 150, cq: true, off: ['iodine_100g', 1e6] },
];
const NUTRIENT_KEYS = new Set(NUTRIENTS.map((n) => n.key));
const MICRO_KEYS = NUTRIENTS.filter((n) => n.cq).map((n) => n.key);
const BASE_MORE = new Set(['sugars', 'fiber', 'sat', 'salt']);

function microRound(v) {
  if (v >= 100) return Math.round(v);
  if (v < 0.1) return Math.round(v * 1000) / 1000;
  if (v < 1) return Math.round(v * 100) / 100;
  return Math.round(v * 10) / 10;
}

// Plus haut possible pour 100 g : 100 g pour les grammes, sinon une borne large (au-delà : erreur de saisie).
function microMax(n) {
  if (n.max) return n.max;
  if (n.unit === 'g') return 100;
  return n.vnr ? n.vnr * 30 : 100000;
}

function cleanMicro(m) {
  if (!m || typeof m !== 'object') return null;
  const out = {};
  for (const n of NUTRIENTS) {
    if (BASE_MORE.has(n.key)) continue;
    const v = m[n.key];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= microMax(n)) out[n.key] = microRound(v);
  }
  return Object.keys(out).length ? out : null;
}

// Colonnes 10 et suivantes d'une ligne Ciqual.
function ciqualMicro(row) {
  const m = {};
  MICRO_KEYS.forEach((k, i) => { const v = row[10 + i]; if (v !== null && v !== undefined) m[k] = v; });
  return cleanMicro(m);
}

function offMicros(nutriments) {
  const m = {};
  for (const n of NUTRIENTS) {
    if (!n.off) continue;
    const v = nutriments[n.off[0]];
    if (typeof v === 'number' && Number.isFinite(v)) m[n.key] = v * n.off[1];
  }
  return cleanMicro(m);
}

// Nutriments d'une portion : sucres, fibres, saturés, sel (food.more) + le détail (food.micro).
function microsFor(food, grams) {
  const all = { ...(food.more || {}), ...(food.micro || {}) };
  const keys = Object.keys(all).filter((k) => NUTRIENT_KEYS.has(k));
  if (!keys.length) return undefined;
  const k = grams / 100;
  return Object.fromEntries(keys.map((key) => [key, microRound(all[key] * k)]));
}

function cleanEntryMicros(mi) {
  if (!mi || typeof mi !== 'object') return undefined;
  const out = {};
  for (const key of NUTRIENT_KEYS) {
    const v = mi[key];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e6) out[key] = microRound(v);
  }
  return Object.keys(out).length ? out : undefined;
}

// Totaux du jour ; known = repas qui ont le détail (vitamines, minéraux…).
function dayNutrients(entries) {
  const totals = {};
  let known = 0;
  for (const e of entries) {
    if (!e.mi) continue;
    if (Object.keys(e.mi).some((k) => !BASE_MORE.has(k))) known += 1;
    for (const [k, v] of Object.entries(e.mi)) totals[k] = (totals[k] || 0) + v;
  }
  return { totals, known, count: entries.length };
}

function fmtNutrient(v, unit) {
  return `${String(microRound(v)).replace('.', ',')} ${unit}`;
}

function nutrientRows(day) {
  return NUTRIENTS.map((n) => {
    const v = day.totals[n.key];
    const has = typeof v === 'number';
    return { key: n.key, group: n.group, label: n.label, value: has ? fmtNutrient(v, n.unit) : '-', pct: has && n.vnr ? Math.round((v / n.vnr) * 100) : null };
  });
}
