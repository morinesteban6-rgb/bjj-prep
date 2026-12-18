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

/* ---------- Carnet : défis et médailles ---------- */

const weeksFrom = (start, n) => Array.from({ length: n }, (_, i) => {
  const d = new Date(start + 'T12:00'); d.setDate(d.getDate() + 7 * i);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
});

test('les défis d\'avant la bascule ne changent pas', () => {
  const { weeklyChallenges, __context } = G();
  const OLD = [['prepa_2', 'prepa'], ['prepa_3', 'prepa'], ['mat_2', 'mat'], ['mat_3h', 'mat'], ['series_40'], ['mobilite_4'], ['record_1']];
  const oldDraw = (wk) => {
    const rand = __context.seededRandom('defis#' + wk);
    let pool = OLD.map(([id, g]) => ({ id, g: g || id }));
    const out = [];
    while (out.length < 3) {
      const pick = pool[Math.floor(rand() * pool.length)];
      out.push(pick.id);
      pool = pool.filter((c) => c.g !== pick.g);
    }
    return out.join(',');
  };
  for (const wk of weeksFrom('2026-05-04', 33)) {
    assert.strictEqual(weeklyChallenges(wk).map((c) => c.id).join(','), oldDraw(wk), wk);
  }
});

test('les nouveaux défis apparaissent après la bascule', () => {
  const { weeklyChallenges } = G();
  const seen = new Set();
  for (const wk of weeksFrom('2026-12-21', 40)) {
    const list = weeklyChallenges(wk);
    list.forEach((c) => seen.add(c.id));
    assert.strictEqual(new Set(list.map((c) => c.group || c.id)).size, 3, wk);
  }
  assert.ok(seen.has('rounds_10') && seen.has('soumissions_3'), [...seen].join(','));
});

test('défis rounds et soumissions comptent', () => {
  const { CHALLENGES_V2, weekActivity } = loadScripts(FILES, ['CHALLENGES_V2', 'weekActivity']);
  const mats = [{ ...mat('2026-12-22', 60), rounds: 6, subsFor: 2, subsAgainst: 3 }, { ...mat('2026-12-23', 60), rounds: 5, subsFor: 1 }, mat('2026-12-24', 60)];
  const w = weekActivity('2026-12-21', [], mats, []);
  const byId = Object.fromEntries(CHALLENGES_V2.map((c) => [c.id, c]));
  assert.strictEqual(byId.rounds_10.count(w), 11);
  assert.strictEqual(byId.soumissions_3.count(w), 3);
  assert.strictEqual(byId.rounds_10.target, 10);
  assert.strictEqual(byId.soumissions_3.target, 3);
});

test('nouvelles médailles du carnet', () => {
  const { gameState, MEDALS } = G();
  assert.strictEqual(MEDALS.length, 20);
  const mats = Array.from({ length: 10 }, (_, i) => ({ ...mat(`2026-11-${String(i + 1).padStart(2, '0')}`, 60), rounds: 10, subsFor: i < 5 ? 5 : undefined }));
  const st = gameState(settings, [], mats, new Date(2026, 11, 15));
  const earned = new Set(st.medals.filter((m) => m.earned).map((m) => m.id));
  for (const id of ['cent_rounds', 'premiere_soumission', 'finisseur']) assert.ok(earned.has(id), id);
  assert.strictEqual(st.tatami.rounds, 100);
  const none = gameState(settings, [], [mat('2026-11-01', 60)], new Date(2026, 11, 15));
  assert.ok(!none.medals.find((m) => m.id === 'premiere_soumission').earned);
});

