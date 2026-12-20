const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const H = () => loadScripts(['hold.js'], ['HOLD_MS', 'holdDecision', 'holdOk']);

test('maintenir pour confirmer : un appui tenu jusqu\'au bout valide', () => {
  const { holdDecision } = H();
  assert.strictEqual(holdDecision({ held: true, detail: 1 }), 'go');
});

test('un simple tap au doigt ne supprime rien : il montre l\'astuce', () => {
  const { holdDecision } = H();
  assert.strictEqual(holdDecision({ held: false, detail: 1 }), 'hint');
});

test('clavier ou lecteur d\'écran (clic sans pointeur) : on demande la confirmation classique', () => {
  const { holdDecision } = H();
  assert.strictEqual(holdDecision({ held: false, detail: 0 }), 'ask');
});

test('holdOk consomme l\'appui tenu une seule fois, sinon repose la question', () => {
  const { holdOk } = H();
  const btn = { dataset: { held: '1' } };
  let asked = 0;
  const ask = () => { asked++; return false; };
  assert.strictEqual(holdOk(btn, 'Supprimer ?', ask), true);
  assert.strictEqual(btn.dataset.held, undefined);
  assert.strictEqual(holdOk(btn, 'Supprimer ?', ask), false);
  assert.strictEqual(asked, 1);
});

test('durée d\'appui : assez longue pour éviter les erreurs, assez courte pour ne pas agacer', () => {
  const { HOLD_MS } = H();
  assert.ok(HOLD_MS >= 600 && HOLD_MS <= 1200);
});
