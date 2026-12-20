const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'history.js', 'summary.js', 'mat.js', 'ranks.js', 'strength.js', 'rewards.js', 'chests.js'];
const C = () => loadScripts(FILES, ['dailyChallenge', 'dailyStatus', 'dailyDoneCount', 'chestsEarned', 'UNLOCKS',
  'sanitizeChests', 'chestOutfit']);

const plan = { bjjDays: ['mar'], prepDays: ['lun', 'jeu'] };
const prep = (date, sets = 4, cat = 'force') => ({ id: date, date, startedAt: new Date(date + 'T10:00').getTime(), unit: 'kg',
  exercises: [{ id: 'squat', cat, mode: 'reps', loaded: false, sets, log: Array.from({ length: sets }, () => ({ reps: 8 })) }] });
const mat = (date) => ({ id: 'm' + date, date, startedAt: new Date(date + 'T19:00').getTime(), minutes: 60, type: 'cours' });

test('défi du jour : aucun un jour de repos prévu, un défi de JJB les jours de JJB', () => {
  const { dailyChallenge } = C();
  assert.strictEqual(dailyChallenge(plan, new Date(2026, 11, 18)), null, 'vendredi : repos prévu');
  const tue = dailyChallenge(plan, new Date(2026, 11, 15));
  assert.ok(tue && tue.bjj, 'mardi : défi de tatami');
  const thu = dailyChallenge(plan, new Date(2026, 11, 17));
  assert.ok(thu && !thu.bjj, 'jeudi : défi de prépa');
  // stable : même jour, même défi
  assert.strictEqual(dailyChallenge(plan, new Date(2026, 11, 17)).id, thu.id);
});

test('défi du jour réussi selon l\'activité de ce jour-là seulement', () => {
  const { dailyStatus } = C();
  const day = new Date(2026, 11, 15); // mardi, JJB
  assert.strictEqual(dailyStatus(plan, [], [], day).done, false);
  assert.strictEqual(dailyStatus(plan, [], [mat('2026-12-14')], day).done, false, 'la veille ne compte pas');
  assert.strictEqual(dailyStatus(plan, [], [mat('2026-12-15')], day).done, true);
  assert.strictEqual(dailyStatus(plan, [], [], new Date(2026, 11, 18)), null);
});

test('coffres gagnés : défis de la semaine réussis + défis du jour réussis', () => {
  const { chestsEarned, dailyDoneCount } = C();
  const today = new Date(2026, 11, 17);
  assert.strictEqual(chestsEarned(plan, [], [], today), 0);
  const mats = [mat('2026-12-15')];
  assert.strictEqual(dailyDoneCount(plan, [], mats, today), 1);
  assert.ok(chestsEarned(plan, [], mats, today) >= 1);
  // un jour à venir ne compte pas
  assert.strictEqual(dailyDoneCount(plan, [], [mat('2026-12-22')], today), 0);
});

test('objets à débloquer dans un ordre fixe, tenue sûre même abîmée', () => {
  const { UNLOCKS, sanitizeChests, chestOutfit } = C();
  assert.ok(UNLOCKS.length >= 6);
  assert.strictEqual(new Set(UNLOCKS.map((u) => u.id)).size, UNLOCKS.length);
  const empty = { opened: 0, gi: null, band: null, bg: null, banner: null, frame: null, theme: null, spent: 0, titles: [], title: null, duels: [], shop: [], acc: null, victory: null, items: [], coins: 0, daily: null, sinceEpic: 0, sinceLegend: 0, offers: null, deals: {}, rerollSpent: 0, boosts: { x2: 0, x3: 0 }, boostOn: null, boostSpent: 0 };
  assert.deepStrictEqual(JSON.parse(JSON.stringify(sanitizeChests(null))), empty);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(sanitizeChests({ opened: -3, gi: 'nimporte', band: 5 }))), empty);
  const gi = UNLOCKS.find((u) => u.kind === 'gi');
  const idx = UNLOCKS.indexOf(gi);
  // pas encore débloqué : refusé
  assert.strictEqual(sanitizeChests({ opened: idx, gi: gi.id }).gi, null);
  const s = sanitizeChests({ opened: idx + 1, gi: gi.id });
  assert.strictEqual(s.gi, gi.id);
  const o = chestOutfit(s);
  assert.strictEqual(o.gi.front, gi.front);
  assert.strictEqual(o.band, null);
  assert.strictEqual(chestOutfit(sanitizeChests(null)).gi.front, '#ffffff');
});

