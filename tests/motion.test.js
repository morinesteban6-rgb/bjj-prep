const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const M = () => loadScripts(['motion.js'], ['growOrigin', 'setBusy', 'GROW_FRESH_MS']);

test('la fenêtre sort de l\'endroit touché (coordonnées dans la fenêtre)', () => {
  const { growOrigin } = M();
  const rect = { left: 0, top: 100, width: 375, height: 500 };
  assert.strictEqual(growOrigin({ x: 300, y: 450, t: 1000 }, rect, 1200), '300px 350px');
});

test('point touché hors de la fenêtre : ramené sur son bord', () => {
  const { growOrigin } = M();
  const rect = { left: 20, top: 100, width: 300, height: 400 };
  assert.strictEqual(growOrigin({ x: 0, y: 900, t: 0 }, rect, 100), '0px 400px');
});

test('pas de toucher récent : pas d\'origine (animation par défaut)', () => {
  const { growOrigin, GROW_FRESH_MS } = M();
  const rect = { left: 0, top: 0, width: 100, height: 100 };
  assert.strictEqual(growOrigin(null, rect, 0), null);
  assert.strictEqual(growOrigin({ x: 5, y: 5, t: 0 }, rect, GROW_FRESH_MS + 1), null);
});

test('bouton en chargement : occupé puis rendu', () => {
  const { setBusy } = M();
  const attrs = {};
  const btn = { setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: (k) => { delete attrs[k]; } };
  setBusy(btn, true);
  assert.strictEqual(attrs['aria-busy'], 'true');
  setBusy(btn, false);
  assert.strictEqual(attrs['aria-busy'], undefined);
  assert.doesNotThrow(() => setBusy(null, true));
});
