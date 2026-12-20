const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const T = () => loadScripts(['tabpill.js'], ['pillTiming', 'pillKey']);

test('onglet vers la droite : le bord droit part en premier, le gauche rattrape', () => {
  const { pillTiming } = T();
  const t = pillTiming({ left: 0, width: 100 }, { left: 200, width: 100 });
  assert.strictEqual(t.dir, 1);
  assert.ok(t.right.dur < t.left.dur, 'le bord avant est plus rapide');
  assert.strictEqual(t.right.delay, 0);
  assert.ok(t.left.delay > 0, 'le bord arrière attend un peu');
});

test('onglet vers la gauche : c\'est le bord gauche qui mène', () => {
  const { pillTiming } = T();
  const t = pillTiming({ left: 200, width: 100 }, { left: 0, width: 100 });
  assert.strictEqual(t.dir, -1);
  assert.ok(t.left.dur < t.right.dur);
  assert.strictEqual(t.left.delay, 0);
  assert.ok(t.right.delay > 0);
});

test('même onglet ou premier affichage : pas d\'animation', () => {
  const { pillTiming } = T();
  assert.strictEqual(pillTiming({ left: 10, width: 90 }, { left: 10, width: 90 }).dir, 0);
  assert.strictEqual(pillTiming(null, { left: 10, width: 90 }).dir, 0);
});

test('chaque barre d\'onglets garde sa propre mémoire', () => {
  const { pillKey } = T();
  assert.strictEqual(pillKey(['profile-tabs'], 'profileTab'), 'profile-tabs|profileTab');
  assert.notStrictEqual(pillKey(['profile-tabs', 'nutri-tabs'], 'ntab'), pillKey(['profile-tabs'], 'profileTab'));
});
