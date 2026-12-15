'use strict';

/*
  Niveaux de force (0 à 10) pour 5 qualités du lutteur.

  Attention : les barèmes ci-dessous sont des APPROXIMATIONS raisonnables, faites maison :
  [valeur au niveau 1, valeur au niveau 10], pour les hommes (h) et les femmes (f).
  - ratio   : 1RM estimé / poids de corps. Pour les haltères, la charge notée est celle d'UNE haltère.
  - reps    : meilleure série en répétitions.
  - seconds : meilleure série en secondes.
  On peut les ajuster sans rien casser : tout est recalculé à partir de l'historique.
*/

const QUALITIES = [['tirage', 'Tirage'], ['poussee', 'Poussée'], ['jambes', 'Jambes'], ['gainage', 'Gainage'], ['grip', 'Grip']];

const STANDARDS = {
  // Tirage
  tractions: { quality: 'tirage', measure: 'reps', h: [1, 15], f: [1, 8] },
  rowing_inverse: { quality: 'tirage', measure: 'reps', h: [3, 25], f: [2, 18] },
  rowing_haltere: { quality: 'tirage', measure: 'ratio', h: [0.2, 0.8], f: [0.12, 0.5] },
  rowing_barre: { quality: 'tirage', measure: 'ratio', h: [0.4, 1.3], f: [0.25, 0.85] },
  // Poussée
  pompes: { quality: 'poussee', measure: 'reps', h: [5, 50], f: [2, 30] },
  developpe_halteres: { quality: 'poussee', measure: 'ratio', h: [0.15, 0.6], f: [0.08, 0.35] },
  developpe_militaire: { quality: 'poussee', measure: 'ratio', h: [0.1, 0.45], f: [0.06, 0.28] },
  developpe_couche: { quality: 'poussee', measure: 'ratio', h: [0.5, 1.5], f: [0.3, 0.9] },
  // Jambes
  squat_pdc: { quality: 'jambes', measure: 'reps', h: [10, 60], f: [10, 60] },
  squat_goblet: { quality: 'jambes', measure: 'ratio', h: [0.2, 0.8], f: [0.15, 0.6] },
  squat_barre: { quality: 'jambes', measure: 'ratio', h: [0.6, 2.2], f: [0.4, 1.5] },
  souleve_terre: { quality: 'jambes', measure: 'ratio', h: [0.8, 2.6], f: [0.5, 1.9] },
  // Gainage
  planche: { quality: 'gainage', measure: 'seconds', h: [30, 300], f: [30, 300] },
  hollow: { quality: 'gainage', measure: 'seconds', h: [15, 120], f: [15, 120] },
  releves_jambes: { quality: 'gainage', measure: 'reps', h: [3, 20], f: [2, 15] },
  // Grip
  suspension: { quality: 'grip', measure: 'seconds', h: [20, 120], f: [15, 90] },
  suspension_serviette: { quality: 'grip', measure: 'seconds', h: [10, 90], f: [5, 60] },
  tractions_serviette: { quality: 'grip', measure: 'reps', h: [1, 10], f: [1, 5] },
};

const LB_PER_KG = 2.20462;

// 1RM estimé, formule d'Epley.
function e1rm(weight, reps) {
  return reps <= 1 ? weight : weight * (1 + reps / 30);
}

function levelFor(value, [lo, hi]) {
  if (!(value > 0)) return 0;
  const lv = 1 + Math.floor((9 * (value - lo)) / (hi - lo));
  return Math.min(10, Math.max(1, lv));
}

function convert(weight, from, to) {
  if (from === to || !from) return weight;
  return from === 'kg' ? weight * LB_PER_KG : weight / LB_PER_KG;
}

// Meilleure valeur d'une série selon la mesure (null si non mesurable).
function measureSet(l, std, entryUnit, settings) {
  if (std.measure === 'reps') return l.reps > 0 ? l.reps : null;
  if (std.measure === 'seconds') return l.seconds > 0 ? l.seconds : null;
  if (!settings.bodyweight || !(l.weight > 0) || !(l.reps > 0)) return null;
  return e1rm(convert(l.weight, entryUnit, settings.unit), l.reps) / settings.bodyweight;
}

function strengthLevels(history, settings) {
  const out = {};
  for (const [q] of QUALITIES) out[q] = { level: 0, exId: null, value: null };
  const scale = settings.standard === 'f' ? 'f' : 'h';
  for (const entry of history) {
    for (const ex of entry.exercises || []) {
      const std = STANDARDS[ex.id];
      if (!std) continue;
      for (const l of ex.log || []) {
        const v = measureSet(l, std, entry.unit, settings);
        if (v == null) continue;
        const level = levelFor(v, std[scale]);
        const cur = out[std.quality];
        if (level > cur.level) out[std.quality] = { level, exId: ex.id, value: v };
      }
    }
  }
  return out;
}
