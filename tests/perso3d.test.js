const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadScripts } = require('./helpers/load');
const { listWebFiles } = require('../tools/build-www');

const ROOT = path.join(__dirname, '..');
const P = () => loadScripts(['exercises.js', 'perso3d.js'], ['EXERCISES', 'PERSO3D', 'hasPerso3d', 'perso3dSrc', 'perso3dFrame', 'perso3dLoop', 'perso3dColors']);

test('perso 3D : chaque animation va avec un exercice et ses deux planches existent, légères', () => {
  const { EXERCISES, PERSO3D, perso3dSrc } = P();
  const ids = new Set(EXERCISES.map((e) => e.id));
  for (const id of Object.keys(PERSO3D)) {
    assert.ok(ids.has(id), id);
    const size = ['couleur', 'masque'].reduce((s, k) => s + fs.statSync(path.join(ROOT, perso3dSrc(id, k))).size, 0);
    assert.ok(size < 400 * 1024, `${id} : ${size} octets`);
  }
});

test('perso 3D : descente, pause en bas, remontée plus vive, puis boucle', () => {
  const { perso3dFrame, perso3dLoop } = P();
  const L = perso3dLoop(24);
  assert.strictEqual(perso3dFrame(0, 24), 0);
  const seq = [];
  for (let t = 0; t < L.total; t += 5) seq.push(perso3dFrame(t, 24));
  assert.strictEqual(Math.max(...seq), 23);
  assert.ok(seq.every((f) => Number.isInteger(f) && f >= 0 && f <= 23));
  assert.ok(seq.every((f, i) => !i || Math.abs(f - seq[i - 1]) <= 1), 'aucun saut d\'image');
  assert.ok(L.down > L.up);
  assert.strictEqual(perso3dFrame(L.total, 24), 0);
  assert.strictEqual(perso3dFrame(L.total * 3 + 700, 24), perso3dFrame(700, 24));
});

test('perso 3D : couleurs du kimono et de la ceinture du joueur', () => {
  const { perso3dColors } = P();
  const base = perso3dColors('blanche', { gi: { front: '#ffffff' } });
  assert.strictEqual(base.gi, '#2f66d8', 'kimono bleu tant que rien n\'est équipé');
  assert.strictEqual(perso3dColors('noire', { gi: { front: '#e4002b' } }).gi, '#e4002b');
  assert.notStrictEqual(perso3dColors('noire', null).belt, base.belt);
  assert.strictEqual(perso3dColors('bleue', null).gi, '#ffffff', 'ceinture bleue : kimono blanc pour la voir');
});

test('perso 3D : seulement avec un kimono (les tenues no-gi gardent le perso dessiné)', () => {
  const { hasPerso3d } = P();
  assert.strictEqual(hasPerso3d('squat_pdc', null), true);
  assert.strictEqual(hasPerso3d('squat_pdc', { gi: { front: '#111111', nogi: true } }), false);
  assert.strictEqual(hasPerso3d('shrimps', null), false);
});

test('perso 3D : script hors connexion et planches dans l\'appli native', () => {
  const files = listWebFiles(ROOT);
  assert.ok(files.includes('perso3d.js'));
  assert.ok(files.includes('assets/perso3d/squat_pdc-couleur.webp'));
  assert.ok(files.includes('assets/perso3d/squat_pdc-masque.webp'));
});
