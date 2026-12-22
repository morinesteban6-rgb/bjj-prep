const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const J = (x) => JSON.parse(JSON.stringify(x));
const C = () => loadScripts(['settings.js', 'exercises.js', 'generator.js', 'expicker.js'],
  ['EXERCISES', 'CATEGORIES', 'OPTIONS', 'sanitizeSettings', 'generateSession', 'PROGRAM_IDS', 'catalogFor', 'searchExercises', 'PLACES']);

test('le catalogue : ids uniques, catégories connues, gros choix salle et poids du corps', () => {
  const { EXERCISES, CATEGORIES } = C();
  const ids = EXERCISES.map((e) => e.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  const cats = new Set(CATEGORIES.map((c) => c[0]));
  for (const e of EXERCISES) {
    assert.ok(cats.has(e.cat), e.id);
    assert.ok(e.cues.length >= 2 && e.bjj, e.id);
  }
  assert.ok(EXERCISES.filter((e) => e.equip.some((g) => g.includes('salle'))).length >= 30, 'machines de salle');
  assert.ok(EXERCISES.filter((e) => e.equip.length === 0).length >= 50, 'poids du corps');
});

test('la salle est un matériel au choix dans les réglages', () => {
  const { OPTIONS, sanitizeSettings } = C();
  assert.ok(OPTIONS.equipment.some(([k]) => k === 'salle'));
  assert.deepStrictEqual(J(sanitizeSettings({ equipment: ['salle'] }).equipment), ['salle']);
});

test('le générateur ne tire du catalogue que les machines du programme', () => {
  const { generateSession, sanitizeSettings, EXERCISES, PROGRAM_IDS } = C();
  const all = ['halteres', 'kettlebell', 'barre', 'banc', 'traction', 'elastiques', 'anneaux', 'corde', 'salle'];
  const s = sanitizeSettings({ equipment: all, level: 'avance', bjjDays: [], prepDays: ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] });
  const cat = new Set(EXERCISES.filter((e) => e.catalog && !PROGRAM_IDS.has(e.id)).map((e) => e.id));
  for (let d = 1; d <= 28; d++) {
    for (let sh = 0; sh < 3; sh++) {
      const ses = generateSession(s, new Date(2026, 11, d, 12), sh);
      for (const b of ses.blocks) for (const it of b.items) assert.ok(!cat.has(it.ex.id), it.ex.id);
    }
  }
});

test('catalogFor : salle = tout, poids du corps = sans matériel, exclus retirés', () => {
  const { catalogFor, sanitizeSettings, PLACES } = C();
  assert.deepStrictEqual(J(PLACES.map((p) => p[0])), ['salle', 'pdc']);
  const s = sanitizeSettings({ equipment: [] });
  const salle = catalogFor('salle', s);
  const pdc = catalogFor('pdc', s);
  assert.ok(salle.some((e) => e.id === 'presse_cuisses'));
  assert.ok(salle.some((e) => e.id === 'pompes'));
  assert.ok(pdc.every((e) => e.equip.length === 0));
  assert.ok(pdc.some((e) => e.id === 'pompes_diamant'));
  assert.ok(!pdc.some((e) => e.id === 'presse_cuisses'));
  const ex = sanitizeSettings({ excluded: ['pompes'] });
  assert.ok(!catalogFor('pdc', ex).some((e) => e.id === 'pompes'));
});

test('searchExercises : sans accents ni majuscules, filtre de famille', () => {
  const { catalogFor, searchExercises, sanitizeSettings } = C();
  const list = catalogFor('salle', sanitizeSettings({}));
  const r = searchExercises(list, 'develop', 'tout').map((e) => e.id);
  assert.ok(r.includes('developpe_incline') && r.includes('developpe_couche'));
  assert.ok(searchExercises(list, 'PRESSE', 'tout').some((e) => e.id === 'presse_cuisses'));
  const legs = searchExercises(list, '', 'jambes');
  assert.ok(legs.length > 10 && legs.every((e) => e.cat === 'jambes'));
  assert.strictEqual(searchExercises(list, 'zzzz', 'tout').length, 0);
});
