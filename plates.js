'use strict';

/*
  Calcul des disques à mettre de chaque côté de la barre (barre olympique :
  20 kg ou 45 lb), du plus lourd au plus léger.
*/

const PLATES = {
  kg: { bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
  lb: { bar: 45, plates: [45, 35, 25, 10, 5, 2.5] },
};

// { bar, plates: [par côté], exact } ou null si la charge est sous la barre.
function platesFor(total, unit) {
  const set = PLATES[unit] || PLATES.kg;
  if (!(total >= set.bar)) return null;
  let side = Math.round(((total - set.bar) / 2) * 100) / 100;
  const plates = [];
  for (const p of set.plates) {
    while (side >= p - 1e-9) {
      plates.push(p);
      side = Math.round((side - p) * 100) / 100;
    }
  }
  return { bar: set.bar, plates, exact: side === 0 };
}

const plateNum = (n) => String(n).replace('.', ',');

function platesText(total, unit) {
  const r = platesFor(total, unit);
  if (!r) return '';
  const approx = r.exact ? '' : '≈ ';
  if (!r.plates.length) return `${approx}Barre seule (${r.bar} ${unit})`;
  return `Par côté : ${approx}${r.plates.map(plateNum).join(' + ')} (barre de ${r.bar} ${unit})`;
}

// Exercice fait seulement à la barre (pas d'alternative haltères ou kettlebell).
function isBarbell(id) {
  const ex = EXERCISES.find((x) => x.id === id);
  return !!(ex && ex.loaded && ex.equip && ex.equip[0] && ex.equip[0].length === 1 && ex.equip[0][0] === 'barre');
}

// Séries d'échauffement avant la 1re série lourde : barre seule, puis ~50 %, 70 %, 85 %.
// Arrondi au plus petit écart faisable (2,5 kg ou 5 lb) ; pas de doublon, rien de trop proche de la charge.
const WARMUP_STEPS = [[0, 10], [0.5, 5], [0.7, 3], [0.85, 1]];

function warmupSets(total, unit) {
  const set = PLATES[unit] || PLATES.kg;
  const inc = set.plates[set.plates.length - 1] * 2;
  if (!(total >= set.bar * 2)) return [];
  const out = [];
  for (const [pct, reps] of WARMUP_STEPS) {
    const weight = pct ? Math.round((total * pct) / inc) * inc : set.bar;
    const w = Math.max(set.bar, weight);
    if (out.length && w <= out[out.length - 1].weight) continue;
    if (w >= total - 2 * inc) continue;
    out.push({ reps, weight: w });
  }
  return out;
}
