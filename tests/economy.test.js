const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'ranks.js', 'chests.js', 'figure.js', 'mascot.js'];
const E = () => loadScripts(FILES, ['XP_PER_COIN', 'RARITIES', 'TITLES', 'coinsOf', 'sanitizeChests', 'sessionXP', 'matXP', 'buyItem']);

test('économie : 1 pièce pour 50 XP, prix un peu plus bas (environ -20 %)', () => {
  const { XP_PER_COIN, RARITIES, coinsOf, sanitizeChests } = E();
  assert.strictEqual(XP_PER_COIN, 50);
  assert.deepStrictEqual(RARITIES.map((r) => r.price).join(), '400,1000,2500,6500');
  assert.strictEqual(coinsOf(sanitizeChests(null), 0, 1049), 20);
});

test('économie : une semaine type (2 prépas, 3 JJB de 90 min) ; un légendaire sans payer = des mois', () => {
  const { XP_PER_COIN, RARITIES, sessionXP, matXP } = E();
  const week = 2 * sessionXP({ type: 'complete', exercises: [{ sets: 3, log: [1, 2, 3] }] }) + 3 * matXP({ minutes: 90, type: 'cours' });
  const coins = week / XP_PER_COIN;
  const weeks = (id) => RARITIES.find((r) => r.id === id).price / coins;
  // Choix de l'utilisateur : les pièces de l'entraînement deviennent rares, les doublons des coffres comptent plus.
  assert.ok(weeks('commun') >= 20, 'commun ' + weeks('commun'));
});

test('titres au niveau des nouveaux prix ; pièces achetées comptées dans la bourse', () => {
  const { TITLES, coinsOf, sanitizeChests, buyItem } = E();
  assert.ok(TITLES.every((t) => t.price >= 300 && t.price <= 2000));
  assert.strictEqual(coinsOf(sanitizeChests({ coins: 100 }), 0, 0, 7000), 7100, 'pièces achetées en vrai argent');
  const s = buyItem(sanitizeChests(null), 0, 0, 'couronne', 6500);
  assert.ok(s && s.acc === 'couronne', 'un achat payé avec des pièces achetées');
  assert.strictEqual(coinsOf(sanitizeChests(s), 0, 0, 6500), 0);
});
