/* Personnage en kimono qui montre le mouvement : squelette 2D vu de profil, tracé à l'encre.
   Une pose donne la hanche, l'angle du buste (0 = droit, + = penché vers l'avant ; le personnage
   regarde à droite), et où vont les mains et les pieds : coudes et genoux sont calculés
   (cinématique inverse à deux segments). L'animation passe d'une pose à l'autre en boucle. */

const FIG_GROUND = 150;
const FIG_LEN = { torso: 46, neck: 15, head: 11, ua: 25, fa: 23, th: 31, sh: 31 };
const FIG_INK = '#000000';

const figRad = (d) => (d * Math.PI) / 180;
const figAdd = (p, a, l) => [p[0] + Math.sin(figRad(a)) * l, p[1] + Math.cos(figRad(a)) * l];

// Les deux positions possibles du milieu d'un membre (coude, genou) entre root et une cible.
function figJointPair(root, target, a, b) {
  let dx = target[0] - root[0];
  let dy = target[1] - root[1];
  let d = Math.hypot(dx, dy) || 0.001;
  const max = a + b - 0.01;
  const min = Math.abs(a - b) + 0.01;
  const reach = Math.min(max, Math.max(min, d));
  const base = Math.atan2(dy, dx);
  const off = Math.acos((a * a + reach * reach - b * b) / (2 * a * reach));
  const c1 = [root[0] + a * Math.cos(base + off), root[1] + a * Math.sin(base + off)];
  const c2 = [root[0] + a * Math.cos(base - off), root[1] + a * Math.sin(base - off)];
  // Cible hors d'atteinte : la main ou le pied va le plus loin possible dans sa direction, le membre garde ses longueurs.
  dx /= d; dy /= d;
  const end = d > max || d < min ? [root[0] + dx * reach, root[1] + dy * reach] : target;
  return { c1, c2, end };
}

// Côté où plie le membre (+1 / -1) : à gauche ou à droite de la ligne root → cible.
const figSide = (root, end, joint) => ((end[0] - root[0]) * (joint[1] - root[1]) - (end[1] - root[1]) * (joint[0] - root[0]) >= 0 ? 1 : -1);

// Articulation du milieu (genou, coude). bend : f(orward), b(ack), u(p), d(own) ; side : côté imposé (+1 / -1).
// Sans côté imposé, un coude ou un genou ne passe jamais sous le sol s'il peut l'éviter.
function figJoint(root, target, a, b, bend, side = 0) {
  const { c1, c2, end } = figJointPair(root, target, a, b);
  let joint;
  if (side) joint = figSide(root, end, c1) === side ? c1 : c2;
  else {
    const pick = { f: (p) => p[0], b: (p) => -p[0], u: (p) => -p[1], d: (p) => p[1] }[bend] || ((p) => p[0]);
    joint = pick(c1) >= pick(c2) ? c1 : c2;
    const other = joint === c1 ? c2 : c1;
    if (joint[1] > FIG_GROUND + 1 && other[1] <= joint[1] - 2) joint = other;
  }
  return { joint, end, side: figSide(root, end, joint) };
}

// Pliure d'un membre : distance du coude ou du genou à la ligne racine → bout.
const figBendOf = (root, joint, end) => {
  const len = Math.hypot(end[0] - root[0], end[1] - root[1]) || 1;
  return Math.abs((end[0] - root[0]) * (joint[1] - root[1]) - (end[1] - root[1]) * (joint[0] - root[0])) / len;
};

// Membre en angles (racine → milieu, milieu → bout), pour passer d'une pose à l'autre sans casser le membre.
const figAngles = (root, joint, end) => [Math.atan2(joint[1] - root[1], joint[0] - root[0]), Math.atan2(end[1] - joint[1], end[0] - joint[0])];
const figTurn = (x, y, e) => { let d = y - x; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return x + d * e; };

function figTrunk(P) {
  const hip = P.hip;
  const t = P.t || 0;
  const sho = [hip[0] + Math.sin(figRad(t)) * FIG_LEN.torso, hip[1] - Math.cos(figRad(t)) * FIG_LEN.torso];
  let head = [sho[0] + Math.sin(figRad(t)) * FIG_LEN.neck, sho[1] - Math.cos(figRad(t)) * FIG_LEN.neck];
  // Allongé ou en pont : le cou plie pour que la tête reste posée au sol, au lieu de s'y enfoncer.
  const top = FIG_GROUND - FIG_LEN.head + 1;
  if (head[1] > top) {
    const dy = Math.min(FIG_LEN.neck, Math.max(-FIG_LEN.neck, top - sho[1]));
    const dx = Math.sqrt(FIG_LEN.neck ** 2 - dy ** 2) * (head[0] >= sho[0] ? 1 : -1);
    head = [sho[0] + dx, sho[1] + dy];
  }
  return { hip, sho, head };
}

const FIG_LIMBS = [
  { tgt: 'h1', bend: 'e1', dflt: 'b', root: 'sho', a: 'ua', b: 'fa', mid: 'el1', end: 'ha1' },
  { tgt: 'h2', bend: 'e2', dflt: 'b', root: 'sho', a: 'ua', b: 'fa', mid: 'el2', end: 'ha2' },
  { tgt: 'f1', bend: 'k1', dflt: 'f', root: 'hip', a: 'th', b: 'sh', mid: 'kn1', end: 'ft1' },
  { tgt: 'f2', bend: 'k2', dflt: 'f', root: 'hip', a: 'th', b: 'sh', mid: 'kn2', end: 'ft2' },
];

// Position de chaque articulation pour une pose donnée. Une pose mélangée (P.mix, voir blendPose) garde
// chaque coude et genou du même côté d'un bout à l'autre ; s'il doit changer de côté, le membre tourne
// au lieu de sauter.
// Point du cercle (centre c, rayon r) posé sur le tapis, le plus proche de p.
function figOnGround(c, r, p) {
  const dy = FIG_GROUND - c[1];
  if (Math.abs(dy) >= r) return [c[0], c[1] + Math.sign(dy) * r];
  const dx = Math.sqrt(r * r - dy * dy);
  return [p[0] >= c[0] ? c[0] + dx : c[0] - dx, FIG_GROUND];
}

function figurePoints(P) {
  const out = figTrunk(P);
  const ends = P.mix ? [figurePoints(P.mix.a), figurePoints(P.mix.b)] : null;
  for (const L of FIG_LIMBS) {
    const a = FIG_LEN[L.a];
    const b = FIG_LEN[L.b];
    const root = out[L.root];
    if (!ends) {
      const r = figJoint(root, P[L.tgt], a, b, P[L.bend] || L.dflt);
      out[L.mid] = r.joint; out[L.end] = r.end; out[L.mid + 'Side'] = r.side;
      out[L.mid + 'Bend'] = figBendOf(root, r.joint, r.end);
      continue;
    }
    const [pa, pb] = ends;
    // Un membre presque tendu dans une des deux poses peut changer de côté sans que ça se voie : on garde celui de l'autre.
    const sa = pa[L.mid + 'Side'];
    const sb = pb[L.mid + 'Side'];
    const straight = Math.min(pa[L.mid + 'Bend'], pb[L.mid + 'Bend']) < 4;
    // Main ou pied qui reste au même endroit : on garde un seul côté, sinon le membre balaie et l'appui glisse.
    const ta = P.mix.a[L.tgt];
    const tb = P.mix.b[L.tgt];
    const anchored = Math.hypot(ta[0] - tb[0], ta[1] - tb[1]) < 8;
    if (sa === sb || straight || anchored) {
      const side = sa === sb ? sa : (pa[L.mid + 'Bend'] >= pb[L.mid + 'Bend'] ? sa : sb);
      const r = figJoint(root, P[L.tgt], a, b, null, side);
      out[L.mid] = r.joint; out[L.end] = r.end; out[L.mid + 'Side'] = r.side;
    } else {
      const e = P.mix.e;
      const [a1, a2] = figAngles(pa[L.root], pa[L.mid], pa[L.end]);
      const [b1, b2] = figAngles(pb[L.root], pb[L.mid], pb[L.end]);
      const u = figTurn(a1, b1, e);
      const v = figTurn(a2, b2, e);
      out[L.mid] = [root[0] + Math.cos(u) * a, root[1] + Math.sin(u) * a];
      out[L.end] = [out[L.mid][0] + Math.cos(v) * b, out[L.mid][1] + Math.sin(v) * b];
      // Si l'interpolation fait passer le membre sous le tapis, on le pose dessus (sans saut : projection continue).
      if (out[L.mid][1] > FIG_GROUND) {
        out[L.mid] = figOnGround(root, a, out[L.mid]);
        out[L.end] = [out[L.mid][0] + Math.cos(v) * b, out[L.mid][1] + Math.sin(v) * b];
      }
      if (out[L.end][1] > FIG_GROUND) out[L.end] = figOnGround(out[L.mid], b, out[L.end]);
    }
  }
  return out;
}

const figMix = (p, q, e) => [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e];

// Mélange de deux poses, e de 0 à 1 (les réglages de pliure et l'accessoire suivent la plus proche).
function blendPose(a, b, e) {
  const out = { ...(e < 0.5 ? a : b) };
  out.t = (a.t || 0) + ((b.t || 0) - (a.t || 0)) * e;
  for (const k of ['hip', 'h1', 'h2', 'f1', 'f2']) out[k] = figMix(a[k], b[k], e);
  out.mix = { a, b, e };
  return out;
}

/* ---------- Poses ---------- */
const G = FIG_GROUND;
// Debout, bras le long du corps.
const STAND = { hip: [90, 90], t: 0, f1: [95, G], f2: [85, G], h1: [96, 92], h2: [86, 92] };
const pose = (over) => ({ ...STAND, ...over });
// À quatre pattes (genoux au sol)
const QUAD = { hip: [70, 108], t: 90, f1: [40, 148], f2: [36, 148], k1: 'd', k2: 'd', h1: [118, G], h2: [114, G] };
const HANG = { hip: [92, 84], t: 0, h1: [96, -8], h2: [88, -8], e1: 'f', e2: 'f', f1: [100, 142], f2: [92, 144], prop: 'pullbar' };
const HANG_TOP = { ...HANG, hip: [92, 58], f1: [82, 112], f2: [78, 110] };
const LIE = { hip: [100, 140], t: -90, f1: [160, 142], f2: [158, 144], h1: [96, 148], h2: [94, 148], e1: 'd', e2: 'd' };
const PLANK_UP = { hip: [80, 120], t: 72, f1: [25, G], f2: [26, G], k1: 'u', k2: 'u', h1: [126, G], h2: [122, G] };
const PLANK_DOWN = { ...PLANK_UP, hip: [84, 128], t: 82 };
const SQUAT = { hip: [72, 122], t: 35, f1: [95, G], f2: [85, G] };
// Assis sur un siège de machine, mains sur les cuisses.
const SEAT = { hip: [86, 119], t: 0, f1: [118, G], f2: [112, G], k1: 'u', k2: 'u', h1: [110, 116], h2: [104, 116], e1: 'd', e2: 'd', prop: 'seat' };

