const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const F = () => loadScripts(['exercises.js', 'figure.js'], ['figurePoints', 'figurePoses', 'figurePoseAt', 'figureMarkup', 'FIGURE_POSES', 'FIG_LEN', 'EXERCISES']);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('les membres gardent leur longueur et atteignent la cible', () => {
  const { figurePoints, FIG_LEN } = F();
  const p = { hip: [90, 90], t: 0, f1: [100, 150], f2: [85, 150], h1: [110, 60], h2: [86, 92] };
  const j = figurePoints(p);
  assert.ok(Math.abs(dist(j.hip, j.kn1) - FIG_LEN.th) < 0.01);
  assert.ok(Math.abs(dist(j.kn1, j.ft1) - FIG_LEN.sh) < 0.01);
  assert.ok(Math.abs(dist(j.sho, j.el1) - FIG_LEN.ua) < 0.01);
  assert.ok(dist(j.ha1, [110, 60]) < 0.01, 'main sur la cible');
  // cible hors de portée : bras tendu dans sa direction
  const far = figurePoints({ ...p, h1: [300, 44] });
  assert.ok(Math.abs(dist(far.sho, far.ha1) - (FIG_LEN.ua + FIG_LEN.fa)) < 0.1);
  // genou vers l'avant par défaut, vers le bas si demandé
  assert.ok(figurePoints({ ...p, f1: [90, 130] }).kn1[0] > 90);
});

test('chaque exercice de la bibliothèque a son animation', () => {
  const { FIGURE_POSES, EXERCISES } = F();
  const missing = EXERCISES.filter((e) => !FIGURE_POSES[e.id]).map((e) => e.id);
  assert.strictEqual(missing.join(), '');
  for (const [id, poses] of Object.entries(FIGURE_POSES)) {
    assert.ok(poses.length >= 2, id);
    for (const p of poses) for (const k of ['hip', 'h1', 'h2', 'f1', 'f2']) assert.ok(Array.isArray(p[k]), `${id}.${k}`);
  }
});

test('la boucle passe par chaque pose et revient', () => {
  const { figurePoseAt, FIGURE_POSES } = F();
  const poses = FIGURE_POSES.burpees;
  const n = poses.length;
  for (let i = 0; i < n; i++) assert.deepStrictEqual([...figurePoseAt(poses, i * 1100).hip], [...poses[i].hip]);
  for (let i = n; i < 2 * n - 1; i++) assert.deepStrictEqual([...figurePoseAt(poses, i * 1100).hip], [...poses[2 * n - 2 - i].hip]);
});

test('le dessin met la ceinture à la couleur demandée', () => {
  const { figureMarkup, FIGURE_POSES } = F();
  assert.ok(figureMarkup(FIGURE_POSES.pompes[0], 'violette').includes('#6b2fbf'));
  assert.ok(figureMarkup(FIGURE_POSES.pompes[0], 'inconnue').includes('#ffffff'));
});

test('coach de l\'écran Séance : en garde, bras levés une fois la journée validée', () => {
  const { FIGURE_COACH, FIGURE_COACH_HAPPY, figurePoseAt, figurePoints } = loadScripts(['exercises.js', 'figure.js'],
    ['FIGURE_COACH', 'FIGURE_COACH_HAPPY', 'figurePoseAt', 'figurePoints']);
  assert.ok(FIGURE_COACH.length >= 2 && FIGURE_COACH_HAPPY.length >= 2);
  const up = figurePoints(FIGURE_COACH_HAPPY[0]);
  assert.ok(up.ha1[1] < up.head[1], 'mains au-dessus de la tête');
  // durée d'une pose réglable : à mi-chemin d'un pas de 650 ms, la hanche est entre les deux poses
  const mid = figurePoseAt(FIGURE_COACH, 325, 650).hip[1];
  assert.ok(mid > FIGURE_COACH[0].hip[1] && mid < FIGURE_COACH[1].hip[1]);
});

