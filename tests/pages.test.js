const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { listWebFiles } = require('../tools/build-www');

const root = path.join(__dirname, '..');

// Le site GitHub Pages est publié d'après _config.yml : un dossier exclu là-bas manque en ligne,
// même si tout marche en local (c'est arrivé aux images 3D en 0.140.0).
test('le site publié contient tous les fichiers dont l\'appli a besoin', () => {
  const lines = fs.readFileSync(path.join(root, '_config.yml'), 'utf8').split('\n');
  const excluded = lines.filter((l) => /^\s+- /.test(l)).map((l) => l.replace(/^\s+- /, '').trim().replace(/\/$/, ''));
  assert.ok(excluded.includes('android'), 'liste lue');
  const files = listWebFiles(root);
  assert.ok(files.some((f) => f.startsWith('assets/perso3d/')) && files.some((f) => f.startsWith('assets/mascotte/')));
  const missing = files.filter((f) => excluded.some((e) => f === e || f.startsWith(`${e}/`)) || f.split('/').some((p) => /^[_.]/.test(p)));
  assert.deepStrictEqual(missing.slice(0, 5), []);
});
