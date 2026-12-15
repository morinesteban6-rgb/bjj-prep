const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'history.js', 'mat.js', 'ranks.js', 'strength.js', 'rewards.js', 'share.js'];
const S = () => loadScripts(FILES, ['shareWeekData', 'gameState']);

test('données de l\'image de la semaine', () => {
  const { shareWeekData, gameState } = S();
  const today = new Date(2026, 11, 17); // jeudi
  const prep = (date) => ({ id: 's' + date, date, startedAt: 1, finishedAt: 2, type: 'complete', label: 'Séance', exercises: [] });
  const history = [prep('2026-12-08'), prep('2026-12-14'), prep('2026-12-16')];
  const mats = [
    { id: 'a', date: '2026-12-15', startedAt: 1, minutes: 90, type: 'cours', rounds: 6, subsFor: 2 },
    { id: 'b', date: '2026-12-10', startedAt: 1, minutes: 60, type: 'cours', rounds: 3 },
  ];
  const state = gameState({ weeklyGoal: 2 }, history, mats, today);
  const d = shareWeekData(state, history, mats, today);
  assert.strictEqual(d.weekLabel, 'Semaine du 14 déc.');
  assert.strictEqual([d.preps, d.mats, d.matMinutes, d.rounds, d.subsFor].join(','), '2,1,90,6,2');
  assert.strictEqual(d.belt, state.belt.beltLabel + (state.belt.stripes ? ` · ${state.belt.stripes} barrette${state.belt.stripes > 1 ? 's' : ''}` : ''));
  assert.strictEqual(d.streak, state.streak.current);
});