test('le personnage porte la tenue choisie', () => {
  const { figureMarkup, FIGURE_POSES } = loadScripts(['exercises.js', 'figure.js'], ['figureMarkup', 'FIGURE_POSES']);
  const p = FIGURE_POSES.pompes[0];
  assert.ok(figureMarkup(p, 'blanche').includes('#6a48f5'), 'tenue d\'entraînement par défaut');
  const svg = figureMarkup(p, 'blanche', { gi: { front: '#1d3bff', back: '#1229b8' }, band: '#e4002b' });
  assert.ok(svg.includes('#1229b8'));
  assert.ok(svg.includes('class="band"'));
  assert.ok(!svg.includes('#6a48f5'));
});

test('fonds de case à débloquer après les tenues, sans changer l\'ordre existant', () => {
  const { UNLOCKS, sanitizeChests, chestOutfit } = C();
  assert.strictEqual(UNLOCKS.slice(0, 8).map((u) => u.id).join(), ['bandeau_rouge', 'gi_bleu', 'bandeau_jaune', 'gi_noir',
    'bandeau_bleu', 'gi_rouge', 'bandeau_noir', 'gi_jaune'].join());
  const bgs = UNLOCKS.filter((u) => u.kind === 'bg');
  assert.ok(bgs.length >= 4);
  const bg = bgs[0];
  const idx = UNLOCKS.indexOf(bg);
  assert.strictEqual(sanitizeChests({ opened: idx, bg: bg.id }).bg, null);
  const s = sanitizeChests({ opened: idx + 1, bg: bg.id });
  assert.strictEqual(s.bg, bg.id);
  assert.strictEqual(chestOutfit(s).bg, bg.id);
  assert.strictEqual(chestOutfit(sanitizeChests(null)).bg, null);
});

test('tournoi du mois : jours actifs distincts, objectif calé sur l\'objectif de la semaine', () => {
  const { monthlyQuest, monthsWon, chestsEarned } = loadScripts(FILES, ['monthlyQuest', 'monthsWon', 'chestsEarned']);
  const s = { ...plan, weeklyGoal: 2 };
  const today = new Date(2026, 11, 17);
  const q0 = monthlyQuest(s, [], [], today);
  assert.strictEqual(q0.target, 8);
  assert.strictEqual(q0.count, 0);
  assert.strictEqual(q0.daysLeft, 15, 'du 17 au 31 inclus');
  // deux activités le même jour comptent pour un jour
  const q1 = monthlyQuest(s, [prep('2026-12-02')], [mat('2026-12-02'), mat('2026-11-30')], today);
  assert.strictEqual(q1.count, 1);
  assert.strictEqual(q1.done, false);
  const nov = ['01', '03', '05', '08', '10', '12', '15', '17'].map((d) => mat('2026-11-' + d));
  assert.strictEqual(monthsWon(s, [], nov, today).join(), '2026-11');
  assert.strictEqual(monthsWon(s, [], nov.slice(1), today).length, 0);
  // un tournoi gagné rapporte un coffre de plus
  assert.ok(chestsEarned(s, [], nov, today) > chestsEarned(s, [], nov.slice(1), today));
});

test('camp de compétition : missions sur les 42 jours avant la compétition, un coffre par mission', () => {
  const { campStatus, chestsEarned } = loadScripts(FILES, ['campStatus', 'chestsEarned']);
  const s = { ...plan, weeklyGoal: 2, compDate: '2027-01-30' };
  const today = new Date(2026, 11, 28);
  assert.strictEqual(campStatus({ ...plan }, [], [], [], today), null, 'pas de compétition');
  assert.strictEqual(campStatus({ ...plan, compDate: '2027-06-01' }, [], [], [], today).active, false, 'trop loin');
  const c = campStatus(s, [], [], [], today);
  assert.strictEqual(c.active, true);
  assert.strictEqual(c.start, '2026-12-19');
  assert.strictEqual(c.missions.length, 3, 'pas de pesée sans poids visé');
  assert.strictEqual(campStatus({ ...s, targetWeight: 76 }, [], [], [], today).missions.length, 4);
  // le tatami avant le camp ne compte pas
  const mats = [{ ...mat('2026-12-10'), minutes: 600 }, { ...mat('2026-12-20'), minutes: 600, rounds: 30 }];
  const c2 = campStatus(s, [], mats, [], today);
  const tatami = c2.missions.find((m) => m.id === 'camp_tatami');
  assert.strictEqual(tatami.done, true);
  assert.strictEqual(c2.missions.find((m) => m.id === 'camp_rounds').done, true);
  assert.strictEqual(c2.done, 2);
  assert.ok(chestsEarned(s, [], mats, today) >= chestsEarned(s, [], [], today) + 2);
  // après la compétition, le camp est fini mais ses coffres restent
  const after = campStatus(s, [], mats, [], new Date(2027, 1, 5));
  assert.strictEqual(after.active, false);
  assert.strictEqual(after.done, 2);
});

