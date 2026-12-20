'use strict';

/*
  Passage de minuit : si l'appli reste ouverte (ou en arrière-plan) jusqu'au lendemain,
  l'écran affiché est redessiné pour le nouveau jour (journal de nutrition remis à zéro,
  flamme, défi du jour…), et une séance pas finie de la veille n'est plus proposée. Vérifié au retour sur l'appli et une fois par minute.
  Les données de la veille ne sont pas effacées : elles restent dans l'historique du jour d'avant.
*/

// Écrans qu'on ne redessine pas en plein usage (séance en cours, chrono, formulaires).
const NEW_DAY_SKIP = ['workout', 'rounds', 'seanceEdit', 'reglages'];

// Le nouveau jour ('YYYY-MM-DD') si on a passé minuit depuis prevKey, sinon null.
function dayRolled(prevKey, now = new Date()) {
  const key = dateKey(now);
  return key !== prevKey ? key : null;
}

function initDayWatch() {
  let shown = dateKey(new Date());
  const check = () => {
    if (document.hidden) return;
    const next = dayRolled(shown);
    if (!next) return;
    shown = next;
    const view = (typeof VIEWS !== 'undefined' ? VIEWS : []).find((v) => {
      const n = document.getElementById('view-' + v);
      return n && !n.hidden;
    });
    if (view !== 'workout' && typeof closeStaleWorkout === 'function') closeStaleWorkout();
    if (view && !NEW_DAY_SKIP.includes(view) && typeof showView === 'function') showView(view);
    if (typeof renderHomeTop === 'function') renderHomeTop();
  };
  document.addEventListener('visibilitychange', check);
  addEventListener('focus', check);
  setInterval(check, 60 * 1000);
}

if (typeof document !== 'undefined') addEventListener('DOMContentLoaded', initDayWatch);
