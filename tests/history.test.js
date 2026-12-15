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
