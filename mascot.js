// Mascotte cartoon : le personnage de l'utilisateur (apparence choisie, ceinture, tenue des coffres).
// Les démonstrations d'exercices gardent la silhouette de figure.js.

const AVATAR_SKINS = [
  { id: 'clair', name: 'Clair', color: '#f6dcc3' },
  { id: 'rose', name: 'Rosé', color: '#f2c9a0' },
  { id: 'dore', name: 'Doré', color: '#e0a878' },
  { id: 'mat', name: 'Mat', color: '#c98e62' },
  { id: 'brun', name: 'Brun', color: '#8d5a3b' },
  { id: 'fonce', name: 'Foncé', color: '#5b3826' },
];
const AVATAR_HAIR_COLORS = [
  { id: 'noir', name: 'Noir', color: '#14110f' },
  { id: 'brun', name: 'Brun', color: '#3b2416' },
  { id: 'chatain', name: 'Châtain', color: '#6b4226' },
  { id: 'roux', name: 'Roux', color: '#a8461f' },
  { id: 'blond', name: 'Blond', color: '#e8b33a' },
  { id: 'platine', name: 'Platine', color: '#efe3c2' },
  { id: 'gris', name: 'Gris', color: '#9a9aa6' },
];
const AVATAR_STYLES = [
  { id: 'court', name: 'Court' },
  { id: 'rase', name: 'Rasé' },
  { id: 'boucles', name: 'Bouclé' },
  { id: 'chignon', name: 'Chignon' },
  { id: 'long', name: 'Long' },
  { id: 'chauve', name: 'Sans cheveux' },
];
const AVATAR_EYES = [
  { id: 'marron', name: 'Marron', color: '#5a3a1e' },
  { id: 'noisette', name: 'Noisette', color: '#8a5a2b' },
  { id: 'vert', name: 'Vert', color: '#4a7a3a' },
  { id: 'bleu', name: 'Bleu', color: '#2f6fd6' },
  { id: 'gris', name: 'Gris', color: '#7a8696' },
  { id: 'noir', name: 'Noir', color: '#2a1d14' },
];
const DEFAULT_AVATAR = { skin: 'dore', hair: 'brun', style: 'court', eyes: 'marron' };
const AVATAR_PARTS = { skin: AVATAR_SKINS, hair: AVATAR_HAIR_COLORS, style: AVATAR_STYLES, eyes: AVATAR_EYES };

// Couleurs rares de la boutique (chests.js) : peau, cheveux, yeux.
const avatarRare = (part) => (typeof SHOP_ITEMS === 'object' ? SHOP_ITEMS.filter((i) => i.kind === part) : []);
const avatarChoices = (part) => [...AVATAR_PARTS[part], ...avatarRare(part)];

// owned : achats de la boutique ; sans cette liste (fiche d'un ami), toute couleur connue est gardée.
function sanitizeAvatar(v, owned = null) {
  const a = { ...DEFAULT_AVATAR };
  if (!v || typeof v !== 'object') return a;
  for (const k of Object.keys(AVATAR_PARTS)) {
    if (AVATAR_PARTS[k].some((x) => x.id === v[k])) a[k] = v[k];
    else if (avatarRare(k).some((x) => x.id === v[k]) && (!owned || owned.includes(v[k]))) a[k] = v[k];
  }
  return a;
}

