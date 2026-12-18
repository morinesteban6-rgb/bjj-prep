const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'history.js', 'summary.js', 'mat.js', 'ranks.js', 'strength.js', 'rewards.js',
  'chests.js', 'recap.js'];
const R = () => loadScripts(FILES, ['weekRecap', 'recapToShow']);

const settings = { bjjDays: ['mar'], prepDays: [], weeklyGoal: 3 };
const prep = (date, sets = 4) => ({ id: date, date, startedAt: new Date(date + 'T10:00').getTime(), unit: 'kg',
  exercises: [{ id: 'squat', cat: 'force', mode: 'reps', loaded: false, sets, log: Array.from({ length: sets }, () => ({ reps: 8 })) }] });
const mat = (date, minutes = 60) => ({ id: 'm' + date, date, startedAt: new Date(date + 'T19:00').getTime(), minutes, type: 'cours' });

test('récap d\'une semaine : activités, tatami, séries, objectif', () => {
  const { weekRecap } = R();
  // semaine du lundi 7 décembre 2026
  const r = weekRecap(settings, [prep('2026-12-07', 5), prep('2026-12-10', 3), prep('2026-12-14')], [mat('2026-12-08', 90), mat('2026-12-11')], '2026-12-07');
  assert.strictEqual(r.week, '2026-12-07');
  assert.strictEqual(r.prep, 2);
  assert.strictEqual(r.mats, 2);
  assert.strictEqual(r.activities, 4);
  assert.strictEqual(r.matMinutes, 150);
  assert.strictEqual(r.sets, 8);
  assert.strictEqual(r.goal, 3);
  assert.strictEqual(r.goalMet, true);
  assert.ok(Number.isInteger(r.challengesDone));
  assert.match(r.verdict, /validée/);
  const low = weekRecap(settings, [prep('2026-12-07')], [], '2026-12-07');
  assert.strictEqual(low.goalMet, false);
  assert.match(low.verdict, /1 \/ 3/);
});

test('récap montré une fois, la semaine suivante, seulement si la semaine passée a eu de l\'activité', () => {
  const { recapToShow } = R();
  const h = [prep('2026-12-08')];
  const mon = new Date(2026, 11, 14);
  assert.strictEqual(recapToShow(settings, h, [], mon, null).week, '2026-12-07');
  assert.strictEqual(recapToShow(settings, h, [], new Date(2026, 11, 17), null).week, '2026-12-07', 'pas que le lundi');
  assert.strictEqual(recapToShow(settings, h, [], mon, '2026-12-07'), null, 'déjà vu');
  assert.strictEqual(recapToShow(settings, [], [], mon, null), null, 'semaine vide : rien');
  assert.strictEqual(recapToShow(settings, h, [], new Date(2026, 11, 10), null), null, 'semaine en cours : pas encore');
});
