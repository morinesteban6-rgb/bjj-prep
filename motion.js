'use strict';

/*
  Deux animations « qui savent d'où elles viennent » :
  - les fenêtres (recherche d'aliment, Premium, fiche d'un ami) sortent de l'endroit touché ;
  - un bouton qui attend le réseau (aria-busy) se change en barre de chargement, puis reprend sa forme.
*/

const GROW_FRESH_MS = 700;

// Origine de l'animation d'ouverture, relative à la fenêtre ; null si aucun toucher récent.
function growOrigin(tap, rect, now) {
  if (!tap || now - tap.t > GROW_FRESH_MS) return null;
  const x = Math.min(Math.max(tap.x - rect.left, 0), rect.width);
  const y = Math.min(Math.max(tap.y - rect.top, 0), rect.height);
  return `${Math.round(x)}px ${Math.round(y)}px`;
}

// Bouton occupé (barre de chargement) ou rendu.
function setBusy(btn, on) {
  if (!btn) return;
  if (on) btn.setAttribute('aria-busy', 'true');
  else btn.removeAttribute('aria-busy');
}

function initGrow() {
  let tap = null;
  document.addEventListener('pointerdown', (e) => { tap = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
  const grow = (node) => {
    const origin = growOrigin(tap, node.getBoundingClientRect(), Date.now());
    if (!origin || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    node.style.transformOrigin = origin;
    node.classList.remove('grow-in');
    void node.offsetWidth;
    node.classList.add('grow-in');
    node.addEventListener('animationend', () => { node.classList.remove('grow-in'); node.style.transformOrigin = ''; }, { once: true });
  };
  new MutationObserver((list) => {
    for (const m of list) {
      const n = m.target;
      if (!n.classList || !n.classList.contains('grows')) continue;
      const shown = n.tagName === 'DIALOG' ? n.open : !n.hidden;
      const was = m.oldValue !== null;
      if (shown && (m.attributeName === 'hidden' ? was : !was)) grow(n);
    }
  }).observe(document.body, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['hidden', 'open'] });
}

if (typeof document !== 'undefined') {
  if (document.body) initGrow();
  else addEventListener('DOMContentLoaded', initGrow);
}