const MASCOT_INK = '#17132e';
function mascotShade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.max(0, Math.min(255, Math.round(x * k))));
  return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
}
const mStroke = (w = 4) => `stroke="${MASCOT_INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const MASCOT_HEAD = 'M68 58 C68 32 84 20 100 20 C116 20 132 32 132 58 L132 74 C132 92 120 104 100 106 C80 104 68 92 68 74Z';
const MASCOT_HAIR = {
  court: (c) => `<path d="M66 60 C62 30 82 14 102 15 C124 16 140 30 135 60 C130 46 122 40 112 40 C104 34 88 34 80 42 C74 44 68 50 66 60Z" fill="${c}" ${mStroke()}/>`,
  rase: (c) => `<path d="M69 54 C70 32 84 22 100 22 C116 22 130 32 131 54 C122 44 78 44 69 54Z" fill="${c}" opacity=".9" ${mStroke(3)}/>`,
  boucles: (c) => `<g fill="${c}" ${mStroke(3.5)}>${[[72, 46], [80, 30], [94, 22], [108, 22], [121, 29], [129, 44], [86, 26], [116, 25]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11"/>`).join('')}</g>`,
  chignon: (c) => `<circle cx="100" cy="12" r="11" fill="${c}" ${mStroke()}/><path d="M66 62 C62 30 82 18 100 18 C118 18 138 30 134 62 C126 46 114 40 100 41 C86 40 74 46 66 62Z" fill="${c}" ${mStroke()}/>`,
  long: (c) => `<path d="M66 62 C62 30 82 17 100 17 C118 17 138 30 134 62 C126 46 114 40 100 41 C86 40 74 46 66 62Z" fill="${c}" ${mStroke()}/>`,
  chauve: () => '',
};
const MASCOT_HAIR_BACK = {
  long: (c) => `<path d="M64 52 C62 80 60 110 66 124 L80 122 L76 70 Z M136 52 C138 80 140 110 134 124 L120 122 L124 70Z" fill="${c}" ${mStroke()}/>`,
};
// Bras : épaule, coude (contrôle), main. Bras devant le corps pour la garde et l'effort.
const MASCOT_POSES = {
  idle: { l: [[56, 124], [48, 156], [52, 186]], r: [[144, 124], [152, 156], [148, 186]], face: 'calm' },
  victoire: { l: [[56, 122], [38, 96], [36, 62]], r: [[144, 122], [162, 96], [164, 62]], face: 'cheer' },
  garde: { l: [[56, 124], [50, 150], [80, 138]], r: [[144, 124], [150, 150], [120, 138]], face: 'focus', front: true },
  effort: { l: [[56, 124], [36, 140], [46, 116]], r: [[144, 124], [164, 140], [154, 116]], face: 'grit', front: true },
};

// Accessoires de la boutique, dessinés par-dessus la tête (ou le cou pour la chaîne).
const MASCOT_ACC = {
  casquette: () => `<path d="M64 54 C62 22 138 22 136 54 C120 48 80 48 64 54Z" fill="#e4002b" ${mStroke()}/><path d="M120 50 L160 54 C160 60 150 62 136 58Z" fill="#a3001f" ${mStroke(3.5)}/><circle cx="100" cy="30" r="3" fill="#fff"/>`,
  lunettes: () => `<g fill="#17132e" ${mStroke(3)}><rect x="75" y="64" width="24" height="15" rx="6"/><rect x="101" y="64" width="24" height="15" rx="6"/></g><path d="M99 69 L101 69 M69 68 L75 68 M125 68 L131 68" ${mStroke(3)}/><path d="M80 68 L86 68 M106 68 L112 68" stroke="#8fd3ff" stroke-width="2.5" stroke-linecap="round"/>`,
  oreilles: () => `<path d="M66 72 C62 30 138 30 134 72" fill="none" stroke="#2f6fd6" stroke-width="7"/><path d="M66 80 C74 104 126 104 134 80" fill="none" stroke="#2f6fd6" stroke-width="5"/><g fill="#2f6fd6" ${mStroke(3.5)}><ellipse cx="64" cy="72" rx="9" ry="12"/><ellipse cx="136" cy="72" rx="9" ry="12"/></g>`,
  couronne: () => `<path d="M76 30 L72 6 L86 18 L100 2 L114 18 L128 6 L124 30Z" fill="#f0c46c" ${mStroke(3.5)}/><circle cx="100" cy="20" r="3.5" fill="#e4002b" ${mStroke(2)}/>`,
};
const MASCOT_NECK_ACC = {
  chaine: () => `<path d="M86 110 C88 130 112 130 114 110" fill="none" stroke="#f0c46c" stroke-width="4.5" stroke-dasharray="4 2"/><circle cx="100" cy="129" r="5.5" fill="#f0c46c" ${mStroke(2.5)}/>`,
};
// Bras de la victoire « Biceps ».
const MASCOT_FLEX = { l: [[56, 122], [28, 112], [44, 84]], r: [[144, 122], [172, 112], [156, 84]], face: 'cheer' };

function mascotArm(pts, color, skin, side) {
  const [a, b, c] = pts;
  const d = `M${a[0]} ${a[1]} Q${b[0]} ${b[1]} ${c[0]} ${c[1]}`;
  return `<g class="m-arm m-arm-${side}"><path d="${d}" fill="none" stroke="${MASCOT_INK}" stroke-width="27" stroke-linecap="round"/>`
    + `<path d="${d}" fill="none" stroke="${color}" stroke-width="19" stroke-linecap="round"/>`
    + `<circle cx="${c[0]}" cy="${c[1]}" r="11" fill="${skin}" ${mStroke()}/></g>`;
}

// Le personnage en SVG. avatar : apparence ; beltId : ceinture ; outfit : tenue des coffres (gi, bandeau).
function mascotSvg(avatar, beltId, outfit, pose = 'idle', label = 'Personnage') {
  const a = sanitizeAvatar(avatar);
  const colorOf = (part, id) => avatarChoices(part).find((x) => x.id === id).color;
  const skin = colorOf('skin', a.skin);
  const hair = colorOf('hair', a.hair);
  const eyes = colorOf('eyes', a.eyes);
  const poseId = MASCOT_POSES[pose] ? pose : 'idle';
  const victory = outfit && outfit.victory ? outfit.victory : null;
  const p = poseId === 'victoire' && victory === 'vic_flex' ? MASCOT_FLEX : MASCOT_POSES[poseId];
  const gi = outfit && outfit.gi ? outfit.gi : { front: '#ffffff', back: '#d9d9ec' };
  const nogi = !!gi.nogi;
  const top = gi.front;
  const topD = gi.back || mascotShade(top, 0.8);
  const skinD = mascotShade(skin, 0.84);
  const legs = nogi ? (gi.shorts || MASCOT_INK) : top;
  const sleeve = nogi ? skin : top;
  const belt = (typeof BELT_COLORS === 'object' && BELT_COLORS[beltId]) || '#ffffff';
  const q = [];
  q.push('<ellipse cx="100" cy="252" rx="52" ry="7" fill="rgba(0,0,0,.28)"/>');
  q.push('<g class="m-body">');
  q.push(`<path d="M74 196 L70 244 L96 244 L99 200Z M101 200 L104 244 L130 244 L126 196Z" fill="${legs}" ${mStroke()}/>`);
  if (nogi) q.push(`<path d="M72 224 L70 244 L96 244 L97 224Z M103 224 L104 244 L130 244 L128 224Z" fill="${skin}" ${mStroke()}/>`);
  else q.push(`<path d="M118 200 L126 198 L130 244 L120 244Z" fill="${topD}" opacity=".8"/>`);
  q.push(`<path d="M66 244 C66 236 98 236 98 244 L98 250 L66 250Z M102 244 C102 236 134 236 134 244 L134 250 L102 250Z" fill="${skin}" ${mStroke()}/>`);
  if (!p.front) q.push(mascotArm(p.l, sleeve, skin, 'l'), mascotArm(p.r, sleeve, skin, 'r'));
  q.push(`<path d="M90 98 L90 116 L110 116 L110 98Z" fill="${skinD}" ${mStroke(3.5)}/>`);
  q.push(`<path d="M52 122 C54 112 72 108 100 108 C128 108 146 112 148 122 L136 200 C116 206 84 206 64 200Z" fill="${top}" ${mStroke()}/>`);
  q.push(`<path d="M128 112 C140 114 147 118 148 122 L136 200 C132 202 128 203 124 203Z" fill="${topD}" opacity=".85"/>`);
  if (!nogi) {
    q.push(`<path d="M86 109 L100 150 L114 109" fill="none" ${mStroke()}/><path d="M92 109 L100 132 L108 109Z" fill="${skinD}" ${mStroke(3)}/>`);
    q.push(`<path d="M86 109 L100 150 L103 143 L91 108Z" fill="${topD}"/>`);
    q.push(`<g class="m-belt"><path d="M63 166 L137 166 L136 178 L64 178Z" fill="${belt}" ${mStroke()}/>`
      + `<path d="M97 174 L86 198 L95 200 L101 178 M103 174 L116 196 L107 200 L99 178" fill="${belt}" ${mStroke(3.5)}/>`
      + `<rect x="92" y="163" width="16" height="18" rx="3" fill="${belt}" ${mStroke()}/></g>`);
  } else {
    q.push(`<path d="M86 110 C92 118 108 118 114 110" fill="none" ${mStroke()}/>`);
    q.push(`<path d="M60 150 L140 150" stroke="${topD}" stroke-width="9"/>`);
  }
  if (outfit && MASCOT_NECK_ACC[outfit.acc]) q.push(`<g class="m-acc m-acc-${outfit.acc}">${MASCOT_NECK_ACC[outfit.acc]()}</g>`);
  if (p.front) q.push(mascotArm(p.l, sleeve, skin, 'l'), mascotArm(p.r, sleeve, skin, 'r'));
  q.push('</g><g class="m-head">');
  if (MASCOT_HAIR_BACK[a.style]) q.push(MASCOT_HAIR_BACK[a.style](hair));
  q.push(`<path d="M68 62 C60 60 58 74 66 80 L69 80Z M132 62 C140 60 142 74 134 80 L131 80Z" fill="${skin}" ${mStroke(3.5)}/>`);
  q.push(`<path d="${MASCOT_HEAD}" fill="${skin}" ${mStroke()}/>`);
  q.push(`<path d="M124 40 C134 52 134 84 118 100 C126 84 128 60 124 40Z" fill="${skinD}"/>`);
  q.push(MASCOT_HAIR[a.style](hair));
  if (outfit && outfit.band) q.push(`<path class="band" d="M66 52 C82 46 118 46 134 52 L134 61 C118 55 82 55 66 61Z" fill="${outfit.band}" ${mStroke(3.5)}/><path d="M133 56 L150 50 L146 66Z" fill="${outfit.band}" ${mStroke(3)}/>`);
  const f = p.face;
  const eye = (x, dx) => (f === 'grit'
    ? `<path d="M${x - 8} 72 L${x + 8} 72" ${mStroke(4.5)}/>`
    : `<path d="M${x - 9} 72 C${x - 5} 68 ${x + 5} 68 ${x + 9} 72 C${x + 5} 77 ${x - 5} 77 ${x - 9} 72Z" fill="#fff" ${mStroke(2.5)}/>`
      + `<circle cx="${x + dx}" cy="72.5" r="3.8" fill="${eyes}"/><circle cx="${x + dx}" cy="72.5" r="1.7" fill="${MASCOT_INK}"/>`);
  q.push(`<g class="m-eyes">${eye(87, 1)}${eye(113, -1)}</g>`);
  q.push(f === 'cheer' ? `<path d="M77 61 L95 59 M105 59 L123 61" ${mStroke(5)}/>` : `<path d="M77 60 L96 65 M104 65 L123 60" ${mStroke(5)}/>`);
  q.push(`<path d="M99 76 L97 86 L102 86" fill="none" ${mStroke(2.5)}/>`);
  q.push({
    calm: `<path d="M92 94 C97 97 104 97 109 93" fill="none" ${mStroke(3.5)}/>`,
    focus: `<path d="M93 95 L107 95" ${mStroke(3.5)}/>`,
    cheer: `<path d="M89 91 C90 103 110 103 111 91Z" fill="#6b1a33" ${mStroke(3.5)}/><path d="M92 92 L108 92 L107 95 L93 95Z" fill="#fff"/>`,
    grit: `<rect x="89" y="90" width="22" height="9" rx="2" fill="#fff" ${mStroke(3)}/><path d="M94 90 V99 M100 90 V99 M106 90 V99" stroke="${MASCOT_INK}" stroke-width="1.8"/>`,
  }[f]);
  if (outfit && MASCOT_ACC[outfit.acc]) q.push(`<g class="m-acc m-acc-${outfit.acc}">${MASCOT_ACC[outfit.acc]()}</g>`);
  q.push('</g>');
  const safe = String(label).replace(/[<>&"]/g, '');
  return `<svg viewBox="16 -4 168 262" class="mascot figure" data-pose="${poseId}"${victory ? ` data-victory="${victory}"` : ''} role="img" aria-label="${safe}">${q.join('')}</svg>`;
}

// Mon apparence : les couleurs rares seulement si elles ont été achetées.
function myAvatar() {
  return sanitizeAvatar(settings.avatar, typeof loadChests === 'function' ? ownedItems(loadChests()) : []);
}
// Mon personnage : mon apparence, ma ceinture, ma tenue.
function myMascot(pose = 'idle', label = 'Ton personnage') {
  return mascotSvg(myAvatar(), figureBelt(), figureOutfit(), pose, label);
}
