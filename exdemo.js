/* Vrais dessins des exercices de salle et classiques : deux temps (départ, effort) dessinés
   par Everkinetic, sous licence CC BY-SA 4.0. Les mouvements propres au JJB, la mobilité et le
   cardio gardent le personnage animé de figure.js. */

const EX_DEMO = [
  'pont_fessier', 'sdt_roumain', 'souleve_terre', 'squat_barre', 'squat_goblet', 'fentes_arriere', 'pompes',
  'developpe_halteres', 'developpe_militaire', 'developpe_couche', 'rowing_inverse', 'tractions',
  'tractions_negatives', 'rowing_barre', 'planche_laterale', 'presse_cuisses', 'hack_squat', 'smith_squat',
  'leg_extension', 'leg_curl_assis', 'leg_curl_allonge', 'adducteurs_machine', 'abducteurs_machine',
  'mollets_machine', 'fentes_halteres', 'montees_banc', 'chest_press', 'developpe_incline', 'ecarte_poulie',
  'dips', 'elevations_laterales', 'tirage_vertical', 'tirage_horizontal', 'pullover_poulie', 'oiseau',
  'shrugs', 'curl_biceps', 'curl_marteau', 'curl_poulie', 'triceps_poulie', 'barre_front', 'crunch_poulie',
  'roue_abdos', 'extensions_lombaires', 'pompes_diamant', 'pompes_declinees', 'dips_chaise', 'fentes_avant',
  'squat_sumo', 'pont_une_jambe', 'superman', 'crunchs', 'rowing_haltere',
];
const EX_DEMO_SET = new Set(EX_DEMO);
const EX_DEMO_CREDIT = 'Dessins des exercices : Everkinetic (everkinetic.com), licence CC BY-SA 4.0, recadrés pour BJJ Prep.';

const hasExDemo = (id) => EX_DEMO_SET.has(id);
const exDemoSrc = (id, n) => `assets/exdemo/${id}-${n}.webp`;

// Les deux temps côte à côte ; celui en cours est mis en avant, à tour de rôle.
// Si un dessin ne charge pas (hors connexion, pas encore en cache), on remet le personnage.
function showExDemo(box, id, fallback) {
  const wrap = document.createElement('div');
  wrap.className = 'exdemo';
  let failed = false;
  const imgs = [1, 2].map((n) => {
    const fig = document.createElement('figure');
    fig.className = 'exdemo-step' + (n === 1 ? ' on' : '');
    const img = document.createElement('img');
    img.src = exDemoSrc(id, n);
    img.alt = n === 1 ? 'Position de départ' : 'Position d\'effort';
    img.decoding = 'async';
    img.addEventListener('error', () => { if (!failed) { failed = true; stop(); fallback(); } });
    const cap = document.createElement('figcaption');
    cap.textContent = n === 1 ? '1. Départ' : '2. Effort';
    fig.append(img, cap);
    return fig;
  });
  wrap.append(...imgs);
  box.replaceChildren(wrap);
  delete box.dataset.bg;
  box.classList.add('has-exdemo');
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer = 0;
  if (!still) {
    let i = 0;
    timer = setInterval(() => { i = 1 - i; imgs.forEach((f, k) => f.classList.toggle('on', k === i)); }, 1300);
  }
  function stop() { clearInterval(timer); box.classList.remove('has-exdemo'); }
  return stop;
}

// Montre l'exercice : perso 3D s'il est animé, sinon vrai dessin, sinon le personnage dessiné.
function showExercise(box, id, belt, outfit) {
  let stop = () => {};
  const figure = () => { stop = animateFigure(box, id, belt, outfit); };
  if (hasPerso3d(id, outfit)) stop = showPerso3d(box, id, belt, outfit, figure);
  else if (hasExDemo(id)) stop = showExDemo(box, id, figure);
  else figure();
  return () => stop();
}