test('médailles des nouvelles fonctions : techniques, pesées, échauffements, compétitions', () => {
  const { gameState } = G();
  const earned = (st) => st.medals.filter((m) => m.earned).map((m) => m.id);
  const today = new Date(2026, 11, 20);
  const none = gameState({ weeklyGoal: 2 }, [], [], today, []);
  for (const id of ['technicien', 'pesee_reguliere', 'toujours_chaud', 'habitue_compet']) assert.ok(!earned(none).includes(id), id);

  const notes = Array.from({ length: 20 }, (_, i) => 'tech' + i);
  const mats = [
    { ...mat('2026-11-01', 60), notes: notes.slice(0, 10).join(', ') },
    { ...mat('2026-11-02', 60), notes: notes.slice(10).join(', ') },
    ...Array.from({ length: 5 }, (_, i) => ({ ...mat(`2026-10-0${i + 1}`, 60), type: 'compet' })),
  ];
  const weights = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'].map((date) => ({ date, kg: 80 }));
  const warm = Array.from({ length: 10 }, (_, i) => ({
    id: 'w' + i, date: `2026-11-${String(i + 10)}`, startedAt: i, finishedAt: i + 1, type: 'legere', label: 'Échauffement JJB', exercises: [],
  }));
  const all = earned(gameState({ weeklyGoal: 2 }, warm, mats, today, weights));
  for (const id of ['technicien', 'pesee_reguliere', 'toujours_chaud', 'habitue_compet']) assert.ok(all.includes(id), id);

  // 4 pesées dans la même semaine ne suffisent pas
  const sameWeek = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'].map((date) => ({ date, kg: 80 }));
  assert.ok(!earned(gameState({ weeklyGoal: 2 }, [], [], today, sameWeek)).includes('pesee_reguliere'));
});

test('récompense de fin de séance : XP gagnés et progression de ceinture', () => {
  const { xpReward } = loadScripts(FILES, ['xpReward']);
  const r = xpReward(100, 220);
  assert.strictEqual(r.gained, 120);
  assert.ok(r.from.progress < r.to.progress || r.to.step > r.from.step);
  assert.strictEqual(r.levelUp, r.to.step > r.from.step);
  // barre : de la position d'avant à celle d'après (pleine si on passe une barrette)
  const up = xpReward(90, 100); // 95 XP = première barrette
  assert.strictEqual(up.levelUp, true);
  assert.strictEqual(up.barTo, 1);
  assert.strictEqual(xpReward(0, 0).gained, 0);
});

test('onomatopée de série : tourne dans une liste, sans emoji', () => {
  const { onomatopoeia, ONOMATOPOEIAS } = loadScripts(FILES, ['onomatopoeia', 'ONOMATOPOEIAS']);
  assert.ok(ONOMATOPOEIAS.includes('OSS !'));
  assert.strictEqual(onomatopoeia(0), ONOMATOPOEIAS[0]);
  assert.strictEqual(onomatopoeia(ONOMATOPOEIAS.length + 1), ONOMATOPOEIAS[1]);
});

test('jingles de célébration : notes qui montent, un par type', () => {
  const { jingleNotes } = loadScripts(FILES, ['jingleNotes']);
  for (const kind of ['xp', 'chest', 'belt', 'medal', 'level', 'inconnu']) {
    const n = jingleNotes(kind);
    assert.ok(n.length >= 3, kind);
    assert.strictEqual(n[0].at, 0);
    for (let i = 1; i < n.length; i++) assert.ok(n[i].at > n[i - 1].at && n[i].f >= n[i - 1].f, kind);
  }
  assert.notStrictEqual(jingleNotes('chest').map((x) => x.f).join(), jingleNotes('xp').map((x) => x.f).join());
});

test('sons des boutons : courts, et la série validée monte en combo', () => {
  const { sfxNotes } = loadScripts(FILES, ['sfxNotes']);
  for (const name of ['click', 'check', 'coin', 'tick', 'exploit']) {
    const n = sfxNotes(name);
    assert.ok(n.length >= 1, name);
    for (const x of n) assert.ok(x.f > 100 && x.f < 4000 && x.dur > 0 && x.at + x.dur <= 0.4, name);
  }
  assert.strictEqual(sfxNotes('inconnu').length, 0);
  const f = (k) => sfxNotes('check', k)[0].f;
  assert.ok(f(1) > f(0) && f(5) > f(4), 'chaque série monte d\'un cran');
  assert.strictEqual(f(12), f(40), 'le combo plafonne à une octave');
  assert.ok(Math.abs(f(12) / f(0) - 2) < 0.01);
  const coin = sfxNotes('coin');
  assert.ok(coin.length === 2 && coin[1].f > coin[0].f);
});