test('flèche de mouvement : suit la partie qui bouge le plus, dans le bon sens', () => {
  const { figureTrail, FIGURE_POSES } = loadScripts(['exercises.js', 'figure.js'], ['figureTrail', 'FIGURE_POSES']);
  const squat = figureTrail(FIGURE_POSES.squat_pdc);
  assert.ok(['hip', 'head'].includes(squat.key), squat.key);
  assert.ok(squat.points.at(-1)[1] > squat.points[0][1] + 20, 'le squat descend');
  const press = figureTrail(FIGURE_POSES.developpe_militaire);
  assert.strictEqual(press.key, 'ha1', 'main côté proche');
  assert.ok(press.points.at(-1)[1] < press.points[0][1] - 20, 'le développé monte');
  assert.ok(press.points.length >= 8, 'un trajet, pas une ligne droite');
  // Positions tenues : pas de flèche
  assert.strictEqual(figureTrail(FIGURE_POSES.planche), null);
  assert.strictEqual(figureTrail(FIGURE_POSES.suspension), null);
  assert.strictEqual(figureTrail([FIGURE_POSES.pompes[0]]), null);
  // Pose d'arrivée : la plus éloignée du départ sur le trajet
  const burpees = figureTrail(FIGURE_POSES.burpees);
  assert.ok(burpees.end >= 1 && burpees.end < FIGURE_POSES.burpees.length);
});

test('dessin d\'un exercice : mains, pieds, flèche et pose d\'arrivée en fantôme', () => {
  const { figureMarkup, figureGuides, FIGURE_POSES } = loadScripts(['exercises.js', 'figure.js'], ['figureMarkup', 'figureGuides', 'FIGURE_POSES']);
  const m = figureMarkup(FIGURE_POSES.pompes[0], 'bleue');
  assert.strictEqual((m.match(/class="fig-hand"/g) || []).length, 2);
  assert.strictEqual((m.match(/class="fig-foot"/g) || []).length, 2);
  const g = figureGuides(FIGURE_POSES.developpe_militaire, 'bleue');
  assert.match(g.under, /class="fig-ghost"/, 'fantôme derrière le personnage');
  assert.match(g.over, /class="fig-trail"/, 'flèche devant');
  assert.strictEqual((g.over.match(/class="fig-arrow"/g) || []).length, 2, 'aller et retour');
  assert.strictEqual(figureGuides(FIGURE_POSES.planche, 'bleue'), null, 'rien pour une position tenue');
});

test('aucun membre ne passe sous le sol pendant les animations', () => {
  const { FIGURE_POSES, figurePoseAt, figurePoints, FIG_LIMBS } = loadScripts(['exercises.js', 'figure.js'],
    ['FIGURE_POSES', 'figurePoseAt', 'figurePoints', 'FIG_LIMBS']);
  const bad = [];
  for (const [id, poses] of Object.entries(FIGURE_POSES)) {
    for (let t = 0; t < poses.length * 1100; t += 110) {
      const pts = figurePoints(figurePoseAt(poses, t));
      for (const L of FIG_LIMBS) for (const k of [L.mid, L.end]) if (pts[k][1] > 151) bad.push(`${id}@${t}:${k}:${Math.round(pts[k][1])}`);
    }
  }
  assert.deepStrictEqual(bad, []);
});

test('nouveau modèle : athlète en volumes (peau, muscles, débardeur par défaut, kimono s\'il est choisi)', () => {
  const { figureMarkup, FIGURE_POSES } = F();
  const p = FIGURE_POSES.squat_pdc[0];
  const def = figureMarkup(p, 'bleue');
  assert.ok(!def.includes('<polyline points') || def.includes('<path'), 'formes pleines');
  assert.ok(def.includes('#f2c9a5'), 'peau');
  assert.ok(def.includes('#6a48f5'), 'débardeur');
  assert.ok(def.includes('#1d3bff'), 'ceinture du grade');
  const white = figureMarkup(p, 'bleue', { gi: { front: '#ffffff', back: '#d6d6d6' } });
  assert.ok(white.includes('#6a48f5'), 'kimono blanc de base = tenue d\'entraînement');
  const gi = figureMarkup(p, 'bleue', { gi: { front: '#e4002b', back: '#a3001f' } });
  assert.ok(gi.includes('#e4002b') && !gi.includes('#6a48f5'));
});
