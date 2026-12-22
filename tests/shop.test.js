const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'chests.js', 'figure.js', 'mascot.js'];
const S = () => loadScripts(FILES, ['SHOP_ITEMS', 'UNLOCKS', 'TITLES', 'coinsOf', 'buyTitle', 'buyItem', 'sanitizeChests', 'chestOutfit', 'sanitizeAvatar', 'mascotSvg', 'shopItem']);

test('pièces : 1 pour 50 XP, plus les doublons des coffres, moins les achats', () => {
  const { coinsOf, sanitizeChests, UNLOCKS } = S();
  const s = sanitizeChests(null);
  assert.strictEqual(coinsOf(s, 0, 0), 0);
  assert.strictEqual(coinsOf(s, 0, 1049), 20);
  assert.strictEqual(coinsOf(sanitizeChests({ coins: 3 }), UNLOCKS.length + 3, 1000), 23);
});

test('catalogue : kimonos, no-gi, accessoires, couleurs rares, victoires', () => {
  const { SHOP_ITEMS } = S();
  const kinds = new Set(SHOP_ITEMS.map((i) => i.kind));
  for (const k of ['gi', 'acc', 'hair', 'eyes', 'victory']) assert.ok(kinds.has(k), k);
  assert.ok(SHOP_ITEMS.some((i) => i.kind === 'gi' && i.nogi));
  assert.strictEqual(new Set(SHOP_ITEMS.map((i) => i.id)).size, SHOP_ITEMS.length);
  assert.ok(SHOP_ITEMS.every((i) => Number.isInteger(i.price) && i.price > 0));
});

test('acheter : pièces suffisantes, une seule fois, porté tout de suite', () => {
  const { buyItem, sanitizeChests, SHOP_ITEMS, coinsOf } = S();
  const gi = SHOP_ITEMS.find((i) => i.kind === 'gi');
  const s0 = sanitizeChests(null);
  assert.strictEqual(buyItem(s0, 0, (gi.price - 1) * 50, gi.id), null, 'pas assez');
  const s1 = buyItem(s0, 0, gi.price * 50, gi.id);
  assert.ok(s1.shop.includes(gi.id));
  assert.strictEqual(s1.gi, gi.id);
  assert.strictEqual(coinsOf(sanitizeChests(s1), 0, gi.price * 50), 0);
  assert.strictEqual(buyItem(s1, 0, 9999999, gi.id), null, 'déjà acheté');
  assert.strictEqual(buyItem(s1, 0, 9999999, 'nimporte'), null);
  const acc = SHOP_ITEMS.find((i) => i.kind === 'acc');
  const s2 = buyItem(s1, 0, 9999999, acc.id);
  assert.strictEqual(s2.acc, acc.id);
  const vic = SHOP_ITEMS.find((i) => i.kind === 'victory');
  assert.strictEqual(buyItem(s2, 0, 9999999, vic.id).victory, vic.id);
});

test('état sûr : on ne porte que ce qu\'on possède', () => {
  const { sanitizeChests, SHOP_ITEMS } = S();
  const gi = SHOP_ITEMS.find((i) => i.kind === 'gi');
  const acc = SHOP_ITEMS.find((i) => i.kind === 'acc');
  const bad = sanitizeChests({ shop: ['inconnu', 5], gi: gi.id, acc: acc.id, victory: 'vic_tour' });
  assert.strictEqual(bad.shop.length, 0);
  assert.strictEqual(bad.gi, null);
  assert.strictEqual(bad.acc, null);
  assert.strictEqual(bad.victory, null);
  const ok = sanitizeChests({ shop: [gi.id, acc.id, gi.id], gi: gi.id, acc: acc.id });
  assert.strictEqual(ok.shop.join(), `${gi.id},${acc.id}`);
  assert.strictEqual(ok.gi, gi.id);
  assert.strictEqual(ok.spent, gi.price + acc.price, 'dépenses recalculées');
});

test('tenue : kimono acheté, accessoire et victoire passés au dessin', () => {
  const { sanitizeChests, chestOutfit, SHOP_ITEMS, mascotSvg } = S();
  const gi = SHOP_ITEMS.find((i) => i.kind === 'gi' && !i.nogi);
  const acc = SHOP_ITEMS.find((i) => i.kind === 'acc');
  const vic = SHOP_ITEMS.find((i) => i.kind === 'victory');
  const o = chestOutfit(sanitizeChests({ shop: [gi.id, acc.id, vic.id], gi: gi.id, acc: acc.id, victory: vic.id }));
  assert.strictEqual(o.gi.front, gi.front);
  assert.strictEqual(o.acc, acc.id);
  assert.strictEqual(o.victory, vic.id);
  const svg = mascotSvg(null, 'blanche', o, 'victoire');
  assert.match(svg, new RegExp('acc(&quot;)?:&quot;' + acc.id + '|chain&quot;:true'));
  assert.ok(svg.includes(`data-victory="${vic.id}"`));
});

test('couleurs rares : seulement si achetées (sauf pour voir un ami)', () => {
  const { sanitizeAvatar, SHOP_ITEMS } = S();
  const hair = SHOP_ITEMS.find((i) => i.kind === 'hair');
  assert.strictEqual(sanitizeAvatar({ hair: hair.id }, []).hair, 'brun');
  assert.strictEqual(sanitizeAvatar({ hair: hair.id }, [hair.id]).hair, hair.id);
  assert.strictEqual(sanitizeAvatar({ hair: hair.id }).hair, hair.id, 'fiche d\'un ami : on affiche ce qu\'il porte');
});

test('titres : toujours achetables avec les pièces', () => {
  const { buyTitle, sanitizeChests, TITLES } = S();
  const t = TITLES[0];
  assert.strictEqual(buyTitle(sanitizeChests(null), 0, t.id, t.price * 50).title, t.id);
});
