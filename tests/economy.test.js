const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'ranks.js', 'chests.js', 'figure.js', 'mascot.js'];
const E = () => loadScripts(FILES, ['XP_PER_COIN', 'RARITIES', 'TITLES', 'coinsOf', 'sanitizeChests', 'sessionXP', 'matXP', 'buyItem', 'openChestState', 'COSMETICS']);

test('économie : 1 pièce pour 50 XP, prix calés pour que les packs vaillent le coup', () => {
  const { XP_PER_COIN, RARITIES, coinsOf, sanitizeChests } = E();
  assert.strictEqual(XP_PER_COIN, 50);
  assert.deepStrictEqual(RARITIES.map((r) => r.price).join(), '50,120,300,800');
  assert.strictEqual(coinsOf(sanitizeChests(null), 0, 1049), 20);
});

// Joueur type : 6 coffres du jour et 5 coffres gagnés par semaine (défis), 470 XP d'entraînement + défis.
test('économie : sur un an, ni trop ni trop peu de pièces', () => {
  const { RARITIES, coinsOf, sanitizeChests, openChestState, COSMETICS } = E();
  let seed = 42;
  const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const N = 20;
  let coins = 0;
  let items = 0;
  for (let k = 0; k < N; k++) {
    let s = sanitizeChests(null);
    for (let w = 0; w < 52; w++) for (let i = 0; i < 11; i++) s = openChestState(s, { daily: i < 6, rng }).state;
    coins += coinsOf(s, 0, 52 * 600) / N;
    items += s.items.length / N;
  }
  const perWeek = coins / 52;
  assert.ok(perWeek > 32 && perWeek < 52, 'pièces par semaine : ' + perWeek);
  const weeks = (id) => RARITIES.find((r) => r.id === id).price / perWeek;
  assert.ok(weeks('commun') < 2 && weeks('legendaire') > 14 && weeks('legendaire') < 26, 'légendaire ' + weeks('legendaire'));
  assert.ok(items > 35 && items < COSMETICS.length * 0.8, 'objets sortis des coffres : ' + items);
});

test('économie : l\'entraînement seul, sans les coffres, ne suffit pas à tout acheter', () => {
  const { XP_PER_COIN, RARITIES, sessionXP, matXP } = E();
  const week = 2 * sessionXP({ type: 'complete', exercises: [{ sets: 3, log: [1, 2, 3] }] }) + 3 * matXP({ minutes: 90, type: 'cours' });
  const coins = week / XP_PER_COIN;
  const weeks = (id) => RARITIES.find((r) => r.id === id).price / coins;
  // Sans ouvrir de coffre : un commun en ~1 mois, un rare en ~1 trimestre, un légendaire en plus d'un an et demi.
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
