const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadScripts } = require('./helpers/load');
const { listWebFiles } = require('../tools/build-www');

const ROOT = path.join(__dirname, '..');
const D = () => loadScripts(['exercises.js', 'exdemo.js'], ['EXERCISES', 'EX_DEMO', 'hasExDemo', 'exDemoSrc', 'EX_DEMO_CREDIT']);

test('vrais dessins : chaque dessin va avec un exercice et ses deux temps existent', () => {
  const { EXERCISES, EX_DEMO, exDemoSrc } = D();
  const ids = new Set(EXERCISES.map((e) => e.id));
  assert.ok(EX_DEMO.length >= 50, 'au moins 50 exercices dessinés');
  assert.strictEqual(new Set(EX_DEMO).size, EX_DEMO.length);
  for (const id of EX_DEMO) {
    assert.ok(ids.has(id), `exercice inconnu ${id}`);
    for (const n of [1, 2]) assert.ok(fs.existsSync(path.join(ROOT, exDemoSrc(id, n))), `${id} temps ${n}`);
  }
});

test('vrais dessins : les exercices JJB gardent le personnage', () => {
  const { hasExDemo } = D();
  assert.strictEqual(hasExDemo('tractions'), true);
  assert.strictEqual(hasExDemo('shrimps'), false);
  assert.strictEqual(hasExDemo('sprawls'), false);
  assert.strictEqual(hasExDemo('inconnu'), false);
});

test('vrais dessins : crédit de la licence et fichiers dans l\'appli native', () => {
  const { EX_DEMO_CREDIT } = D();
  assert.match(EX_DEMO_CREDIT, /Everkinetic/);
  assert.match(EX_DEMO_CREDIT, /CC BY-SA 4\.0/);
  const files = listWebFiles(ROOT);
  assert.ok(files.includes('exdemo.js'));
  assert.ok(files.includes('assets/exdemo/tractions-1.webp'));
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/exdemo/LICENSE.md')));
});
