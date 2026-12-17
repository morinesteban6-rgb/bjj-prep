const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const M = () => loadScripts(['generator.js', 'mat.js'],
  ['cleanMat', 'loadMats', 'addMat', 'deleteMat', 'MAT_KEY', 'MAT_TYPES']);

test('cleanMat refuse les entrées invalides', () => {
  const { cleanMat } = M();
  const ok = { id: 'a', date: '2026-12-14', startedAt: 1, minutes: 90, type: 'cours' };
  assert.ok(cleanMat(ok));
  assert.strictEqual(cleanMat({ ...ok, date: '14/12/2026' }), null);
  assert.strictEqual(cleanMat({ ...ok, minutes: 0 }), null);
  assert.strictEqual(cleanMat({ ...ok, minutes: 601 }), null);
  assert.strictEqual(cleanMat({ ...ok, type: 'sieste' }), null);
  assert.strictEqual(cleanMat(null), null);
});

test('ajouter, relire puis supprimer un entraînement', () => {
  const m = M();
  const added = m.addMat({ minutes: 90, type: 'cours', date: '2026-12-14' }, new Date('2026-12-14T20:00:00'));
  const mats = m.loadMats();
  assert.strictEqual(mats.length, 1);
  assert.strictEqual(mats[0].minutes, 90);
  assert.strictEqual(mats[0].date, '2026-12-14');
  m.deleteMat(added.id);
  assert.strictEqual(m.loadMats().length, 0);
});

test('données abîmées → liste vide', () => {
  const m = M();
  m.__context.localStorage.setItem(m.MAT_KEY, '{pas du json');
  assert.deepStrictEqual(Array.from(m.loadMats()), []);
});

/* ---------- Carnet : détails facultatifs ---------- */

const MC = () => loadScripts(['generator.js', 'mat.js'], ['cleanMat', 'addMat', 'loadMats', 'techniquesOf']);
const OK = { id: 'a', date: '2026-12-14', startedAt: 1, minutes: 90, type: 'cours' };

test('cleanMat garde les détails valides', () => {
  const { cleanMat } = MC();
  const r = cleanMat({ ...OK, rounds: 6, subsFor: 2, subsAgainst: 1, notes: ' garde araignée ' });
  assert.strictEqual(r.rounds, 6);
  assert.strictEqual(r.subsFor, 2);
  assert.strictEqual(r.subsAgainst, 1);
  assert.strictEqual(r.notes, 'garde araignée');
});

test('cleanMat ignore les détails invalides', () => {
  const { cleanMat } = MC();
  for (const bad of [{ rounds: 0 }, { rounds: 100 }, { subsFor: -1 }, { subsAgainst: 2.5 }, { rounds: '6' }, { notes: '   ' }, { notes: 42 }]) {
    const r = cleanMat({ ...OK, ...bad });
    assert.ok(r, JSON.stringify(bad));
    for (const k of Object.keys(bad)) assert.ok(!(k in r), JSON.stringify(bad));
  }
  assert.strictEqual(cleanMat({ ...OK, notes: 'x'.repeat(400) }).notes.length, 300);
});

test('ancien format sans détails', () => {
  const { cleanMat } = MC();
  const r = cleanMat(OK);
  for (const k of ['rounds', 'subsFor', 'subsAgainst', 'notes']) assert.ok(!(k in r), k);
});

test('techniquesOf découpe la note', () => {
  const { techniquesOf } = MC();
  assert.strictEqual(techniquesOf(' Garde araignée, ,toreando;\nkimura ,, ').join('|'), 'Garde araignée|toreando|kimura');
  assert.strictEqual(techniquesOf('').length, 0);
  assert.strictEqual(techniquesOf(undefined).length, 0);
});

test('addMat enregistre les détails', () => {
  const { addMat, loadMats } = MC();
  addMat({ minutes: 60, type: 'openmat', date: '2026-12-15', rounds: 5, subsFor: 1, notes: 'kimura' }, new Date(2026, 11, 15, 20));
  const m = loadMats()[0];
  assert.strictEqual([m.rounds, m.subsFor, m.notes, 'subsAgainst' in m].join('|'), '5|1|kimura|false');
});

test('matStats additionne et classe les techniques', () => {
  const { matStats } = loadScripts(['generator.js', 'mat.js'], ['matStats']);
  const s = matStats([
    { ...OK, id: '1', minutes: 60 },
    { ...OK, id: '2', minutes: 90, rounds: 6, subsFor: 2, subsAgainst: 1, notes: 'Kimura, garde' },
    { ...OK, id: '3', minutes: 30, rounds: 4, subsAgainst: 2, notes: ' kimura ' },
  ]);
  assert.strictEqual([s.count, s.minutes, s.rounds, s.subsFor, s.subsAgainst].join('|'), '3|180|10|2|3');
  assert.strictEqual(s.techniques.map((t) => `${t.name}:${t.count}`).join('|'), 'Kimura:2|garde:1');
});

test('matStats regroupe sans accents ni majuscules', () => {
  const { matStats } = loadScripts(['generator.js', 'mat.js'], ['matStats']);
  const s = matStats([{ ...OK, notes: 'Toréando' }, { ...OK, id: 'b', notes: 'toreando  ' }]);
  assert.strictEqual(s.techniques.map((t) => `${t.name}:${t.count}`).join('|'), 'Toréando:2');
});

test('matStats sans entraînement', () => {
  const { matStats } = loadScripts(['generator.js', 'mat.js'], ['matStats']);
  const s = matStats([]);
  assert.strictEqual([s.count, s.minutes, s.rounds, s.subsFor, s.subsAgainst, s.techniques.length].join('|'), '0|0|0|0|0|0');
});

