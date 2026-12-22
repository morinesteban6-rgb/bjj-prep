'use strict';
// Prépare le dossier www/ que Capacitor met dans l'appli Android/iOS :
// les fichiers du service worker (la même liste que le mode hors connexion), sw.js et vendor/.
// Usage : node tools/build-www.js   (puis npx cap sync)
const fs = require('node:fs');
const path = require('node:path');

function walk(root, dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(root, rel) : [rel];
  });
}

function listWebFiles(root) {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const block = sw.match(/const FILES = \[([\s\S]*?)\];/);
  if (!block) throw new Error('liste FILES introuvable dans sw.js');
  const files = [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './');
  // Les vrais dessins et les planches du perso 3D ne sont pas mis en cache d'avance (le service worker les garde au premier affichage) mais vont dans l'appli native.
  return [...new Set([...files, 'sw.js', ...walk(root, 'vendor'), ...walk(root, 'assets/perso3d'), ...walk(root, 'assets/mascotte')])];
}

function buildWww(root, out) {
  fs.rmSync(out, { recursive: true, force: true });
  const files = listWebFiles(root);
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true });
    fs.copyFileSync(path.join(root, f), path.join(out, f));
  }
  return files.length;
}

if (require.main === module) {
  const root = path.join(__dirname, '..');
  const n = buildWww(root, path.join(root, 'www'));
  console.log(`www/ prêt : ${n} fichiers`);
}

module.exports = { listWebFiles, buildWww };
