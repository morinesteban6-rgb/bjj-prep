const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const G = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'],
  ['generateSession', 'programFor', 'swapItem', 'estimateMinutes', 'PROGRAM_PATTERNS', 'EXERCISES', 'exerciseIssues']);
const base = (extra = {}) => ({ bjjDays: [], prepDays: ['lun', 'jeu'], equipment: ['halteres', 'barre', 'banc', 'traction'], level: 'intermediaire', sensitiveZones: [], excluded: [], unit: 'kg', configured: true, ...extra });
const FORCE = ['jambes', 'poussee', 'tirage'];
const force = (s) => s.blocks.flatMap((b) => b.items).filter((it) => FORCE.includes(it.ex.cat)).map((it) => it.ex.id);
const jour = (y, m, d) => new Date(y, m - 1, d, 10);

test('programme : le même jour de la semaine garde les mêmes exos de force pendant 4 semaines', () => {
  const { generateSession, programFor } = G();
  const st = base();
  let lundi = jour(2026, 12, 7);
  while (programFor(st, lundi).week !== 1) lundi = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + 7, 10);
  const plus = (n) => new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + n, 10);
  const s1 = force(generateSession(st, lundi));
  assert.strictEqual(s1.length, 3);
  for (const w of [1, 2, 3]) {
    assert.deepStrictEqual([...force(generateSession(st, plus(7 * w)))], [...s1], `semaine ${w + 1}`);
    assert.strictEqual(programFor(st, plus(7 * w)).week, w + 1);
  }
  assert.strictEqual(programFor(st, plus(28)).week, 1, 'nouveau bloc');
  const b = force(generateSession(st, plus(3)));
  assert.notDeepStrictEqual([...b], [...s1], 'jeudi : l\'autre séance');
});

test('programme : A et B alternent, et travaillent des mouvements différents', () => {
  const { programFor, generateSession, PROGRAM_PATTERNS } = G();
  const st = base();
  assert.deepStrictEqual([programFor(st, jour(2026, 12, 7)).letter, programFor(st, jour(2026, 12, 10)).letter], ['A', 'B']);
  for (const [d, k] of [[7, 0], [10, 1]]) {
    const ids = force(generateSession(st, jour(2026, 12, d)));
    FORCE.forEach((cat, i) => assert.ok(PROGRAM_PATTERNS[cat][k].includes(ids[i]), `${cat} ${ids[i]}`));
  }
  // Un nombre impair de séances par semaine : la semaine suivante commence par l'autre lettre.
  const trois = base({ prepDays: ['lun', 'mer', 'ven'] });
  assert.notStrictEqual(programFor(trois, jour(2026, 12, 7)).letter, programFor(trois, jour(2026, 12, 14)).letter);
});

test('programme : avec des charges, la force se fait avec des charges ; sans matériel, au poids du corps', () => {
  const { generateSession } = G();
  for (let d = 7; d < 35; d++) {
    const s = generateSession(base({ prepDays: ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] }), jour(2026, 12, d));
    const it = s.blocks.flatMap((b) => b.items).filter((x) => ['jambes', 'poussee'].includes(x.ex.cat));
    assert.ok(it.every((x) => x.ex.loaded), it.map((x) => x.ex.id).join());
    const nu = generateSession(base({ equipment: [], prepDays: [] }), jour(2026, 12, d));
    assert.ok(nu.blocks.flatMap((b) => b.items).every((x) => !x.ex.equip.length));
  }
});

test('programme : à la salle, les machines de force peuvent être proposées, jamais les autres exercices du catalogue', () => {
  const { generateSession, PROGRAM_PATTERNS, EXERCISES } = G();
  const st = base({ equipment: ['salle'], prepDays: ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] });
  const ok = new Set(Object.values(PROGRAM_PATTERNS).flat(2));
  const vus = new Set();
  for (let d = 0; d < 80; d++) {
    for (const b of generateSession(st, jour(2026, 12, 1 + d)).blocks) for (const it of b.items) if (it.ex.catalog) { assert.ok(ok.has(it.ex.id), it.ex.id); vus.add(it.ex.id); }
  }
  assert.ok(vus.size >= 3, [...vus].join());
  const ids = new Set(EXERCISES.map((e) => e.id));
  for (const id of ok) assert.ok(ids.has(id), id);
});

