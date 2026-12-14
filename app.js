'use strict';

const APP_VERSION = '0.1.0';

/* ---------- Navigation entre les onglets ---------- */

const VIEWS = ['seance', 'historique', 'reglages', 'sauvegarde'];

function showView(name) {
  if (!VIEWS.includes(name)) name = 'seance';
  for (const v of VIEWS) {
    document.getElementById('view-' + v).hidden = v !== name;
  }
  for (const b of document.querySelectorAll('.navbtn')) {
    if (b.dataset.view === name) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  document.getElementById('viewTitle').textContent =
    document.getElementById('view-' + name).dataset.title;
  if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
  window.scrollTo(0, 0);
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-view], [data-goto]');
  if (btn) showView(btn.dataset.view || btn.dataset.goto);
});

document.getElementById('version').textContent = 'v' + APP_VERSION;
showView(location.hash.slice(1));

/* ---------- Mode hors connexion (service worker) ---------- */

const offlineStatus = document.getElementById('offlineStatus');

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(
    () => navigator.serviceWorker.ready,
  ).then(() => {
    offlineStatus.textContent = '✅ Mode hors connexion prêt : l\'appli marche sans internet.';
  }).catch(() => {
    offlineStatus.textContent = '⚠️ Mode hors connexion indisponible ici.';
  });
} else {
  offlineStatus.textContent = '⚠️ Ce navigateur ne gère pas le mode hors connexion.';
}
