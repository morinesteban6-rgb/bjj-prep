'use strict';

/*
  Générateur de séance.
  Entrées : réglages, date du jour, numéro de tirage (pour « Autre séance »).
  Sortie : la séance du jour, toujours la même pour les mêmes entrées.
*/

const DAY_KEYS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
const DAY_NAMES = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

// Les 3 types de séance, et ce qu'on y met (dans l'ordre).
const SESSION_TYPES = {
  complete: {
    label: 'Séance complète',
    blocks: [
      ['Échauffement', ['mobilite', 'mobilite']],
      ['Force', ['jambes', 'poussee', 'tirage']],
      ['Puissance et grip', ['puissance', 'grip']],
      ['Gainage et finisher', ['gainage', 'cardio']],
    ],
  },
  moderee: {
    label: 'Séance modérée',
    blocks: [
      ['Échauffement', ['mobilite', 'mobilite']],
      ['Force', ['jambes', 'poussee', 'tirage']],
      ['Gainage', ['gainage']],
      ['Retour au calme', ['mobilite']],
    ],
  },
  legere: {
    label: 'Séance légère',
    blocks: [
      ['Mobilité', ['mobilite', 'mobilite', 'mobilite']],
      ['Gainage et mouvements BJJ', ['gainage', 'cardio']],
    ],
  },
};

// Séries / répétitions / durées selon le niveau.
const DOSAGE = {
  sets: { debutant: 3, intermediaire: 4, avance: 4 },
  repsLoaded: { debutant: 10, intermediaire: 8, avance: 6 },     // avec charge : plus lourd, moins de reps
  repsBody: { debutant: 10, intermediaire: 12, avance: 15 },     // poids du corps
  repsPower: { debutant: 5, intermediaire: 6, avance: 6 },       // explosif : peu de reps, qualité max
  seconds: { debutant: 30, intermediaire: 40, avance: 45 },
};

// Générateur de nombres pseudo-aléatoires à partir d'un texte (même texte = même suite).
function seededRandom(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

function dateKey(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

// Choisit le type de séance selon les jours de BJJ.
function sessionTypeFor(settings, date) {
  const today = DAY_KEYS[date.getDay()];
  const tomorrow = DAY_KEYS[(date.getDay() + 1) % 7];
  const bjj = settings.bjjDays;
  if (bjj.includes(today)) {
    return {
      type: 'legere',
      reason: 'BJJ aujourd\'hui : juste de quoi bouger, avant ou après l\'entraînement. Le repos est aussi une bonne option.',
    };
  }
  if (bjj.includes(tomorrow)) {
    return {
      type: 'moderee',
      reason: 'BJJ demain : séance modérée, sans grip ni puissance, pour arriver frais au tatami.',
    };
  }
  return {
    type: 'complete',
    reason: bjj.length
      ? 'Pas de BJJ aujourd\'hui ni demain : c\'est le bon jour pour une vraie séance.'
      : 'Aucun jour de BJJ choisi : séance complète.',
  };
}

function dosageFor(ex, cat, type, level) {
  let sets = DOSAGE.sets[level];
  if (type === 'moderee') sets = Math.max(2, sets - 1);
  if (type === 'legere') sets = 2;

  const perSide = !!ex.perSide;
  if (cat === 'mobilite') {
    return ex.mode === 'time'
      ? { sets: 1, seconds: 60, rest: 0, perSide }
      : { sets: 1, reps: ex.reps || 8, rest: 0, perSide };
  }
  if (ex.mode === 'time') {
    return { sets, seconds: DOSAGE.seconds[level], rest: 60, perSide };
  }
  const rest = cat === 'puissance' || ex.loaded || ex.reps ? 90 : 60;
  let reps;
  if (ex.reps) reps = ex.reps;
  else if (cat === 'puissance') reps = DOSAGE.repsPower[level];
  else if (ex.loaded) reps = DOSAGE.repsLoaded[level];
  else reps = DOSAGE.repsBody[level];
  return { sets, reps, rest, perSide };
}

// Durée estimée en minutes (environ 3 s par répétition).
function estimateMinutes(blocks) {
  let s = 0;
  for (const b of blocks) {
    for (const it of b.items) {
      const work = it.seconds || it.reps * 3;
      s += it.sets * work + Math.max(0, it.sets - 1) * it.rest + 30; // + 30 s pour s'installer
    }
  }
  return Math.max(5, Math.round(s / 60 / 5) * 5);
}

function generateSession(settings, date, shuffle = 0) {
  const { type, reason } = sessionTypeFor(settings, date);
  const rand = seededRandom(dateKey(date) + '#' + shuffle);
  const pool = availableExercises(settings);
  const used = new Set();

  const blocks = [];
  for (const [title, cats] of SESSION_TYPES[type].blocks) {
    const items = [];
    for (const cat of cats) {
      const choices = pool.filter((ex) => ex.cat === cat && !used.has(ex.id));
      if (!choices.length) continue; // rien de faisable dans cette catégorie : on saute
      const ex = choices[Math.floor(rand() * choices.length)];
      used.add(ex.id);
      items.push({ ex, ...dosageFor(ex, cat, type, settings.level) });
    }
    if (items.length) blocks.push({ title, items });
  }

  return {
    date: dateKey(date),
    dayName: DAY_NAMES[date.getDay()],
    type,
    label: SESSION_TYPES[type].label,
    reason,
    blocks,
    minutes: estimateMinutes(blocks),
  };
}