test('roulement de tambour qui accélère, flamme qui monte', () => {
  const { sfxNotes } = loadScripts(FILES, ['sfxNotes']);
  const d = sfxNotes('drum');
  assert.ok(d.length >= 8);
  const gaps = d.slice(1).map((n, i) => n.at - d[i].at);
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] <= gaps[i - 1] + 1e-9, 'accélère');
  assert.ok(gaps[gaps.length - 1] < gaps[0]);
  assert.ok(d[d.length - 1].at + d[d.length - 1].dur < 1);
  const f = sfxNotes('flame');
  assert.ok(f.length >= 4);
  for (let i = 1; i < f.length; i++) assert.ok(f[i].f > f[i - 1].f && f[i].at > f[i - 1].at);
});

test('boutons : un seul clic sec, très court ; les exploits ont leur fanfare', () => {
  const { sfxNotes } = loadScripts(FILES, ['sfxNotes']);
  const c = sfxNotes('click');
  assert.ok(c.length >= 1 && c.length <= 2);
  assert.ok(Math.max(...c.map((n) => n.at + n.dur)) <= 0.03, 'clic sec');
  for (const old of ['tap', 'nav', 'toggle']) assert.strictEqual(sfxNotes(old).length, 0, 'plus de mélodie sur les boutons : ' + old);
  const e = sfxNotes('exploit');
  assert.ok(e.length >= 4);
  for (let i = 1; i < e.length; i++) assert.ok(e[i].f > e[i - 1].f, 'fanfare qui monte');
});

test('XP doublée surprise : environ un jour sur six, toujours le même pour une date, à partir du 18/12/2026', () => {
  const { isBonusDay, BONUS_FROM } = loadScripts(FILES, ['isBonusDay', 'BONUS_FROM']);
  assert.strictEqual(BONUS_FROM, '2026-12-18');
  let n = 0;
  for (let d = new Date(2027, 0, 1); d.getFullYear() === 2027; d.setDate(d.getDate() + 1)) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (isBonusDay(key)) n++;
    assert.strictEqual(isBonusDay(key), isBonusDay(key));
  }
  assert.ok(n >= 365 * 0.1 && n <= 365 * 0.25, 'jours doublés en 2027 : ' + n);
  for (let d = 1; d <= 17; d++) assert.strictEqual(isBonusDay(`2026-12-${String(d).padStart(2, '0')}`), false, 'rien avant le lancement');
});

test('XP doublée : une séance un jour doublé rapporte deux fois plus, et la surprise n\'est annoncée qu\'une fois, jamais un jour de repos', () => {
  const { gameState, isBonusDay, bonusToShow, sanitizeSettings } = loadScripts(FILES, ['gameState', 'isBonusDay', 'bonusToShow', 'sanitizeSettings']);
  const days = [];
  for (let d = new Date(2027, 0, 1); days.length < 2 || !days.some((k) => isBonusDay(k)) || !days.some((k) => !isBonusDay(k)); d.setDate(d.getDate() + 1)) {
    days.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }
  const bonus = days.find((k) => isBonusDay(k));
  const plain = days.find((k) => !isBonusDay(k));
  const s = sanitizeSettings({ configured: true });
  const entry = (date) => ({ id: date, date, startedAt: Date.parse(date), unit: 'kg', exercises: [{ id: 'pompes', name: 'Pompes', cat: 'poussee', mode: 'reps', log: [{ reps: 10 }, { reps: 10 }] }] });
  const far = new Date(2027, 5, 1);
  const xpB = gameState(s, [entry(bonus)], [], far).xp;
  const xpP = gameState(s, [entry(plain)], [], far).xp;
  assert.ok(xpP > 0);
  assert.strictEqual(xpB, xpP * 2);
  const mat = (date) => ({ id: 'm' + date, date, startedAt: 1, minutes: 60, type: 'cours' });
  assert.strictEqual(gameState(s, [], [mat(bonus)], far).xp, 2 * gameState(s, [], [mat(plain)], far).xp);
  const at = (k) => new Date(k + 'T09:00:00');
  assert.strictEqual(bonusToShow(s, at(bonus), null), true);
  assert.strictEqual(bonusToShow(s, at(bonus), bonus), false, 'déjà annoncée');
  assert.strictEqual(bonusToShow(s, at(plain), null), false);
  // Jour de repos prévu (prépa seulement un autre jour, pas de JJB) : pas d'annonce, rien ne pousse à s'entraîner.
  const keys = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
  const other = keys[(at(bonus).getDay() + 1) % 7];
  const rest = sanitizeSettings({ configured: true, prepDays: [other] });
  assert.strictEqual(bonusToShow(rest, at(bonus), null), false);
});
