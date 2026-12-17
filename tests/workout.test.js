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