const FIGURE_POSES = {
  // Mobilité
  rotations: [pose({ h1: [96, -4], h2: [84, -4] }), pose({ h1: [138, 46], h2: [134, 50] }), pose({})],
  hanches_90_90: [
    { hip: [90, 140], t: -25, f1: [150, 146], k1: 'u', f2: [36, 146], k2: 'u', h1: [66, 145], h2: [62, 145] },
    { hip: [90, 140], t: 32, f1: [150, 146], k1: 'u', f2: [36, 146], k2: 'u', h1: [146, 128], h2: [140, 130] },
  ],
  ouverture_thoracique: [QUAD, { ...QUAD, t: 86, h1: [150, 112], e1: 'f' }, { ...QUAD, t: 82, h1: [124, 58], e1: 'f' }],
  dislocations_elastique: [
    pose({ h1: [138, 46], h2: [136, 48], prop: 'band' }), pose({ h1: [96, -4], h2: [90, -4], prop: 'band' }), pose({ h1: [56, 72], h2: [54, 74], prop: 'band' }),
  ],
  cossack: [
    pose({ hip: [90, 98], f1: [122, G], f2: [58, G], h1: [118, 74], h2: [116, 76] }),
    { hip: [70, 130], t: 18, f1: [128, 148], k1: 'u', f2: [60, G], h1: [112, 102], h2: [110, 104] },
  ],
  pigeon: [
    { hip: [95, 136], t: 45, f1: [100, 146], f2: [34, 146], k2: 'd', h1: [136, G], h2: [132, G] },
    { hip: [95, 136], t: 72, f1: [100, 146], f2: [34, 146], k2: 'd', h1: [152, G], h2: [148, G] },
  ],
  etirement_ischios: [
    pose({ hip: [88, 98], f1: [120, G], f2: [74, G], h1: [94, 94], h2: [90, 94], e1: 'b' }),
    pose({ hip: [84, 100], t: 70, f1: [120, G], f2: [74, G], h1: [124, 130], h2: [120, 132] }),
  ],
  etirement_pectoraux: [pose({ h1: [124, 26], e1: 'd', prop: 'wall' }), pose({ hip: [96, 90], t: 6, h1: [124, 26], e1: 'd', prop: 'wall' })],
  posture_enfant: [
    { ...QUAD, hip: [80, 108], f1: [48, 148], f2: [44, 148], h1: [126, G], h2: [122, G] },
    { ...QUAD, hip: [52, 125], t: 100, f1: [48, 148], f2: [44, 148], h1: [144, G], h2: [142, G] },
  ],
  etirement_avant_bras: [pose({ h1: [138, 48], h2: [128, 42], e2: 'd' }), pose({ h1: [138, 48], h2: [132, 56], e2: 'd' })],
  // Jambes
  squat_pdc: [pose({ h1: [136, 46], h2: [134, 48] }), { ...SQUAT, h1: [140, 72], h2: [138, 74] }],
  squat_goblet: [pose({ h1: [104, 60], h2: [102, 62], e1: 'd', e2: 'd', prop: 'kb' }), { ...SQUAT, t: 25, h1: [106, 96], h2: [104, 98], e1: 'd', e2: 'd', prop: 'kb' }],
  fentes_arriere: [pose({}), { hip: [88, 118], t: 0, f1: [112, G], f2: [40, G], k2: 'd', h1: [92, 120], h2: [86, 120] }],
  pont_fessier: [
    { hip: [78, 140], t: -95, f1: [120, G], f2: [116, G], k1: 'u', k2: 'u', h1: [78, 148], h2: [74, 148], e1: 'd', e2: 'd' },
    { hip: [78, 116], t: -125, f1: [120, G], f2: [116, G], k1: 'u', k2: 'u', h1: [82, 148], h2: [78, 148], e1: 'd', e2: 'd' },
  ],
  squat_bulgare: [
    { hip: [92, 92], t: 4, f1: [110, G], f2: [48, 106], k2: 'd', h1: [99, 94], h2: [93, 94], prop: 'bench-back db' },
    { hip: [86, 120], t: 14, f1: [110, G], f2: [48, 106], k2: 'd', h1: [99, 122], h2: [95, 122], prop: 'bench-back db' },
  ],
  sdt_roumain: [pose({ prop: 'db' }), pose({ hip: [80, 92], t: 75, h1: [124, 128], h2: [120, 128], prop: 'db' })],
  souleve_terre: [pose({ prop: 'bar' }), { hip: [72, 112], t: 55, f1: [95, G], f2: [85, G], h1: [108, 134], h2: [104, 134], prop: 'bar' }],
  squat_barre: [pose({ h1: [84, 46], h2: [80, 46], e1: 'd', e2: 'd', prop: 'bar-back' }), { ...SQUAT, h1: [90, 86], h2: [86, 86], e1: 'd', e2: 'd', prop: 'bar-back' }],
  copenhague: [
    { hip: [95, 130], t: -100, f1: [152, 108], f2: [150, 112], h1: [74, G], h2: [72, G], e1: 'd', e2: 'd', prop: 'bench' },
    { hip: [95, 118], t: -110, f1: [152, 108], f2: [150, 112], h1: [74, G], h2: [72, G], e1: 'd', e2: 'd', prop: 'bench' },
  ],
  nordic: [
    { hip: [110, 100], t: 0, f1: [78, 148], f2: [74, 148], k1: 'd', k2: 'd', h1: [106, 62], h2: [102, 62], e1: 'd', e2: 'd' },
    { hip: [124, 118], t: 58, f1: [78, 148], f2: [74, 148], k1: 'd', k2: 'd', h1: [170, 120], h2: [166, 122] },
  ],
  // Poussée
  pompes_inclinees: [
    { hip: [80, 110], t: 50, f1: [30, G], f2: [34, G], h1: [128, 120], h2: [124, 120], prop: 'bench-front' },
    { hip: [82, 118], t: 58, f1: [30, G], f2: [34, G], h1: [128, 120], h2: [124, 120], prop: 'bench-front' },
  ],
  pompes: [PLANK_UP, PLANK_DOWN],
  developpe_halteres: [
    { hip: [100, 116], t: -90, f1: [132, G], f2: [128, G], k1: 'u', k2: 'u', h1: [54, 68], h2: [50, 68], prop: 'bench-flat db' },
    { hip: [100, 116], t: -90, f1: [132, G], f2: [128, G], k1: 'u', k2: 'u', h1: [58, 102], h2: [54, 102], e1: 'd', e2: 'd', prop: 'bench-flat db' },
  ],
  developpe_militaire: [pose({ h1: [100, 38], h2: [96, 38], e1: 'd', e2: 'd', prop: 'db' }), pose({ h1: [94, -4], h2: [88, -4], prop: 'db' })],
  developpe_couche: [
    { hip: [100, 116], t: -90, f1: [132, G], f2: [128, G], k1: 'u', k2: 'u', h1: [54, 68], h2: [50, 68], prop: 'bench-flat bar' },
    { hip: [100, 116], t: -90, f1: [132, G], f2: [128, G], k1: 'u', k2: 'u', h1: [58, 102], h2: [54, 102], e1: 'd', e2: 'd', prop: 'bench-flat bar' },
  ],
  // Tirage
  rowing_haltere: [
    { hip: [80, 94], t: 78, f1: [106, G], f2: [62, G], h1: [124, 130], h2: [112, 120], prop: 'db' },
    { hip: [80, 94], t: 78, f1: [106, G], f2: [62, G], h1: [104, 100], h2: [112, 120], e1: 'u', prop: 'db' },
  ],
  face_pull: [pose({ h1: [136, 44], h2: [134, 46], prop: 'band-front' }), pose({ h1: [106, 26], h2: [104, 28], e1: 'u', e2: 'u', prop: 'band-front' })],
  rowing_inverse: [
    { hip: [80, 128], t: 70, f1: [30, G], f2: [34, G], k1: 'u', k2: 'u', h1: [124, 64], h2: [120, 64], prop: 'lowbar' },
    { hip: [84, 116], t: 62, f1: [30, G], f2: [34, G], k1: 'u', k2: 'u', h1: [124, 64], h2: [120, 64], prop: 'lowbar' },
  ],
  tractions_negatives: [HANG_TOP, HANG],
  tractions: [HANG, HANG_TOP],
  rowing_barre: [
    { hip: [80, 96], t: 65, f1: [100, G], f2: [92, G], h1: [124, 124], h2: [120, 124], prop: 'bar' },
    { hip: [80, 96], t: 65, f1: [100, G], f2: [92, G], h1: [110, 100], h2: [106, 100], e1: 'u', e2: 'u', prop: 'bar' },
  ],
  // Gainage
  planche: [
    { hip: [72, 130], t: 84, f1: [12, G], f2: [14, G], k1: 'u', k2: 'u', h1: [142, G], h2: [138, G], e1: 'd', e2: 'd' },
    { hip: [72, 126], t: 82, f1: [12, G], f2: [14, G], k1: 'u', k2: 'u', h1: [142, G], h2: [138, G], e1: 'd', e2: 'd' },
  ],
  planche_laterale: [
    { hip: [74, 132], t: 82, f1: [14, G], f2: [15, 146], k1: 'u', k2: 'u', h1: [118, 76], h2: [140, G], e1: 'f', e2: 'd' },
    { hip: [72, 124], t: 80, f1: [14, G], f2: [15, 146], k1: 'u', k2: 'u', h1: [118, 70], h2: [140, G], e1: 'f', e2: 'd' },
  ],
  dead_bug: [
    { ...LIE, h1: [54, 92], h2: [50, 92], f1: [131, 109], f2: [128, 111], k1: 'u', k2: 'u' },
    { ...LIE, h1: [8, 134], h2: [50, 92], f1: [160, 136], f2: [128, 111], k2: 'u' },
  ],
  bird_dog: [QUAD, { ...QUAD, h1: [164, 100], e1: 'u', f2: [10, 102], k2: 'u' }],
  pallof: [pose({ f1: [108, G], f2: [72, G], h1: [104, 60], h2: [102, 62], e1: 'd', e2: 'd', prop: 'band-side' }), pose({ f1: [108, G], f2: [72, G], h1: [138, 58], h2: [136, 60], prop: 'band-side' })],
  hollow: [
    { hip: [100, 142], t: -80, f1: [160, 128], f2: [158, 130], h1: [8, 124], h2: [10, 126] },
    { hip: [100, 142], t: -76, f1: [158, 122], f2: [156, 124], h1: [10, 118], h2: [12, 120] },
  ],
  releves_jambes: [HANG, { ...HANG, t: -6, f1: [154, 82], f2: [152, 86] }],
  turkish_getup: [
    { ...LIE, h1: [54, 92], h2: [80, 148], f1: [130, G], k1: 'u', f2: [160, 146], prop: 'kb-up' },
    { hip: [100, 140], t: -40, h1: [76, 56], h2: [48, 147], e2: 'd', f1: [130, G], k1: 'u', f2: [160, 146], prop: 'kb-up' },
    pose({ h1: [96, -4], prop: 'kb-up' }),
  ],
  // Grip
  suspension: [HANG, { ...HANG, f1: [104, 142], f2: [96, 144] }],
  farmer_walk: [
    pose({ hip: [88, 90], f1: [112, G], f2: [70, G], prop: 'db' }),
    pose({ hip: [92, 90], f1: [74, G], f2: [112, G], prop: 'db' }),
  ],
  suspension_serviette: [
    { ...HANG, hip: [92, 96], h1: [96, 4], h2: [88, 4], prop: 'pullbar towel' },
    { ...HANG, hip: [92, 96], h1: [96, 4], h2: [88, 4], f1: [104, 146], f2: [96, 148], prop: 'pullbar towel' },
  ],
  tractions_serviette: [
    { ...HANG, hip: [92, 96], h1: [96, 4], h2: [88, 4], f1: [100, 146], f2: [92, 148], prop: 'pullbar towel' },
    { ...HANG_TOP, hip: [92, 70], h1: [96, 4], h2: [88, 4], f1: [82, 124], f2: [78, 122], prop: 'pullbar towel' },
  ],
  // Puissance
  kb_swing: [
    { hip: [76, 94], t: 62, f1: [100, G], f2: [90, G], h1: [96, 118], h2: [94, 118], prop: 'kb' },
    pose({ h1: [136, 46], h2: [134, 48], prop: 'kb' }),
  ],
  squat_saute: [
    { ...SQUAT, h1: [58, 104], h2: [56, 106] },
    pose({ hip: [90, 66], f1: [95, 128], f2: [85, 126], h1: [96, -22], h2: [90, -22] }),
  ],
  pompes_explosives: [PLANK_DOWN, { ...PLANK_UP, hip: [78, 116], t: 66, h1: [134, 128], h2: [130, 130] }],
  sprawls: [
    pose({ hip: [90, 98], t: 15, h1: [128, 72], h2: [126, 74], f1: [110, G], f2: [70, G] }),
    { hip: [80, 122], t: 70, f1: [50, 136], f2: [56, 138], h1: [124, G], h2: [120, G], e1: 'u', e2: 'u' },
    { hip: [70, 140], t: 80, f1: [12, G], f2: [15, G], k1: 'u', k2: 'u', h1: [126, G], h2: [122, G] },
  ],
  shrimps: [
    { ...LIE, f1: [140, G], f2: [136, G], k1: 'u', k2: 'u', h1: [70, 98], h2: [66, 98] },
    { ...LIE, hip: [76, 140], t: -100, f1: [132, G], f2: [138, 146], k1: 'u', h1: [74, 128], h2: [70, 130] },
  ],
  releve_technique: [
    { hip: [90, 140], t: -30, h1: [112, 104], h2: [56, 146], e2: 'd', f1: [130, G], k1: 'u', f2: [132, 146] },
    { hip: [88, 124], t: -55, h1: [94, 86], h2: [46, 146], e2: 'd', f1: [118, G], f2: [44, G], k2: 'd' },
    pose({ hip: [88, 96], f1: [112, G], f2: [62, G], h1: [122, 46], h2: [118, 50], e1: 'd', e2: 'd' }),
  ],
  marche_ours: [
    { hip: [70, 100], t: 95, f1: [62, G], f2: [44, G], h1: [118, G], h2: [134, G] },
    { hip: [74, 100], t: 95, f1: [46, G], f2: [64, G], h1: [136, G], h2: [120, G] },
  ],
  pont_rotation: [
    { hip: [78, 116], t: -125, f1: [120, G], f2: [116, G], k1: 'u', k2: 'u', h1: [82, 148], h2: [78, 148], e1: 'd', e2: 'd' },
    { hip: [82, 108], t: -150, f1: [120, G], f2: [116, G], k1: 'u', k2: 'u', h1: [82, 148], h2: [22, 120], e1: 'd' },
  ],
  corde: [
    pose({ h1: [106, 88], h2: [102, 88], e1: 'b', e2: 'b', prop: 'rope' }),
    pose({ hip: [90, 80], f1: [95, 140], f2: [85, 140], h1: [106, 78], h2: [102, 78], prop: 'rope' }),
  ],
  burpees: [pose({ h1: [96, -2], h2: [90, -2] }), { hip: [74, 128], t: 60, f1: [95, G], f2: [85, G], h1: [124, G], h2: [120, G] }, { hip: [80, 116], t: 72, f1: [52, 138], f2: [48, 140], k1: 'u', k2: 'u', h1: [124, G], h2: [120, G] }, PLANK_UP],
  /* ---------- Catalogue des séances perso ---------- */
  // Salle : jambes
  presse_cuisses: [
    { hip: [66, 126], t: -55, f1: [104, 100], f2: [100, 104], k1: 'u', k2: 'u', h1: [70, 132], h2: [66, 132], e1: 'd', e2: 'd', prop: 'recline footplate' },
    { hip: [66, 126], t: -55, f1: [122, 82], f2: [118, 86], k1: 'u', k2: 'u', h1: [70, 132], h2: [66, 132], e1: 'd', e2: 'd', prop: 'recline footplate' },
  ],
  hack_squat: [
    pose({ t: 12, h1: [104, 40], h2: [100, 42], e1: 'd', e2: 'd', prop: 'recline' }),
    { hip: [78, 120], t: 18, f1: [100, G], f2: [94, G], h1: [96, 72], h2: [92, 74], e1: 'd', e2: 'd', prop: 'recline' },
  ],
  smith_squat: [
    pose({ h1: [84, 46], h2: [80, 46], e1: 'd', e2: 'd', prop: 'bar-back rail' }),
    { ...SQUAT, t: 30, h1: [90, 84], h2: [86, 84], e1: 'd', e2: 'd', prop: 'bar-back rail' },
  ],
  leg_extension: [
    { ...SEAT, f1: [116, G], f2: [112, G], prop: 'seat seat-back roller' },
    { ...SEAT, f1: [146, 108], f2: [142, 110], prop: 'seat seat-back roller' },
  ],
  leg_curl_assis: [
    { ...SEAT, f1: [146, 108], f2: [142, 110], prop: 'seat seat-back roller' },
    { ...SEAT, f1: [106, 146], f2: [102, 146], prop: 'seat seat-back roller' },
  ],
  leg_curl_allonge: [
    { hip: [78, 122], t: 90, f1: [20, 124], f2: [18, 126], k1: 'd', k2: 'd', h1: [150, 136], h2: [146, 136], e1: 'd', e2: 'd', prop: 'bench-under roller' },
    { hip: [78, 122], t: 90, f1: [58, 82], f2: [56, 84], k1: 'd', k2: 'd', h1: [150, 136], h2: [146, 136], e1: 'd', e2: 'd', prop: 'bench-under roller' },
  ],
  adducteurs_machine: [
    { ...SEAT, f1: [124, G], f2: [118, G], prop: 'seat seat-back' },
    { ...SEAT, f1: [114, 144], f2: [110, 144], prop: 'seat seat-back' },
  ],
  abducteurs_machine: [
    { ...SEAT, f1: [114, 144], f2: [110, 144], prop: 'seat seat-back' },
    { ...SEAT, f1: [126, G], f2: [120, G], prop: 'seat seat-back' },
  ],
  mollets_machine: [
    pose({ h1: [102, 40], h2: [98, 40], e1: 'd', e2: 'd' }),
    pose({ hip: [90, 82], h1: [102, 32], h2: [98, 32], e1: 'd', e2: 'd' }),
  ],
  hip_thrust: [
    { hip: [96, 140], t: -62, f1: [126, G], f2: [122, G], k1: 'u', k2: 'u', h1: [98, 132], h2: [94, 132], e1: 'd', e2: 'd', prop: 'bench-left bar-hip' },
    { hip: [96, 112], t: -88, f1: [126, G], f2: [122, G], k1: 'u', k2: 'u', h1: [98, 104], h2: [94, 104], e1: 'd', e2: 'd', prop: 'bench-left bar-hip' },
  ],
  fentes_halteres: [
    pose({ prop: 'db' }),
    { hip: [96, 118], t: 0, f1: [126, G], f2: [64, G], k2: 'd', h1: [100, 128], h2: [94, 128], prop: 'db' },
  ],
  montees_banc: [
    pose({ hip: [80, 90], f1: [118, 118], f2: [76, G], k1: 'u', prop: 'step' }),
    pose({ hip: [116, 58], f1: [120, 118], f2: [108, 112], k2: 'b', h1: [122, 60], h2: [112, 60], prop: 'step' }),
  ],
  // Salle : poussée
  chest_press: [
    { ...SEAT, h1: [110, 74], h2: [106, 76], e1: 'd', e2: 'd', prop: 'seat seat-back' },
    { ...SEAT, h1: [140, 72], h2: [136, 74], prop: 'seat seat-back' },
  ],
  developpe_incline: [
    { hip: [100, 122], t: -60, f1: [134, G], f2: [130, G], k1: 'u', k2: 'u', h1: [64, 48], h2: [60, 48], prop: 'recline db' },
    { hip: [100, 122], t: -60, f1: [134, G], f2: [130, G], k1: 'u', k2: 'u', h1: [72, 92], h2: [68, 92], e1: 'd', e2: 'd', prop: 'recline db' },
  ],
  pec_deck: [
    { ...SEAT, h1: [100, 60], h2: [96, 60], e1: 'd', e2: 'd', prop: 'seat seat-back' },
    { ...SEAT, h1: [128, 62], h2: [126, 64], e1: 'd', e2: 'd', prop: 'seat seat-back' },
  ],
  ecarte_poulie: [
    pose({ t: 12, f1: [112, G], f2: [74, G], h1: [76, 36], h2: [72, 36], e1: 'd', e2: 'd', prop: 'tower cable-hi' }),
    pose({ t: 12, f1: [112, G], f2: [74, G], h1: [130, 92], h2: [128, 94], prop: 'tower cable-hi' }),
  ],
  dips: [
    { hip: [92, 80], t: 0, f1: [72, 128], f2: [68, 130], k1: 'f', k2: 'f', h1: [98, 84], h2: [94, 84], e1: 'b', e2: 'b', prop: 'lowbar' },
    { hip: [88, 100], t: 8, f1: [66, 140], f2: [62, 142], k1: 'f', k2: 'f', h1: [98, 84], h2: [94, 84], e1: 'b', e2: 'b', prop: 'lowbar' },
  ],
  shoulder_press_machine: [
    { ...SEAT, h1: [104, 62], h2: [100, 62], e1: 'd', e2: 'd', prop: 'seat seat-back' },
    { ...SEAT, h1: [98, 14], h2: [94, 14], prop: 'seat seat-back' },
  ],
  elevations_laterales: [
    pose({ h1: [100, 94], h2: [94, 94], prop: 'db' }),
    pose({ h1: [140, 48], h2: [136, 50], prop: 'db' }),
  ],
  // Salle : tirage
  tirage_vertical: [
    { ...SEAT, h1: [100, 0], h2: [96, 0], prop: 'seat cable-up' },
    { ...SEAT, h1: [104, 46], h2: [100, 46], e1: 'd', e2: 'd', prop: 'seat cable-up' },
  ],
  tirage_horizontal: [
    { hip: [66, 130], t: 10, f1: [124, 140], f2: [120, 142], k1: 'u', k2: 'u', h1: [128, 102], h2: [124, 102], prop: 'seat-low tower cable-mid' },
    { hip: [66, 130], t: -8, f1: [124, 140], f2: [120, 142], k1: 'u', k2: 'u', h1: [92, 104], h2: [88, 104], e1: 'b', e2: 'b', prop: 'seat-low tower cable-mid' },
  ],
  tractions_assistees: [
    { ...HANG, f1: [72, 126], f2: [70, 128], k1: 'b', k2: 'b' },
    { ...HANG_TOP, f1: [72, 100], f2: [70, 102], k1: 'b', k2: 'b' },
  ],
  pullover_poulie: [
    pose({ t: 22, f1: [104, G], f2: [80, G], h1: [140, 18], h2: [136, 20], prop: 'tower cable-hi' }),
    pose({ t: 22, f1: [104, G], f2: [80, G], h1: [114, 100], h2: [110, 100], prop: 'tower cable-hi' }),
  ],
  face_pull_poulie: [
    pose({ h1: [136, 44], h2: [134, 46], prop: 'tower cable-mid' }),
    pose({ h1: [106, 26], h2: [104, 28], e1: 'u', e2: 'u', prop: 'tower cable-mid' }),
  ],
  oiseau: [
    { hip: [80, 94], t: 75, f1: [100, G], f2: [92, G], h1: [118, 132], h2: [114, 132], prop: 'db' },
    { hip: [80, 94], t: 75, f1: [100, G], f2: [92, G], h1: [116, 96], h2: [112, 96], e1: 'u', e2: 'u', prop: 'db' },
  ],
  shrugs: [pose({ h1: [98, 96], h2: [92, 96], prop: 'db' }), pose({ hip: [90, 88], h1: [98, 88], h2: [92, 88], prop: 'db' })],
  // Salle : bras
  curl_biceps: [pose({ h1: [98, 96], h2: [92, 96], prop: 'db' }), pose({ h1: [114, 58], h2: [110, 60], e1: 'b', e2: 'b', prop: 'db' })],
  curl_marteau: [pose({ h1: [98, 96], h2: [92, 96], prop: 'db' }), pose({ h1: [112, 54], h2: [108, 56], e1: 'b', e2: 'b', prop: 'db' })],
  curl_poulie: [
    pose({ h1: [102, 96], h2: [98, 96], prop: 'tower cable-lo' }),
    pose({ h1: [114, 58], h2: [110, 60], e1: 'b', e2: 'b', prop: 'tower cable-lo' }),
  ],
  triceps_poulie: [
    pose({ t: 8, h1: [112, 60], h2: [108, 62], e1: 'b', e2: 'b', prop: 'tower cable-hi' }),
    pose({ t: 8, h1: [108, 98], h2: [104, 98], prop: 'tower cable-hi' }),
  ],
  barre_front: [
    { hip: [100, 116], t: -90, f1: [132, G], f2: [128, G], k1: 'u', k2: 'u', h1: [54, 68], h2: [50, 68], prop: 'bench-flat bar' },
    { hip: [100, 116], t: -90, f1: [132, G], f2: [128, G], k1: 'u', k2: 'u', h1: [34, 92], h2: [30, 92], e1: 'u', e2: 'u', prop: 'bench-flat bar' },
  ],
  // Salle : gainage
  crunch_poulie: [
    { hip: [90, 112], t: 8, f1: [50, 148], f2: [46, 148], k1: 'd', k2: 'd', h1: [100, 56], h2: [96, 58], e1: 'd', e2: 'd', prop: 'tower cable-hi' },
    { hip: [90, 112], t: 72, f1: [50, 148], f2: [46, 148], k1: 'd', k2: 'd', h1: [130, 96], h2: [126, 98], e1: 'd', e2: 'd', prop: 'tower cable-hi' },
  ],
  woodchop: [
    pose({ f1: [108, G], f2: [70, G], h1: [140, 30], h2: [136, 32], prop: 'tower cable-hi' }),
    pose({ t: 20, f1: [108, G], f2: [70, G], h1: [70, 118], h2: [66, 118], prop: 'tower cable-hi' }),
  ],
  roue_abdos: [
    { hip: [70, 110], t: 55, f1: [30, 148], f2: [28, 148], k1: 'd', k2: 'd', h1: [110, G], h2: [106, G], prop: 'wheel' },
    { hip: [76, 128], t: 84, f1: [30, 148], f2: [28, 148], k1: 'd', k2: 'd', h1: [150, G], h2: [146, G], prop: 'wheel' },
  ],
  chaise_romaine: [
    { hip: [86, 88], t: 0, f1: [92, 148], f2: [88, 148], h1: [112, 50], h2: [108, 52], e1: 'd', e2: 'd', prop: 'recline' },
    { hip: [86, 92], t: 0, f1: [116, 112], f2: [112, 114], k1: 'u', k2: 'u', h1: [112, 50], h2: [108, 52], e1: 'd', e2: 'd', prop: 'recline' },
  ],
  extensions_lombaires: [
    { hip: [96, 98], t: 112, f1: [44, G], f2: [40, G], h1: [132, 112], h2: [128, 114], e1: 'd', e2: 'd', prop: 'hip-pad' },
    { hip: [96, 104], t: 62, f1: [44, G], f2: [40, G], h1: [124, 74], h2: [120, 76], e1: 'd', e2: 'd', prop: 'hip-pad' },
  ],
  // Salle : grip
  curl_poignets: [
    { ...SEAT, h1: [128, 114], h2: [124, 114], e1: 'd', e2: 'd', prop: 'seat db' },
    { ...SEAT, h1: [130, 104], h2: [126, 104], e1: 'd', e2: 'd', prop: 'seat db' },
  ],
  pince_disques: [pose({ h1: [98, 94], h2: [92, 94], prop: 'plates' }), pose({ h1: [98, 92], h2: [92, 92], prop: 'plates' })],
  // Salle : cardio et puissance
  rameur: [
    { hip: [86, 136], t: 22, f1: [118, 140], f2: [114, 140], k1: 'u', k2: 'u', h1: [128, 120], h2: [124, 120], prop: 'rower' },
    { hip: [60, 136], t: -18, f1: [122, 142], f2: [118, 142], k1: 'u', k2: 'u', h1: [86, 112], h2: [82, 112], e1: 'b', e2: 'b', prop: 'rower' },
  ],
  velo_assault: [
    { hip: [78, 96], t: 20, f1: [106, 140], f2: [96, 120], k1: 'u', k2: 'u', h1: [130, 78], h2: [120, 84], e1: 'd', e2: 'd', prop: 'bike' },
    { hip: [78, 96], t: 20, f1: [96, 120], f2: [106, 140], k1: 'u', k2: 'u', h1: [120, 84], h2: [130, 78], e1: 'd', e2: 'd', prop: 'bike' },
  ],
  tapis_fractionne: [
    { hip: [92, 86], t: 10, f1: [112, 146], f2: [62, 126], k2: 'b', h1: [78, 96], h2: [116, 70], e1: 'd', e2: 'd', prop: 'treadmill' },
    { hip: [92, 86], t: 10, f1: [62, 126], f2: [112, 146], k1: 'b', h1: [116, 70], h2: [78, 96], e1: 'd', e2: 'd', prop: 'treadmill' },
  ],
  battle_ropes: [
    { hip: [82, 108], t: 22, f1: [108, G], f2: [70, G], h1: [126, 98], h2: [122, 100], prop: 'ropes' },
    { hip: [82, 108], t: 22, f1: [108, G], f2: [70, G], h1: [126, 70], h2: [122, 72], prop: 'ropes' },
  ],
  traineau: [
    { hip: [76, 102], t: 62, f1: [100, G], f2: [42, G], k2: 'd', h1: [130, 86], h2: [126, 88], prop: 'sled' },
    { hip: [76, 102], t: 62, f1: [46, G], f2: [98, G], k1: 'd', h1: [130, 86], h2: [126, 88], prop: 'sled' },
  ],
  box_jump: [
    { hip: [62, 120], t: 32, f1: [84, G], f2: [78, G], h1: [40, 110], h2: [36, 110], prop: 'box' },
    { hip: [138, 74], t: 10, f1: [148, 112], f2: [142, 112], h1: [160, 60], h2: [156, 62], prop: 'box' },
  ],
  medball_slam: [
    pose({ h1: [98, -6], h2: [92, -6], prop: 'ball' }),
    { ...SQUAT, t: 55, h1: [128, 142], h2: [124, 142], prop: 'ball' },
  ],
  // Poids du corps
  pompes_genoux: [
    { hip: [76, 128], t: 66, f1: [34, 118], f2: [32, 120], k1: 'd', k2: 'd', h1: [122, G], h2: [118, G] },
    { hip: [78, 136], t: 78, f1: [34, 118], f2: [32, 120], k1: 'd', k2: 'd', h1: [122, G], h2: [118, G] },
  ],
  pompes_larges: [PLANK_UP, PLANK_DOWN],
  pompes_diamant: [{ ...PLANK_UP, h1: [118, G], h2: [116, G] }, { ...PLANK_DOWN, h1: [118, G], h2: [116, G] }],
  pompes_declinees: [
    { hip: [74, 112], t: 74, f1: [14, 114], f2: [12, 116], k1: 'u', k2: 'u', h1: [124, G], h2: [120, G], prop: 'box-left' },
    { hip: [78, 118], t: 84, f1: [14, 114], f2: [12, 116], k1: 'u', k2: 'u', h1: [124, G], h2: [120, G], prop: 'box-left' },
  ],
  pompes_piquees: [
    { hip: [80, 82], t: 140, f1: [44, G], f2: [40, G], h1: [118, G], h2: [114, G] },
    { hip: [82, 90], t: 152, f1: [44, G], f2: [40, G], h1: [118, G], h2: [114, G] },
  ],
  dips_chaise: [
    { hip: [78, 108], t: 0, f1: [138, G], f2: [134, G], k1: 'u', k2: 'u', h1: [62, 110], h2: [58, 110], e1: 'b', e2: 'b', prop: 'chair-left' },
    { hip: [78, 130], t: 0, f1: [138, G], f2: [134, G], k1: 'u', k2: 'u', h1: [62, 110], h2: [58, 110], e1: 'b', e2: 'b', prop: 'chair-left' },
  ],
  rowing_porte: [
    { hip: [70, 108], t: -32, f1: [110, G], f2: [106, G], h1: [130, 66], h2: [128, 68], prop: 'wall' },
    { hip: [84, 98], t: -12, f1: [110, G], f2: [106, G], h1: [130, 66], h2: [128, 68], e1: 'd', e2: 'd', prop: 'wall' },
  ],
  ytw_sol: [
    { hip: [74, 140], t: 92, f1: [14, G], f2: [12, G], h1: [152, 146], h2: [148, 146] },
    { hip: [74, 140], t: 92, f1: [14, G], f2: [12, G], h1: [150, 126], h2: [146, 126] },
  ],
  fentes_avant: [pose({}), { hip: [96, 118], t: 0, f1: [128, G], f2: [64, G], k2: 'd', h1: [100, 120], h2: [94, 120] }],
  squat_sumo: [pose({ h1: [104, 74], h2: [100, 74], e1: 'd', e2: 'd' }), { ...SQUAT, t: 20, hip: [80, 124], h1: [104, 104], h2: [100, 104], e1: 'd', e2: 'd' }],
  chaise_murale: [
    { hip: [62, 118], t: 0, f1: [94, G], f2: [90, G], k1: 'u', k2: 'u', h1: [88, 116], h2: [84, 116], prop: 'wall-back' },
    { hip: [62, 119], t: 0, f1: [94, G], f2: [90, G], k1: 'u', k2: 'u', h1: [88, 117], h2: [84, 117], prop: 'wall-back' },
  ],
  mollets_pdc: [pose({ h1: [124, 62], h2: [92, 92], e1: 'd', prop: 'wall' }), pose({ hip: [90, 82], h1: [124, 54], h2: [92, 84], e1: 'd', prop: 'wall' })],
  pont_une_jambe: [
    { hip: [78, 140], t: -95, f1: [120, G], f2: [140, 112], k1: 'u', h1: [78, 148], h2: [74, 148], e1: 'd', e2: 'd' },
    { hip: [78, 116], t: -125, f1: [120, G], f2: [138, 84], k1: 'u', h1: [82, 148], h2: [78, 148], e1: 'd', e2: 'd' },
  ],
  pistol_assiste: [
    pose({ f2: [120, 136], k2: 'u', h1: [128, 64], h2: [124, 66] }),
    { hip: [78, 130], t: 42, f1: [95, G], f2: [146, 134], h1: [136, 84], h2: [132, 86] },
  ],
  superman: [
    { hip: [80, 140], t: 92, f1: [18, G], f2: [16, G], h1: [160, 146], h2: [156, 146] },
    { hip: [80, 140], t: 86, f1: [20, 134], f2: [18, 136], h1: [158, 124], h2: [154, 124] },
  ],
  crunchs: [
    { hip: [100, 142], t: -92, f1: [136, G], f2: [132, G], k1: 'u', k2: 'u', h1: [50, 132], h2: [46, 132], e1: 'u', e2: 'u' },
    { hip: [100, 142], t: -58, f1: [136, G], f2: [132, G], k1: 'u', k2: 'u', h1: [66, 106], h2: [62, 106], e1: 'u', e2: 'u' },
  ],
  v_ups: [
    { hip: [96, 142], t: -92, f1: [156, 146], f2: [154, 148], h1: [4, 140], h2: [8, 140], e1: 'u', e2: 'u' },
    { hip: [96, 142], t: -40, f1: [146, 98], f2: [144, 100], h1: [140, 94], h2: [136, 96] },
  ],
  russian_twist: [
    { hip: [90, 142], t: -28, f1: [142, 126], f2: [138, 128], k1: 'u', k2: 'u', h1: [126, 106], h2: [116, 110], e1: 'd', e2: 'd' },
    { hip: [90, 142], t: -28, f1: [142, 126], f2: [138, 128], k1: 'u', k2: 'u', h1: [96, 116], h2: [88, 118], e1: 'd', e2: 'd' },
  ],
  ciseaux: [
    { hip: [96, 142], t: -92, f1: [156, 120], f2: [158, 138], h1: [88, 148], h2: [84, 148], e1: 'd', e2: 'd' },
    { hip: [96, 142], t: -92, f1: [158, 138], f2: [156, 120], h1: [88, 148], h2: [84, 148], e1: 'd', e2: 'd' },
  ],
  touches_epaules: [PLANK_UP, { ...PLANK_UP, h1: [110, 112], e1: 'd' }],
  bear_hold: [
    { hip: [70, 110], t: 88, f1: [40, G], f2: [36, G], k1: 'd', k2: 'd', h1: [118, G], h2: [114, G] },
    { hip: [70, 108], t: 87, f1: [40, G], f2: [36, G], k1: 'd', k2: 'd', h1: [118, G], h2: [114, G] },
  ],
  mountain_climbers: [
    { ...PLANK_UP, f1: [86, 138], k1: 'd' },
    { ...PLANK_UP, f2: [86, 138], k2: 'd' },
  ],
  jumping_jacks: [pose({ h1: [98, 94], h2: [92, 94] }), pose({ hip: [90, 84], f1: [98, 144], f2: [82, 144], h1: [104, -10], h2: [96, -10] })],
  montees_genoux: [
    pose({ f1: [104, 118], k1: 'u', h1: [80, 96], h2: [110, 70], e2: 'd' }),
    pose({ f2: [104, 118], k2: 'u', h1: [110, 70], h2: [80, 96], e1: 'd' }),
  ],
  inchworm: [
    { hip: [90, 92], t: 118, f1: [95, G], f2: [85, G], h1: [116, G], h2: [112, G] },
    { ...PLANK_UP, h1: [126, G], h2: [122, G] },
  ],
  fentes_sautees: [
    { hip: [92, 118], t: 0, f1: [124, G], f2: [60, G], k2: 'd', h1: [80, 110], h2: [108, 96] },
    pose({ hip: [92, 76], f1: [104, 136], f2: [80, 134], h1: [100, 60], h2: [86, 96] }),
    { hip: [92, 118], t: 0, f1: [60, G], f2: [124, G], k1: 'd', h1: [108, 96], h2: [80, 110] },
  ],
  sauts_patineur: [
    { hip: [86, 98], t: 30, f1: [100, G], f2: [60, 128], k2: 'b', h1: [118, 96], h2: [70, 90] },
    { hip: [96, 98], t: 30, f1: [60, 128], f2: [104, G], k1: 'b', h1: [70, 90], h2: [118, 96] },
  ],
};
// Pose de victoire (tenue, coffre ouvert) : debout, bras levés en V.
const FIGURE_VICTORY = pose({ h1: [122, 2], h2: [80, 2], e1: 'd', e2: 'd' });
// Coach de l'écran Séance : en garde qui sautille, ou bras levés quand la journée est validée.
const GUARD = { hip: [90, 92], t: 4, f1: [106, G], f2: [76, G], h1: [114, 58], h2: [106, 64], e1: 'd', e2: 'd' };
const FIGURE_COACH = [GUARD, { ...GUARD, hip: [90, 96], h1: [114, 62], h2: [106, 68] }];
const FIGURE_COACH_HAPPY = [FIGURE_VICTORY, pose({ hip: [90, 95], h1: [118, 10], h2: [84, 10], e1: 'd', e2: 'd' })];
const FIGURE_FALLBACK = [pose({}), pose({ h1: [118, 70], h2: [114, 72] })];

