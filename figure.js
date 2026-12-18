/* Personnage en kimono qui montre le mouvement : squelette 2D vu de profil, tracé à l'encre.
   Une pose donne la hanche, l'angle du buste (0 = droit, + = penché vers l'avant ; le personnage
   regarde à droite), et où vont les mains et les pieds : coudes et genoux sont calculés
   (cinématique inverse à deux segments). L'animation passe d'une pose à l'autre en boucle. */

const FIG_GROUND = 150;
const FIG_LEN = { torso: 46, neck: 15, head: 11, ua: 25, fa: 23, th: 31, sh: 31 };
const FIG_INK = '#000000';

const figRad = (d) => (d * Math.PI) / 180;
const figAdd = (p, a, l) => [p[0] + Math.sin(figRad(a)) * l, p[1] + Math.cos(figRad(a)) * l];

// Articulation du milieu (genou, coude) entre root et target. bend : f(orward), b(ack), u(p), d(own).
function figJoint(root, target, a, b, bend) {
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
  const pick = { f: (p) => p[0], b: (p) => -p[0], u: (p) => -p[1], d: (p) => p[1] }[bend] || ((p) => p[0]);
  const joint = pick(c1) >= pick(c2) ? c1 : c2;
  // Cible trop loin : le membre est tendu vers elle.
  if (d > max) { dx /= d; dy /= d; d = max; return { joint, end: [root[0] + dx * d, root[1] + dy * d] }; }
  return { joint, end: target };
}

// Position de chaque articulation pour une pose donnée.
function figurePoints(P) {
  const hip = P.hip;
  const t = P.t || 0;
  const sho = [hip[0] + Math.sin(figRad(t)) * FIG_LEN.torso, hip[1] - Math.cos(figRad(t)) * FIG_LEN.torso];
  const head = [sho[0] + Math.sin(figRad(t)) * FIG_LEN.neck, sho[1] - Math.cos(figRad(t)) * FIG_LEN.neck];
  const arm = (target, bend) => figJoint(sho, target, FIG_LEN.ua, FIG_LEN.fa, bend || 'b');
  const leg = (target, bend) => figJoint(hip, target, FIG_LEN.th, FIG_LEN.sh, bend || 'f');
  const a1 = arm(P.h1, P.e1);
  const a2 = arm(P.h2, P.e2);
  const l1 = leg(P.f1, P.k1);
  const l2 = leg(P.f2, P.k2);
  return { hip, sho, head, el1: a1.joint, ha1: a1.end, el2: a2.joint, ha2: a2.end, kn1: l1.joint, ft1: l1.end, kn2: l2.joint, ft2: l2.end };
}

const figMix = (p, q, e) => [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e];

