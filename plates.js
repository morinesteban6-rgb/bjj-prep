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
