const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const H = () => loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'summary.js', 'history.js'], ['personalRecords']);
const sess = (date, unit, exercises) => ({ id: date, date, startedAt: new Date(date + 'T18:00:00').getTime(), unit, exercises });

test('personalRecords : meilleure performance par exercice, avec sa date', () => {
  const { personalRecords } = H();
  const history = [
    sess('2026-12-01', 'kg', [
      { id: 'squat', name: 'Squat gobelet', mode: 'reps', loaded: true, log: [{ reps: 8, weight: 20 }, { reps: 6, weight: 24 }] },
      { id: 'gainage', name: 'Gainage', mode: 'time', log: [{ seconds: 40 }] },
      { id: 'tractions', name: 'Tractions', mode: 'reps', log: [{ reps: 6 }] },
    ]),
    sess('2026-12-08', 'kg', [
      { id: 'squat', name: 'Squat gobelet', mode: 'reps', loaded: true, log: [{ reps: 5, weight: 22 }] },
      { id: 'gainage', name: 'Gainage', mode: 'time', log: [{ seconds: 55 }] },
      { id: 'tractions', name: 'Tractions', mode: 'reps', log: [{ reps: 6 }] },
    ]),
  ];
  const r = personalRecords(history);
  assert.strictEqual(r.map((x) => x.name).join(), 'Gainage,Squat gobelet,Tractions', 'triés par nom');
  const by = Object.fromEntries(r.map((x) => [x.id, x]));
  assert.strictEqual(`${by.squat.text}|${by.squat.date}`, '24 kg × 6|2026-12-01');
  assert.strictEqual(`${by.gainage.text}|${by.gainage.date}`, '55 s|2026-12-08');
  assert.strictEqual(`${by.tractions.text}|${by.tractions.date}`, '6 reps|2026-12-01', 'égalité : la première fois compte');
  assert.strictEqual(by.squat.sessions, 2);
  assert.strictEqual(personalRecords([]).length, 0);
});

test('fiche exercice : record, dernière fois et nombre de séances', () => {
  const { exerciseFacts } = loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'summary.js', 'strength.js', 'history.js'], ['exerciseFacts']);
  const h = [
    sess('2026-12-01', 'kg', [{ id: 'squat', name: 'Squat', mode: 'reps', loaded: true, log: [{ reps: 5, weight: 80 }, { reps: 5, weight: 85 }] }]),
    sess('2026-12-08', 'kg', [{ id: 'squat', name: 'Squat', mode: 'reps', loaded: true, log: [{ reps: 5, weight: 82.5 }, { reps: 4, weight: 82.5 }] },
      { id: 'planche', name: 'Planche', mode: 'time', log: [{ seconds: 45 }] }]),
  ];
  const f = exerciseFacts(h);
  const sq = f.get('squat');
  assert.strictEqual(sq.record, '85 kg × 5');
  assert.strictEqual(sq.recordDate, '2026-12-01');
  assert.strictEqual(sq.lastDate, '2026-12-08');
  assert.strictEqual(sq.last, '5×82,5 · 4×82,5 kg');
  assert.strictEqual(sq.sessions, 2);
  assert.strictEqual(f.get('planche').last, '45 s');
  assert.strictEqual(f.get('inconnu'), undefined);
});

test('fiche exercice : max estimé et charges en % pour les exercices chargés', () => {
  const { exerciseFacts } = loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'summary.js', 'strength.js', 'history.js'], ['exerciseFacts']);
  const h = [
    sess('2026-12-01', 'kg', [{ id: 'squat', name: 'Squat', mode: 'reps', loaded: true, log: [{ reps: 5, weight: 85 }, { reps: 15, weight: 70 }] }]),
    sess('2026-12-08', 'kg', [{ id: 'squat', name: 'Squat', mode: 'reps', loaded: true, log: [{ reps: 5, weight: 82.5 }] },
      { id: 'tractions', name: 'Tractions', mode: 'reps', log: [{ reps: 8 }] }]),
  ];
  const f = exerciseFacts(h);
  const m = f.get('squat').max;
  // 85 × 5 (Epley) ≈ 99,2 ; la série de 15 n'est pas comptée (trop longue pour estimer).
  assert.strictEqual(m.value, 99);
  assert.strictEqual(m.unit, 'kg');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(m.loads)), [[90, 90], [80, 80], [70, 70]]);
  assert.strictEqual(f.get('tractions').max, null);
  // en livres : max à la livre près, charges à 5 lb près
  const lb = exerciseFacts([sess('2026-12-01', 'lb', [{ id: 'squat', name: 'Squat', mode: 'reps', loaded: true, log: [{ reps: 3, weight: 200 }] }])]).get('squat').max;
  assert.strictEqual(lb.value, 220);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(lb.loads)), [[90, 200], [80, 175], [70, 155]]);
});

test('setsText : séries identiques regroupées, sinon le détail', () => {
  const { setsText } = loadScripts(['settings.js', 'generator.js', 'mat.js', 'weight.js', 'summary.js', 'history.js'], ['setsText']);
  const x4 = (l) => [l, l, l, l];
  assert.strictEqual(setsText(x4({ reps: 8, weight: 22.5 }), 'kg'), '4 × 8 à 22,5 kg');
  assert.strictEqual(setsText(x4({ seconds: 40 }), 'kg'), '4 × 40 s');
  assert.strictEqual(setsText(x4({ reps: 10 }), 'kg'), '4 × 10');
  assert.strictEqual(setsText([{ reps: 5, weight: 82.5 }, { reps: 4, weight: 82.5 }], 'kg'), '5×82,5 · 4×82,5 kg');
  assert.strictEqual(setsText([{ seconds: 45 }], 'kg'), '45 s');
});
