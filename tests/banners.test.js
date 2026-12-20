const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const B = () => loadScripts(['settings.js', 'generator.js', 'chests.js', 'banners.js'], ['SHOP_ITEMS', 'BANNER_ART', 'bannerSvg', 'sanitizeChests', 'buyItem', 'rarityOf']);

test('bannières : chaque bannière du catalogue est dessinée, avec une rareté', () => {
  const { SHOP_ITEMS, BANNER_ART, rarityOf } = B();
  const banners = SHOP_ITEMS.filter((i) => i.kind === 'banner');
  assert.ok(banners.length >= 9);
  assert.deepStrictEqual([...banners.map((b) => b.id)].sort(), [...Object.keys(BANNER_ART)].sort());
  assert.ok(banners.some((b) => rarityOf(b.id) === 'legendaire'));
  assert.ok(new Set(banners.map((b) => rarityOf(b.id))).size >= 3);
});

test('bannière : SVG avec des dégradés à identifiant unique, rien si inconnue', () => {
  const { bannerSvg } = B();
  const a = bannerSvg('ban_aube');
  const b = bannerSvg('ban_aube');
  assert.match(a, /^<svg class="banner-svg" viewBox="0 0 320 120"/);
  assert.notStrictEqual(a.match(/id="(\w+)"/)[1], b.match(/id="(\w+)"/)[1]);
  assert.strictEqual(bannerSvg('ban_inconnue'), '');
});

test('bannière achetée : portée tout de suite, gardée seulement si possédée', () => {
  const { sanitizeChests, buyItem } = B();
  const s = buyItem(sanitizeChests(null), 0, 50 * 5000, 'ban_aube');
  assert.strictEqual(s.banner, 'ban_aube');
  assert.strictEqual(sanitizeChests(JSON.parse(JSON.stringify(s))).banner, 'ban_aube');
  assert.strictEqual(sanitizeChests({ banner: 'ban_aube' }).banner, null);
});
