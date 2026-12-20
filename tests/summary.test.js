const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const S = () => loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'summary.js'], ['monthSummary']);
const prep = (date, min) => { const t = new Date(date + 'T18:00:00').getTime(); return { id: 's' + date, date, startedAt: t, finishedAt: t + min * 60000, exercises: [] }; };
const mat = (date, minutes, extra = {}) => ({ id: 'm' + date, date, startedAt: 1, minutes, type: 'cours', ...extra });

test('bilan du mois : totaux et comparaison au mois précédent', () => {
  const { monthSummary } = S();
  const history = [prep('2026-11-28', 40), prep('2026-12-02', 45), prep('2026-12-09', 50)];
  const mats = [
    mat('2026-11-30', 60),
    mat('2026-12-01', 90, { rounds: 5, subsFor: 2, notes: 'Kimura, garde' }),
    mat('2026-12-08', 60, { rounds: 4, subsAgainst: 1, notes: 'kimura' }),
    mat('2027-01-02', 60),
  ];
  const weights = [{ date: '2026-11-25', kg: 80 }, { date: '2026-12-05', kg: 79.4 }, { date: '2026-12-20', kg: 78.6 }];
  const s = monthSummary({ history, mats, weights }, 2026, 11);
  assert.strictEqual([s.preps, s.prepMinutes, s.mats, s.matMinutes, s.rounds, s.subsFor, s.subsAgainst].join(','), '2,95,2,150,9,2,1');
  assert.strictEqual(s.topTechnique, 'Kimura');
  assert.strictEqual(s.weightDelta, -1.4);
  assert.strictEqual(s.activities, 4);
  assert.strictEqual(s.previousActivities, 2);
});

test('bilan d\'un mois vide', () => {
  const { monthSummary } = S();
  const s = monthSummary({ history: [], mats: [], weights: [] }, 2026, 5);
  assert.strictEqual([s.preps, s.mats, s.activities, s.previousActivities, s.topTechnique, s.weightDelta].join(','), '0,0,0,0,,');
});

test('poids du mois : sans pesée avant le mois, comparaison à la première du mois', () => {
  const { monthSummary } = S();
  const s = monthSummary({ history: [], mats: [], weights: [{ date: '2026-12-01', kg: 80 }, { date: '2026-12-28', kg: 79 }] }, 2026, 11);
  assert.strictEqual(s.weightDelta, -1);
  const one = monthSummary({ history: [], mats: [], weights: [{ date: '2026-12-01', kg: 80 }] }, 2026, 11);
  assert.strictEqual(one.weightDelta, null);
});

const FA = () => loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'summary.js'], ['feelAdvice']);

test('feelAdvice : conseil selon le ressenti des dernières séances de prépa', () => {
  const { feelAdvice } = FA();
  const h = (...feels) => feels.map((feel, i) => ({ id: 's' + i, date: '2026-12-0' + (i + 1), startedAt: i, feel }));
  assert.strictEqual(feelAdvice([]), null);
  assert.strictEqual(feelAdvice(h('facile', 'dur', 'dur')), 'dur');
  assert.strictEqual(feelAdvice(h('dur', 'correct', 'dur')), null);
  assert.strictEqual(feelAdvice(h('facile', 'facile', 'facile')), 'facile');
  assert.strictEqual(feelAdvice(h('facile', 'facile')), null, 'il faut 3 séances faciles');
  assert.strictEqual(feelAdvice(h('dur', 'dur', undefined)), null, 'la dernière sans ressenti : pas de conseil');
  // ordre : par startedAt, pas par position
  const list = h('dur', 'dur', 'correct');
  assert.strictEqual(feelAdvice([list[2], list[0], list[1]]), null);
});

const MD = () => loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'summary.js'], ['monthDays']);

test('monthDays : grille du mois (lundi en premier) avec prépa et JJB par jour', () => {
  const { monthDays } = MD();
  const history = [prep('2026-12-02', 40), prep('2026-11-30', 40)];
  const mats = [mat('2026-12-02', 60), mat('2026-12-31', 90)];
  const g = monthDays({ history, mats }, 2026, 11);
  // 1er décembre 2026 = mardi : une case vide avant
  assert.strictEqual(g.lead, 1);
  assert.strictEqual(g.days.length, 31);
  const d2 = g.days[1];
  assert.strictEqual(JSON.stringify(d2), JSON.stringify({ day: 2, date: '2026-12-02', prep: true, mat: true }));
  assert.strictEqual(g.days[0].prep || g.days[0].mat, false);
  assert.strictEqual(g.days[30].mat, true);
  assert.strictEqual(monthDays({ history: [], mats: [] }, 2027, 1).days.length, 28);
  assert.strictEqual(monthDays({ history: [], mats: [] }, 2027, 1).lead, 0, 'février 2027 commence un lundi');
});

const Y = () => loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'summary.js'], ['yearSummary', 'yearText']);

