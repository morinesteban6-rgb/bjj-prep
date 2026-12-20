'use strict';

/* Bilan d'un mois : totaux de prépa, de JJB et de poids. Sans affichage. */

const MONTH_NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const monthPrefix = (year, month) => `${year}-${String(month + 1).padStart(2, '0')}`;

// month : 0 = janvier. data : { history, mats, weights }.
function monthSummary({ history, mats, weights }, year, month) {
  const p = monthPrefix(year, month);
  const prev = month === 0 ? monthPrefix(year - 1, 11) : monthPrefix(year, month - 1);
  const inMonth = (x) => x.date.startsWith(p);
  const preps = history.filter(inMonth);
  const monthMats = mats.filter(inMonth);
  const t = matStats(monthMats);

  // Poids : dernière pesée du mois comparée à la dernière d'avant (sinon à la première du mois).
  const monthWeights = weights.filter(inMonth);
  const before = weights.filter((w) => w.date < p + '-01');
  let weightDelta = null;
  if (monthWeights.length) {
    const last = monthWeights[monthWeights.length - 1];
    const ref = before.length ? before[before.length - 1] : monthWeights.length > 1 ? monthWeights[0] : null;
    if (ref) weightDelta = Math.round((last.kg - ref.kg) * 10) / 10;
  }

  const count = (prefix) => history.filter((x) => x.date.startsWith(prefix)).length + mats.filter((x) => x.date.startsWith(prefix)).length;
  return {
    preps: preps.length,
    prepMinutes: preps.reduce((n, h) => n + Math.max(1, Math.round((h.finishedAt - h.startedAt) / 60000)), 0),
    mats: monthMats.length,
    matMinutes: t.minutes,
    rounds: t.rounds,
    subsFor: t.subsFor,
    subsAgainst: t.subsAgainst,
    topTechnique: t.techniques.length ? t.techniques[0].name : null,
    weightDelta,
    activities: count(p),
    previousActivities: count(prev),
  };
}

// Conseil d'après le ressenti : 2 dernières séances « dur » → 'dur', 3 « facile » → 'facile', sinon null.
function feelAdvice(history) {
  const last = [...history].sort((a, b) => a.startedAt - b.startedAt).slice(-3).map((h) => h.feel);
  if (last.length >= 2 && last.slice(-2).every((f) => f === 'dur')) return 'dur';
  if (last.length === 3 && last.every((f) => f === 'facile')) return 'facile';
  return null;
}

// Grille du mois pour le calendrier : lead = cases vides avant le 1er (semaine commençant le lundi).
function monthDays({ history, mats }, year, month) {
  const prepDates = new Set(history.map((h) => h.date));
  const matDates = new Set(mats.map((m) => m.date));
  const count = new Date(year, month + 1, 0).getDate();
  const days = [];
  for (let d = 1; d <= count; d++) {
    const date = `${monthPrefix(year, month)}-${String(d).padStart(2, '0')}`;
    days.push({ day: d, date, prep: prepDates.has(date), mat: matDates.has(date) });
  }
  return { lead: (new Date(year, month, 1).getDay() + 6) % 7, days };
}

// Bilan d'une année : totaux de prépa, de JJB, de compétition, et le mois le plus actif (0 = janvier).
function yearSummary({ history, mats }, year) {
  const inYear = (x) => x.date.startsWith(year + '-');
  const preps = history.filter(inYear);
  const yearMats = mats.filter(inYear);
  const t = matStats(yearMats);
  const pal = palmares(yearMats);
  const perMonth = Array(12).fill(0);
  for (const x of [...preps, ...yearMats]) perMonth[Number(x.date.slice(5, 7)) - 1]++;
  const activities = preps.length + yearMats.length;
  return {
    preps: preps.length,
    mats: yearMats.length,
    matMinutes: t.minutes,
    rounds: t.rounds,
    subsFor: t.subsFor,
    comps: pal.comps,
    wins: pal.wins,
    losses: pal.losses,
    medals: pal.or + pal.argent + pal.bronze,
    topTechnique: t.techniques.length ? t.techniques[0].name : null,
    bestMonth: activities ? perMonth.indexOf(Math.max(...perMonth)) : null,
    activeDays: new Set([...preps, ...yearMats].map((x) => x.date)).size,
    activities,
  };
}

