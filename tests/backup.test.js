const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const B = () => loadScripts(['settings.js', 'exercises.js', 'generator.js', 'mat.js', 'templates.js', 'weight.js', 'exnotes.js', 'backup.js'], ['parseBackup']);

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
  const { parseBackup } = loadScripts(['settings.js', 'exercises.js', 'generator.js', 'mat.js', 'templates.js', 'weight.js', 'exnotes.js', 'backup.js'], ['parseBackup']);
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
  const { parseBackup } = loadScripts(['settings.js', 'exercises.js', 'generator.js', 'mat.js', 'templates.js', 'weight.js', 'exnotes.js', 'backup.js'], ['parseBackup']);
  const p = parseBackup(JSON.stringify({ app: 'bjj-prep', settings: {}, history: [], exNotes: { rowing: 'Banc cran 3', bad: 4 } }));
  assert.strictEqual(JSON.stringify(p.exNotes), '{"rowing":"Banc cran 3"}');
  assert.strictEqual(JSON.stringify(parseBackup(JSON.stringify({ app: 'bjj-prep', history: [] })).exNotes), '{}');
});

test('toCsv : une ligne par série de prépa et par entraînement de JJB, prête pour un tableur', () => {
  const { toCsv } = loadScripts(['settings.js', 'exercises.js', 'generator.js', 'mat.js', 'templates.js', 'weight.js', 'exnotes.js', 'backup.js'], ['toCsv']);
  const history = [{ id: 's1', date: '2026-12-02', startedAt: 1, finishedAt: 2, label: 'Séance complète', unit: 'kg', exercises: [
    { id: 'squat', name: 'Squat gobelet', log: [{ reps: 8, weight: 20.5 }, { reps: 6, weight: 24 }] },
    { id: 'planche', name: 'Planche', log: [{ seconds: 45 }] },
  ] }];
  const mats = [{ id: 'm1', date: '2026-12-01', startedAt: 1, minutes: 90, type: 'compet', rounds: 4, wins: 2, losses: 1, medal: 'or', notes: 'Kimura; "garde" X' }];
  const lines = toCsv(history, mats).split('\r\n');
  assert.strictEqual(lines[0], 'date;activité;exercice ou type;série;répétitions;charge;unité;secondes;minutes;rounds;placées;subies;victoires;défaites;médaille;notes');
  assert.strictEqual(lines[1], '2026-12-01;JJB;Compétition;;;;;;90;4;;;2;1;or;"Kimura; ""garde"" X"');
  assert.strictEqual(lines[2], '2026-12-02;Prépa;Squat gobelet;1;8;20,5;kg;;;;;;;;;');
  assert.strictEqual(lines[4], '2026-12-02;Prépa;Planche;1;;;;45;;;;;;;;');
  assert.strictEqual(lines.length, 5);
});

test('parseBackup garde les séances perso valides', () => {
  const { parseBackup } = B();
  const templates = [{ id: 'tpl-1', name: 'Haut', items: [{ id: 'tractions', sets: 3, amount: 6 }] }, { id: 'tpl-2', name: '', items: [] }];
  const p = parseBackup(JSON.stringify({ app: 'bjj-prep', history: [], templates }));
  assert.strictEqual(p.templates.map((t) => t.id).join(), 'tpl-1');
  assert.strictEqual(parseBackup(JSON.stringify({ app: 'bjj-prep', history: [] })).templates.length, 0);
});

test('note de séance : gardée à l\'import et dans le tableur (1re ligne de la séance)', () => {
  const { parseBackup, toCsv } = loadScripts(['settings.js', 'exercises.js', 'generator.js', 'mat.js', 'templates.js', 'weight.js', 'exnotes.js', 'backup.js'], ['parseBackup', 'toCsv']);
  const h = { id: '1', date: '2026-12-10', startedAt: 1, finishedAt: 2, type: 'complete', label: 'Prépa', unit: 'kg', note: 'Genou sensible',
    exercises: [{ id: 'tractions', name: 'Tractions', cat: 'tirage', mode: 'reps', log: [{ reps: 6 }, { reps: 5 }] }] };
  const p = parseBackup(JSON.stringify({ app: 'bjj-prep', history: [h, { ...h, id: '2', note: 'x'.repeat(201) }, { ...h, id: '3', note: 4 }] }));
  assert.strictEqual(p.history.map((x) => String(x.note)).join('|'), 'Genou sensible|undefined|undefined');
  const lines = toCsv([h], []).trim().split('\r\n');
  assert.ok(lines[1].endsWith(';Genou sensible'), lines[1]);
  assert.ok(lines[2].endsWith(';'), 'pas répétée sur la 2e série');
});
