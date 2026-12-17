'use strict';

/*
  Installer l'appli sur l'écran d'accueil : bouton natif quand le navigateur le propose
  (Android / Chrome), sinon les étapes à suivre (iPhone et iPad : menu Partager).
*/

// 'installed' (déjà ouverte comme une appli), 'prompt' (bouton natif dispo), 'ios' ou 'other'.
function installMode({ ua = '', standalone = false, prompt = false, touch = 0 }) {
  if (standalone) return 'installed';
  if (prompt) return 'prompt';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
  return ios ? 'ios' : 'other';
}

const INSTALL_TEXT = {
  ios: 'Dans Safari, touche le bouton Partager (le carré avec une flèche vers le haut), puis « Sur l\'écran d\'accueil ». L\'appli s\'ouvrira en plein écran, comme une vraie appli.',
  other: 'Dans le menu du navigateur, choisis « Installer l\'application » ou « Ajouter à l\'écran d\'accueil ».',
  prompt: 'Ajoute BJJ Prep à ton écran d\'accueil : elle s\'ouvrira en plein écran, même sans connexion.',
};

let installPrompt = null;

function renderInstallCard() {
  const card = document.getElementById('installCard');
  if (!card) return;
  const mode = installMode({
    ua: navigator.userAgent,
    standalone: window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    prompt: !!installPrompt,
    touch: navigator.maxTouchPoints || 0,
  });
  card.hidden = mode === 'installed';
  if (card.hidden) return;
  document.getElementById('installText').textContent = INSTALL_TEXT[mode];
  document.getElementById('installBtn').hidden = mode !== 'prompt';
}

function initInstallUI() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    renderInstallCard();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    renderInstallCard();
  });
  document.getElementById('installBtn').addEventListener('click', async () => {
    if (!installPrompt) return;
    const p = installPrompt;
    installPrompt = null;
    p.prompt();
    try { await p.userChoice; } catch { /* rien */ }
    renderInstallCard();
  });
  renderInstallCard();
}