test('tenues no-gi : rashguard et short, sans ceinture', () => {
  const { UNLOCKS, sanitizeChests, chestOutfit } = C();
  const nogi = UNLOCKS.filter((u) => u.kind === 'gi' && u.nogi);
  assert.ok(nogi.length >= 3);
  assert.ok(UNLOCKS.indexOf(nogi[0]) >= 12, 'après les objets déjà sortis');
  const s = sanitizeChests({ opened: UNLOCKS.length, gi: nogi[0].id });
  const o = chestOutfit(s);
  assert.strictEqual(o.gi.nogi, true);
  assert.strictEqual(o.gi.shorts, nogi[0].shorts);
  const { figureMarkup, FIGURE_POSES } = loadScripts(['exercises.js', 'figure.js'], ['figureMarkup', 'FIGURE_POSES']);
  const p = FIGURE_POSES.squat_pdc[0];
  const withGi = figureMarkup(p, 'violette');
  assert.ok(withGi.includes('#6b2fbf'), 'ceinture violette avec le kimono');
  const svg = figureMarkup(p, 'violette', { gi: { front: '#e4002b', back: '#a3001f', nogi: true, shorts: '#111111' } });
  assert.ok(!svg.includes('#6b2fbf'), 'pas de ceinture en no-gi');
  assert.ok(svg.includes('#111111'), 'short');
});

test('boutique : pièces de l\'XP et des doublons, titres achetés et portés', () => {
  const { UNLOCKS, TITLES, sanitizeChests, coinsOf, buyTitle } = loadScripts(FILES, ['UNLOCKS', 'TITLES', 'sanitizeChests', 'coinsOf', 'buyTitle']);
  const n = UNLOCKS.length;
  assert.ok(TITLES.length >= 6);
  const full = sanitizeChests({ opened: n });
  assert.strictEqual(coinsOf(full, n + 5), 0, 'les coffres en trop restent des coffres à ouvrir');
  assert.strictEqual(coinsOf(sanitizeChests({ coins: 5 }), 0), 5, 'les doublons donnent des pièces');
  const t = TITLES[0];
  assert.strictEqual(buyTitle(full, n + t.price, t.id), null, 'pas assez de pièces');
  const rich = sanitizeChests({ opened: n, coins: t.price });
  assert.strictEqual(buyTitle(sanitizeChests({ coins: t.price - 1 }), 0, t.id), null, 'toujours pas assez');
  const after = buyTitle(rich, n, t.id);
  assert.strictEqual(after.spent, t.price);
  assert.strictEqual(after.title, t.id, 'porté tout de suite');
  assert.strictEqual(coinsOf(after, n + t.price), 0);
  assert.strictEqual(buyTitle(after, n + 99, t.id), null, 'déjà acheté');
  // relu depuis le stockage : seuls les titres achetés restent
  const again = sanitizeChests({ ...after, titles: [...after.titles, 'inconnu'], title: 'inconnu' });
  assert.strictEqual(again.titles.join(), t.id);
  assert.strictEqual(again.title, null);
});

test('exploits en direct : record battu et défi du jour réussi pendant la séance, annoncés une fois', () => {
  const { liveExploits, dailyChallenge, sanitizeSettings } = loadScripts(FILES, ['liveExploits', 'dailyChallenge', 'sanitizeSettings']);
  const settings = sanitizeSettings({ configured: true });
  let date = null;
  for (let d = 1; d <= 28 && !date; d++) {
    const dt = new Date(2026, 11, d, 12);
    const c = dailyChallenge(settings, dt);
    if (c && c.id === 'jour_series') date = dt;
  }
  assert.ok(date, 'un jour avec le défi « 12 séries »');
  const key = `2026-12-${String(date.getDate()).padStart(2, '0')}`;
  const past = [{ id: 'a', date: '2026-11-02', startedAt: 1, unit: 'kg', exercises: [{ id: 'tractions', name: 'Tractions', cat: 'tirage', mode: 'reps', log: [{ reps: 8 }] }] }];
  const entry = (reps, sets) => ({ id: 'live', date: key, startedAt: date.getTime(), unit: 'kg', exercises: [
    { id: 'tractions', name: 'Tractions', cat: 'tirage', mode: 'reps', log: [{ reps }] },
    { id: 'pompes', name: 'Pompes', cat: 'poussee', mode: 'reps', log: Array.from({ length: sets - 1 }, () => ({ reps: 10 })) },
  ] });
  const r1 = liveExploits(settings, past, [], date, entry(7, 5));
  assert.strictEqual(r1.daily, false);
  assert.strictEqual(r1.records.join(), '');
  const r2 = liveExploits(settings, past, [], date, entry(9, 12));
  assert.strictEqual(r2.daily, true);
  assert.strictEqual(r2.records.join(), 'tractions');
  const r3 = liveExploits(settings, past, [], date, entry(10, 13), { daily: true, records: ['tractions'] });
  assert.strictEqual(r3.daily, false, 'déjà annoncé');
  assert.strictEqual(r3.records.join(), '');
});