// Mélange de deux poses, e de 0 à 1 (les réglages de pliure et l'accessoire suivent la plus proche).
function blendPose(a, b, e) {
  const out = { ...(e < 0.5 ? a : b) };
  out.t = (a.t || 0) + ((b.t || 0) - (a.t || 0)) * e;
  for (const k of ['hip', 'h1', 'h2', 'f1', 'f2']) out[k] = figMix(a[k], b[k], e);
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
const PLANK_UP = { hip: [80, 120], t: 72, f1: [20, G], f2: [24, G], h1: [126, G], h2: [122, G] };
const PLANK_DOWN = { ...PLANK_UP, hip: [80, 136], t: 82 };
const SQUAT = { hip: [72, 122], t: 35, f1: [95, G], f2: [85, G] };

const FIGURE_POSES = {
  // Mobilité
  rotations: [pose({ h1: [96, -4], h2: [84, -4] }), pose({ h1: [138, 46], h2: [134, 50] }), pose({})],
  hanches_90_90: [
    { hip: [90, 140], t: 0, f1: [150, 146], k1: 'u', f2: [36, 146], k2: 'u', h1: [70, 146], h2: [66, 146] },
    { hip: [90, 140], t: 32, f1: [150, 146], k1: 'u', f2: [36, 146], k2: 'u', h1: [146, 128], h2: [140, 130] },
  ],
  ouverture_thoracique: [QUAD, { ...QUAD, t: 82, h1: [124, 58], e1: 'f' }],
  dislocations_elastique: [
    pose({ h1: [138, 46], h2: [136, 48], prop: 'band' }), pose({ h1: [96, -4], h2: [90, -4], prop: 'band' }), pose({ h1: [56, 72], h2: [54, 74], prop: 'band' }),
  ],
  cossack: [
    pose({ hip: [90, 94], f1: [122, G], f2: [58, G], h1: [118, 70], h2: [116, 72] }),
    { hip: [68, 126], t: 18, f1: [140, 148], k1: 'u', f2: [60, G], h1: [112, 98], h2: [110, 100] },
  ],
  pigeon: [
    { hip: [95, 136], t: 5, f1: [100, 146], f2: [30, 146], k2: 'd', h1: [112, G], h2: [108, G] },
    { hip: [95, 136], t: 72, f1: [100, 146], f2: [30, 146], k2: 'd', h1: [152, G], h2: [148, G] },
  ],
  etirement_ischios: [
    pose({ f1: [124, G], f2: [74, G], h1: [96, 86], h2: [92, 86], e1: 'b' }),
    pose({ hip: [84, 92], t: 70, f1: [126, G], f2: [74, G], h1: [124, 130], h2: [120, 132] }),
  ],
  etirement_pectoraux: [pose({ h1: [124, 26], e1: 'd', prop: 'wall' }), pose({ hip: [96, 90], t: 6, h1: [124, 26], e1: 'd', prop: 'wall' })],
  posture_enfant: [
    { ...QUAD, hip: [80, 108], f1: [50, 148], f2: [46, 148], h1: [126, G], h2: [122, G] },
    { ...QUAD, hip: [62, 132], t: 108, f1: [50, 148], f2: [46, 148], h1: [154, G], h2: [150, G] },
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
    { hip: [80, 128], t: 70, f1: [30, G], f2: [34, G], h1: [124, 64], h2: [120, 64], prop: 'lowbar' },
    { hip: [84, 116], t: 62, f1: [30, G], f2: [34, G], h1: [124, 64], h2: [120, 64], prop: 'lowbar' },
  ],
  tractions_negatives: [HANG_TOP, HANG],
  tractions: [HANG, HANG_TOP],
  rowing_barre: [
    { hip: [80, 96], t: 65, f1: [100, G], f2: [92, G], h1: [124, 124], h2: [120, 124], prop: 'bar' },
    { hip: [80, 96], t: 65, f1: [100, G], f2: [92, G], h1: [110, 100], h2: [106, 100], e1: 'u', e2: 'u', prop: 'bar' },
  ],
  // Gainage
  planche: [
    { hip: [72, 130], t: 84, f1: [20, G], f2: [24, G], h1: [142, G], h2: [138, G], e1: 'd', e2: 'd' },
    { hip: [72, 126], t: 82, f1: [20, G], f2: [24, G], h1: [142, G], h2: [138, G], e1: 'd', e2: 'd' },
  ],
  planche_laterale: [
    { hip: [72, 132], t: 82, f1: [20, G], f2: [22, 146], h1: [118, 76], h2: [140, G], e1: 'f', e2: 'd' },
    { hip: [72, 124], t: 80, f1: [20, G], f2: [22, 146], h1: [118, 70], h2: [140, G], e1: 'f', e2: 'd' },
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
    { hip: [100, 140], t: -40, h1: [76, 56], h2: [40, 148], e2: 'd', f1: [130, G], k1: 'u', f2: [160, 146], prop: 'kb-up' },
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
  pompes_explosives: [PLANK_DOWN, { ...PLANK_UP, hip: [80, 112], t: 66, h1: [136, 126], h2: [132, 128] }],
  sprawls: [
    pose({ hip: [90, 98], t: 15, h1: [128, 72], h2: [126, 74], f1: [110, G], f2: [70, G] }),
    { hip: [70, 140], t: 80, f1: [20, G], f2: [24, G], h1: [126, G], h2: [122, G] },
  ],
  shrimps: [
    { ...LIE, f1: [140, G], f2: [136, G], k1: 'u', k2: 'u', h1: [70, 98], h2: [66, 98] },
    { ...LIE, hip: [76, 140], t: -100, f1: [132, G], f2: [138, 146], k1: 'u', h1: [112, 128], h2: [108, 130] },
  ],
  releve_technique: [
    { hip: [90, 140], t: -30, h1: [118, 110], h2: [50, 148], e2: 'd', f1: [130, G], k1: 'u', f2: [132, 146] },
    { hip: [80, 112], t: 10, h1: [118, 80], h2: [50, 148], e2: 'd', f1: [118, G], f2: [30, G], k2: 'd' },
    pose({ f1: [112, G], f2: [62, G], h1: [124, 40], h2: [120, 44], e1: 'd', e2: 'd' }),
  ],
  marche_ours: [
    { hip: [70, 100], t: 95, f1: [62, G], f2: [44, G], h1: [118, G], h2: [134, G] },
    { hip: [74, 100], t: 95, f1: [46, G], f2: [64, G], h1: [136, G], h2: [120, G] },
  ],
  pont_rotation: [
    { hip: [78, 116], t: -125, f1: [120, G], f2: [116, G], k1: 'u', k2: 'u', h1: [82, 148], h2: [78, 148], e1: 'd', e2: 'd' },
    { hip: [82, 108], t: -150, f1: [120, G], f2: [116, G], k1: 'u', k2: 'u', h1: [82, 148], h2: [8, 110], e1: 'd' },
  ],
  corde: [
    pose({ h1: [110, 96], h2: [106, 96], e1: 'b', e2: 'b', prop: 'rope' }),
    pose({ hip: [90, 80], f1: [95, 140], f2: [85, 140], h1: [110, 86], h2: [106, 86], prop: 'rope' }),
  ],
  burpees: [pose({ h1: [96, -4], h2: [90, -4] }), { ...SQUAT, h1: [112, G], h2: [108, G] }, PLANK_UP],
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
  return `<polyline points="${d}" fill="none" stroke="${FIG_INK}" stroke-width="${width + 6}" stroke-linecap="round" stroke-linejoin="round"/>`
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
function figureMarkup(p, belt = 'blanche', outfit = null) {
  const j = figurePoints(p);
  const far = outfit && outfit.gi ? outfit.gi.back : '#d6d6d6';
  const gi = outfit && outfit.gi ? outfit.gi.front : '#ffffff';
  // No-gi : rashguard et short, pas de ceinture ni de revers ; tibias nus.
  const nogi = !!(outfit && outfit.gi && outfit.gi.nogi);
  const shorts = nogi ? outfit.gi.shorts : null;
  const shin = (k, f, c) => (nogi ? figLimb([j.hip, k, f], 14, c === far ? '#d6d6d6' : '#ffffff') + figLimb([j.hip, k], 15, shorts) : figLimb([j.hip, k, f], 14, c));
  const beltColor = BELT_COLORS[belt] || BELT_COLORS.blanche;
  const kind = p.prop || '';
  const parts = [];
  parts.push(`<line x1="0" y1="${FIG_GROUND + 3}" x2="200" y2="${FIG_GROUND + 3}" stroke="${FIG_INK}" stroke-width="3"/>`);
  if (/bench|wall|lowbar/.test(kind)) parts.push(figProp(kind.split(' ').filter((w) => /bench|wall|lowbar/.test(w)).join(' '), j));
  parts.push(figLimb([j.sho, j.el2, j.ha2], 12, far));
  parts.push(shin(j.kn2, j.ft2, far));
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
  parts.push(shin(j.kn1, j.ft1, gi));
  if (!nogi) parts.push(beltTail);
  parts.push(figLimb([j.sho, j.el1, j.ha1], 12, gi));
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
  svgEl.innerHTML = figureMarkup(poses[0], belt, outfit);
  if (still || typeof requestAnimationFrame !== 'function') return () => {};
  const start = performance.now();
  let raf = 0;
  let last = -1;
  const frame = (now) => {
    if (now - last >= 33) { last = now; svgEl.innerHTML = figureMarkup(figurePoseAt(poses, now - start, stepMs), belt, outfit); }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
