const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

test('chrono de séance : temps écoulé lisible', () => {
  const { elapsedText } = loadScripts(['settings.js', 'workout.js'], ['elapsedText']);
  assert.strictEqual(elapsedText(0), '0:00');
  assert.strictEqual(elapsedText(65_400), '1:05');
  assert.strictEqual(elapsedText(59 * 60_000 + 59_999), '59:59');
  assert.strictEqual(elapsedText(3_723_000), '1:02:03');
  assert.strictEqual(elapsedText(-5000), '0:00');
});

test('corriger la dernière série : on revient dessus, une seule fois', () => {
  const { undoSet } = loadScripts(['settings.js', 'workout.js'], ['undoSet']);
  const w = {
    items: [{ sets: 2, log: [{ reps: 8, weight: 40 }, { reps: 6, weight: 40 }] }, { sets: 3, log: [] }],
    pos: { i: 1, set: 0 }, phase: 'rest', endAt: 123, last: { i: 0 },
  };
  const e = undoSet(w);
  assert.deepStrictEqual({ ...e }, { reps: 6, weight: 40 });
  assert.strictEqual(w.items[0].log.length, 1);
  assert.deepStrictEqual({ ...w.pos }, { i: 0, set: 1 });
  assert.strictEqual(w.phase, 'work');
  assert.strictEqual(w.endAt, null);
  assert.strictEqual(undoSet(w), null, 'une seule correction');
  // fin de séance : on y revient aussi
  const d = { items: [{ sets: 1, log: [{ seconds: 30 }] }], pos: { i: 0, set: 0 }, phase: 'done', finishedAt: 5, last: { i: 0 } };
  assert.deepStrictEqual({ ...undoSet(d) }, { seconds: 30 });
  assert.strictEqual(d.phase, 'work');
  assert.strictEqual(d.finishedAt, undefined);
  assert.strictEqual(undoSet({ items: [], pos: { i: 0, set: 0 }, phase: 'work' }), null);
});

test('séance pas finie la veille : plus proposée après minuit, les séries faites vont dans l\'historique de la veille', () => {
  const { expireWorkout } = loadScripts(['settings.js', 'workout.js'], ['expireWorkout']);
  const started = new Date(2026, 11, 19, 20, 0).getTime();
  const w = {
    date: '2026-12-19', startedAt: started, lastAt: started + 25 * 60000, type: 'force', label: 'Force', unit: 'kg', pos: { i: 1, set: 0 },
    items: [{ id: 'squat', name: 'Squat', cat: 'jambes', mode: 'reps', loaded: true, sets: 3, reps: 8, log: [{ reps: 8, weight: 60 }] }, { id: 'pompes', name: 'Pompes', sets: 3, reps: 10, log: [] }],
  };
  const now = new Date(2026, 11, 20, 9, 0);
  assert.strictEqual(expireWorkout(w, '2026-12-19', now), null, 'même jour : on continue');
  const r = expireWorkout(w, '2026-12-20', now);
  assert.strictEqual(r.entry.date, '2026-12-19');
  assert.strictEqual(r.entry.finishedAt, started + 25 * 60000, 'fin = dernière série, pas ce matin');
  assert.deepStrictEqual(r.entry.exercises.map((e) => e.id), ['squat']);
  // sans heure de dernière série : on s'arrête au plus tard à la fin de la veille
  const old = expireWorkout({ ...w, lastAt: undefined }, '2026-12-20', now);
  assert.ok(old.entry.finishedAt <= new Date(2026, 11, 19, 23, 59, 59, 999).getTime() && old.entry.finishedAt >= started);
  // rien de fait : simplement abandonnée
  const empty = expireWorkout({ ...w, items: w.items.map((it) => ({ ...it, log: [] })) }, '2026-12-20', now);
  assert.deepStrictEqual({ ...empty }, { entry: null });
});

