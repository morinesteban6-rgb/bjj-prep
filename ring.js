'use strict';

/*
  Anneaux de progression (SVG) : semaine, défi du jour, ceinture.
  L'arc part du haut et se remplit dans le sens des aiguilles d'une montre ;
  l'animation de remplissage est en CSS (variable --c = circonférence).
*/

const ringFrac = (f) => (Number.isFinite(f) ? Math.min(1, Math.max(0, f)) : 0);

function ringSvg(frac, { size = 120, width = 12, color = 'var(--ring)', track = 'var(--surface-2)', edge = null, cls = '' } = {}) {
  const f = ringFrac(frac);
  const r = (size - width) / 2;
  const c = 2 * Math.PI * r;
  const mid = size / 2;
  const circle = (extra) => `<circle cx="${mid}" cy="${mid}" r="${r.toFixed(2)}" fill="none" ${extra}/>`;
  const arc = (stroke, w, klass) => circle(`class="${klass}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"`
    + ` stroke-dasharray="${c.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - f)).toFixed(2)}"`
    + ` transform="rotate(-90 ${mid} ${mid})" style="--c:${c.toFixed(2)}"`);
  return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}" aria-hidden="true">`
    + circle(`stroke="${track}" stroke-width="${width}"`)
    + (f > 0 ? (edge ? arc(edge, width + 3, 'ring-edge') : '') + arc(color, width, 'ring-arc') : '')
    + '</svg>';
}

// L'anneau de ceinture : l'arc a la couleur de la ceinture (progrès vers la prochaine barrette),
// et au centre le bout noir de la ceinture avec ses quatre barrettes.
function beltRingSvg(belt, size = 132) {
  const color = BELT_COLORS[belt.belt] || BELT_COLORS.blanche;
  const ring = ringSvg(belt.progress, { size, width: 14, color, edge: '#3a3d66', cls: 'ring-belt' });
  const w = size * 0.44;
  const h = size * 0.17;
  const x = (size - w) / 2;
  const y = (size - h) / 2;
  const stripes = Array.from({ length: 4 }, (_, i) => {
    const sx = x + w * (0.16 + i * 0.2);
    return `<rect class="ring-stripe${i < belt.stripes ? ' on' : ''}" x="${sx.toFixed(1)}" y="${(y + 2).toFixed(1)}" width="${(w * 0.08).toFixed(1)}" height="${(h - 4).toFixed(1)}"/>`;
  }).join('');
  const tip = `<rect class="ring-tip ring-tip-${belt.belt}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3"/>${stripes}`;
  return ring.replace('</svg>', tip + '</svg>');
}
