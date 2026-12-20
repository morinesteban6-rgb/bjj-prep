const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'ranks.js', 'chests.js', 'figure.js', 'mascot.js'];
const E = () => loadScripts(FILES, ['XP_PER_COIN', 'RARITIES', 'TITLES', 'coinsOf', 'sanitizeChests', 'sessionXP', 'matXP', 'buyItem']);

test('économie : 1 pièce pour 50 XP, prix calés pour que les packs vaillent le coup', () => {
  const { XP_PER_COIN, RARITIES, coinsOf, sanitizeChests } = E();
  assert.strictEqual(XP_PER_COIN, 50);
  assert.deepStrictEqual(RARITIES.map((r) => r.price).join(), '50,120,300,800');
  assert.strictEqual(coinsOf(sanitizeChests(null), 0, 1049), 20);
});

test('économie : une semaine type (2 prépas, 3 JJB de 90 min) ; un légendaire sans payer = des mois', () => {
  const { XP_PER_COIN, RARITIES, sessionXP, matXP } = E();
  const week = 2 * sessionXP({ type: 'complete', exercises: [{ sets: 3, log: [1, 2, 3] }] }) + 3 * matXP({ minutes: 90, type: 'cours' });
  const coins = week / XP_PER_COIN;
  const weeks = (id) => RARITIES.find((r) => r.id === id).price / coins;
  // Sans payer : un commun en ~1 mois, un rare en ~1 trimestre, un légendaire en plus d'un an et demi.
  assert.ok(weeks('commun') >= 4 && weeks('commun') <= 7, 'commun ' + weeks('commun'));
  assert.ok(weeks('rare') >= 10 && weeks('rare') <= 16, 'rare ' + weeks('rare'));
  assert.ok(weeks('legendaire') >= 70, 'légendaire ' + weeks('legendaire'));
});

test('titres au niveau des nouveaux prix ; pièces achetées comptées dans la bourse', () => {
  const { TITLES, coinsOf, sanitizeChests, buyItem } = E();
  assert.ok(TITLES.every((t) => t.price >= 40 && t.price <= 250));
  assert.strictEqual(coinsOf(sanitizeChests({ coins: 100 }), 0, 0, 7000), 7100, 'pièces achetées en vrai argent');
  const s = buyItem(sanitizeChests(null), 0, 0, 'couronne', 800);
  assert.ok(s && s.acc === 'couronne', 'un achat payé avec des pièces achetées');
  assert.strictEqual(coinsOf(sanitizeChests(s), 0, 0, 800), 0);
});

test('packs : le plus petit paie un commun, un légendaire coûte environ 10 €', () => {
  const { COIN_PACKS } = loadScripts(['pay.js'], ['COIN_PACKS'], { localStorage: { getItem: () => null } });
  const { RARITIES } = E();
  const price = (id) => RARITIES.find((r) => r.id === id).price;
  assert.ok(COIN_PACKS[0].coins >= price('commun') && COIN_PACKS[0].cents === 99);
  const leg = COIN_PACKS.find((p) => p.coins >= price('legendaire'));
  assert.ok(leg && leg.cents <= 999, 'légendaire pour 9,99 € au plus');
  assert.ok(COIN_PACKS.every((p) => p.id === 'p' + p.coins));
});
