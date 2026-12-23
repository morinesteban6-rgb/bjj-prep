const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'chests.js', 'figure.js', 'mascot.js'];
const L = () => loadScripts(FILES, ['CHEST_ODDS', 'UNLOCKS', 'COSMETICS', 'RARITIES', 'sanitizeChests', 'rollChest', 'openChestState', 'dailyChestReady', 'coinsOf', 'ownedItems', 'shopItem']);
const seq = (...xs) => () => xs.shift();
const lcg = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test('anciens coffres : les objets déjà sortis sont gardés, les coffres ne sont plus plafonnés', () => {
  const { sanitizeChests, UNLOCKS } = L();
  const s = sanitizeChests({ opened: 3 });
  assert.strictEqual(s.items.join(), UNLOCKS.slice(0, 3).map((u) => u.id).join());
  const big = sanitizeChests({ opened: 30 });
  assert.strictEqual(big.opened, 30);
  assert.strictEqual(big.items.length, UNLOCKS.length);
  const now = sanitizeChests({ opened: 2, items: ['couronne', 'faux', 'couronne'], coins: 15, daily: '2026-12-19' });
  assert.deepStrictEqual([now.items.join(), now.coins, now.daily], ['couronne', 15, '2026-12-19']);
  assert.strictEqual(sanitizeChests({ coins: -4, daily: 'hier' }).coins, 0);
  assert.strictEqual(sanitizeChests({ daily: 'hier' }).daily, null);
});

test('tirage : le légendaire est ultra rare, l\'épique un peu moins', () => {
  const { CHEST_ODDS, rollChest, sanitizeChests, shopItem } = L();
  assert.deepStrictEqual({ ...CHEST_ODDS }, { commun: 60, rare: 28, epique: 10, legendaire: 2 });
  const s = sanitizeChests(null);
  assert.strictEqual(rollChest(s, seq(0, 0)).rarity, 'commun');
  assert.strictEqual(rollChest(s, seq(0.7, 0)).rarity, 'rare');
  assert.strictEqual(rollChest(s, seq(0.9, 0)).rarity, 'epique');
  const leg = rollChest(s, seq(0.99, 0));
  assert.strictEqual(leg.rarity, 'legendaire');
  assert.strictEqual(shopItem(leg.item).rarity, 'legendaire');
  const rng = lcg(7);
  const n = { commun: 0, rare: 0, epique: 0, legendaire: 0 };
  for (let i = 0; i < 20000; i++) n[rollChest(s, rng).rarity]++;
  assert.ok(n.legendaire / 20000 < 0.035 && n.legendaire > 0, 'légendaire ' + n.legendaire);
  assert.ok(n.epique > n.legendaire * 3 && n.rare > n.epique * 2 && n.commun > n.rare, JSON.stringify(n));
});

test('tirage : jamais un objet déjà possédé ; rareté complète = pièces', () => {
  const { rollChest, sanitizeChests, COSMETICS } = L();
  const legs = COSMETICS.filter((i) => i.rarity === 'legendaire').map((i) => i.id);
  const s = sanitizeChests({ items: legs.slice(0, -1) });
  assert.strictEqual(rollChest(s, seq(0.99, 0)).item, legs.at(-1));
  const full = sanitizeChests({ items: legs });
  const r = rollChest(full, seq(0.99, 0));
  assert.strictEqual(r.item, null);
  assert.strictEqual(r.coins, 80, '10 % du prix');
});

test('ouvrir : coffre du jour une fois par jour, objet porté tout de suite, doublon en pièces', () => {
  const { openChestState, dailyChestReady, sanitizeChests, coinsOf, COSMETICS } = L();
  const day = new Date('2026-12-19T10:00:00');
  const s0 = sanitizeChests(null);
  assert.strictEqual(dailyChestReady(s0, day), true);
  const { state: s1, result } = openChestState(s0, { daily: true, today: day, rng: seq(0, 0) });
  assert.strictEqual(s1.daily, '2026-12-19');
  assert.strictEqual(s1.opened, 0, 'le coffre du jour ne compte pas parmi les coffres gagnés');
  assert.ok(s1.items.includes(result.item));
  const item = COSMETICS.find((i) => i.id === result.item);
  if (['gi', 'band', 'bg', 'acc', 'victory'].includes(item.kind)) assert.strictEqual(s1[item.kind], item.id);
  assert.strictEqual(dailyChestReady(s1, day), false);
  assert.strictEqual(dailyChestReady(s1, new Date('2026-12-20T08:00:00')), true);
  const { state: s2 } = openChestState(s1, { today: day, rng: seq(0, 0) });
  assert.strictEqual(s2.opened, 1);
  const legs = COSMETICS.filter((i) => i.rarity === 'legendaire').map((i) => i.id);
  const { state: s3, result: r3 } = openChestState(sanitizeChests({ items: legs }), { today: day, rng: seq(0, 0.99, 0) });
  assert.deepStrictEqual([r3.item, r3.coins, s3.coins], [null, 80, 80]);
  assert.strictEqual(coinsOf(s3, 0, 1000), 100, '1 pièce pour 50 XP, plus les doublons');
});

test('coffre : 5 objets garantis au début, puis surtout des pièces', () => {
  const { openChestState, sanitizeChests, COSMETICS } = L();
  const day = new Date('2026-12-19T10:00:00');
  const ids = COSMETICS.slice(0, 5).map((i) => i.id);
  const early = openChestState(sanitizeChests({ items: ids.slice(0, 4) }), { today: day, rng: () => 0.5 });
  assert.ok(early.result.item, 'le 5e objet est garanti');
  const s = sanitizeChests({ items: ids, sinceEpic: 3, sinceLegend: 7 });
  const won = openChestState(s, { today: day, rng: seq(0.15) });
  assert.deepStrictEqual([won.result.rarity, won.result.item, won.result.coins, won.state.coins, won.state.opened], ['pieces', null, 4, 4, 1]);
  assert.deepStrictEqual([won.state.sinceEpic, won.state.sinceLegend], [3, 7], 'des pièces ne font pas avancer la garantie');
  const daily = openChestState(s, { daily: true, today: day, rng: seq(0.05) });
  assert.deepStrictEqual([daily.result.coins, daily.state.opened, daily.state.daily], [2, 0, '2026-12-19']);
  assert.ok(openChestState(s, { today: day, rng: seq(0.149, 0, 0) }).result.item);
  assert.ok(openChestState(s, { daily: true, today: day, rng: seq(0.049, 0, 0) }).result.item);
});
