const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const B = () => loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'exnotes.js', 'backup.js'], ['parseBackup']);

test('parseBackup lit les entraînements de JJB et ignore ceux abîmés', () => {
  const { parseBackup } = B();
  const mats = [
    { id: 'mat-1', date: '2026-12-14', startedAt: 1, minutes: 90, type: 'cours' },
    { id: 'mat-2', date: '2026-12-15', startedAt: 2, minutes: 60, type: 'compet' },
    { id: 'mat-3', date: 'hier', startedAt: 3, minutes: 60, type: 'cours' },
  ];
  const r = parseBackup(JSON.stringify({ app: 'bjj-prep', format: 1, history: [], mats }));
  assert.strictEqual(r.mats.length, 2);
  assert.strictEqual(r.droppedMats, 1);
  assert.strictEqual(r.mats.map((m) => m.id).join(','), 'mat-1,mat-2');
});

test('une ancienne sauvegarde sans mats se lit sans erreur', () => {
  const { parseBackup } = B();
  const r = parseBackup(JSON.stringify({ app: 'bjj-prep', format: 1, history: [] }));
  assert.strictEqual(r.mats.length, 0);
  assert.strictEqual(r.droppedMats, 0);
});

test('la date de compétition suit la sauvegarde', () => {
  const { parseBackup } = B();
  const r = parseBackup(JSON.stringify({ app: 'bjj-prep', format: 1, history: [], settings: { compDate: '2027-02-14', configured: true } }));
  assert.strictEqual(r.settings.compDate, '2027-02-14');
  const bad = parseBackup(JSON.stringify({ app: 'bjj-prep', format: 1, history: [], settings: { compDate: '2027-02-31' } }));
  assert.strictEqual(bad.settings.compDate, null);
});

test('les pesées suivent la sauvegarde', () => {
  const { parseBackup } = loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'exnotes.js', 'backup.js'], ['parseBackup']);
  const r = parseBackup(JSON.stringify({ app: 'bjj-prep', format: 1, history: [], weights: [{ date: '2026-12-01', kg: 80 }, { date: 'x', kg: 1 }] }));
  assert.strictEqual(r.weights.length, 1);
  assert.strictEqual(r.droppedWeights, 1);
  const old = parseBackup(JSON.stringify({ app: 'bjj-prep', format: 1, history: [] }));
  assert.strictEqual(old.weights.length, 0);
});

test('import : le ressenti d\'une séance est gardé s\'il est valide', () => {
  const { parseBackup } = B();
  const s = (id, feel) => ({ id, date: '2026-12-10', startedAt: 1, finishedAt: 2, exercises: [], feel });
  const p = parseBackup(JSON.stringify({ app: 'bjj-prep', settings: {}, history: [s('a', 'dur'), s('b', 'n\'importe'), s('c')] }));
  assert.strictEqual(p.history.map((h) => String(h.feel)).join(), 'dur,undefined,undefined');
});

test('import : les notes d\'exercice sont lues et nettoyées', () => {
  const { parseBackup } = loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'exnotes.js', 'backup.js'], ['parseBackup']);
  const p = parseBackup(JSON.stringify({ app: 'bjj-prep', settings: {}, history: [], exNotes: { rowing: 'Banc cran 3', bad: 4 } }));
  assert.strictEqual(JSON.stringify(p.exNotes), '{"rowing":"Banc cran 3"}');
  assert.strictEqual(JSON.stringify(parseBackup(JSON.stringify({ app: 'bjj-prep', history: [] })).exNotes), '{}');
});
