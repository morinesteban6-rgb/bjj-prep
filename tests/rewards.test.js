const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'history.js', 'mat.js', 'ranks.js', 'strength.js', 'rewards.js'];
const G = () => loadScripts(FILES, ['CHALLENGES', 'weeklyChallenges', 'challengeStatus', 'weekActivity',
  'gameState', 'diffAchievements', 'MEDALS', 'recordsIn']);

const settings = { unit: 'kg', bodyweight: 80, standard: 'h', weeklyGoal: 2 };
const prep = (date, exercises, type = 'complete') => ({ id: date, date, startedAt: new Date(date + 'T10:00').getTime(), type, unit: 'kg', exercises });
const ex = (id, log, extra = {}) => ({ id, cat: 'force', mode: 'reps', loaded: false, sets: log.length, log, ...extra });
const mat = (date, minutes, type = 'cours') => ({ id: 'm' + date + minutes, date, startedAt: new Date(date + 'T19:00').getTime(), minutes, type });

test('3 défis distincts, stables pour une semaine, variés d\'une semaine à l\'autre', () => {
  const { weeklyChallenges } = G();
  const a = weeklyChallenges('2026-12-14').map((c) => c.id);
  assert.strictEqual(new Set(a).size, 3);
  assert.deepStrictEqual(weeklyChallenges('2026-12-14').map((c) => c.id), a);
  const others = ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18'].map((w) => weeklyChallenges(w).map((c) => c.id).join());
  assert.ok(others.some((o) => o !== a.join()));
});

test('progression des défis sur une semaine', () => {
  const { CHALLENGES, weekActivity } = G();
  const history = ['2026-12-14', '2026-12-16', '2026-12-18'].map((d) => prep(d, [ex('pompes', [{ reps: 10 }])]));
  const mats = [mat('2026-12-15', 120), mat('2026-12-17', 80)];
  const w = weekActivity('2026-12-14', history, mats);
  const status = (id) => { const c = CHALLENGES.find((x) => x.id === id); return c.count(w) >= c.target; };
  assert.ok(status('prepa_3'));
  assert.ok(status('mat_3h'));
  assert.ok(status('mat_2'));
  assert.ok(!status('series_40'));
});

test('records repérés dans l\'historique', () => {
  const { recordsIn } = G();
  const history = [
    prep('2026-12-01', [ex('tractions', [{ reps: 5 }])]),
    prep('2026-12-08', [ex('tractions', [{ reps: 7 }])]),
    prep('2026-12-10', [ex('tractions', [{ reps: 6 }])]),
  ];
  const r = recordsIn(history);
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].date, '2026-12-08');
});

test('état du jeu vide', () => {
  const { gameState } = G();
  const s = gameState(settings, [], [], new Date(2026, 11, 16));
  assert.strictEqual(s.xp, 0);
  assert.strictEqual(s.belt.belt, 'blanche');
  assert.ok(s.medals.every((m) => !m.earned));
  assert.strictEqual(s.challenges.length, 3);
});

test('une séance complète et 1 h de tatami', () => {
  const { gameState } = G();
  const s = gameState(settings, [prep('2026-12-14', [ex('pompes', [{ reps: 10 }, { reps: 10 }])])], [mat('2026-12-15', 60)], new Date(2026, 11, 16));
  assert.ok(s.xp >= 160, String(s.xp));
  const earned = s.medals.filter((m) => m.earned).map((m) => m.id);
  assert.ok(earned.includes('premiere_seance'));
  assert.ok(earned.includes('premier_jjb'));
});

test('premier calcul : aucune animation', () => {
  const { gameState, diffAchievements } = G();
  const history = Array.from({ length: 12 }, (_, i) => prep(`2026-11-${String(i + 1).padStart(2, '0')}`, [ex('pompes', [{ reps: 20 }])]));
  const s = gameState(settings, history, [mat('2026-11-20', 60)], new Date(2026, 11, 16));
  assert.ok(s.medals.filter((m) => m.earned).length >= 2);
  const d = diffAchievements(null, s);
  assert.strictEqual(d.items.length, 0);
  assert.strictEqual(d.seen.step, s.belt.step);
});

test('nouvelle médaille et nouveaux paliers : une animation chacun', () => {
  const { gameState, diffAchievements } = G();
  const before = gameState(settings, [], [], new Date(2026, 11, 16));
  const { seen } = diffAchievements(null, before);
  const mats = Array.from({ length: 5 }, (_, i) => mat(`2026-12-0${i + 1}`, 600)); // 3000 points → bleue
  const after = gameState(settings, [], mats, new Date(2026, 11, 16));
  assert.ok(after.belt.step >= 5);
  const d = diffAchievements(seen, after);
  assert.strictEqual(d.items.filter((i) => i.kind === 'belt').length, 1);
  assert.ok(d.items.some((i) => i.kind === 'medal'));
  assert.strictEqual(diffAchievements(d.seen, after).items.length, 0);
});

test('jamais deux défis du même genre la même semaine', () => {
  const { weeklyChallenges } = G();
  for (let i = 0; i < 60; i++) {
    const d = new Date(2026, 0, 5 + 7 * i);
    const wk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const ids = weeklyChallenges(wk).map((c) => c.id);
    assert.ok(!(ids.includes('prepa_2') && ids.includes('prepa_3')), wk + ' : ' + ids);
    assert.ok(!(ids.includes('mat_2') && ids.includes('mat_3h')), wk + ' : ' + ids);
  }
});
