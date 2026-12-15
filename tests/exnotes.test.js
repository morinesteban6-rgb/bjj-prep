const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const N = () => loadScripts(['exnotes.js'], ['loadExNotes', 'setExNote', 'cleanExNotes', 'EXNOTE_MAX']);

test('notes d\'exercice : ajout, modification, suppression', () => {
  const { loadExNotes, setExNote, EXNOTE_MAX } = N();
  assert.strictEqual(JSON.stringify(loadExNotes()), '{}');
  setExNote('squat_gobelet', '  Haltère de 20  ');
  setExNote('rowing', 'Banc cran 3');
  assert.strictEqual(loadExNotes().squat_gobelet, 'Haltère de 20');
  setExNote('rowing', '   ');
  assert.strictEqual(loadExNotes().rowing, undefined, 'vide : supprimée');
  setExNote('long', 'x'.repeat(500));
  assert.strictEqual(loadExNotes().long.length, EXNOTE_MAX);
});

test('cleanExNotes : ne garde que des textes', () => {
  const { cleanExNotes } = N();
  const c = cleanExNotes({ a: ' ok ', b: 3, c: '', d: null, ['x'.repeat(80)]: 'id trop long' });
  assert.strictEqual(JSON.stringify(c), '{"a":"ok"}');
  assert.strictEqual(JSON.stringify(cleanExNotes(null)), '{}');
  assert.strictEqual(JSON.stringify(cleanExNotes([1, 2])), '{}');
});
