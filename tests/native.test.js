const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadScripts } = require('./helpers/load');
const { listWebFiles, buildWww } = require('../tools/build-www');

const ROOT = path.join(__dirname, '..');

test('appli native : la liste des fichiers web couvre tout ce que charge index.html', () => {
  const files = listWebFiles(ROOT);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => m[1].replace(/^\.\//, '')).filter((f) => f && !f.endsWith('/'));
  for (const r of refs) assert.ok(files.includes(r), `manque ${r}`);
  for (const f of files) assert.ok(fs.existsSync(path.join(ROOT, f)), `introuvable ${f}`);
  assert.ok(files.includes('index.html') && files.includes('sw.js'));
  assert.ok(!files.some((f) => f.startsWith('tests/') || f.startsWith('supabase/') || f.startsWith('android/')));
});

test('appli native : www contient une copie exacte des fichiers', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'www-'));
  const n = buildWww(ROOT, out);
  assert.strictEqual(n, listWebFiles(ROOT).length);
  assert.strictEqual(fs.readFileSync(path.join(out, 'index.html'), 'utf8'), fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'));
  assert.ok(fs.existsSync(path.join(out, 'fonts/barlow-latin-400.woff2')));
});

const A = (Capacitor) => loadScripts(['account.js'], ['isNativeApp', 'authRedirect'], { URLSearchParams, window: { Capacitor } });

test('appli native : détectée seulement dans le conteneur Capacitor', () => {
  assert.strictEqual(A(undefined).isNativeApp(), false);
  assert.strictEqual(A({ isNativePlatform: () => false }).isNativeApp(), false);
  assert.strictEqual(A({ isNativePlatform: () => true }).isNativeApp(), true);
});

test('lien des e-mails : la page web, jamais l\'adresse interne de l\'appli native', () => {
  const { authRedirect } = A(undefined);
  assert.strictEqual(authRedirect({ origin: 'https://bjj.example', pathname: '/app/' }, false), '?redirect_to=' + encodeURIComponent('https://bjj.example/app/'));
  assert.strictEqual(authRedirect({ origin: 'https://localhost', pathname: '/' }, true), '');
  assert.strictEqual(authRedirect({ origin: 'capacitor://localhost', pathname: '/' }, false), '');
});

test('projets natifs : même identifiant, dossier www et accès caméra déclaré', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8'));
  assert.strictEqual(cfg.webDir, 'www');
  assert.match(cfg.appId, /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}$/);
  const gradle = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle'), 'utf8');
  assert.ok(gradle.includes(`applicationId "${cfg.appId}"`));
  const manifest = fs.readFileSync(path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.ok(manifest.includes('android.permission.CAMERA'));
  const plist = fs.readFileSync(path.join(ROOT, 'ios/App/App/Info.plist'), 'utf8');
  assert.ok(plist.includes('NSCameraUsageDescription') && plist.includes('NSPhotoLibraryUsageDescription'));
  const pbx = fs.readFileSync(path.join(ROOT, 'ios/App/App.xcodeproj/project.pbxproj'), 'utf8');
  assert.ok(pbx.includes(`PRODUCT_BUNDLE_IDENTIFIER = ${cfg.appId};`));
});

const B = () => loadScripts(['native.js'], ['backPlan']);

test('bouton retour Android : ferme d\'abord ce qui est ouvert, puis revient à l\'accueil, puis quitte', () => {
  const { backPlan } = B();
  const shown = (...sel) => (s) => sel.includes(s);
  assert.strictEqual(backPlan(shown('#loot', '#composerBack'), 'amis'), 'wait');
  assert.strictEqual(backPlan(shown('#composerBack', 'dialog[open]'), 'amis'), '#composerBack');
  assert.strictEqual(backPlan(shown('dialog[open]'), 'amis'), 'dialog[open]');
  assert.strictEqual(backPlan(shown('#premiumSheet'), 'profil'), '#premiumSheet');
  assert.strictEqual(backPlan(shown('#socialBack'), 'amis'), '#socialBack');
  assert.strictEqual(backPlan(shown('#backBtn'), 'bibliotheque'), '#backBtn');
  assert.strictEqual(backPlan(shown(), 'nutrition'), 'home');
  assert.strictEqual(backPlan(shown(), 'accueil'), 'exit');
  assert.strictEqual(backPlan(shown(), 'workout'), 'wait');
});
