/* Personnage 3D des exercices (création originale, générée par tools/blender).
   Chaque exercice a deux planches d'images : « couleur » (tenue neutre) et « masque » (trois étages :
   veste, pantalon, ceinture). On teinte à l'affichage, donc la tenue et la ceinture du joueur
   marchent sans image en plus. Les mesures de chaque planche sont dans perso3d-data.js. */

const PERSO3D_COLS = 4;
const PERSO3D_BELT = { blanche: '#ffffff', bleue: '#2a62dc', violette: '#7d3cc8', marron: '#7a4a2c', noire: '#2b2b31' };
const PERSO3D_GI = '#2f66d8';

const hasPerso3d = (id) => Object.hasOwn(PERSO3D, id);
const perso3dSrc = (id, kind) => `assets/perso3d/${id}-${kind}.webp`;

// Trois façons de jouer un mouvement :
// « va » : descente contrôlée, courte pause, remontée plus vive ; « tenue » : on se place puis on y reste ;
// « boucle » : les images s'enchaînent toujours vers l'avant (course, corde, pompe-saut…).
function perso3dTimes({ mode, n, pas }) {
  const down = (n - 1) * pas;
  if (mode === 'boucle') return { down: n * pas, low: 0, up: 0, high: 0 };
  if (mode === 'tenue') return { down, low: n > 6 ? 2400 : pas * 3, up: down, high: n > 6 ? 500 : pas * 3 };
  return { down, low: 260, up: Math.round(down * 0.77), high: 260 };
}
const perso3dLoop = (m) => Object.values(perso3dTimes(m)).reduce((a, b) => a + b, 0);

function perso3dFrame(ms, m) {
  const T = perso3dTimes(m);
  let t = ms % perso3dLoop(m);
  if (m.mode === 'boucle') return Math.floor(t / m.pas);
  if (t < T.down) return Math.floor(t / m.pas);
  t -= T.down;
  if (t < T.low) return m.n - 1;
  t -= T.low;
  if (t < T.up) return m.n - 1 - Math.floor((t / T.up) * (m.n - 1));
  return 0;
}
// Sans animation : le moment le plus parlant du mouvement.
const perso3dStill = ({ mode, n }) => (mode === 'boucle' ? n >> 2 : n - 1);

function perso3dColors(belt, outfit) {
  const own = outfit && outfit.gi;
  const chosen = own && own.front && (own.nogi || own.front !== '#ffffff') ? own : null;
  const top = chosen ? chosen.front : (belt === 'bleue' ? '#ffffff' : PERSO3D_GI);
  return {
    top,
    pants: (chosen && chosen.nogi && chosen.shorts) || top,
    belt: PERSO3D_BELT[belt] || PERSO3D_BELT.blanche,
  };
}

// Charge une image. Un raté passager (réseau qui coupe, réponse périmée gardée par le téléphone) : on redemande
// deux fois, avec une adresse différente pour ne pas retomber sur la même réponse. Hors connexion : raté tout de suite.
const SHEET_RETRY = [300, 900];
function loadSheet(src) {
  return new Promise((ok, ko) => {
    let tries = 0;
    const go = () => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => {
        if (tries >= SHEET_RETRY.length || navigator.onLine === false) { ko(new Error(src)); return; }
        setTimeout(go, SHEET_RETRY[tries++]);
      };
      img.src = tries ? `${src}?essai=${tries}` : src;
    };
    go();
  });
}

// Charge d'avance les planches d'une séance : pas d'attente entre deux exercices, même sans réseau à la salle.
function preloadPerso3d(ids) {
  for (const id of new Set(ids)) {
    if (!hasPerso3d(id)) continue;
    for (const kind of ['couleur', 'masque']) loadSheet(perso3dSrc(id, kind)).catch(() => {});
  }
}

