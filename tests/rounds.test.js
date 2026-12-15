const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const R = () => loadScripts(['rounds.js'], ['roundState', 'cleanRoundsConfig', 'ROUNDS_DEFAULTS']);
const cfg = { roundSec: 300, restSec: 60, rounds: 3, prepSec: 10 };
const at = (s) => R().roundState(cfg, s * 1000);
const show = (st) => `${st.phase}:${st.round}:${Math.ceil(st.remainingMs / 1000)}:${st.done}`;

test('déroulé : préparation, rounds et repos, puis fin', () => {
  assert.strictEqual(show(at(0)), 'prep:1:10:0');
  assert.strictEqual(show(at(9.5)), 'prep:1:1:0');
  assert.strictEqual(show(at(10)), 'round:1:300:0');
  assert.strictEqual(show(at(309)), 'round:1:1:0');
  assert.strictEqual(show(at(310)), 'rest:1:60:1');
  assert.strictEqual(show(at(370)), 'round:2:300:1');
  assert.strictEqual(show(at(670)), 'rest:2:60:2');
  assert.strictEqual(show(at(730)), 'round:3:300:2');
  assert.strictEqual(show(at(1030)), 'done:3:0:3'); // pas de repos après le dernier round
  assert.strictEqual(show(at(5000)), 'done:3:0:3');
});

test('sans repos, les rounds s\'enchaînent', () => {
  const { roundState } = R();
  const st = roundState({ roundSec: 60, restSec: 0, rounds: 2, prepSec: 0 }, 60000);
  assert.strictEqual(show(st), 'round:2:60:1');
});

test('réglages nettoyés', () => {
  const { cleanRoundsConfig, ROUNDS_DEFAULTS } = R();
  assert.strictEqual(JSON.stringify(cleanRoundsConfig(null)), JSON.stringify(ROUNDS_DEFAULTS));
  const c = cleanRoundsConfig({ roundSec: 360, restSec: 30, rounds: 8 });
  assert.strictEqual([c.roundSec, c.restSec, c.rounds, c.prepSec].join(','), '360,30,8,10');
  const bad = cleanRoundsConfig({ roundSec: 7, restSec: -1, rounds: 0 });
  assert.strictEqual([bad.roundSec, bad.restSec, bad.rounds].join(','), [ROUNDS_DEFAULTS.roundSec, ROUNDS_DEFAULTS.restSec, ROUNDS_DEFAULTS.rounds].join(','));
  assert.strictEqual(cleanRoundsConfig({ rounds: 50 }).rounds, ROUNDS_DEFAULTS.rounds);
});

test('durées de combat en compét par ceinture : toutes réglables', () => {
  const { cleanRoundsConfig, ROUND_PRESETS } = loadScripts(['rounds.js'], ['cleanRoundsConfig', 'ROUND_PRESETS']);
  assert.strictEqual(ROUND_PRESETS.map(([k, sec]) => `${k}:${sec / 60}`).join(), 'blanche:5,bleue:6,violette:7,marron:8,noire:10');
  for (const [, sec] of ROUND_PRESETS) assert.strictEqual(cleanRoundsConfig({ roundSec: sec }).roundSec, sec);
});
