/* Personnage 3D des exercices (création originale, générée par tools/blender).
   Chaque exercice a deux planches de 24 images : « couleur » (kimono et ceinture neutres) et
   « masque » (en haut la forme du kimono, en bas celle de la ceinture). On teinte à l'affichage,
   donc la tenue et la ceinture du joueur marchent sans image en plus. */

const PERSO3D = {
  squat_pdc: { cols: 6, n: 24, w: 286, h: 400 },
};
const PERSO3D_BELT = { blanche: '#ffffff', bleue: '#2a62dc', violette: '#7d3cc8', marron: '#7a4a2c', noire: '#2b2b31' };
const PERSO3D_GI = '#2f66d8';

const hasPerso3d = (id, outfit) => Object.hasOwn(PERSO3D, id) && !(outfit && outfit.gi && outfit.gi.nogi);
const perso3dSrc = (id, kind) => `assets/perso3d/${id}-${kind}.webp`;

// Durées d'une boucle : descente contrôlée, courte pause, remontée plus vive, pause debout.
function perso3dLoop(n) {
  const down = (n - 1) * 55;
  const up = (n - 1) * 42;
  return { down, up, low: 260, high: 250, total: down + 260 + up + 250 };
}

function perso3dFrame(ms, n) {
  const L = perso3dLoop(n);
  let t = ms % L.total;
  if (t < L.down) return Math.floor(t / 55);
  t -= L.down;
  if (t < L.low) return n - 1;
  t -= L.low;
  if (t < L.up) return n - 1 - Math.floor(t / 42);
  return 0;
}

function perso3dColors(belt, outfit) {
  const own = outfit && outfit.gi && outfit.gi.front;
  const chosen = own && own !== '#ffffff' ? own : null;
  return {
    gi: chosen || (belt === 'bleue' ? '#ffffff' : PERSO3D_GI),
    belt: PERSO3D_BELT[belt] || PERSO3D_BELT.blanche,
  };
}

// Anime l'exercice dans box. Si une planche ne charge pas (hors connexion), fallback() prend le relais.
function showPerso3d(box, id, belt, outfit, fallback) {
  const { cols, n, w, h } = PERSO3D[id];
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
    tint(colors.gi, sx, sy);
    tint(colors.belt, sx, sy + rows * h);
    canvas.dataset.frame = f;
  }
  function start() {
    if (stopped) return;
    // Sans animation : la position basse, la plus parlante.
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(n - 1); return; }
    const t0 = performance.now();
    let last = -1;
    const tick = (now) => {
      const f = perso3dFrame(Math.max(0, now - t0), n);
      if (f !== last) { last = f; draw(f); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  Promise.all(['couleur', 'masque'].map((kind) => new Promise((ok, ko) => {
    const img = new Image();
    img.onload = ok;
    img.onerror = ko;
    img.src = perso3dSrc(id, kind);
    sheets[kind] = img;
  }))).then(start, () => { if (!stopped) { box.classList.remove('has-3d'); fallback(); } });
  return () => { stopped = true; cancelAnimationFrame(raf); box.classList.remove('has-3d'); };
}
