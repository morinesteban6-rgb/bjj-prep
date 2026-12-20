const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'chests.js'];
const O = () => loadScripts(FILES, ['sanitizeChests', 'ensureOffers', 'buyOffer', 'rerollOffers', 'offerPrice', 'OFFER_REROLL', 'coinsOf', 'shopItem', 'ownedItems']);
const plain = (x) => JSON.parse(JSON.stringify(x));
const day = new Date(2026, 11, 20);

test('offres du jour : 2 offres et 2 offres Premium, les mêmes toute la journée, nouvelles demain', () => {
  const { sanitizeChests, ensureOffers, ownedItems } = O();
  const s = ensureOffers(sanitizeChests(null), day);
  assert.strictEqual(s.offers.reg.length, 2);
  assert.strictEqual(s.offers.pro.length, 2);
  const ids = [...s.offers.reg, ...s.offers.pro].map((o) => o.id);
  assert.strictEqual(new Set(ids).size, 4, 'pas deux fois le même objet');
  assert.ok(ids.every((id) => !ownedItems(s, false).includes(id)));
  assert.ok(s.offers.reg.every((o) => [20, 25, 30, 40].includes(o.off)));
  assert.ok(s.offers.pro.every((o) => [40, 50].includes(o.off)));
  assert.deepStrictEqual(plain(ensureOffers(s, day).offers), plain(s.offers), 'même jour, mêmes offres');
  assert.deepStrictEqual(plain(sanitizeChests(plain(s)).offers), plain(s.offers), 'gardées à l\'enregistrement');
  assert.strictEqual(ensureOffers(s, new Date(2026, 11, 21)).offers.date, '2026-12-21');
});

test('prix réduit arrondi à 5 pièces', () => {
  const { offerPrice } = O();
  assert.strictEqual(offerPrice('gi_or', 50), 400); // légendaire 800
  assert.strictEqual(offerPrice('gi_marine', 25), 40); // commun 50 -> 37,5 -> 40 (arrondi à 5)
});

test('acheter une offre : prix réduit, reste acheté, comptes justes après rechargement', () => {
  const { sanitizeChests, ensureOffers, buyOffer, coinsOf, offerPrice } = O();
  const s = ensureOffers(sanitizeChests(null), day);
  const o = s.offers.reg[0];
  const price = offerPrice(o.id, o.off);
  const xp = 50 * 20000;
  const next = buyOffer(s, 0, xp, o.id, 0, false);
  assert.ok(next.shop.includes(o.id));
  assert.strictEqual(coinsOf(next, 0, xp), 20000 - price);
  assert.strictEqual(coinsOf(sanitizeChests(plain(next)), 0, xp), 20000 - price, 'le prix payé est gardé');
  assert.strictEqual(buyOffer(next, 0, xp, o.id, 0, false), null, 'déjà acheté');
  assert.strictEqual(buyOffer(s, 0, 0, o.id, 0, false), null, 'pas assez de pièces');
  assert.strictEqual(buyOffer(s, 0, xp, s.offers.pro[0].id, 0, false), null, 'offre Premium sans Premium');
  assert.ok(buyOffer(s, 0, xp, s.offers.pro[0].id, 0, true));
  assert.strictEqual(buyOffer(s, 0, xp, 'gi_inconnu', 0, true), null);
});

test('nouvelles offres contre des pièces, section par section', () => {
  const { sanitizeChests, ensureOffers, rerollOffers, coinsOf, OFFER_REROLL } = O();
  const s = ensureOffers(sanitizeChests(null), day);
  const xp = 50 * 1000;
  const r = rerollOffers(s, 'reg', 0, xp, 0, day);
  assert.notDeepStrictEqual(plain(r.offers.reg), plain(s.offers.reg));
  assert.deepStrictEqual(plain(r.offers.pro), plain(s.offers.pro));
  assert.strictEqual(coinsOf(r, 0, xp), 1000 - OFFER_REROLL);
  assert.strictEqual(coinsOf(sanitizeChests(plain(r)), 0, xp), 1000 - OFFER_REROLL);
  assert.strictEqual(rerollOffers(s, 'reg', 0, 0, 0, day), null, 'pas assez de pièces');
});