// Anime l'exercice dans box. Si une planche ne charge pas (hors connexion), fallback() prend le relais.
function showPerso3d(box, id, belt, outfit, fallback) {
  const m = PERSO3D[id];
  const { n, w, h } = m;
  const cols = PERSO3D_COLS;
  const colors = perso3dColors(belt, outfit);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.className = 'perso3d';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Animation du mouvement');
  box.replaceChildren(canvas);
  box.classList.add('has-3d');
  if (outfit && outfit.bg) box.dataset.bg = outfit.bg;
  else delete box.dataset.bg;
  const ctx = canvas.getContext('2d');
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  const lctx = layer.getContext('2d');
  const rows = Math.ceil(n / cols);
  const sheets = {};
  let stopped = false;
  let raf = 0;

  function tint(color, sx, sy) {
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, w, h);
    lctx.drawImage(sheets.masque, sx, sy, w, h, 0, 0, w, h);
    lctx.globalCompositeOperation = 'source-in';
    lctx.fillStyle = color;
    lctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(layer, 0, 0);
  }
  function draw(f) {
    const sx = (f % cols) * w;
    const sy = Math.floor(f / cols) * h;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sheets.couleur, sx, sy, w, h, 0, 0, w, h);
    [colors.top, colors.pants, colors.belt].forEach((c, i) => tint(c, sx, sy + i * rows * h));
    canvas.dataset.frame = f;
  }
  function start() {
    if (stopped) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(perso3dStill(m)); return; }
    const t0 = performance.now();
    let last = -1;
    const tick = (now) => {
      const f = perso3dFrame(Math.max(0, now - t0), m);
      if (f !== last) { last = f; draw(f); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  Promise.all(['couleur', 'masque'].map((kind) => loadSheet(perso3dSrc(id, kind)).then((img) => { sheets[kind] = img; }))).then(start, () => { if (!stopped) { box.classList.remove('has-3d'); fallback(); } });
  return () => { stopped = true; cancelAnimationFrame(raf); box.classList.remove('has-3d'); };
}

// Montre l'exercice : perso 3D, ou le personnage dessiné si les planches ne chargent pas.
function showExercise(box, id, belt, outfit) {
  let stop = () => {};
  const figure = () => { stop = animateFigure(box, id, belt, outfit); };
  if (hasPerso3d(id)) stop = showPerso3d(box, id, belt, outfit, figure);
  else figure();
  return () => stop();
}

/* Vignettes : toutes les poses dans une seule petite planche (couleur + masque), pour les listes. */
const PERSO3D_MINI = 112;
const PERSO3D_MINI_COLS = 12;
let miniSheets = null;
function loadMiniSheets() {
  if (!miniSheets) {
    miniSheets = Promise.all(['couleur', 'masque'].map((kind) => loadSheet(`assets/perso3d/vignettes-${kind}.webp`)));
    miniSheets.catch(() => { miniSheets = null; }); // hors connexion : on réessaiera
  }
  return miniSheets;
}

function miniPerso(id) {
  const box = document.createElement('span');
  box.className = 'mini-perso';
  box.setAttribute('aria-hidden', 'true');
  const i = Object.keys(PERSO3D).indexOf(id);
  if (i < 0) return box;
  const S = PERSO3D_MINI;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  box.append(c);
  const { top, pants, belt } = perso3dColors(figureBelt(), figureOutfit());
  loadMiniSheets().then(([couleur, masque]) => {
    const sx = (i % PERSO3D_MINI_COLS) * S;
    const sy = Math.floor(i / PERSO3D_MINI_COLS) * S;
    const floor = masque.height / 3;
    const layer = document.createElement('canvas');
    layer.width = S;
    layer.height = S;
    const l = layer.getContext('2d');
    const ctx = c.getContext('2d');
    ctx.drawImage(couleur, sx, sy, S, S, 0, 0, S, S);
    ctx.globalCompositeOperation = 'multiply';
    [top, pants, belt].forEach((color, k) => {
      l.globalCompositeOperation = 'source-over';
      l.clearRect(0, 0, S, S);
      l.drawImage(masque, sx, sy + k * floor, S, S, 0, 0, S, S);
      l.globalCompositeOperation = 'source-in';
      l.fillStyle = color;
      l.fillRect(0, 0, S, S);
      ctx.drawImage(layer, 0, 0);
    });
  }, () => {});
  return box;
}
