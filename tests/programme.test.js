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
