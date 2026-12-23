'use strict';

/*
  Cadres d'avatar : un anneau dessiné (SVG 100 × 100) autour de la photo ronde du perso (Accueil,
  boutique). Le trou du milieu fait 68 de diamètre : la photo occupe 68 % du cadre.
  « Cadre de ceinture » suit ta progression : couleur de ta ceinture et une encoche par barrette.
  Les objets (nom, rareté, prix) sont dans chests.js (kind 'frame').
*/

let frameUid = 0;

const frRing = (r, stroke, w, extra = '') => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}" ${extra}/>`;
const frAround = (n, fn) => Array.from({ length: n }, (_, i) => fn((i / n) * Math.PI * 2, i)).join('');
const frPt = (a, r) => [(50 + Math.cos(a) * r).toFixed(1), (50 + Math.sin(a) * r).toFixed(1)];

const FRAME_ART = {
  cadre_ceinture: (u, belt) => {
    const c = belt.color || '#f4f4fa';
    return frRing(40, '#10131a', 9) + frRing(40, c, 6)
      + Array.from({ length: belt.stripes || 0 }, (_, i) => { const a = -Math.PI / 2 + (i - ((belt.stripes || 1) - 1) / 2) * 0.32; const [x1, y1] = frPt(a, 36.5); const [x2, y2] = frPt(a, 43.5); return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#f4f4fa" stroke-width="4" stroke-linecap="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#10131a" stroke-width="1" stroke-linecap="round" opacity=".3"/>`; }).join('');
  },
  cadre_eau: (u) => `<defs><linearGradient id="w${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfefff"/><stop offset="1" stop-color="#2f6fd6"/></linearGradient></defs>`
    + frRing(40, '#0b2456', 9) + frRing(40, `url(#w${u})`, 6)
    + frAround(10, (a, i) => { const [x, y] = frPt(a, 42 + (i % 2) * 3); return `<path d="M${x} ${(y - 5).toFixed(1)}q4 5 0 8q-4-3 0-8z" fill="#6fd3ff" stroke="#0b2456" stroke-width="1.2"/>`; }),
  cadre_feuilles: () => frRing(40, '#123326', 9) + frRing(40, '#3f9d5a', 6)
    + frAround(12, (a) => { const [x, y] = frPt(a, 43); const deg = Math.round((a * 180) / Math.PI); return `<ellipse cx="${x}" cy="${y}" rx="6" ry="3" fill="#7dd36f" stroke="#123326" stroke-width="1.2" transform="rotate(${deg + 45} ${x} ${y})"/>`; }),
  cadre_glace: () => frRing(40, '#1b3a66', 9) + frRing(40, '#dff6ff', 6)
    + frAround(8, (a) => { const [x1, y1] = frPt(a, 40); const [x2, y2] = frPt(a, 49); return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#dff6ff" stroke-width="3.5" stroke-linecap="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#6fd3ff" stroke-width="1.2" stroke-linecap="round"/>`; }),
  cadre_feu: (u) => `<defs><linearGradient id="f${u}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffcf6b"/><stop offset="1" stop-color="#ff3d2e"/></linearGradient></defs>`
    + frAround(12, (a) => {
      const [lx, ly] = frPt(a - 0.26, 39); const [rx, ry] = frPt(a + 0.26, 39);
      const [c1x, c1y] = frPt(a - 0.2, 49); const [tx, ty] = frPt(a + 0.08, 54); const [c2x, c2y] = frPt(a + 0.22, 46);
      return `<path d="M${lx} ${ly}Q${c1x} ${c1y} ${tx} ${ty}Q${c2x} ${c2y} ${rx} ${ry}z" fill="url(#f${u})" stroke="#7a1608" stroke-width="1.4" stroke-linejoin="round"/>`;
    })
    + frRing(39, '#7a1608', 8) + frRing(39, '#ff7a2e', 5) + frRing(39, '#ffcf6b', 1.5, 'opacity=".8"'),
  cadre_foudre: () => frRing(40, '#17132e', 9) + frRing(40, '#6a48f5', 6)
    + frAround(6, (a) => { const [x, y] = frPt(a, 44); return `<path d="M${x} ${(y - 7).toFixed(1)}l-4 7h4l-3 7 8-9h-4l3-5z" fill="#ffe14d" stroke="#17132e" stroke-width="1.2" stroke-linejoin="round"/>`; }),
  cadre_etoiles: () => frRing(40, '#2a1a5e', 9) + frRing(40, '#3a2a7a', 6)
    + frAround(9, (a, i) => { const [x, y] = frPt(a, 42); const s = i % 3 ? 3 : 5; return `<path d="M${x} ${(y - s).toFixed(1)}L${(+x + s * 0.3).toFixed(1)} ${(y - s * 0.3).toFixed(1)}L${(+x + s).toFixed(1)} ${y}L${(+x + s * 0.3).toFixed(1)} ${(+y + s * 0.3).toFixed(1)}L${x} ${(+y + s).toFixed(1)}L${(x - s * 0.3).toFixed(1)} ${(+y + s * 0.3).toFixed(1)}L${(x - s).toFixed(1)} ${y}L${(x - s * 0.3).toFixed(1)} ${(y - s * 0.3).toFixed(1)}z" fill="#f0c46c"/>`; }),
  cadre_aurore: (u) => `<defs><linearGradient id="a${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3df5ff"/><stop offset=".35" stop-color="#7dff6f"/><stop offset=".7" stop-color="#ff4fa3"/><stop offset="1" stop-color="#f0c46c"/></linearGradient></defs>`
    + frRing(41, '#10131a', 11) + frRing(41, `url(#a${u})`, 8) + frRing(46, `url(#a${u})`, 1.5, 'opacity=".7"') + frRing(35.5, '#fff', 1, 'opacity=".5"'),
};

// Le SVG d'un cadre (à poser par-dessus la photo ronde), ou '' si l'identifiant est inconnu.
function frameSvg(id, belt = {}) {
  const art = FRAME_ART[id];
  if (!art) return '';
  return `<svg class="frame-svg" viewBox="0 0 100 100" aria-hidden="true">${art('fr' + (frameUid++), belt)}</svg>`;
}

// Photo ronde du perso avec son cadre (frameId), pour l'Accueil et la boutique.
function framedAvatar(mascotHtml, frameId, belt = {}) {
  return `<span class="avatar-pic">${mascotHtml}</span>${frameSvg(frameId, belt)}`;
}

// Ceinture actuelle pour le cadre de ceinture : { color, stripes }.
function myFrameBelt() {
  try {
    const b = gameState(settings, loadHistory(), loadMats()).belt;
    return { color: BELT_COLORS[b.belt] || BELT_COLORS.blanche, stripes: b.stripes };
  } catch { return {}; }
}