// Texte à partager du bilan de l'année.
function yearText(y, year) {
  const n = (v, one, many) => `${v} ${v > 1 ? many : one}`;
  const lines = [`Mon année ${year} avec BJJ Prep`, ''];
  lines.push(`${n(y.activeDays, 'jour', 'jours')} d'entraînement`);
  lines.push(n(y.preps, 'séance de prépa', 'séances de prépa'));
  lines.push(`${n(y.mats, 'entraînement de JJB', 'entraînements de JJB')} (${fmtMinutes(y.matMinutes)} sur le tatami)`);
  if (y.rounds || y.subsFor) lines.push(`${n(y.rounds, 'round', 'rounds')} · ${n(y.subsFor, 'soumission placée', 'soumissions placées')}`);
  if (y.comps) lines.push(`${n(y.comps, 'compétition', 'compétitions')} : ${n(y.wins, 'victoire', 'victoires')}, ${n(y.losses, 'défaite', 'défaites')}, ${n(y.medals, 'médaille', 'médailles')}`);
  if (y.topTechnique) lines.push(`Technique de l'année : ${y.topTechnique}`);
  if (y.bestMonth != null) lines.push(`Mois le plus actif : ${MONTH_NAMES[y.bestMonth]}`);
  return lines.join('\n');
}

// Équilibre des 4 dernières semaines (aujourd'hui compris) : séries faites par famille d'exercices.
// lagging : la famille de force (jambes, poussée, tirage) qui a moins de la moitié des séries de la plus travaillée.
const BALANCE_DAYS = 28;
const BALANCE_STRENGTH = ['jambes', 'poussee', 'tirage'];

function categoryBalance(history, today) {
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (BALANCE_DAYS - 1));
  const since = dateKey(from);
  const end = dateKey(today);
  const counts = Object.fromEntries(CATEGORIES.map(([cat]) => [cat, 0]));
  for (const h of history) {
    if (!h.date || h.date < since || h.date > end) continue;
    for (const ex of h.exercises || []) {
      if (ex.cat in counts) counts[ex.cat] += (ex.log || []).length;
    }
  }
  // « Bras » n'existe que dans le catalogue des séances perso : on ne l'affiche que s'il a été travaillé.
  const rows = CATEGORIES.filter(([cat]) => cat !== 'bras' || counts.bras > 0).map(([cat, label]) => ({ cat, label, sets: counts[cat] }));
  const strength = BALANCE_STRENGTH.map((cat) => counts[cat]);
  const max = Math.max(...strength);
  const min = Math.min(...strength);
  const lagging = strength.reduce((a, b) => a + b, 0) >= 12 && min < max / 2 ? BALANCE_STRENGTH[strength.indexOf(min)] : null;
  return { rows, total: rows.reduce((n, r) => n + r.sets, 0), lagging };
}

// Semaine légère conseillée : les 5 dernières semaines complètes ont chacune au moins 2 séances de prépa,
// et aucune semaine légère n'a été prise pendant ces 5 semaines (lastDeload : lundi 'YYYY-MM-DD').
const DELOAD_WEEKS = 5;
const DELOAD_MIN_SESSIONS = 2;

function needsDeload(history, today, lastDeload = null) {
  const counts = new Map();
  for (const h of history) if (h.date) counts.set(weekKey(h.date), (counts.get(weekKey(h.date)) || 0) + 1);
  let wk = weekKey(today);
  for (let i = 0; i < DELOAD_WEEKS; i++) {
    wk = previousWeek(wk);
    if (wk === lastDeload || (counts.get(wk) || 0) < DELOAD_MIN_SESSIONS) return false;
  }
  return true;
}
