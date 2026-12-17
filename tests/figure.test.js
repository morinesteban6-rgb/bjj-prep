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
  assert.deepStrictEqual([...figurePoseAt(poses, 0).hip], [...poses[0].hip]);
  assert.deepStrictEqual([...figurePoseAt(poses, 1100).hip], [...poses[1].hip]);
  assert.deepStrictEqual([...figurePoseAt(poses, 2200).hip], [...poses[2].hip]);
  assert.deepStrictEqual([...figurePoseAt(poses, 3300).hip], [...poses[1].hip]);
  assert.deepStrictEqual([...figurePoseAt(poses, 4400).hip], [...poses[0].hip]);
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