function figurePoses(exId) {
  return FIGURE_POSES[exId] || FIGURE_FALLBACK;
}

/* ---------- Dessin ---------- */
const BELT_COLORS = { blanche: '#ffffff', bleue: '#1d3bff', violette: '#6b2fbf', marron: '#7a4a2a', noire: '#000000' };

// Accessoires dessinés derrière le personnage (bancs, murs, machines, câbles).
const FIG_BEHIND = /^(bench.*|wall.*|lowbar|recline|rail|seat.*|tower|cable-.*|hip-pad|rower|bike|treadmill|box.*|step|chair-left)$/;

function figProp(kind, j) {
  const out = [];
  const has = (w) => kind.split(' ').includes(w);
  const ink = `stroke="${FIG_INK}" stroke-linecap="round"`;
  if (has('pullbar')) out.push(`<line x1="20" y1="${(j.ha1[1]).toFixed(1)}" x2="180" y2="${(j.ha1[1]).toFixed(1)}" ${ink} stroke-width="6"/>`);
  if (has('lowbar')) out.push(`<line x1="${(j.ha1[0] - 30).toFixed(1)}" y1="${j.ha1[1].toFixed(1)}" x2="${(j.ha1[0] + 30).toFixed(1)}" y2="${j.ha1[1].toFixed(1)}" ${ink} stroke-width="6"/><line x1="${(j.ha1[0] + 26).toFixed(1)}" y1="${j.ha1[1].toFixed(1)}" x2="${(j.ha1[0] + 26).toFixed(1)}" y2="${FIG_GROUND}" ${ink} stroke-width="4"/>`);
  if (has('towel')) out.push(`<line x1="${j.ha1[0].toFixed(1)}" y1="${(j.ha1[1] - 12).toFixed(1)}" x2="${j.ha1[0].toFixed(1)}" y2="${j.ha1[1].toFixed(1)}" stroke="#ffffff" stroke-width="7"/><line x1="${(j.ha1[0] - 4).toFixed(1)}" y1="${(j.ha1[1] - 12).toFixed(1)}" x2="${(j.ha1[0] - 4).toFixed(1)}" y2="${j.ha1[1].toFixed(1)}" ${ink} stroke-width="2"/>`);
  if (has('bar') || has('bar-back')) {
    const c = has('bar-back') ? [j.sho[0] - 4, j.sho[1] + 2] : j.ha1;
    out.push(`<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="15" fill="${FIG_INK}"/><circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="5" fill="#ffffff"/>`);
  }
  if (has('db')) for (const h of [j.ha1, j.ha2]) out.push(`<rect x="${(h[0] - 9).toFixed(1)}" y="${(h[1] - 4).toFixed(1)}" width="18" height="8" rx="2" fill="${FIG_INK}"/>`);
  if (has('kb') || has('kb-up')) {
    const h = j.ha1;
    out.push(`<circle cx="${h[0].toFixed(1)}" cy="${(h[1] + (has('kb-up') ? -9 : 9)).toFixed(1)}" r="8" fill="${FIG_INK}"/>`);
  }
  if (has('band') || has('band-front') || has('band-side')) out.push(`<line x1="${j.ha1[0].toFixed(1)}" y1="${j.ha1[1].toFixed(1)}" x2="${has('band') ? j.ha2[0].toFixed(1) : '196'}" y2="${has('band') ? (j.ha2[1] - 3).toFixed(1) : '70'}" stroke="#1d3bff" stroke-width="3"/>`);
  if (has('footplate')) out.push(`<line x1="${(j.ft1[0] - 6).toFixed(1)}" y1="${(j.ft1[1] - 24).toFixed(1)}" x2="${(j.ft1[0] + 20).toFixed(1)}" y2="${(j.ft1[1] + 10).toFixed(1)}" ${ink} stroke-width="7"/>`);
  if (has('roller')) out.push(`<circle cx="${j.ft1[0].toFixed(1)}" cy="${(j.ft1[1] - 4).toFixed(1)}" r="7" fill="${FIG_INK}"/>`);
  if (has('bar-hip')) out.push(`<circle cx="${j.hip[0].toFixed(1)}" cy="${(j.hip[1] - 10).toFixed(1)}" r="15" fill="${FIG_INK}"/><circle cx="${j.hip[0].toFixed(1)}" cy="${(j.hip[1] - 10).toFixed(1)}" r="5" fill="#ffffff"/>`);
  if (has('plates')) for (const h of [j.ha1, j.ha2]) out.push(`<rect x="${(h[0] - 3).toFixed(1)}" y="${(h[1] - 2).toFixed(1)}" width="7" height="24" rx="2" fill="${FIG_INK}"/>`);
  if (has('ball')) out.push(`<circle cx="${j.ha1[0].toFixed(1)}" cy="${(j.ha1[1] - 4).toFixed(1)}" r="11" fill="${FIG_INK}"/><path d="M${(j.ha1[0] - 11).toFixed(1)} ${(j.ha1[1] - 4).toFixed(1)}h22" stroke="#ffffff" stroke-width="2"/>`);
  if (has('wheel')) out.push(`<circle cx="${j.ha1[0].toFixed(1)}" cy="${FIG_GROUND - 8}" r="9" fill="${FIG_INK}"/><circle cx="${j.ha1[0].toFixed(1)}" cy="${FIG_GROUND - 8}" r="3" fill="#ffffff"/>`);
  if (has('sled')) out.push(`<rect x="${(j.ha1[0] + 4).toFixed(1)}" y="${FIG_GROUND - 24}" width="40" height="24" rx="3" fill="${FIG_INK}"/><line x1="${j.ha1[0].toFixed(1)}" y1="${j.ha1[1].toFixed(1)}" x2="${(j.ha1[0] + 10).toFixed(1)}" y2="${FIG_GROUND - 20}" ${ink} stroke-width="5"/>`);
  if (has('ropes')) {
    const h = j.ha1;
    out.push(`<path d="M${h[0].toFixed(1)} ${h[1].toFixed(1)} q 14 ${(h[1] < 85 ? 30 : -24)} 28 ${(FIG_GROUND - 20 - h[1]) / 2 + 4} t 28 ${((FIG_GROUND - 20 - h[1]) / 2).toFixed(1)} t 24 16" fill="none" stroke="${FIG_INK}" stroke-width="4" stroke-linecap="round"/>`);
  }
  if (has('wall')) out.push(`<rect x="${(j.ha1[0] + 2).toFixed(1)}" y="20" width="10" height="${FIG_GROUND - 20}" fill="${FIG_INK}"/>`);
  if (has('rope')) out.push(`<path d="M${j.ha1[0].toFixed(1)} ${j.ha1[1].toFixed(1)} C ${(j.ha1[0] + 34).toFixed(1)} ${FIG_GROUND + 6} ${(j.ha2[0] - 60).toFixed(1)} ${FIG_GROUND + 6} ${j.ha2[0].toFixed(1)} ${j.ha2[1].toFixed(1)}" fill="none" stroke="${FIG_INK}" stroke-width="2.5"/>`);
  if (has('bench') || has('bench-back') || has('bench-flat') || has('bench-front')) {
    let x = 150;
    let y = 112;
    let w = 40;
    if (has('bench-back')) { x = j.ft2[0] - 20; y = j.ft2[1] + 6; }
    if (has('bench-front')) { x = j.ha1[0] - 20; y = j.ha1[1] + 4; }
    if (has('bench-flat')) { x = j.sho[0] - 10; y = j.hip[1] + 12; w = 80; }
    if (has('bench')) { x = j.ft1[0] - 20; y = j.ft1[1] + 6; }
    out.unshift(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="8" fill="${FIG_INK}"/><rect x="${(x + 6).toFixed(1)}" y="${y.toFixed(1)}" width="5" height="${(FIG_GROUND - y).toFixed(1)}" fill="${FIG_INK}"/><rect x="${(x + w - 11).toFixed(1)}" y="${y.toFixed(1)}" width="5" height="${(FIG_GROUND - y).toFixed(1)}" fill="${FIG_INK}"/>`);
  }
  out.unshift(...figGymProps(has, j));
  return out.join('');
}

// Matériel de salle : sièges, poulies, machines de cardio. Dessins simples à l'encre, comme le reste.
function figGymProps(has, j) {
  const f = (v) => v.toFixed(1);
  const ink = FIG_INK;
  const rect = (x, y, w, h, rx = 0) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${rx}" fill="${ink}"/>`;
  const line = (a, b, w, color = ink) => `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
  const out = [];
  if (has('seat')) out.push(rect(j.hip[0] - 22, j.hip[1] + 8, 44, 7, 3), rect(j.hip[0] - 3, j.hip[1] + 12, 6, FIG_GROUND - j.hip[1] - 12));
  if (has('seat-low')) out.push(rect(j.hip[0] - 22, j.hip[1] + 8, 44, 7, 3), rect(10, FIG_GROUND - 4, 170, 4));
  if (has('seat-back')) out.push(line([j.hip[0] - 20, j.hip[1] + 10], [j.hip[0] - 20, j.hip[1] - 50], 7));
  if (has('recline')) {
    // Dossier le long du dos (presse, banc incliné, hack squat).
    const dx = j.sho[0] - j.hip[0];
    const dy = j.sho[1] - j.hip[1];
    const n = Math.hypot(dx, dy) || 1;
    const off = [(-dy / n) * -14, (dx / n) * -14];
    const a = [j.hip[0] + off[0] - (dx / n) * 8, j.hip[1] + off[1] - (dy / n) * 8];
    const b = [j.sho[0] + off[0] + (dx / n) * 6, j.sho[1] + off[1] + (dy / n) * 6];
    out.push(line(a, b, 8), line([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(a[0] + b[0]) / 2, FIG_GROUND], 5));
  }
  if (has('bench-under')) {
    const x0 = Math.min(j.hip[0], j.sho[0]) - 34;
    const x1 = Math.max(j.hip[0], j.sho[0]) + 8;
    const y = Math.max(j.hip[1], j.sho[1]) + 12;
    out.push(rect(x0, y, x1 - x0, 8), rect(x0 + 8, y, 5, FIG_GROUND - y), rect(x1 - 13, y, 5, FIG_GROUND - y));
  }
  if (has('bench-left')) out.push(rect(10, 118, 46, 8), rect(18, 118, 5, FIG_GROUND - 118), rect(44, 118, 5, FIG_GROUND - 118));
  if (has('step')) out.push(rect(98, 120, 48, FIG_GROUND - 120, 3));
  if (has('box-left')) out.push(rect(2, 118, 44, FIG_GROUND - 118, 3));
  if (has('chair-left')) out.push(rect(30, 112, 40, 7, 2), rect(32, 112, 5, FIG_GROUND - 112), rect(63, 112, 5, FIG_GROUND - 112), rect(30, 70, 5, 44));
  if (has('wall-back')) out.push(rect(j.hip[0] - 26, 20, 10, FIG_GROUND - 20));
  if (has('box')) out.push(rect(122, 116, 48, FIG_GROUND - 116, 3));
  if (has('hip-pad')) out.push(rect(j.hip[0] - 8, j.hip[1] + 6, 16, 8, 3), line([j.hip[0], j.hip[1] + 12], [j.hip[0] - 30, FIG_GROUND], 5), rect(30, FIG_GROUND - 6, 28, 6));
  if (has('rail')) out.push(line([j.sho[0] - 18, 0], [j.sho[0] - 18, FIG_GROUND], 4));
  if (has('tower')) out.push(rect(178, 6, 14, FIG_GROUND - 6, 3), `<circle cx="178" cy="14" r="5" fill="#ffffff" stroke="${ink}" stroke-width="3"/>`);
  const cable = (to) => line(to, j.ha1, 2.5, '#1d3bff');
  if (has('cable-hi')) out.push(cable([178, 14]));
  if (has('cable-lo')) out.push(cable([178, 140]));
  if (has('cable-mid')) out.push(cable([178, j.ha1[1]]));
  if (has('cable-up')) out.push(line([j.ha1[0] - 26, j.ha1[1]], [j.ha1[0] + 22, j.ha1[1]], 5), line([j.ha1[0] - 2, j.ha1[1]], [j.ha1[0] - 2, -28], 2.5, '#1d3bff'));
  if (has('rower')) {
    out.push(rect(14, FIG_GROUND - 5, 170, 5), `<circle cx="172" cy="128" r="16" fill="${ink}"/>`, line([172, 128], j.ha1, 2.5, '#1d3bff'));
    out.push(rect(j.hip[0] - 16, j.hip[1] + 6, 32, 6, 3));
  }
  if (has('bike')) {
    out.push(`<circle cx="152" cy="126" r="22" fill="none" stroke="${ink}" stroke-width="6"/>`);
    out.push(rect(j.hip[0] - 14, j.hip[1] + 6, 28, 6, 3), line([j.hip[0], j.hip[1] + 10], [100, 132], 6), line([100, 132], [152, 126], 6), line([100, 132], [100, FIG_GROUND], 6), line([152, 126], [134, 74], 5));
  }
  if (has('treadmill')) out.push(rect(20, FIG_GROUND - 6, 150, 6, 3), line([158, FIG_GROUND - 4], [148, 70], 5), line([148, 70], [128, 70], 5));
  return out;
}

// Dessin SVG (contenu) d'une pose.
const figGround = () => `<line x1="0" y1="${FIG_GROUND + 3}" x2="200" y2="${FIG_GROUND + 3}" stroke="${FIG_INK}" stroke-width="3"/>`;
// Nouveau modèle (étape 127) : un athlète en volumes, comme une planche d'anatomie encrée.
// Chaque segment est une forme pleine (épaule, biceps, cuisse, mollet), peau colorée, kimono par-dessus.
const FIG_SKIN = '#f2c9a5';
const FIG_SKIN_FAR = '#c99a78';
const FIG_LINE = 2.2;

const figP = (q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
// Contour fermé lissé (Catmull-Rom → Bézier) passant par tous les points.
function figSmooth(pts) {
  const n = pts.length;
  let d = `M${figP(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${figP(c1)} ${figP(c2)} ${figP(p2)}`;
  }
  return d + 'Z';
}

// Segment de membre de a à b : profil [position 0..1, rayon côté 1, rayon côté 2], bouts arrondis.
function figSegPath(a, b, prof) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01;
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const n = [-u[1], u[0]];
  const at = (f, r) => [a[0] + u[0] * f * L + n[0] * r, a[1] + u[1] * f * L + n[1] * r];
  const first = prof[0];
  const last = prof[prof.length - 1];
  const pts = [];
  for (const [f, r1] of prof) pts.push(at(f, r1));
  pts.push([b[0] + u[0] * (last[1] + last[2]) * 0.42, b[1] + u[1] * (last[1] + last[2]) * 0.42]);
  for (const [f, , r2] of [...prof].reverse()) pts.push(at(f, -r2));
  pts.push([a[0] - u[0] * (first[1] + first[2]) * 0.42, a[1] - u[1] * (first[1] + first[2]) * 0.42]);
  return figSmooth(pts);
}
const figShape = (d, fill, cls = '') => `<path${cls ? ` class="${cls}"` : ''} d="${d}" fill="${fill}" stroke="${FIG_INK}" stroke-width="${FIG_LINE}" stroke-linejoin="round"/>`;
const figLine = (pts, w = 1.4, color = FIG_INK) => `<polyline points="${pts.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>`;

// Profils des muscles (rayons en unités du dessin).
const FIG_PROF = {
  upper: [[0, 8.6, 8.4], [0.2, 9.6, 8.8], [0.55, 7.6, 7.2], [1, 5.6, 5.2]],
  fore: [[0, 5.6, 5.2], [0.26, 6.6, 5.8], [0.7, 4.4, 4], [1, 3.5, 3.3]],
  thigh: [[0, 11.4, 11.4], [0.3, 11.8, 10.8], [0.7, 8.6, 8.2], [1, 6.6, 6.4]],
  shin: [[0, 6.4, 6.4], [0.26, 6, 8.6], [0.62, 4.8, 5.4], [1, 3.6, 3.6]],
  neck: [[0, 6.4, 6.4], [1, 5.2, 5.2]],
};

// Muscle dessiné : la forme et un trait de séparation au milieu (biceps / triceps, quadriceps…).
// Ombre : la moitié du membre tournée vers le bas (lumière d'en haut), en plus sombre.
function figShade(a, b, prof) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01;
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const n = [-u[1], u[0]];
  const sgn = n[1] > 0 || (n[1] === 0 && n[0] < 0) ? 1 : -1;
  const pts = prof.map(([f, r1, r2]) => {
    const r = (sgn > 0 ? r1 : r2) * 0.92;
    return [a[0] + u[0] * f * L + n[0] * r * sgn, a[1] + u[1] * f * L + n[1] * r * sgn];
  });
  const back = [...prof].reverse().map(([f, r1, r2]) => {
    const r = (sgn > 0 ? r1 : r2) * 0.15;
    return [a[0] + u[0] * f * L + n[0] * r * sgn, a[1] + u[1] * f * L + n[1] * r * sgn];
  });
  return `<path d="${figSmooth([...pts, ...back])}" fill="#1b1030" opacity="0.16"/>`;
}

function figMuscle(a, b, prof, fill, detail) {
  let out = figShape(figSegPath(a, b, prof), fill) + figShade(a, b, prof);
  if (detail) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const n = [-u[1], u[0]];
    const q = (f, o) => [a[0] + u[0] * f * L + n[0] * o, a[1] + u[1] * f * L + n[1] * o];
    out += figLine([q(0.25, detail), q(0.5, detail * 1.15), q(0.72, detail * 0.6)]);
  }
  return out;
}

// Main : une moufle arrondie dans le prolongement de l'avant-bras.
function figHand(el, ha, far) {
  const dx = ha[0] - el[0];
  const dy = ha[1] - el[1];
  const n = Math.hypot(dx, dy) || 1;
  const c = [ha[0] + (dx / n) * 3, ha[1] + (dy / n) * 3];
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  return `<ellipse class="fig-hand" cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" rx="5.4" ry="4.2" transform="rotate(${ang.toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)})" fill="${far ? FIG_SKIN_FAR : FIG_SKIN}" stroke="${FIG_INK}" stroke-width="${FIG_LINE}"/>`;
}

// Pied nu : talon, voûte et orteils vers l'avant du tibia (le personnage regarde à droite).
function figFoot(kn, ft, far) {
  const dx = ft[0] - kn[0];
  const dy = ft[1] - kn[1];
  const n = Math.hypot(dx, dy) || 1;
  const u = [dx / n, dy / n];
  const f = [u[1], -u[0]]; // vers les orteils
  const at = (a, b) => [ft[0] + f[0] * a + u[0] * b, ft[1] + f[1] * a + u[1] * b];
  const pts = [at(-3.5, -2), at(-4.5, 2.2), at(3, 3.4), at(11, 2.6), at(12, 0.4), at(6, -1.6), at(1, -3)];
  return `<path class="fig-foot" d="${figSmooth(pts)}" fill="${far ? FIG_SKIN_FAR : FIG_SKIN}" stroke="${FIG_INK}" stroke-width="${FIG_LINE}" stroke-linejoin="round"/>`;
}

// Buste vu de profil : dos, fessiers, abdos, pectoraux. s = hauteur depuis la hanche, w = vers l'avant.
const FIG_TORSO = [[-7, 8], [4, 10], [15, 10.2], [26, 12.6], [35, 15.4], [43, 13.4], [49, 7],
  [50, -6.5], [45, -13.6], [35, -14.4], [23, -11], [13, -9.6], [5, -12.8], [-3, -14.6], [-9, -9.6]];
function figTorsoPts(hip, t, pts) {
  const u = [Math.sin(figRad(t)), -Math.cos(figRad(t))];
  const f = [Math.cos(figRad(t)), Math.sin(figRad(t))];
  return pts.map(([s, w]) => [hip[0] + u[0] * s + f[0] * w, hip[1] + u[1] * s + f[1] * w]);
}

// Tête de profil : crâne, mâchoire, nez, oreille, cheveux courts.
function figHead(head, t, hair) {
  const u = [Math.sin(figRad(t)), -Math.cos(figRad(t))];
  const f = [Math.cos(figRad(t)), Math.sin(figRad(t))];
  const at = (s, w) => [head[0] + (u[0] * s + f[0] * w) * 1.12, head[1] + (u[1] * s + f[1] * w) * 1.12];
  const face = [at(-10, 1), at(-8.5, 6), at(-3, 8.4), at(0.5, 10.6), at(2.5, 8.8), at(7, 8.6), at(11, 4.5), at(12.4, -1.5), at(9.5, -8), at(2, -10.4), at(-5, -8.6), at(-9.5, -4)];
  const cap = [at(3, -10.8), at(10.2, -8.6), at(13.4, -1.6), at(12, 4.6), at(8.6, 7.8), at(7.6, 2), at(6, -4), at(2.5, -6.6)];
  const ear = [at(-1.2, -1.6), at(2.4, -2.2), at(2.6, 1), at(-0.8, 1.2)];
  return figShape(figSmooth(face), FIG_SKIN)
    + `<path d="${figSmooth(cap)}" fill="${hair}" stroke="${FIG_INK}" stroke-width="${FIG_LINE}" stroke-linejoin="round"/>`
    + `<path d="${figSmooth(ear)}" fill="${FIG_SKIN_FAR}" stroke="${FIG_INK}" stroke-width="1.4"/>`
    + `<circle cx="${at(1.6, 6).map((v) => v.toFixed(1)).join('" cy="')}" r="1.3" fill="${FIG_INK}"/>`;
}

const FIG_TRAINING = { front: '#6a48f5', back: '#4b2fc4', nogi: true, tank: true, shorts: '#1b1c3a' };

function figureMarkup(p, belt = 'blanche', outfit = null, opts = {}) {
  const j = figurePoints(p);
  const t = p.t || 0;
  // Sans kimono choisi : tenue d'entraînement (débardeur violet, short, ceinture du grade par-dessus).
  const chosen = outfit && outfit.gi && !(outfit.gi.front === '#ffffff' && !outfit.gi.nogi) ? outfit.gi : null;
  const g = chosen || FIG_TRAINING;
  const nogi = !!g.nogi;
  const tank = !!g.tank;
  const gi = g.front;
  const giFar = g.back;
  const shorts = nogi ? (g.shorts || '#20203a') : null;
  const beltColor = BELT_COLORS[belt] || BELT_COLORS.blanche;
  const kind = p.prop || '';
  const parts = [];
  if (opts.ground !== false) parts.push(figGround());
  const behind = kind.split(' ').filter((w) => FIG_BEHIND.test(w));
  if (behind.length) parts.push(figProp(behind.join(' '), j));

  // Kimono : veste, manches jusqu'au coude, pantalon jusqu'au mollet.
  // No-gi : rashguard (buste et bras), short sur les cuisses, jambes nues.
  const leg = (kn, ft, far) => {
    const skin = far ? FIG_SKIN_FAR : FIG_SKIN;
    const cloth = nogi ? shorts : (far ? giFar : gi);
    return figFoot(kn, ft, far)
      + figMuscle(kn, ft, FIG_PROF.shin, nogi ? skin : cloth, nogi ? -3 : 0)
      + figMuscle(j.hip, kn, FIG_PROF.thigh, nogi ? skin : cloth, nogi ? 0 : 0)
      + (nogi ? figShape(figSegPath(j.hip, figMix(j.hip, kn, 0.62), [[0, 9.2, 9.2], [0.6, 9.4, 8.8], [1, 8.4, 8]]), cloth) : '');
  };
  const arm = (el, ha, far) => {
    const skin = far ? FIG_SKIN_FAR : FIG_SKIN;
    const cloth = far ? giFar : gi;
    return figMuscle(el, ha, FIG_PROF.fore, skin, 2)
      + figMuscle(j.sho, el, FIG_PROF.upper, tank ? skin : cloth, tank ? -3 : 0)
      + figHand(el, ha, far);
  };

  // Côté loin (plus sombre), puis buste et tête, puis côté proche.
  parts.push(leg(j.kn2, j.ft2, true));
  parts.push(arm(j.el2, j.ha2, true));
  parts.push(figMuscle(j.sho, j.head, FIG_PROF.neck, FIG_SKIN));
  parts.push(figShape(figSmooth(figTorsoPts(j.hip, t, FIG_TORSO)), gi));
  // Ombre du dos et des fessiers.
  parts.push(`<path d="${figSmooth(figTorsoPts(j.hip, t, [[48, -6], [44, -13], [35, -14], [23, -10.6], [13, -9.2], [5, -12.4], [-3, -14.2], [-8, -9.4], [0, -4], [20, -4], [40, -3]]))}" fill="#1b1030" opacity="0.18"/>`);
  if (tank) {
    // Emmanchure du débardeur : l'épaule reste nue.
    parts.push(`<path d="${figSmooth(figTorsoPts(j.hip, t, [[50, -4], [46, 6], [40, 7], [37, -1], [40, -9], [46, -10]]))}" fill="${FIG_SKIN}" stroke="${FIG_INK}" stroke-width="${FIG_LINE}"/>`);
  }
  if (!nogi) {
    // Revers croisés de la veste.
    const lap = figTorsoPts(j.hip, t, [[47, 3], [30, 8.6], [18, 7.4]]);
    parts.push(figLine(lap, 2.2));
  } else {
    // Couture du rashguard.
    parts.push(figLine(figTorsoPts(j.hip, t, [[44, -6], [30, 2], [12, 4]]), 1.6, giFar));
  }
  // Ceinture à la couleur du grade, nouée devant.
  if (!nogi || tank) {
    if (tank) parts.push(`<path d="M${figTorsoPts(j.hip, t, [[-2, 9], [4, 10.4], [4, -13.6], [-2, -15]]).map(figP).join(' L')}Z" fill="${shorts}" stroke="${FIG_INK}" stroke-width="${FIG_LINE}" stroke-linejoin="round"/>`);
    const band = figTorsoPts(j.hip, t, [[3.5, 10.6], [9.5, 10.4], [9.5, -12.6], [3.5, -13.8]]);
    parts.push(`<path d="M${band.map(figP).join(' L')}Z" fill="${beltColor}" stroke="${FIG_INK}" stroke-width="${FIG_LINE}" stroke-linejoin="round"/>`);
  } else {
    const band = figTorsoPts(j.hip, t, [[-2, 6], [6, 8], [6, -10], [-2, -11.6]]);
    parts.push(`<path d="M${band.map(figP).join(' L')}Z" fill="${shorts}" stroke="${FIG_INK}" stroke-width="${FIG_LINE}" stroke-linejoin="round"/>`);
  }
  parts.push(figHead(j.head, t, '#2a1d17'));
  if (outfit && outfit.band) parts.push(figBand(j.head, t, outfit.band));
  parts.push(leg(j.kn1, j.ft1, false));
  if (!nogi || tank) {
    const knot = figTorsoPts(j.hip, t, [[6.5, 11]])[0];
    const tail = [knot[0] + 3, knot[1] + 12];
    const tail2 = [knot[0] - 2, knot[1] + 11];
    parts.push(`<path d="M${figP(knot)} L${figP(tail)} L${figP([tail[0] - 3.4, tail[1] + 0.6])} Z M${figP(knot)} L${figP(tail2)} L${figP([tail2[0] - 3, tail2[1] - 0.4])} Z" fill="${beltColor}" stroke="${FIG_INK}" stroke-width="1.8" stroke-linejoin="round"/>`);
    parts.push(`<circle cx="${knot[0].toFixed(1)}" cy="${knot[1].toFixed(1)}" r="2.6" fill="${beltColor}" stroke="${FIG_INK}" stroke-width="1.8"/>`);
  }
  parts.push(arm(j.el1, j.ha1, false));
  const rest = kind.split(' ').filter((w) => w && !FIG_BEHIND.test(w)).join(' ');
  if (rest) parts.push(figProp(rest, j));
  return parts.join('');
}

// Bandeau : une bande autour du front, deux pans qui flottent derrière la tête.
function figBand(head, t, color) {
  const r = FIG_LEN.head;
  const a = figAdd(head, 180 - t - 130, r);
  const b = figAdd(head, 180 - t + 35, r);
  const knot = figAdd(head, 180 - t + 70, r);
  const tail1 = figAdd(knot, 180 - t + 95, 12);
  const tail2 = figAdd(knot, 180 - t + 120, 10);
  const pts = (l) => l.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');
  return `<g class="band">`
    + `<polyline points="${pts([knot, tail1])} " fill="none" stroke="${FIG_INK}" stroke-width="7" stroke-linecap="round"/>`
    + `<polyline points="${pts([knot, tail1])}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>`
    + `<polyline points="${pts([knot, tail2])}" fill="none" stroke="${FIG_INK}" stroke-width="7" stroke-linecap="round"/>`
    + `<polyline points="${pts([knot, tail2])}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>`
    + `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${FIG_INK}" stroke-width="8" stroke-linecap="round"/>`
    + `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/>`
    + '</g>';
}

const easeInOut = (x) => 0.5 - Math.cos(Math.PI * x) / 2;

// Pose à l'instant t (en ms) pour une boucle : aller puis retour entre les poses.
function figurePoseAt(poses, t, stepMs = 1100) {
  if (poses.length === 1) return poses[0];
  t = Math.max(0, t);
  const seq = [...poses, ...poses.slice(1, -1).reverse()];
  const n = seq.length;
  const k = Math.floor(t / stepMs) % n;
  const e = easeInOut((t % stepMs) / stepMs);
  return blendPose(seq[k], seq[(k + 1) % n], e);
}

/* ---------- Guides : flèche du mouvement et pose d'arrivée ---------- */
const FIG_GUIDE = '#d63a12';
const FIG_TRACK = ['ha1', 'ha2', 'ft1', 'ft2', 'head', 'hip'];
// À mouvement égal : le corps (tête, hanche) avant les membres, le côté proche avant le côté loin.
const FIG_TRACK_WEIGHT = { ha2: 0.85, ft2: 0.85, head: 1.4, hip: 1.4 };

// La partie du corps qui voyage le plus sur un aller (première → dernière pose), et son trajet.
// null pour une position tenue (presque rien ne bouge).
function figureTrail(poses, samples = 16) {
  if (!poses || poses.length < 2) return null;
  const steps = poses.length - 1;
  const frames = [];
  for (let i = 0; i <= samples; i++) frames.push(figurePoints(figurePoseAt(poses, (i / samples) * steps * 1000, 1000)));
  let best = null;
  for (const key of FIG_TRACK) {
    let len = 0;
    for (let i = 1; i < frames.length; i++) len += Math.hypot(frames[i][key][0] - frames[i - 1][key][0], frames[i][key][1] - frames[i - 1][key][1]);
    const score = len * (FIG_TRACK_WEIGHT[key] || 1);
    if (!best || score > best.score) best = { key, score, len };
  }
  if (best.len < 12) return null;
  const points = frames.map((f) => f[best.key]);
  // Pose d'arrivée : celle où la partie suivie est la plus loin de son départ.
  let end = 1;
  let far = -1;
  poses.forEach((p, i) => {
    if (!i) return;
    const q = figurePoints(p)[best.key];
    const d = Math.hypot(q[0] - points[0][0], q[1] - points[0][1]);
    if (d > far) { far = d; end = i; }
  });
  return { key: best.key, points, end };
}

// Ce qui reste fixe pendant l'animation : la pose d'arrivée en fantôme (derrière) et la flèche du trajet (devant).
function figureGuides(poses, belt = 'blanche', outfit = null) {
  const tr = figureTrail(poses);
  if (!tr) return null;
  // Flèche à côté du trajet (pas sur le membre) : décalée à l'opposé du centre du corps.
  const raw = tr.points;
  const j0 = figurePoints(poses[0]);
  const body = ['hip', 'sho', 'head', 'kn1', 'kn2', 'ft1', 'ft2', 'ha1', 'ha2'].filter((k) => k !== tr.key).map((k) => j0[k]);
  const hip = [body.reduce((n, q) => n + q[0], 0) / body.length, body.reduce((n, q) => n + q[1], 0) / body.length];
  const m = [raw.at(-1)[0] - raw[0][0], raw.at(-1)[1] - raw[0][1]];
  const ml = Math.hypot(m[0], m[1]) || 1;
  let nx = -m[1] / ml;
  let ny = m[0] / ml;
  const mid = raw[Math.floor(raw.length / 2)];
  const side = (mid[0] - hip[0]) * nx + (mid[1] - hip[1]) * ny;
  if (side < -2 || (Math.abs(side) <= 2 && nx < 0)) { nx = -nx; ny = -ny; }
  const pts = raw.map((q) => [q[0] + nx * 16, q[1] + ny * 16]);
  const d = pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');
  // Une pointe à chaque bout : le mouvement fait l'aller et le retour.
  const arrow = (a, from) => {
    let k = from;
    const step = from < pts.length / 2 ? 1 : -1;
    while (k > 0 && k < pts.length - 1 && Math.hypot(a[0] - pts[k][0], a[1] - pts[k][1]) < 8) k += step;
    const ang = Math.atan2(a[1] - pts[k][1], a[0] - pts[k][0]);
    const tip = (r, da) => [a[0] + Math.cos(ang + da) * r, a[1] + Math.sin(ang + da) * r];
    const pp = [tip(4, 0), tip(13, Math.PI * 0.8), tip(13, -Math.PI * 0.8)].map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');
    return `<polygon class="fig-arrow" points="${pp}" fill="${FIG_GUIDE}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>`;
  };
  const under = figGround() + `<g class="fig-ghost" opacity="0.2">${figureMarkup(poses[tr.end], belt, outfit, { ground: false })}</g>`;
  const over = `<path class="fig-trail" d="${d}" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>`
    + `<path d="${d}" fill="none" stroke="${FIG_GUIDE}" stroke-width="3.5" stroke-dasharray="7 6" stroke-linecap="round" stroke-linejoin="round"/>`
    + arrow(pts.at(-1), pts.length - 2) + arrow(pts[0], 1);
  return { under, over };
}

// Anime un personnage dans `box` ; renvoie une fonction pour l'arrêter.
// Fond de case débloqué (dessiné en CSS selon data-bg).
function setFigureBg(box, outfit) {
  if (outfit && outfit.bg) box.dataset.bg = outfit.bg;
  else delete box.dataset.bg;
}

// src : id d'exercice ou liste de poses. opts : stepMs (durée d'une pose), viewBox.
function animateFigure(box, src, belt, outfit = null, opts = {}) {
  const poses = Array.isArray(src) ? src : figurePoses(src);
  const stepMs = opts.stepMs || 1100;
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('viewBox', opts.viewBox || '0 -28 200 188');
  svgEl.setAttribute('class', 'figure');
  svgEl.setAttribute('role', 'img');
  svgEl.setAttribute('aria-label', 'Animation du mouvement');
  box.replaceChildren(svgEl);
  setFigureBg(box, outfit);
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = opts.guides === false || !(typeof src === 'string' || opts.guides) ? null : figureGuides(poses, belt, outfit);
  const draw = (q) => (g ? g.under + figureMarkup(q, belt, outfit, { ground: false }) + g.over : figureMarkup(q, belt, outfit));
  svgEl.innerHTML = draw(poses[0]);
  if (still || typeof requestAnimationFrame !== 'function') return () => {};
  const start = performance.now();
  let raf = 0;
  let last = -1;
  const frame = (now) => {
    if (now - last >= 33) { last = now; svgEl.innerHTML = draw(figurePoseAt(poses, now - start, stepMs)); }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