test('yearSummary : totaux de l\'année et mois le plus actif', () => {
  const { yearSummary, yearText } = Y();
  const history = [prep('2025-12-30', 40), prep('2026-03-02', 45), prep('2026-03-09', 50), prep('2026-11-09', 30)];
  const mats = [
    mat('2026-03-01', 90, { rounds: 5, subsFor: 2, notes: 'Kimura' }),
    mat('2026-06-10', 120, { type: 'compet', wins: 3, losses: 1, medal: 'or' }),
    mat('2026-06-11', 60, { notes: 'kimura, armlock' }),
    mat('2027-01-02', 60),
  ];
  const y = yearSummary({ history, mats }, 2026);
  assert.strictEqual(JSON.stringify([y.preps, y.mats, y.matMinutes, y.rounds, y.subsFor, y.comps, y.wins, y.losses, y.medals, y.topTechnique, y.bestMonth, y.activeDays]),
    JSON.stringify([3, 3, 270, 5, 2, 1, 3, 1, 1, 'Kimura', 2, 6]));
  const t = yearText(y, 2026);
  assert.match(t, /^Mon année 2026 avec BJJ Prep/);
  assert.match(t, /3 séances de prépa/);
  assert.match(t, /3 entraînements de JJB \(4 h 30 sur le tatami\)/);
  assert.match(t, /1 compétition : 3 victoires, 1 défaite, 1 médaille/);
  assert.match(t, /Technique de l'année : Kimura/);
  assert.match(t, /Mois le plus actif : mars/);
  assert.strictEqual(yearSummary({ history: [], mats: [] }, 2026).activities, 0);
});

test('équilibre des 4 dernières semaines : séries par famille et famille en retard', () => {
  const { categoryBalance } = loadScripts(['settings.js', 'exercises.js', 'generator.js', 'summary.js'], ['categoryBalance']);
  const ex = (cat, n) => ({ id: cat, cat, log: Array.from({ length: n }, () => ({ reps: 5 })) });
  const s = (date, exercises) => ({ date, exercises });
  const today = new Date(2026, 11, 18, 10);
  const history = [
    s('2026-11-20', [ex('tirage', 50)]),            // 28 jours avant : hors période
    s('2026-11-21', [ex('jambes', 8), ex('poussee', 8), ex('tirage', 2)]),
    s('2026-12-18', [ex('jambes', 4), ex('poussee', 4), ex('mobilite', 2), ex('inconnue', 3)]),
  ];
  const b = categoryBalance(history, today);
  assert.strictEqual(b.rows.map((r) => `${r.cat}:${r.sets}`).join(), 'mobilite:2,jambes:12,poussee:12,tirage:2,gainage:0,grip:0,puissance:0,cardio:0');
  assert.strictEqual(b.rows[1].label, 'Jambes');
  assert.strictEqual(b.total, 28);
  assert.strictEqual(b.lagging, 'tirage');
  assert.strictEqual(categoryBalance([s('2026-12-18', [ex('jambes', 4), ex('poussee', 4), ex('tirage', 4)])], today).lagging, null, 'équilibré');
  assert.strictEqual(categoryBalance([s('2026-12-18', [ex('jambes', 4)])], today).lagging, null, 'trop peu de séries pour juger');
  assert.strictEqual(categoryBalance([], today).total, 0);
});

test('semaine légère proposée après 5 semaines d\'affilée bien remplies', () => {
  const { needsDeload } = loadScripts(['settings.js', 'exercises.js', 'generator.js', 'ranks.js', 'summary.js'], ['needsDeload']);
  const s = (date) => ({ date, exercises: [] });
  // jeudi 17 déc. 2026 ; semaines complètes précédentes : 9/11, 16/11, 23/11, 30/11, 7/12
  const today = new Date(2026, 11, 17, 10);
  const weeks = ['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07'];
  const two = weeks.flatMap((m) => { const [y, mo, d] = m.split('-').map(Number); return [s(m), s(`${y}-${String(mo).padStart(2, '0')}-${String(d + 2).padStart(2, '0')}`)]; });
  assert.strictEqual(needsDeload(two, today), true);
  assert.strictEqual(needsDeload(two.slice(1), today), false, 'une semaine avec une seule séance');
  assert.strictEqual(needsDeload([], today), false);
});

test('équilibre : la famille « Bras » apparaît seulement si elle a été travaillée', () => {
  const { categoryBalance } = loadScripts(['settings.js', 'exercises.js', 'generator.js', 'summary.js'], ['categoryBalance']);
  const today = new Date(2026, 11, 18, 10);
  assert.ok(!categoryBalance([], today).rows.some((r) => r.cat === 'bras'));
  const h = [{ date: '2026-12-18', exercises: [{ id: 'curl_biceps', cat: 'bras', log: [{ reps: 10 }] }] }];
  assert.strictEqual(categoryBalance(h, today).rows.find((r) => r.cat === 'bras').sets, 1);
});