const MT = () => loadScripts(['generator.js', 'mat.js'], ['matStats', 'techniqueLog', 'techniqueKey']);
const mt = (date, notes) => ({ id: 'mat-' + date, date, startedAt: 1, minutes: 60, type: 'cours', notes });

test('matStats donne la clé et la dernière date de chaque technique', () => {
  const { matStats } = MT();
  const s = matStats([mt('2026-12-01', 'Kimura'), mt('2026-12-10', 'kimura, garde'), mt('2026-12-05', 'Kimura')]);
  const k = s.techniques[0];
  assert.strictEqual([k.name, k.key, k.count, k.first, k.last].join('|'), 'Kimura|kimura|3|2026-12-01|2026-12-10');
});

test('techniqueLog : entraînements d\'une technique, du plus récent au plus ancien', () => {
  const { techniqueLog } = MT();
  const mats = [mt('2026-12-01', 'Kimura, garde'), mt('2026-12-10', 'Toréando'), mt('2026-12-05', 'KIMURA du dos')];
  assert.strictEqual(techniqueLog(mats, 'kimura').map((m) => m.date).join(','), '2026-12-01');
  assert.strictEqual(techniqueLog(mats, 'toreando').map((m) => m.date).join(','), '2026-12-10');
  const two = [mt('2026-12-01', 'Kimura'), mt('2026-12-05', 'kimura')];
  assert.strictEqual(techniqueLog(two, 'kimura').map((m) => m.date).join(','), '2026-12-05,2026-12-01');
  assert.strictEqual(techniqueLog(mats, 'rien').length, 0);
});

const MU = () => loadScripts(['generator.js', 'mat.js'], ['addMat', 'updateMat', 'loadMats']);

test('updateMat : modifie un entraînement en gardant son id et sa date', () => {
  const { addMat, updateMat, loadMats } = MU();
  const m = addMat({ minutes: 60, type: 'cours', date: '2026-12-10' }, new Date(2026, 11, 10, 20));
  addMat({ minutes: 90, type: 'openmat', date: '2026-12-11' }, new Date(2026, 11, 11, 20));
  const u = updateMat(m.id, { minutes: 75, type: 'openmat', rounds: 5, subsFor: 0, notes: '  Kimura ' });
  assert.strictEqual([u.id, u.date, u.minutes, u.type, u.rounds, u.subsFor, u.notes].join('|'), `${m.id}|2026-12-10|75|openmat|5||Kimura`);
  const all = loadMats();
  assert.strictEqual(all.length, 2);
  assert.strictEqual(all.find((x) => x.id === m.id).minutes, 75);
  // effacer un détail
  const v = updateMat(m.id, { minutes: 75, type: 'openmat', rounds: 0, notes: '' });
  assert.strictEqual([v.rounds, v.notes].join('|'), '|');
  assert.throws(() => updateMat('inconnu', { minutes: 60, type: 'cours' }));
  assert.throws(() => updateMat(m.id, { minutes: 0, type: 'cours' }));
  assert.strictEqual(loadMats().find((x) => x.id === m.id).minutes, 75, 'rien d\'abîmé après un refus');
});

const PM = () => loadScripts(['generator.js', 'mat.js'], ['cleanMat', 'palmares']);

test('compétition : victoires, défaites et médaille gardées seulement pour une compét', () => {
  const { cleanMat } = PM();
  const c = cleanMat({ id: 'a', date: '2026-12-12', startedAt: 1, minutes: 120, type: 'compet', wins: 3, losses: 1, medal: 'argent' });
  assert.strictEqual([c.wins, c.losses, c.medal].join(), '3,1,argent');
  const bad = cleanMat({ id: 'b', date: '2026-12-12', startedAt: 1, minutes: 120, type: 'compet', wins: 0, losses: 99, medal: 'platine' });
  assert.strictEqual([bad.wins, bad.losses, bad.medal].join('|'), '||');
  const cours = cleanMat({ id: 'c', date: '2026-12-12', startedAt: 1, minutes: 60, type: 'cours', wins: 2, medal: 'or' });
  assert.strictEqual([cours.wins, cours.medal].join('|'), '|');
});

test('palmares : totaux des compétitions', () => {
  const { palmares } = PM();
  const m = (type, extra) => ({ id: Math.random() + '', date: '2026-12-01', startedAt: 1, minutes: 60, type, ...extra });
  const p = palmares([m('compet', { wins: 3, losses: 1, medal: 'or' }), m('compet', { losses: 1 }), m('compet', { wins: 2, losses: 1, medal: 'bronze' }), m('cours', {})]);
  assert.strictEqual(JSON.stringify(p), JSON.stringify({ comps: 3, wins: 5, losses: 3, or: 1, argent: 0, bronze: 1 }));
  assert.strictEqual(palmares([]).comps, 0);
});

test('reviewForDay : techniques à revoir, seulement un jour de BJJ', () => {
  const { reviewForDay } = loadScripts(['generator.js', 'mat.js'], ['reviewForDay']);
  const mats = [
    { id: 'a', date: '2026-12-10', startedAt: 1, minutes: 60, type: 'cours', notes: 'Kimura, Garde araignée' },
    { id: 'b', date: '2026-12-12', startedAt: 2, minutes: 60, type: 'cours', notes: 'triangle' },
  ];
  const s = { bjjDays: ['jeu'], toReview: ['garde araignee', 'kimura', 'inconnue'] };
  const thu = new Date(2026, 11, 17); // jeudi
  const fri = new Date(2026, 11, 18);
  assert.deepStrictEqual([...reviewForDay(s, mats, thu)], ['Garde araignée', 'Kimura']);
  assert.deepStrictEqual([...reviewForDay(s, mats, fri)], []);
  assert.deepStrictEqual([...reviewForDay({ ...s, toReview: [] }, mats, thu)], []);
});
