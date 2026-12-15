'use strict';

/* Bilan d'un mois : totaux de prépa, de JJB et de poids. Sans affichage. */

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
