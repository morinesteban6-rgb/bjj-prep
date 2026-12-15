'use strict';

/* Suivi du poids : une pesée par jour, toujours rangée en kg. Sans affichage. */

const WEIGHTS_KEY = 'bjjprep.weights';
const KG_TO_LB = 2.20462;
const round1 = (v) => Math.round(v * 10) / 10;

const toKg = (v, unit) => round1(unit === 'lb' ? v / KG_TO_LB : v);
const fromKg = (kg, unit) => round1(unit === 'lb' ? kg * KG_TO_LB : kg);
const fmtWeight = (kg, unit) => `${String(fromKg(kg, unit)).replace('.', ',')} ${unit}`;

function cleanWeight(w) {
  if (!w || typeof w !== 'object' || !isDateKey(w.date)) return null;
  if (typeof w.kg !== 'number' || !Number.isFinite(w.kg) || w.kg < 20 || w.kg > 400) return null;
  return { date: w.date, kg: round1(w.kg) };
}

function loadWeights() {
  try {
    const raw = JSON.parse(localStorage.getItem(WEIGHTS_KEY));
    return Array.isArray(raw) ? raw.map(cleanWeight).filter(Boolean).sort((a, b) => (a.date < b.date ? -1 : 1)) : [];
  } catch { return []; }
}

function saveWeights(list) {
  localStorage.setItem(WEIGHTS_KEY, JSON.stringify(list));
}

// Ajoute (ou remplace) la pesée d'un jour. Renvoie une nouvelle liste triée.
function recordWeight(list, date, kg) {
  return [...list.filter((w) => w.date !== date), { date, kg: round1(kg) }].sort((a, b) => (a.date < b.date ? -1 : 1));
}

// Dernière pesée et évolution : comparée à la pesée d'il y a 30 jours ou plus,
// sinon à la première pesée si elle date d'au moins 7 jours.
function weightTrend(list, today) {
  if (!list.length) return null;
  const last = list[list.length - 1];
  const ago = (n) => { const d = new Date(today); d.setDate(d.getDate() - n); return dateKey(d); };
  let ref = null;
  for (const w of list) if (w.date <= ago(30)) ref = w;
  if (!ref && list[0] !== last && list[0].date <= ago(7)) ref = list[0];
  return { kg: last.kg, date: last.date, delta: ref ? round1(last.kg - ref.kg) : null, since: ref ? ref.date : null };
}
