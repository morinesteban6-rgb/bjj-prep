'use strict';

/*
  Onglets qui s'étirent : la pastille de l'onglet choisi glisse vers le nouvel onglet,
  le bord avant part en premier, l'arrière rattrape (la pastille s'allonge puis se resserre).
  Marche toute seule sur les barres .profile-tabs et .feed-tabs, même quand l'écran est redessiné.
*/

const PILL_LEAD = { dur: 0.24, delay: 0 };
const PILL_TRAIL = { dur: 0.42, delay: 0.06 };

// Durées des deux bords selon le sens du déplacement (dir 0 : rien à animer).
function pillTiming(from, to) {
  if (!from || (from.left === to.left && from.width === to.width)) return { dir: 0, left: null, right: null };
  const d = to.left - from.left || (to.left + to.width) - (from.left + from.width);
  const dir = d > 0 ? 1 : -1;
  return dir > 0 ? { dir, left: PILL_TRAIL, right: PILL_LEAD } : { dir, left: PILL_LEAD, right: PILL_TRAIL };
}

// Une mémoire par barre d'onglets (profil, nutrition, feed…), même si elle est recréée.
function pillKey(classes, dataKey) {
  return `${[...classes].join('.')}|${dataKey}`;
}

const pillMemory = new Map();

function placePill(list) {
  const sel = list.querySelector('[role="tab"][aria-selected="true"]');
  if (!sel || !sel.offsetWidth) return;
  const to = { left: sel.offsetLeft, width: sel.offsetWidth };
  const sig = `${to.left},${to.width},${list.clientWidth}`;
  if (list.pillSig === sig) return;
  list.pillSig = sig;
  let pill = list.querySelector(':scope > .tab-pill');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'tab-pill';
    pill.setAttribute('aria-hidden', 'true');
    list.prepend(pill);
    list.classList.add('has-pill');
  }
  const key = pillKey([...list.classList].filter((c) => c !== 'has-pill'), Object.keys(sel.dataset)[0] || '');
  const from = pillMemory.get(key);
  pillMemory.set(key, to);
  const edges = (r) => { pill.style.left = r.left + 'px'; pill.style.right = (list.clientWidth - r.left - r.width) + 'px'; };
  const t = pillTiming(from, to);
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  pill.style.transition = 'none';
  if (t.dir && !calm) {
    edges(from);
    void pill.offsetWidth;
    const ease = 'cubic-bezier(.3, 1.25, .5, 1)';
    pill.style.transition = `left ${t.left.dur}s ${ease} ${t.left.delay}s, right ${t.right.dur}s ${ease} ${t.right.delay}s`;
  }
  edges(to);
}

function initTabPills() {
  let queued = false;
  const scan = () => {
    queued = false;
    document.querySelectorAll('.profile-tabs, .feed-tabs').forEach(placePill);
  };
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'hidden'] });
  addEventListener('resize', () => { pillMemory.clear(); later(); });
  later();
}

if (typeof document !== 'undefined') {
  if (document.body) initTabPills();
  else addEventListener('DOMContentLoaded', initTabPills);
}
