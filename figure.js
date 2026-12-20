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

function figLimb(pts, width, fill) {
  const d = pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
  return `<polyline points="${d}" fill="none" stroke="${FIG_INK}" stroke-width="${width + 5}" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<polyline points="${d}" fill="none" stroke="${fill}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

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
  return out.join('');
}

// Dessin SVG (contenu) d'une pose.
const figGround = () => `<line x1="0" y1="${FIG_GROUND + 3}" x2="200" y2="${FIG_GROUND + 3}" stroke="${FIG_INK}" stroke-width="3"/>`;
const FIG_SKIN = '#ffffff';
const FIG_SKIN_FAR = '#c9cdd8';

// Main : un petit poing au bout de l'avant-bras.
function figHand(el, ha, far) {
  const r = 4.6;
  const dx = ha[0] - el[0];
  const dy = ha[1] - el[1];
  const n = Math.hypot(dx, dy) || 1;
  const c = [ha[0] + (dx / n) * 2, ha[1] + (dy / n) * 2];
  return `<circle class="fig-hand" cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${r}" fill="${far ? FIG_SKIN_FAR : FIG_SKIN}" stroke="${FIG_INK}" stroke-width="2.6"/>`;
}

// Pied : orteils vers l'avant du tibia (le personnage regarde à droite).
function figFoot(kn, ft, far) {
  const dx = ft[0] - kn[0];
  const dy = ft[1] - kn[1];
  const n = Math.hypot(dx, dy) || 1;
  const toe = [ft[0] + (dy / n) * 9, ft[1] - (dx / n) * 9];
  const heel = [ft[0] - (dy / n) * 2, ft[1] + (dx / n) * 2];
  const d = [heel, toe].map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');
  return `<g class="fig-foot"><polyline points="${d}" fill="none" stroke="${FIG_INK}" stroke-width="10" stroke-linecap="round"/>`
    + `<polyline points="${d}" fill="none" stroke="${far ? FIG_SKIN_FAR : FIG_SKIN}" stroke-width="5" stroke-linecap="round"/></g>`;
}

function figureMarkup(p, belt = 'blanche', outfit = null, opts = {}) {
  const j = figurePoints(p);
  const far = outfit && outfit.gi ? outfit.gi.back : '#b9bfcc';
  const gi = outfit && outfit.gi ? outfit.gi.front : '#ffffff';
  // No-gi : rashguard et short, pas de ceinture ni de revers ; tibias nus.
  const nogi = !!(outfit && outfit.gi && outfit.gi.nogi);
  const shorts = nogi ? outfit.gi.shorts : null;
  const shin = (k, f, c) => (nogi ? figLimb([j.hip, k, f], 12, c === far ? FIG_SKIN_FAR : FIG_SKIN) + figLimb([j.hip, k], 13, shorts) : figLimb([j.hip, k, f], 12, c));
  const beltColor = BELT_COLORS[belt] || BELT_COLORS.blanche;
  const kind = p.prop || '';
  const parts = [];
  if (opts.ground !== false) parts.push(figGround());
  if (/bench|wall|lowbar/.test(kind)) parts.push(figProp(kind.split(' ').filter((w) => /bench|wall|lowbar/.test(w)).join(' '), j));
  parts.push(figFoot(j.kn2, j.ft2, true));
  parts.push(shin(j.kn2, j.ft2, far));
  parts.push(figLimb([j.sho, j.el2, j.ha2], 10, far));
  parts.push(figHand(j.el2, j.ha2, true));
  // Veste de kimono : un tronc épais, revers en V
  parts.push(figLimb([j.hip, j.sho], nogi ? 22 : 26, gi));
  const mid = [(j.hip[0] + j.sho[0] * 2) / 3, (j.hip[1] + j.sho[1] * 2) / 3];
  if (!nogi) parts.push(`<line x1="${j.sho[0].toFixed(1)}" y1="${j.sho[1].toFixed(1)}" x2="${mid[0].toFixed(1)}" y2="${mid[1].toFixed(1)}" stroke="${FIG_INK}" stroke-width="2.5" stroke-linecap="round"/>`);
  // Ceinture à la couleur de l'utilisateur
  const tt = p.t || 0;
  const bA = [j.hip[0] + Math.sin(figRad(tt)) * 6, j.hip[1] - Math.cos(figRad(tt)) * 6];
  const bB = [j.hip[0] + Math.sin(figRad(tt)) * 12, j.hip[1] - Math.cos(figRad(tt)) * 12];
  if (!nogi) {
    parts.push(`<line x1="${bA[0].toFixed(1)}" y1="${bA[1].toFixed(1)}" x2="${bB[0].toFixed(1)}" y2="${bB[1].toFixed(1)}" stroke="${FIG_INK}" stroke-width="30"/>`);
    parts.push(`<line x1="${bA[0].toFixed(1)}" y1="${bA[1].toFixed(1)}" x2="${bB[0].toFixed(1)}" y2="${bB[1].toFixed(1)}" stroke="${beltColor}" stroke-width="24"/>`);
  }
  // Pans de la ceinture qui pendent devant le nœud
  const front = [bA[0] + Math.cos(figRad(tt)) * 9, bA[1] + Math.sin(figRad(tt)) * 9];
  const tail = [front[0] + 3, front[1] + 13];
  const beltTail = figLimb([front, tail], 4, beltColor);
  // Tête : cheveux noirs à l'arrière, comme un trait de manga
  const back = j.head;
  parts.push(`<circle cx="${j.head[0].toFixed(1)}" cy="${j.head[1].toFixed(1)}" r="${FIG_LEN.head + 3}" fill="${FIG_INK}"/>`);
  parts.push(`<circle cx="${j.head[0].toFixed(1)}" cy="${j.head[1].toFixed(1)}" r="${FIG_LEN.head}" fill="#ffffff"/>`);
  const hair = figAdd(back, 180 + (p.t || 0) + 40, 5);
  parts.push(`<circle cx="${hair[0].toFixed(1)}" cy="${hair[1].toFixed(1)}" r="${FIG_LEN.head - 2}" fill="${FIG_INK}"/>`);
  const eye = figAdd(j.head, 180 - (p.t || 0) - 100, 5);
  parts.push(`<circle cx="${eye[0].toFixed(1)}" cy="${eye[1].toFixed(1)}" r="2" fill="${FIG_INK}"/>`);
  if (outfit && outfit.band) parts.push(figBand(j.head, p.t || 0, outfit.band));
  parts.push(figFoot(j.kn1, j.ft1, false));
  parts.push(shin(j.kn1, j.ft1, gi));
  if (!nogi) parts.push(beltTail);
  parts.push(figLimb([j.sho, j.el1, j.ha1], 10, gi));
  parts.push(figHand(j.el1, j.ha1, false));
  const rest = kind.split(' ').filter((w) => w && !/bench|wall|lowbar/.test(w)).join(' ');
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
