'use strict';

/* Étape 141 : ce que le tour complet de l'appli a corrigé et qui ne doit pas revenir. */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadScripts } = require('./helpers/load');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('les charges s\'écrivent avec une virgule', () => {
  const { bestText } = loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'summary.js', 'history.js'], ['bestText']);
  assert.strictEqual(bestText({ metric: { key: 'weight' }, weight: 32.5, reps: 8 }, 'kg'), '32,5 kg × 8');
});

test('un seul mot pour le sport : JJB (BJJ reste dans le nom de l\'appli)', () => {
  const code = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
  for (const f of ['index.html', 'app.js', 'exercises.js', 'generator.js', 'settings.js', 'onboard.js', 'home.js', 'profile.js', 'chests.js'].filter((x) => fs.existsSync(path.join(ROOT, x)))) {
    assert.doesNotMatch(code(f), /\bBJJ\b(?! Prep)/, f);
  }
});

function sheetLoader(fails, onLine = true) {
  const asked = [];
  class Image {
    set src(v) { asked.push(v); setImmediate(() => (asked.length <= fails ? this.onerror() : this.onload())); }
  }
  const src = read('perso3d.js').match(/const SHEET_RETRY[\s\S]*?\n}\n/)[0];
  const ctx = { Image, navigator: { onLine }, setTimeout: (f) => setImmediate(f), Promise, Error };
  vm.runInNewContext(`${src};this.loadSheet = loadSheet;`, ctx);
  return { load: ctx.loadSheet, asked };
}

test('une image 3D ratée est redemandée, à une autre adresse', async () => {
  const s = sheetLoader(1);
  await s.load('a.webp');
  assert.deepStrictEqual(s.asked, ['a.webp', 'a.webp?essai=1']);
  const ko = sheetLoader(9);
  await assert.rejects(ko.load('a.webp'));
  assert.strictEqual(ko.asked.length, 3);
});

test('hors connexion, on n\'attend pas : le dessin de secours arrive tout de suite', async () => {
  const s = sheetLoader(9, false);
  await assert.rejects(s.load('a.webp'));
  assert.strictEqual(s.asked.length, 1);
});

function worker({ kept = {}, putFails = false } = {}) {
  const on = {};
  const put = [];
  const cache = { match: async (k) => kept[k], put: async (k) => { if (putFails) throw new Error('plein'); put.push(k); } };
  const ctx = {
    self: { addEventListener: (t, f) => { on[t] = f; }, location: { origin: 'https://x.fr' }, skipWaiting() {} },
    caches: { open: async () => cache }, URL, Promise,
    fetch: async () => ({ ok: true, clone() { return this; }, net: true }),
  };
  vm.runInNewContext(read('sw.js'), ctx);
  const ask = async (url) => { let r; on.fetch({ request: { method: 'GET', url }, respondWith: (p) => { r = p; } }); return r; };
  return { ask, put };
}

test('service worker : une image redemandée est rangée sous son adresse simple', async () => {
  const w = worker();
  assert.ok((await w.ask('https://x.fr/app/assets/perso3d/squat-couleur.webp?essai=1')).net);
  await new Promise(setImmediate);
  assert.deepStrictEqual(w.put, ['/app/assets/perso3d/squat-couleur.webp']);
  const k = worker({ kept: { '/app/assets/mascotte/tete.webp': 'copie' } });
  assert.strictEqual(await k.ask('https://x.fr/app/assets/mascotte/tete.webp?essai=2'), 'copie');
});

test('service worker : téléphone plein, l\'image s\'affiche quand même', async () => {
  assert.ok((await worker({ putFails: true }).ask('https://x.fr/assets/perso3d/a.webp')).net);
});

test('abonnement : « BJJ Prep Pro » partout, plus de « Premium » dans les fichiers de l\'appli', () => {
  const root = path.join(__dirname, '..');
  const files = fs.readdirSync(root).filter((f) => /\.(js|html|css)$/.test(f));
  const left = files.filter((f) => /\bPremium\b/.test(fs.readFileSync(path.join(root, f), 'utf8')));
  assert.deepStrictEqual(left, []);
  assert.match(fs.readFileSync(path.join(root, 'premium.js'), 'utf8'), /'BJJ Prep Pro'/);
  assert.match(fs.readFileSync(path.join(root, 'premium.js'), 'utf8'), /'bjjprep\.premium'/, 'la clé enregistrée ne change pas');
});
