// Mascotte 3D (création originale, tools/blender/mascotte.py) : le personnage de l'utilisateur, avec son
// apparence, sa ceinture et sa tenue. C'est le même adulte que celui qui montre les exercices.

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
const AVATAR_BEARDS = [
  { id: 'courte', name: 'Barbe' },
  { id: 'sans', name: 'Sans barbe' },
];
const DEFAULT_AVATAR = { skin: 'dore', hair: 'brun', style: 'court', eyes: 'marron', beard: 'courte' };
const AVATAR_PARTS = { skin: AVATAR_SKINS, hair: AVATAR_HAIR_COLORS, style: AVATAR_STYLES, eyes: AVATAR_EYES, beard: AVATAR_BEARDS };

// Couleurs rares de la boutique (chests.js) : peau, cheveux, yeux.
const avatarRare = (part) => (typeof SHOP_ITEMS === 'object' ? SHOP_ITEMS.filter((i) => i.kind === part) : []);
const avatarChoices = (part) => [...AVATAR_PARTS[part], ...avatarRare(part)];

// owned : achats de la boutique ; sans cette liste (fiche d'un ami), toute couleur connue est gardée.
function sanitizeAvatar(v, owned = null) {
  const a = { ...DEFAULT_AVATAR };
  if (!v || typeof v !== 'object') return a;
  // Perso créé avant le choix de la barbe : pas de barbe avec les cheveux longs ou en chignon.
  if (['long', 'chignon'].includes(v.style)) a.beard = 'sans';
  for (const k of Object.keys(AVATAR_PARTS)) {
    if (AVATAR_PARTS[k].some((x) => x.id === v[k])) a[k] = v[k];
    else if (avatarRare(k).some((x) => x.id === v[k]) && (!owned || owned.includes(v[k]))) a[k] = v[k];
  }
  return a;
}

/* ---------- Couches 3D ----------
   Une couche = une image neutre (gris clair) + un masque par zone à teinter, empilés dans un second fichier.
   On compose une image « corps » et une image « tête », gardées en mémoire et partagées entre tous les écrans. */
const MASCOT_VIEW = { corps: '0 0 168 262', buste: '43 11 82 82' };
const MASCOT_U = 262 / 2.12; // unités du dessin par mètre
// Placement d'une couche : centre (x, z) et taille en mètres → rectangle dans le dessin.
const mascotRect = (x, z, w, h) => [84 + (x - w / 2) * MASCOT_U, (2.06 - z - h / 2) * MASCOT_U, w * MASCOT_U, h * MASCOT_U];
const MASCOT_BODY = [0, 0, 168, 262];
const MASCOT_FACE = mascotRect(0, 1.665, 0.54, 0.54);
const MASCOT_CHAIN = mascotRect(0, 1.37, 0.40, 0.30);
const MASCOT_HAIR = ['court', 'rase', 'boucles', 'chignon', 'long'];
const MASCOT_ACC = ['casquette', 'lunettes', 'oreilles', 'couronne'];
const MASCOT_POSES = { idle: 'idle', victoire: 'victoire', garde: 'garde', effort: 'flex' };
const MASCOT_VICTORY = { vic_flex: 'flex', vic_oss: 'oss' };

const mascotImages = new Map(); // fichier → promesse d'image
function mascotLayer(name) {
  if (!mascotImages.has(name)) {
    const p = new Promise((ok, ko) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => ko(new Error(name));
      img.src = `assets/mascotte/${name}.webp`;
    });
    p.catch(() => mascotImages.delete(name)); // hors connexion : on réessaiera
    mascotImages.set(name, p);
  }
  return mascotImages.get(name);
}

// Recette d'un corps ou d'une tête : liste de { file, tints, box } dans l'ordre d'empilement.
// tints : une couleur par étage du masque ; une seule couleur sans masque = toute la couche.
function mascotBodyRecipe({ pose, nogi, skin, front, back, low, chain }) {
  const file = `${pose === 'idle' && nogi ? 'libre' : pose}-${nogi ? 'nogi' : 'gi'}`;
  const list = [{ file, tints: [skin, front, back, low], masked: true, box: MASCOT_BODY }];
  if (chain) list.push({ file: 'chaine', tints: [], box: MASCOT_CHAIN });
  return list;
}
function mascotHeadRecipe({ skin, hair, eyes, style, beard, band, acc }) {
  const list = [{ file: 'tete', tints: [skin, hair, eyes], masked: true, box: MASCOT_FACE }];
  if (beard === 'courte') list.push({ file: 'barbe', tints: [hair], box: MASCOT_FACE });
  // Sous une casquette ou une couronne, le haut du chignon et des boucles ne dépasse pas.
  if (MASCOT_HAIR.includes(style)) list.push({ file: acc === 'casquette' && style !== 'long' ? 'rase' : style, tints: [hair], box: MASCOT_FACE });
  if (band) list.push({ file: 'bandeau', tints: [band], box: MASCOT_FACE });
  if (MASCOT_ACC.includes(acc)) list.push({ file: acc, tints: [], box: MASCOT_FACE });
  return list;
}

function mascotCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Teinte une couche : la couleur se multiplie avec l'image neutre, à travers le masque de sa zone.
function mascotTinted(img, mask, tints) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const out = mascotCanvas(w, h);
  const ctx = out.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const layer = mascotCanvas(w, h);
  const l = layer.getContext('2d');
  tints.forEach((color, i) => {
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, w, h);
    if (mask) l.drawImage(mask, 0, i * h, w, h, 0, 0, w, h);
    else l.drawImage(img, 0, 0);
    l.globalCompositeOperation = 'source-in';
    l.fillStyle = color;
    l.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(layer, 0, 0);
  });
  // Le mélange épaissit un peu les bords transparents : on remet le contour exact.
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(img, 0, 0);
  return out;
}

const mascotDone = new Map(); // clé → adresse de l'image composée
const mascotWaiting = new Set();
let mascotQueue = Promise.resolve();

async function mascotCompose(key) {
  const [part, json] = [key.slice(0, 1), JSON.parse(key.slice(1))];
  const recipe = part === 'b' ? mascotBodyRecipe(json) : mascotHeadRecipe(json);
  const imgs = await Promise.all(recipe.map((r) => Promise.all([mascotLayer(r.file), r.masked ? mascotLayer(`${r.file}-masque`) : null])));
  const frame = recipe[0].box;
  const scale = imgs[0][0].naturalWidth / frame[2];
  const c = mascotCanvas(imgs[0][0].naturalWidth, imgs[0][0].naturalHeight);
  const ctx = c.getContext('2d');
  recipe.forEach((r, i) => {
    const [img, mask] = imgs[i];
    const [x, y, w, h] = r.box;
    ctx.drawImage(r.tints.length ? mascotTinted(img, mask, r.tints) : img, (x - frame[0]) * scale, (y - frame[1]) * scale, w * scale, h * scale);
  });
  const blob = await new Promise((ok) => { c.toBlob(ok, 'image/png'); });
  mascotDone.set(key, URL.createObjectURL(blob));
}

function mascotFill() {
  for (const i of document.querySelectorAll('.mascot image[data-m]')) {
    const url = mascotDone.get(i.dataset.m);
    if (!url) continue;
    i.setAttribute('href', url);
    i.removeAttribute('data-m');
  }
}

// Demande une image : déjà prête, ou composée en file d'attente puis posée dans la page.
function mascotImage(key, box, cls) {
  const url = mascotDone.get(key);
  if (!url && !mascotWaiting.has(key) && typeof document === 'object') {
    mascotWaiting.add(key);
    mascotQueue = mascotQueue.then(() => mascotCompose(key)).then(mascotFill, () => {}).then(() => {
      mascotWaiting.delete(key);
      setTimeout(mascotFill, 250); // un perso ajouté à la page juste après
    });
  }
  const [x, y, w, h] = box.map((v) => +v.toFixed(2));
  const at = `x="${x}" y="${y}" width="${w}" height="${h}"`;
  return `<image class="${cls}" ${at} ${url ? `href="${url}"` : `data-m="${key.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"`}/>`;
}

// Le personnage. avatar : apparence ; beltId : ceinture ; outfit : tenue ; cadre : 'corps' ou 'buste' (visage de près).
function mascotSvg(avatar, beltId, outfit, pose = 'idle', label = 'Personnage', cadre = 'corps') {
  const a = sanitizeAvatar(avatar);
  const colorOf = (part, id) => avatarChoices(part).find((x) => x.id === id).color;
  const o = outfit || {};
  const [skin, hair, eyes] = [colorOf('skin', a.skin), colorOf('hair', a.hair), colorOf('eyes', a.eyes)];
  const poseId = Object.hasOwn(MASCOT_POSES, pose) ? pose : 'idle';
  const victory = o.victory || null;
  const gi = o.gi || { front: '#ffffff', back: '#d9d9ec' };
  const nogi = !!gi.nogi;
  const belt = (typeof BELT_COLORS === 'object' && BELT_COLORS[beltId]) || '#ffffff';
  const body = {
    pose: (poseId === 'victoire' && MASCOT_VICTORY[victory]) || MASCOT_POSES[poseId],
    nogi, skin, front: gi.front, back: gi.back || gi.front, low: nogi ? (gi.shorts || '#17132e') : belt, chain: o.acc === 'chaine',
  };
  const head = { skin, hair, eyes, style: a.style, beard: a.beard, band: o.band || null, acc: o.acc || null };
  const safe = String(label).replace(/[<>&"]/g, '');
  return `<svg viewBox="${MASCOT_VIEW[cadre] || MASCOT_VIEW.corps}" class="mascot figure" data-pose="${poseId}"${victory ? ` data-victory="${victory}"` : ''} data-cadre="${cadre}" role="img" aria-label="${safe}">`
    + mascotImage('b' + JSON.stringify(body), MASCOT_BODY, 'm-body')
    + `<g class="m-head">${mascotImage('h' + JSON.stringify(head), MASCOT_FACE, 'm-face')}</g></svg>`;
}

// Mon apparence : les couleurs rares seulement si elles ont été achetées.
function myAvatar() {
  return sanitizeAvatar(settings.avatar, typeof loadChests === 'function' ? ownedItems(loadChests()) : []);
}
// Mon personnage : mon apparence, ma ceinture, ma tenue.
function myMascot(pose = 'idle', label = 'Ton personnage', cadre = 'corps') {
  return mascotSvg(myAvatar(), figureBelt(), figureOutfit(), pose, label, cadre);
}