test('séance à cheval sur minuit (série il y a moins d\'une heure) : on ne la coupe pas', () => {
  const { expireWorkout } = loadScripts(['settings.js', 'workout.js'], ['expireWorkout']);
  const now = new Date(2026, 11, 20, 0, 20);
  const w = { date: '2026-12-19', startedAt: now.getTime() - 50 * 60000, lastAt: now.getTime() - 5 * 60000, items: [{ id: 'a', sets: 3, log: [{ reps: 5 }] }], pos: { i: 0, set: 1 } };
  assert.strictEqual(expireWorkout(w, '2026-12-20', now), null);
});

test('fin de séance : trois tuiles (durée, records, XP) et un titre qui fête les records', () => {
  const { doneSummary } = loadScripts(['settings.js', 'workout.js'], ['doneSummary']);
  const a = doneSummary({ minutes: 67, records: 3, xp: 232 });
  assert.strictEqual(a.title, 'Batteur de record !');
  assert.deepStrictEqual([...a.tiles].map((t) => [t.id, t.label, t.value]), [
    ['duree', 'Durée', '1 h 07'], ['records', 'Records', '3'], ['xp', 'XP', '232'],
  ]);
  const b = doneSummary({ minutes: 42, records: 0, xp: 100 });
  assert.strictEqual(b.title, 'Bravo !');
  assert.strictEqual(b.tiles[0].value, '42 min');
  assert.strictEqual(doneSummary({ minutes: 1, records: 1, xp: 20 }).title, 'Nouveau record !');
});

test('quitter en pleine séance : ce qu\'on propose selon les séries faites', () => {
  const { quitChoices } = loadScripts(['settings.js', 'workout.js'], ['quitChoices']);
  const J = (x) => JSON.parse(JSON.stringify(x));
  const none = J(quitChoices({ items: [{ log: [] }, { log: [] }] }));
  assert.deepStrictEqual(none.actions, ['drop', 'stay']);
  assert.match(none.text, /Aucune série/);
  const some = J(quitChoices({ items: [{ log: [{ reps: 8 }, { reps: 6 }] }, { log: [{ reps: 5 }] }] }));
  assert.deepStrictEqual(some.actions, ['finish', 'drop', 'stay']);
  assert.match(some.text, /3 séries/);
  assert.match(J(quitChoices({ items: [{ log: [{ reps: 8 }] }] })).text, /1 série\./);
});

/* ---------- Étape 140 : on mène sa séance comme on veut ---------- */

const N = () => loadScripts(['settings.js', 'exercises.js', 'generator.js', 'workout.js'],
  ['nextPos', 'replaceItem', 'changeSets', 'raiseTarget', 'planRows', 'sanitizeSettings', 'EXERCISES'],
  { localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, document: { getElementById: () => null, addEventListener() {} } });
const item = (id, sets, done = 0, extra = {}) => ({ id, name: id, cat: 'jambes', mode: 'reps', sets, reps: 10, rest: 60, log: Array.from({ length: done }, () => ({ reps: 10 })), ...extra });
const w = (items, i) => ({ type: 'complete', items, pos: { i, set: items[i].log.length } });
const plain = (x) => JSON.parse(JSON.stringify(x));

test('suite : la série d\'après, puis l\'exercice d\'après', () => {
  const { nextPos } = N();
  assert.deepStrictEqual(plain(nextPos(w([item('a', 3, 1), item('b', 2)], 0))), { i: 0, set: 1 });
  assert.deepStrictEqual(plain(nextPos(w([item('a', 3, 3), item('b', 2)], 0))), { i: 1, set: 0 });
  assert.strictEqual(nextPos(w([item('a', 3, 3), item('b', 2, 2)], 1)), null);
});

