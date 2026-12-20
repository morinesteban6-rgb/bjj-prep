const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const plain = (x) => JSON.parse(JSON.stringify(x));
const FILES = ['settings.js', 'exercises.js', 'generator.js', 'history.js', 'summary.js', 'mat.js', 'ranks.js', 'strength.js', 'rewards.js',
  'templates.js', 'chests.js', 'premium.js'];
const P = () => loadScripts(FILES, ['claimMonthlyCoins', 'PREMIUM_MONTHLY_COINS', 'sanitizePremium', 'sanitizeChests', 'PREMIUM_ITEMS', 'COSMETICS',
  'ownedItems', 'shopItem', 'buyItem', 'rollChest', 'advancedStats', 'templateLimit', 'saveTemplate', 'localStorage', 'PREMIUM_PERKS', 'paywallRows']);

test('pièces du mois : une bourse par mois pour les membres Premium', () => {
  const { claimMonthlyCoins, PREMIUM_MONTHLY_COINS, sanitizePremium, sanitizeChests } = P();
  const now = new Date(2026, 11, 20);
  const member = sanitizePremium({ test: true });
  const r = claimMonthlyCoins(member, sanitizeChests(null), now);
  assert.strictEqual(r.coins, PREMIUM_MONTHLY_COINS);
  assert.strictEqual(r.chests.coins, PREMIUM_MONTHLY_COINS);
  assert.strictEqual(sanitizePremium(r.premium).coinsMonth, '2026-12');
  assert.strictEqual(claimMonthlyCoins(r.premium, r.chests, now), null, 'déjà prise ce mois-ci');
  assert.strictEqual(claimMonthlyCoins(r.premium, r.chests, new Date(2027, 0, 2)).chests.coins, 2 * PREMIUM_MONTHLY_COINS);
  assert.strictEqual(claimMonthlyCoins(sanitizePremium(null), sanitizeChests(null), now), null, 'pas Premium');
});

test('tenues exclusives : portées par les membres, jamais dans les coffres ni à vendre', () => {
  const { PREMIUM_ITEMS, COSMETICS, ownedItems, shopItem, buyItem, rollChest, sanitizeChests } = P();
  assert.ok(PREMIUM_ITEMS.length >= 4);
  const id = PREMIUM_ITEMS[0].id;
  assert.ok(shopItem(id).premium);
  assert.ok(!COSMETICS.some((i) => i.premium));
  const s = sanitizeChests(null);
  assert.ok(!ownedItems(s, false).includes(id));
  assert.ok(ownedItems(s, true).includes(id));
  assert.strictEqual(buyItem(s, 0, 1e7, id), null);
  for (let k = 0; k < 200; k++) assert.ok(!shopItem(rollChest(s).item || 'gi_bleu').premium);
  // sans Premium, la tenue exclusive portée est retirée
  assert.strictEqual(sanitizeChests({ gi: id }).gi, null);
});

test('stats avancées : 12 semaines, répartition des séries, jour préféré, totaux', () => {
  const { advancedStats } = P();
  const now = new Date(2026, 11, 17); // jeudi
  const ses = (date, cat, n, weight = 0) => ({ date, startedAt: 0, unit: 'kg', exercises: [{ id: 'x', cat, log: Array.from({ length: n }, () => ({ reps: 5, weight })) }] });
  const history = [ses('2026-12-14', 'jambes', 3, 100), ses('2026-12-16', 'mobilite', 2), ses('2026-12-07', 'jambes', 1, 50), ses('2025-01-01', 'grip', 4)];
  const mats = [{ date: '2026-12-14', minutes: 90, rounds: 6 }, { date: '2026-11-30', minutes: 60 }];
  const st = plain(advancedStats(history, mats, now));
  assert.strictEqual(st.weeks.length, 12);
  assert.deepStrictEqual(st.weeks[11], { week: '2026-12-14', sessions: 3, volume: 1500 });
  assert.deepStrictEqual(st.weeks[10], { week: '2026-12-07', sessions: 1, volume: 250 });
  assert.deepStrictEqual(st.cats.map((c) => [c.label, c.sets]), [['Jambes', 4], ['Mobilité', 2]]);
  assert.strictEqual(st.bestDay, 'lundi');
  assert.deepStrictEqual(st.totals, { sessions: 4, mats: 2, sets: 10, matMinutes: 150, rounds: 6 });
});

test('séances perso : 3 en gratuit, illimitées (30) avec Premium', () => {
  const { templateLimit, saveTemplate } = P();
  assert.strictEqual(templateLimit(false), 3);
  assert.strictEqual(templateLimit(true), 30);
  for (let k = 0; k < 3; k++) saveTemplate({ name: `S${k}`, items: [{ id: 'tractions', sets: 3, amount: 6 }] }, 1000 + k);
  assert.throws(() => saveTemplate({ name: 'S4', items: [{ id: 'tractions', sets: 3, amount: 6 }] }), /Premium/);
});

test('page d\'abonnement : les 8 avantages sont disponibles', () => {
  const { PREMIUM_PERKS } = P();
  assert.strictEqual(PREMIUM_PERKS.length, 8);
  assert.ok(PREMIUM_PERKS.every((p) => !p.soon));
});

test('page Premium : un tableau Gratuit / Premium, l\'essentiel gratuit en premier', () => {
  const { paywallRows, PREMIUM_PERKS } = P();
  const rows = plain(paywallRows());
  assert.deepStrictEqual(rows[0], { id: 'base', title: 'Séances, ceinture, coffres et amis', free: true, premium: true });
  assert.strictEqual(rows.length, PREMIUM_PERKS.length + 1);
  for (const r of rows.slice(1)) assert.ok(r.premium, r.id);
  const prog = rows.find((r) => r.id === 'programs');
  assert.deepStrictEqual([prog.free, prog.premium], ['3', '30']);
  assert.strictEqual(rows.find((r) => r.id === 'scan').free, false);
});
