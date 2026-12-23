const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'chests.js', 'figure.js', 'mascot.js'];
const W = () => loadScripts(FILES, ['wheelStrip', 'rollChest', 'openChestState', 'sanitizeChests', 'PITY', 'pityLeft', 'COSMETICS']);
const seq = (...xs) => () => (xs.length ? xs.shift() : 0);
const lcg = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test('roulette : la case d\'arrêt est le résultat tiré, des légendaires passent sous les yeux', () => {
  const { wheelStrip } = W();
  for (const r of ['commun', 'rare', 'epique', 'legendaire']) {
    const w = wheelStrip(r, lcg(3));
    assert.strictEqual(w.tiles[w.stop], r);
    assert.ok(w.stop > 20 && w.stop < w.tiles.length - 2, 'assez de cases avant, une après');
    assert.ok(Math.abs(w.offset) <= 0.45, 'on reste dans la case');
    assert.ok(w.tiles.slice(0, w.stop).filter((t) => t === 'legendaire').length >= 2);
  }
});

test('roulette : parfois elle s\'arrête juste à côté d\'un légendaire (jamais quand c\'est un légendaire)', () => {
  const { wheelStrip } = W();
  let near = 0;
  const rng = lcg(11);
  for (let i = 0; i < 2000; i++) {
    const w = wheelStrip('commun', rng);
    if (w.nearMiss) {
      near++;
      const side = w.nearMiss;
      assert.strictEqual(w.tiles[w.stop + side], 'legendaire');
      assert.ok(Math.sign(w.offset) === side && Math.abs(w.offset) > 0.3, 'le pointeur frôle la case dorée');
    }
  }
  assert.ok(near > 300 && near < 900, 'environ une fois sur trois : ' + near);
  for (let i = 0; i < 200; i++) assert.strictEqual(wheelStrip('legendaire', rng).nearMiss, 0);
});

test('garantie : un épique au moins tous les 10 coffres, un légendaire tous les 50', () => {
  const { PITY, rollChest, openChestState, sanitizeChests, pityLeft } = W();
  assert.deepStrictEqual({ ...PITY }, { epique: 10, legendaire: 50 });
  const s0 = sanitizeChests(null);
  assert.deepStrictEqual({ ...pityLeft(s0) }, { epique: 10, legendaire: 50 });
  assert.strictEqual(rollChest(sanitizeChests({ sinceEpic: 9 }), seq(0, 0)).rarity, 'epique');
  assert.strictEqual(rollChest(sanitizeChests({ sinceEpic: 9 }), seq(0.995, 0)).rarity, 'legendaire', 'un légendaire compte aussi');
  assert.strictEqual(rollChest(sanitizeChests({ sinceEpic: 3, sinceLegend: 49 }), seq(0, 0)).rarity, 'legendaire');
  const day = new Date('2026-12-19T10:00:00');
  const a = openChestState(s0, { today: day, rng: seq(0, 0) }).state;
  assert.deepStrictEqual([a.sinceEpic, a.sinceLegend], [1, 1]);
  const b = openChestState(sanitizeChests({ sinceEpic: 9, sinceLegend: 20 }), { today: day, rng: seq(0, 0) }).state;
  assert.deepStrictEqual([b.sinceEpic, b.sinceLegend], [0, 21]);
  const c = openChestState(sanitizeChests({ sinceEpic: 4, sinceLegend: 49 }), { today: day, rng: seq(0, 0) }).state;
  assert.deepStrictEqual([c.sinceEpic, c.sinceLegend], [0, 0]);
  assert.deepStrictEqual({ ...pityLeft(sanitizeChests({ sinceEpic: 7, sinceLegend: 12 })) }, { epique: 3, legendaire: 38 });
  assert.strictEqual(sanitizeChests({ sinceEpic: -2, sinceLegend: 'x' }).sinceEpic, 0);
});

test('roulette : un coffre de pièces s\'arrête sur les pièces, sans faux « presque »', () => {
  const { wheelStrip } = W();
  const rng = lcg(5);
  for (let i = 0; i < 300; i++) {
    const w = wheelStrip('pieces', rng);
    assert.strictEqual(w.tiles[w.stop], 'pieces');
    assert.strictEqual(w.nearMiss, 0);
  }
});
