const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const F = () => loadScripts(['settings.js', 'generator.js', 'chests.js', 'frames.js'], ['SHOP_ITEMS', 'FRAME_ART', 'frameSvg', 'sanitizeChests', 'buyItem', 'rarityOf', 'WEARABLE']);

test('cadres : chaque cadre du catalogue est dessiné, du commun au légendaire', () => {
  const { SHOP_ITEMS, FRAME_ART, rarityOf } = F();
  const frames = SHOP_ITEMS.filter((i) => i.kind === 'frame');
  assert.ok(frames.length >= 8);
  assert.deepStrictEqual([...frames.map((f) => f.id)].sort(), [...Object.keys(FRAME_ART)].sort());
  assert.deepStrictEqual([...new Set(frames.map((f) => rarityOf(f.id)))].sort(), ['commun', 'epique', 'legendaire', 'rare']);
});

test('cadre de ceinture : couleur de la ceinture et une encoche par barrette', () => {
  const { frameSvg } = F();
  const svg = frameSvg('cadre_ceinture', { color: '#1d3bff', stripes: 3 });
  assert.match(svg, /stroke="#1d3bff"/);
  assert.strictEqual((svg.match(/stroke="#f4f4fa" stroke-width="4"/g) || []).length, 3);
  assert.strictEqual((frameSvg('cadre_ceinture', { color: '#f4f4fa', stripes: 0 }).match(/stroke-width="4"/g) || []).length, 0);
  assert.strictEqual(frameSvg('cadre_inconnu'), '');
});

test('cadre acheté : porté tout de suite', () => {
  const { sanitizeChests, buyItem, WEARABLE } = F();
  assert.ok(WEARABLE.includes('frame'));
  const s = buyItem(sanitizeChests(null), 0, 50 * 5000, 'cadre_feu');
  assert.strictEqual(s.frame, 'cadre_feu');
  assert.strictEqual(sanitizeChests(JSON.parse(JSON.stringify(s))).frame, 'cadre_feu');
  assert.strictEqual(sanitizeChests({ frame: 'cadre_feu' }).frame, null);
});
