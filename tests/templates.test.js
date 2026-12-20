const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const T = () => loadScripts(['settings.js', 'exercises.js', 'generator.js', 'templates.js'],
  ['cleanTemplates', 'loadTemplates', 'saveTemplate', 'deleteTemplate', 'templateSession', 'newTemplateItem', 'templateFromEntry', 'templateFromSession', 'localStorage']);
const base = { bjjDays: [], equipment: ['halteres', 'traction'], level: 'intermediaire', sensitiveZones: [], unit: 'kg', restPace: 'normal', configured: true };
const day = new Date(2026, 11, 18, 10);

test('modèles : nettoyage (nom, exercices connus, bornes)', () => {
  const { cleanTemplates } = T();
  const out = cleanTemplates([
    { id: 'tpl-1', name: '  Haut du corps  ', items: [{ id: 'tractions', sets: 4, amount: 8 }, { id: 'inconnu', sets: 3, amount: 5 }, { id: 'planche', sets: 99, amount: 9999 }] },
    { id: 'tpl-2', name: '', items: [{ id: 'tractions', sets: 3, amount: 5 }] },
    { id: 'tpl-3', name: 'Vide', items: [] },
    'abîmé',
  ]);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].name, 'Haut du corps');
  assert.strictEqual(JSON.stringify(out[0].items), JSON.stringify([{ id: 'tractions', sets: 4, amount: 8 }, { id: 'planche', sets: 10, amount: 600 }]));
  assert.strictEqual(cleanTemplates(null).length, 0);
});

test('modèles : créer, modifier, supprimer', () => {
  const { saveTemplate, loadTemplates, deleteTemplate } = T();
  const a = saveTemplate({ name: 'Jambes', items: [{ id: 'tractions', sets: 3, amount: 6 }] }, 1000);
  assert.strictEqual(a.id, 'tpl-1000');
  saveTemplate({ id: a.id, name: 'Jambes lourdes', items: a.items });
  assert.strictEqual(loadTemplates().map((t) => t.name).join(), 'Jambes lourdes');
  assert.throws(() => saveTemplate({ name: '', items: a.items }), /nom/i);
  assert.throws(() => saveTemplate({ name: 'X', items: [] }), /exercice/i);
  deleteTemplate(a.id);
  assert.strictEqual(loadTemplates().length, 0);
});

test('modèles : dosage proposé pour un nouvel exercice', () => {
  const { newTemplateItem } = T();
  const t = newTemplateItem('planche', base);
  assert.strictEqual(t.id, 'planche'); assert.strictEqual(t.sets, 4); assert.strictEqual(t.amount, 40);
  assert.strictEqual(newTemplateItem('tractions', base).amount, 6, 'répétitions fixées par l\'exercice');
});

test('modèles : séance à lancer', () => {
  const { templateSession } = T();
  const s = templateSession({ id: 'tpl-1', name: 'Haut du corps', items: [{ id: 'tractions', sets: 4, amount: 8 }, { id: 'planche', sets: 2, amount: 45 }] }, base, day);
  const items = s.blocks.flatMap((b) => b.items);
  assert.strictEqual(s.label, 'Haut du corps');
  assert.strictEqual(s.date, '2026-12-18');
  assert.strictEqual(items.map((it) => `${it.ex.id}:${it.sets}:${it.reps || it.seconds}`).join(), 'tractions:4:8,planche:2:45');
  assert.ok(items[0].rest > 0);
  assert.ok(s.minutes >= 5);
});

test('modèles : garder une séance (historique ou du jour) comme séance perso', () => {
  const { templateFromEntry, templateFromSession, loadTemplates, __context } = T();
  const entry = { date: '2026-12-10', label: 'Prépa complète', exercises: [
    { id: 'tractions', log: [{ reps: 6 }, { reps: 5 }], sets: 3, target: 6 },
    { id: 'planche', log: [{ seconds: 40 }], target: 40 },
    { id: 'inconnu', log: [{ reps: 1 }], sets: 2, target: 3 },
  ] };
  const t = templateFromEntry(entry, 'Mardi force', 500);
  assert.strictEqual(t.name, 'Mardi force');
  assert.strictEqual(JSON.stringify(t.items), JSON.stringify([{ id: 'tractions', sets: 3, amount: 6 }, { id: 'planche', sets: 1, amount: 40 }]));
  assert.strictEqual(loadTemplates().length, 1);
  const sess = { blocks: [{ title: 'A', items: [{ ex: { id: 'planche' }, sets: 2, seconds: 30 }] }, { title: 'B', items: [{ ex: { id: 'tractions' }, sets: 4, reps: 6 }] }] };
  const t2 = templateFromSession(sess, 'Du jour', 600);
  assert.strictEqual(JSON.stringify(t2.items), JSON.stringify([{ id: 'planche', sets: 2, amount: 30 }, { id: 'tractions', sets: 4, amount: 6 }]));
  assert.throws(() => templateFromEntry({ exercises: [{ id: 'inconnu', sets: 1, target: 1 }] }, 'X', 700), /exercice/);
  assert.ok(__context);
});

test('séance perso : le lieu (salle / poids du corps) est gardé, sinon deviné des exercices', () => {
  const { cleanTemplate, templatePlace } = loadScripts(['settings.js', 'exercises.js', 'generator.js', 'templates.js'], ['cleanTemplate', 'templatePlace']);
  const base = { id: 'a', name: 'Jambes', items: [{ id: 'squat_pdc', sets: 3, amount: 10 }] };
  assert.strictEqual(cleanTemplate({ ...base, place: 'pdc' }).place, 'pdc');
  assert.strictEqual(cleanTemplate({ ...base, place: 'salle' }).place, 'salle');
  assert.strictEqual(cleanTemplate({ ...base, place: 'plage' }).place, undefined);
  assert.strictEqual(templatePlace(cleanTemplate(base)), 'pdc');
  assert.strictEqual(templatePlace({ ...base, items: [{ id: 'presse_cuisses', sets: 3, amount: 10 }] }), 'salle');
  assert.strictEqual(templatePlace({ ...base, place: 'salle' }), 'salle');
});
