'use strict';

/*
  Récap de la semaine passée, façon planche de BD, montré une fois au premier passage de la semaine.
  Tout est recalculé ; seule la dernière semaine montrée est mémorisée (RECAP_KEY).
*/

const RECAP_KEY = 'bjjprep.recapSeen';

function weekRecap(settings, history, mats, wk) {
  const w = weekActivity(wk, history, mats);
  const goal = settings.weeklyGoal || 2;
  const activities = w.history.length + w.mats.length;
  const goalMet = activities >= goal;
  const challengesDone = challengeStatus(wk, history, mats, recordsIn(history)).filter((c) => c.done).length;
  return {
    week: wk,
    prep: w.history.length,
    mats: w.mats.length,
    activities,
    matMinutes: w.mats.reduce((n, m) => n + (m.minutes || 0), 0),
    sets: sumSets(w),
    records: w.records.length,
    challengesDone,
    goal,
    goalMet,
    verdict: goalMet
      ? `Semaine validée ! Objectif de ${goal} activité${goal > 1 ? 's' : ''} tenu.`
      : `${activities} / ${goal} : cette semaine, on finit le boulot.`,
  };
}

// Récap à montrer maintenant (semaine précédente), ou null : déjà vu, ou semaine vide.
function recapToShow(settings, history, mats, today, seen) {
  const wk = previousWeek(weekKey(today));
  if (seen && seen >= wk) return null;
  const r = weekRecap(settings, history, mats, wk);
  return r.activities ? r : null;
}

function loadRecapSeen() {
  try { const v = localStorage.getItem(RECAP_KEY); return isDateKey(v) ? v : null; } catch { return null; }
}
function saveRecapSeen(wk) {
  try { localStorage.setItem(RECAP_KEY, wk); } catch { /* stockage bloqué */ }
}
