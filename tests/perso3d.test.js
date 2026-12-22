const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadScripts } = require('./helpers/load');
const { listWebFiles } = require('../tools/build-www');

const ROOT = path.join(__dirname, '..');
const P = () => loadScripts(['exercises.js', 'perso3d-data.js', 'perso3d.js'], ['EXERCISES', 'PERSO3D', 'hasPerso3d', 'perso3dSrc', 'perso3dFrame', 'perso3dLoop', 'perso3dStill', 'perso3dColors']);
const serie = (P3, m, pas = 5) => {
  const { perso3dFrame, perso3dLoop } = P3;
  const s = [];
  for (let t = 0; t < perso3dLoop(m); t += pas) s.push(perso3dFrame(t, m));
  return s;
};

test('perso 3D : tous les exercices sont animés, avec leurs deux planches, légères', () => {
  const { EXERCISES, PERSO3D, perso3dSrc } = P();
  assert.deepStrictEqual(Object.keys(PERSO3D).sort(), [...EXERCISES.map((e) => e.id)].sort());
  let total = 0;
  for (const [id, m] of Object.entries(PERSO3D)) {
    assert.ok(['va', 'boucle', 'tenue'].includes(m.mode), id);
    assert.ok(m.n >= 6 && m.w > 60 && m.h > 60 && m.pas >= 30, id);
    const size = ['couleur', 'masque'].reduce((s, k) => s + fs.statSync(path.join(ROOT, perso3dSrc(id, k))).size, 0);
    assert.ok(size < 420 * 1024, `${id} : ${size} octets`);
    total += size;
  }
  assert.ok(total < 32 * 1024 * 1024, `${Math.round(total / 1048576)} Mo en tout`);
});

test('perso 3D : aller-retour = descente, pause, remontée plus vive', () => {
  const P3 = P();
  const m = { mode: 'va', n: 16, pas: 70 };
  const s = serie(P3, m);
  assert.strictEqual(s[0], 0);
  assert.strictEqual(Math.max(...s), 15);
  assert.ok(s.every((f) => Number.isInteger(f) && f >= 0 && f <= 15));
  assert.ok(s.every((f, i) => !i || Math.abs(f - s[i - 1]) <= 1), 'aucun saut d\'image');
  const bas = s.indexOf(15);
  assert.ok(bas > s.length - s.lastIndexOf(15), 'descente plus lente que la remontée');
  assert.strictEqual(P3.perso3dFrame(P3.perso3dLoop(m) * 3 + 700, m), P3.perso3dFrame(700, m));
});

test('perso 3D : boucle = toujours vers l\'avant', () => {
  const P3 = P();
  const m = { mode: 'boucle', n: 12, pas: 50 };
  assert.strictEqual(P3.perso3dLoop(m), 600);
  assert.deepStrictEqual([0, 49, 50, 599, 600].map((t) => P3.perso3dFrame(t, m)), [0, 0, 1, 11, 0]);
});

test('perso 3D : position tenue = on y reste longtemps', () => {
  const P3 = P();
  const s = serie(P3, { mode: 'tenue', n: 12, pas: 110 });
  assert.ok(s.filter((f) => f === 11).length > s.length * 0.35);
  assert.ok(s.every((f, i) => !i || Math.abs(f - s[i - 1]) <= 1));
});

test('perso 3D : image fixe parlante quand les animations sont coupées', () => {
  const { perso3dStill } = P();
  assert.strictEqual(perso3dStill({ mode: 'va', n: 16 }), 15);
  assert.strictEqual(perso3dStill({ mode: 'tenue', n: 12 }), 11);
  assert.strictEqual(perso3dStill({ mode: 'boucle', n: 20 }), 5);
});

test('perso 3D : couleurs du kimono, de la tenue no-gi et de la ceinture du joueur', () => {
  const { perso3dColors } = P();
  const base = perso3dColors('blanche', { gi: { front: '#ffffff' } });
  assert.strictEqual(base.top, '#2f66d8', 'kimono bleu tant que rien n\'est équipé');
  assert.strictEqual(base.pants, '#2f66d8');
  assert.strictEqual(perso3dColors('noire', { gi: { front: '#e4002b' } }).pants, '#e4002b');
  assert.notStrictEqual(perso3dColors('noire', null).belt, base.belt);
  assert.strictEqual(perso3dColors('bleue', null).top, '#ffffff', 'ceinture bleue : kimono blanc pour la voir');
  const nogi = perso3dColors('noire', { gi: { nogi: true, front: '#aa0000', shorts: '#111111' } });
  assert.deepStrictEqual([nogi.top, nogi.pants], ['#aa0000', '#111111']);
});

test('perso 3D : script hors connexion et planches dans l\'appli native', () => {
  const files = listWebFiles(ROOT);
  for (const f of ['perso3d.js', 'perso3d-data.js', 'assets/perso3d/squat_pdc-couleur.webp', 'assets/perso3d/squat_pdc-masque.webp']) assert.ok(files.includes(f), f);
  assert.match(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), /'perso3d-data\.js'/);
});