test('programme : un exercice exclu ou une zone à ménager change le choix, sans trou', () => {
  const { generateSession, exerciseIssues } = G();
  const d = jour(2026, 12, 7);
  const st = base();
  const avant = force(generateSession(st, d));
  const st2 = base({ excluded: [avant[0]], sensitiveZones: ['epaules'] });
  const s = generateSession(st2, d);
  assert.ok(!force(s).includes(avant[0]));
  assert.ok(s.blocks.flatMap((b) => b.items).every((it) => !exerciseIssues(it.ex, st2).length));
  assert.strictEqual(force(s).length, 3);
});

test('« Autre séance » change vraiment les exercices', () => {
  const { generateSession } = G();
  const d = jour(2026, 12, 7);
  const ids = (n) => generateSession(base(), d, n).blocks.flatMap((b) => b.items).map((it) => it.ex.id).join();
  assert.ok(new Set([0, 1, 2, 3, 4, 5].map(ids)).size >= 4);
});

test('durée estimée : un exercice « par côté » compte deux fois', () => {
  const { estimateMinutes } = G();
  const it = { sets: 4, reps: 10, rest: 90 };
  const min = (x) => estimateMinutes([{ items: [x, x, x] }]);
  assert.ok(min({ ...it, perSide: true }) > min(it));
});

test('ordre logique : l\'explosif avant la force, le grip après les tirages', () => {
  const { generateSession } = G();
  const cats = generateSession(base(), jour(2026, 12, 7)).blocks.flatMap((b) => b.items).map((it) => it.ex.cat);
  assert.ok(cats.indexOf('puissance') < cats.indexOf('jambes'), cats.join());
  assert.ok(cats.indexOf('grip') > cats.indexOf('tirage'), cats.join());
});

test('jours de force automatiques : jamais deux jours de suite, 3 par semaine au plus, loin du JJB', () => {
  const { trainDays, weekPlan } = loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['trainDays', 'weekPlan']);
  const W = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
  for (let m = 0; m < 128; m++) {
    const bjjDays = W.filter((d, i) => m & (1 << i));
    const t = trainDays({ bjjDays, prepDays: [] });
    assert.ok(t.length <= (bjjDays.length >= 4 ? 2 : 3), t.join());
    assert.ok(t.length >= Math.min(1, 7 - bjjDays.length));
    for (const d of t) {
      assert.ok(!bjjDays.includes(d));
      assert.ok(!t.includes(W[(W.indexOf(d) + 1) % 7]), `${bjjDays} : ${t}`);
    }
  }
  assert.strictEqual(trainDays({ bjjDays: [], prepDays: [] }).length, 3);
  assert.deepStrictEqual([...trainDays({ bjjDays: ['lun', 'mer'], prepDays: [] })], ['mar', 'jeu', 'sam']);
  assert.deepStrictEqual([...trainDays({ bjjDays: ['lun'], prepDays: ['lun', 'mar', 'mer'] })], ['mar', 'mer'], 'jours choisis : respectés');
  const types = weekPlan(base({ prepDays: [] }), jour(2026, 12, 7)).map((d) => d.type);
  assert.strictEqual(types.filter((t) => t === 'complete').length, 3);
  assert.strictEqual(types.filter((t) => t === 'legere').length, 4);
});

test('jour de récup : on peut quand même demander la force, et c\'est la prochaine séance du programme', () => {
  const { generateSession, programFor, trainDays, weekPlan } = loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['generateSession', 'programFor', 'trainDays', 'weekPlan']);
  const st = base({ prepDays: [] });
  const W = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
  const i = W.findIndex((d) => !trainDays(st).includes(d));
  const off = jour(2026, 12, 7 + i);
  const s = generateSession(st, off);
  assert.strictEqual(s.type, 'legere');
  assert.strictEqual(s.recup, true);
  const f = generateSession(st, off, 0, true);
  assert.strictEqual(f.type, 'complete');
  assert.strictEqual(f.program.letter, programFor(st, jour(2026, 12, 8 + i)).letter, 'même séance que demain');
  assert.strictEqual(weekPlan(st, off, true)[0].type, 'complete');
  assert.strictEqual(generateSession(base({ prepDays: [], bjjDays: ['lun'] }), jour(2026, 12, 7), 0, true).type, 'legere', 'jour de JJB : toujours léger');
});
