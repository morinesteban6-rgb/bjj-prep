'use strict';

/*
  Points, ceinture de régularité et série de semaines.
  Tout est recalculé à partir des données : rien n'est stocké ici.
*/

const BELTS = [['blanche', 'Blanche'], ['bleue', 'Bleue'], ['violette', 'Violette'], ['marron', 'Marron'], ['noire', 'Noire']];
const STRIPES_PER_BELT = 5;                                  // 0 à 4 barrettes
const MAX_STEP = BELTS.length * STRIPES_PER_BELT - 1;        // 24 : noire 4 barrettes

const SESSION_BASE_XP = { complete: 100, moderee: 70, legere: 40 };
const MIN_SESSION_XP = 20;

// Points d'une séance de prépa : base selon le type, au prorata des séries faites.
function sessionXP(entry) {
  const base = SESSION_BASE_XP[entry.type] || SESSION_BASE_XP.complete;
  let done = 0;
  let planned = 0;
  for (const ex of entry.exercises || []) {
    const n = (ex.log || []).length;
    done += n;
    planned += typeof ex.sets === 'number' && ex.sets > 0 ? Math.max(ex.sets, n) : n;
  }
  const ratio = planned > 0 ? done / planned : 0;
  return Math.max(MIN_SESSION_XP, Math.round(base * ratio));
}

// Points d'un entraînement de JJB : 60 par heure, +100 en compétition.
function matXP(mat) {
  return Math.round(mat.minutes) + (mat.type === 'compet' ? 100 : 0);
}

// Points cumulés nécessaires pour atteindre le palier n.
function stepThreshold(n) {
  return 95 * n * n;
}

function beltFromXP(xp) {
  let step = Math.floor(Math.sqrt(Math.max(0, xp) / 95));
  if (stepThreshold(step + 1) <= xp) step++;           // garde-fou contre les arrondis
  if (stepThreshold(step) > xp) step--;
  step = Math.min(MAX_STEP, Math.max(0, step));
  const [belt, beltLabel] = BELTS[Math.floor(step / STRIPES_PER_BELT)];
  const stripes = step % STRIPES_PER_BELT;
  if (step === MAX_STEP) return { step, belt, beltLabel, stripes, progress: 1, xpToNext: null };
  const from = stepThreshold(step);
  const to = stepThreshold(step + 1);
  return { step, belt, beltLabel, stripes, progress: (xp - from) / (to - from), xpToNext: to - xp };
}

/* ---------- Semaines et série ---------- */

function toLocalDate(d) {
  if (d && typeof d.getFullYear === 'function') return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const [y, m, day] = String(d).split('-').map(Number);
  return new Date(y, m - 1, day);
}

// Lundi de la semaine, au format 'YYYY-MM-DD'.
function weekKey(d) {
  const date = toLocalDate(d);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return dateKey(date);
}

function previousWeek(wk) {
  const d = toLocalDate(wk);
  d.setDate(d.getDate() - 7);
  return dateKey(d);
}

// Activités (prépa + JJB) par semaine.
function activitiesByWeek(history, mats) {
  const counts = new Map();
  for (const a of [...history, ...mats]) {
    const wk = weekKey(a.date);
    counts.set(wk, (counts.get(wk) || 0) + 1);
  }
  return counts;
}

function weeklyStreak(history, mats, goal, today = new Date()) {
  const counts = activitiesByWeek(history, mats);
  const ok = (wk) => (counts.get(wk) || 0) >= goal;
  const thisWk = weekKey(today);
  const thisWeek = counts.get(thisWk) || 0;

  // Série en cours : la semaine en cours compte si elle est déjà réussie, sinon on part de la précédente.
  let current = 0;
  let wk = ok(thisWk) ? thisWk : previousWeek(thisWk);
  while (ok(wk)) {
    current++;
    wk = previousWeek(wk);
  }

  // Meilleure série : on parcourt toutes les semaines depuis la première activité.
  let best = 0;
  if (counts.size) {
    const first = [...counts.keys()].sort()[0];
    let run = 0;
    // Borne de sécurité : au plus 20 ans de semaines.
    for (let w = thisWk, n = 0; w >= first && n < 1100; w = previousWeek(w), n++) {
      if (ok(w)) { run++; best = Math.max(best, run); } else if (w !== thisWk) run = 0;
    }
  }
  return { current, best: Math.max(best, current), thisWeek };
}