test('suite : un exercice remis à plus tard revient à la fin, un exercice passé ne revient pas', () => {
  const { nextPos } = N();
  const items = [item('a', 3, 1), item('b', 2), item('c', 2, 2)];
  assert.deepStrictEqual(plain(nextPos(w(items, 0), 1)), { i: 1, set: 0 }, 'plus tard : on saute au suivant');
  assert.deepStrictEqual(plain(nextPos(w([items[0], item('b', 2, 2), items[2]], 2))), { i: 0, set: 1 }, 'puis on y revient');
  const passe = [{ ...items[0], skipped: true }, item('b', 2, 2), items[2]];
  assert.strictEqual(nextPos(w(passe, 2)), null);
  assert.strictEqual(nextPos(w([item('a', 3, 1), item('b', 2, 2)], 0), 1), null, 'plus rien d\'autre à faire');
});

test('remplacer : pas commencé = échangé ; commencé = les séries faites restent', () => {
  const { replaceItem, sanitizeSettings, EXERCISES } = N();
  const ex = EXERCISES.find((e) => e.id === 'squat_goblet');
  const st = sanitizeSettings({ level: 'intermediaire' });
  const a = w([item('presse_cuisses', 4), item('b', 2)], 0);
  replaceItem(a, 0, ex, st);
  assert.deepStrictEqual(plain(a.items.map((x) => [x.id, x.log.length])), [['squat_goblet', 0], ['b', 0]]);
  assert.strictEqual(a.items[0].loaded, true);
  assert.ok(a.items[0].reps > 0 && a.items[0].sets > 0);
  const b = w([item('presse_cuisses', 4, 1), item('b', 2)], 0);
  replaceItem(b, 0, ex, st);
  assert.deepStrictEqual(plain(b.items.map((x) => [x.id, x.sets, x.log.length])), [['presse_cuisses', 1, 1], ['squat_goblet', 3, 0], ['b', 2, 0]]);
  assert.deepStrictEqual(plain(b.pos), { i: 1, set: 0 });
});

test('séries : on en ajoute ou on en retire, jamais moins que ce qui est fait', () => {
  const { changeSets } = N();
  const it = item('a', 3, 2);
  assert.strictEqual(changeSets(it, 1), 4);
  assert.strictEqual(changeSets(it, -5), 2);
  assert.strictEqual(changeSets(item('b', 1), -1), 1, 'au moins une');
  assert.strictEqual(changeSets(item('c', 9), 5), 10, 'dix au plus');
});

test('objectif : tout réussi au poids du corps = un peu plus la fois d\'après', () => {
  const { raiseTarget } = N();
  const it = item('pompes', 3, 0, { reps: 12 });
  const last = (r, target = 12, sets = 3) => ({ sets, target, log: r.map((x) => ({ reps: x })) });
  assert.strictEqual(raiseTarget(it, last([12, 12, 12])), 13);
  assert.strictEqual(raiseTarget(it, last([12, 11, 12])), null, 'pas encore');
  assert.strictEqual(raiseTarget(it, last([12, 12])), null, 'séries manquantes');
  assert.strictEqual(raiseTarget(it, last([14, 14, 13], 14)), 14, 'on garde l\'objectif déjà atteint une fois');
  assert.strictEqual(raiseTarget(it, last([20, 20, 20], 20)), 20, 'plafond');
  assert.strictEqual(raiseTarget({ ...it, loaded: true }, last([12, 12, 12])), null, 'avec charge : c\'est la charge qui monte');
  const pl = item('planche', 3, 0, { mode: 'time', reps: null, seconds: 40 });
  assert.strictEqual(raiseTarget(pl, { sets: 3, target: 40, log: [{ seconds: 40 }, { seconds: 40 }, { seconds: 40 }] }), 45);
  assert.strictEqual(raiseTarget({ ...it, cat: 'mobilite' }, last([12, 12, 12])), null);
  assert.strictEqual(raiseTarget(it, null), null);
});

test('programme de la séance : fait, en cours, à venir, passé', () => {
  const { planRows } = N();
  const a = w([item('a', 2, 2), item('b', 3, 1), item('c', 2), { ...item('d', 2), skipped: true }], 1);
  assert.deepStrictEqual(plain(planRows(a).map((r) => [r.state, r.text])), [['done', '2 séries faites'], ['now', '1 / 3 séries'], ['todo', '2 × 10'], ['skipped', 'Passé']]);
});
