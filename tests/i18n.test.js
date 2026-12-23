'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadScripts, fakeStorage } = require('./helpers/load.js');

const enStorage = () => fakeStorage({ 'bjjprep.settings': JSON.stringify({ lang: 'en' }) });
const load = (names, files = [], extra = {}) => loadScripts(['i18n-en.js', 'i18n.js', ...files], names, { localStorage: enStorage(), ...extra });
const { trad, EN_TEXTS, readLang } = load(['trad', 'EN_TEXTS', 'readLang']);

test('langue : le choix des réglages, sinon celle du téléphone', () => {
  assert.equal(readLang({ lang: 'en' }, 'fr-FR'), 'en');
  assert.equal(readLang({ lang: 'fr' }, 'en-US'), 'fr');
  assert.equal(readLang(null, 'fr-CA'), 'fr');
  assert.equal(readLang({ lang: 'xx' }, 'de-DE'), 'en');
  assert.equal(readLang(null, undefined), 'fr');
});

test('en français, rien ne change', () => {
  const fr = loadScripts(['i18n-en.js', 'i18n.js'], ['trad', 'APP_LANG']);
  assert.equal(fr.APP_LANG, 'fr');
  assert.equal(fr.trad('Réglages'), 'Réglages');
});

test('phrases composées : bouts collés et plusieurs phrases à la suite', () => {
  const cas = {
    '7 fois · encore 3 pour Légendaire': '7 times · 3 more for Legendary',
    'Séance complète · 47 min · 18 séries · ressenti facile': 'Full workout · 47 min · 18 sets · felt easy',
    '4 cartes de techniques, dont 1 légendaire et 2 épiques': '4 technique cards, including 1 legendary and 2 epic',
    'Ceinture violette, flamme 42 j': 'Purple belt, 42-day streak', 'Flamme de 4 jours (record 12)': '4-day streak (best 12)',
    'Bandeau rouge débloqué. Ton perso le porte déjà.': 'Red headband unlocked. Your character is already wearing it.',
    "Flamme : 5 jours d'affilée. Gourde : XP ×2 ! Tournoi de décembre gagné !": 'Streak: 5 days in a row. Bottle: ×2 XP! December tournament won!',
    "17 séances enregistrées dans ce téléphone. Dernière sauvegarde : il y a 4 jours.": '17 workouts saved on this phone. Last backup: 4 days ago.',
    'La dernière fois : 3 × 8 à 32,5 kg': 'Last time: 3 × 8 at 32.5 kg', '4,99 € par mois': '€4.99 per month',
    'lea_bjj a fait 1 h 30 de JJB : 5 rounds, 2 soumissions placées': 'lea_bjj did 1 h 30 of BJJ: 5 rounds, 2 submissions landed',
  };
  for (const [fr, en] of Object.entries(cas)) assert.equal(trad(fr), en, fr);
});

test('textes simples, pluriels, morceaux, nombres', () => {
  const cas = {
    'Réglages': 'Settings', ' Réglages ': ' Settings ',
    '1 exercice': '1 exercise', '4 exercices': '4 exercises',
    'Semaine : 1 / 2 activités': 'Week: 1 / 2 activities',
    '3 séries · 82,5 kg': '3 sets · 82.5 kg', '1 250 XP': '1,250 XP',
    'Ceinture bleue': 'Blue belt', 'Ceinture bleue, 2 barrettes': 'Blue belt, 2 stripes', 'CEINTURE BLEUE': 'BLUE BELT',
    'Lun, Mer, Ven': 'Mon, Wed, Fri', 'Ta note : Jambes, Dos': 'Your note: Jambes, Dos',
    'il y a 3 jours': '3 days ago', '« Roi de la garde »': '“Guard king”',
  };
  for (const [fr, en] of Object.entries(cas)) assert.equal(trad(fr), en, fr);
});

test('dates', () => {
  const cas = { '23 déc.': 'Dec 23', '1er mai 2026': 'May 1, 2026', 'mardi 23 décembre': 'Tuesday, December 23', 'décembre 2026': 'December 2026', lundi: 'Monday', 'le 12 janv.': 'on Jan 12' };
  for (const [fr, en] of Object.entries(cas)) assert.equal(trad(fr), en, fr);
});

test('dictionnaire : les trous de l\'anglais existent en français, rien de vide', () => {
  for (const [fr, en] of Object.entries(EN_TEXTS)) {
    assert.ok(en.trim(), fr);
    const holes = new Set([...fr.matchAll(/\{(\d+)\}/g)].map((m) => m[1]));
    for (const m of en.matchAll(/\{(?:s|ies|es|=)?(\d*)\}/g)) assert.ok(holes.has(m[1] || '0'), `${fr} -> ${en}`);
  }
});

test('tous les noms et textes des exercices, objets et aliments sont traduits', () => {
  const { EXERCISES, FOODS } = load(['EXERCISES', 'FOODS'], ['settings.js', 'exercises.js', 'foods.js']);
  for (const e of EXERCISES) for (const s of [e.name, ...(e.cues || [])]) assert.ok(s in EN_TEXTS, s);
  for (const f of FOODS) for (const s of [f.name, f.portion.label]) assert.ok(s === '100 g' || /^\d/.test(s) || s in EN_TEXTS, s);
});

const ACORN = process.env.ACORN || '/opt/node-tools/node_modules/acorn';
test('aucun texte français de l\'appli sans traduction', { skip: !fs.existsSync(ACORN) && 'acorn absent' }, () => {
  const { tout } = require('../tools/textes_fr.js');
  const manque = [];
  for (const [f, list] of Object.entries(tout())) {
    for (const s of list) if (!(s in EN_TEXTS) && !IGNORE.has(s) && /[éèàêùçœ’«]|(^| )(le|la|les|un|une|des|du|de|ton|ta|tes|et|en|pour|sur|dans|avec|pas|est) /i.test(s) && trad(s) === s) manque.push(`${f} : ${s}`);
  }
  assert.deepEqual(manque, []);
});
// Mots de recherche des aliments, adresses : jamais affichés.
const IGNORE = new Set(['Anses. 2025. Table de composition nutritionnelle des aliments Ciqual', 'de la riva', 'pas de session', 'vegetarien vegan', 'lait vegetal', 'fromage pommes de terre']);

test('noms anglais de la table Ciqual : un par aliment', () => {
  const lire = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', f), 'utf8'));
  const en = lire('ciqual-en.json');
  assert.deepEqual(lire('ciqual.json').foods.filter((r) => !en[r[0]]), []);
});

test('recherche en anglais : aliments et exercices', () => {
  const g = load(['searchFoods', 'EXERCISES', 'FOODS'], ['settings.js', 'exercises.js', 'foods.js', 'nutrition.js']);
  assert.equal(g.searchFoods('chicken breast')[0].name, 'Blanc de poulet cuit');
  assert.ok(g.searchFoods('oats').length);
});

test('programme : la phrase « Séance A · semaine 1 sur 4 » est traduite en entier', () => {
  assert.equal(trad('Séance A · semaine 1 sur 4. Mêmes exercices de force chaque semaine, pour voir tes progrès.'),
    'Workout A · week 1 of 4. Same strength exercises every week, so you can see your progress.');
});
