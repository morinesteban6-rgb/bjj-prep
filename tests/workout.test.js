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
