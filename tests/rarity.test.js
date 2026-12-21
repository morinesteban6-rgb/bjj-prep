const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'chests.js', 'figure.js', 'mascot.js'];
const R = () => loadScripts(FILES, ['RARITIES', 'COSMETICS', 'UNLOCKS', 'SHOP_ITEMS', 'rarityOf', 'ownedItems', 'bestRarity', 'buyItem', 'sanitizeChests', 'chestOutfit', 'coinsOf', 'shopItem']);

test('raretés : chaque cosmétique en a une, du commun au légendaire, et son prix en découle', () => {
  const { RARITIES, COSMETICS } = R();
  assert.deepStrictEqual([...RARITIES.map((r) => r.id)], ['commun', 'rare', 'epique', 'legendaire']);
  assert.strictEqual(new Set(COSMETICS.map((i) => i.id)).size, COSMETICS.length, 'identifiants uniques');
  const price = Object.fromEntries(RARITIES.map((r) => [r.id, r.price]));
  for (const i of COSMETICS) {
    assert.ok(i.rarity in price, i.id);
    assert.strictEqual(i.price, price[i.rarity], i.id);
  }
  const n = (id) => COSMETICS.filter((i) => i.rarity === id).length;
  assert.ok(n('commun') > n('rare') && n('rare') > n('epique') && n('epique') > n('legendaire'), 'plus c\'est rare, moins il y en a');
  assert.ok(n('legendaire') >= 3 && n('legendaire') <= 10);
  assert.ok(price.commun < price.rare && price.rare < price.epique && price.epique < price.legendaire);
});

test('la boutique vend aussi les objets des coffres (bandeaux, fonds)', () => {
  const { buyItem, sanitizeChests, chestOutfit, shopItem } = R();
  const band = shopItem('bandeau_noir');
  const s = buyItem(sanitizeChests(null), 0, band.price * 50, 'bandeau_noir');
  assert.ok(s && s.shop.includes('bandeau_noir'));
  assert.strictEqual(s.band, 'bandeau_noir', 'porté tout de suite');
  assert.strictEqual(chestOutfit(sanitizeChests(s)).band, '#000000');
  const bg = buyItem(sanitizeChests(null), 0, 1000000, 'fond_eclairs');
  assert.strictEqual(sanitizeChests(bg).bg, 'fond_eclairs');
  // déjà sorti d'un coffre : pas d'achat en double
  assert.strictEqual(buyItem(sanitizeChests({ opened: 1 }), 0, 1000000, 'bandeau_rouge'), null);
});

test('ancien kimono violet de la boutique : devient le kimono ultraviolet', () => {
  const { sanitizeChests, rarityOf } = R();
  const s = sanitizeChests({ shop: ['gi_violet'], gi: 'gi_violet' });
  assert.deepStrictEqual([s.shop.join(), s.gi], ['gi_ultra', 'gi_ultra']);
  const c = sanitizeChests({ opened: 16, gi: 'gi_violet' });
  assert.strictEqual(c.gi, 'gi_violet', 'celui du coffre reste');
  assert.strictEqual(rarityOf('inconnu'), 'commun');
});

test('objets possédés et rareté la plus haute portée', () => {
  const { sanitizeChests, ownedItems, bestRarity, shopItem } = R();
  const s = sanitizeChests({ opened: 2, shop: ['couronne'], acc: 'couronne', gi: 'gi_bleu' });
  assert.deepStrictEqual([...ownedItems(s)].sort(), ['bandeau_rouge', 'couronne', 'gi_bleu'].sort());
  assert.strictEqual(shopItem('couronne').rarity, 'legendaire');
  assert.strictEqual(bestRarity(s), 'legendaire');
  assert.strictEqual(bestRarity(sanitizeChests(null)), 'commun');
  assert.strictEqual(bestRarity(sanitizeChests(null), { hair: 'cheveux_vert' }), shopItem('cheveux_vert').rarity, 'une couleur rare compte');
});

test('dépenses recalculées avec les prix des raretés', () => {
  const { sanitizeChests, shopItem, coinsOf } = R();
  const s = sanitizeChests({ shop: ['casquette', 'gi_or'] });
  assert.strictEqual(s.spent, shopItem('casquette').price + shopItem('gi_or').price);
  assert.strictEqual(coinsOf(s, 0, 0), 0, 'jamais négatif');
});
