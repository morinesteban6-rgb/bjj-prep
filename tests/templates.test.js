const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const T = () => loadScripts(['settings.js', 'exercises.js', 'generator.js', 'templates.js'],
  ['cleanTemplates', 'loadTemplates', 'saveTemplate', 'deleteTemplate', 'templateSession', 'newTemplateItem', 'localStorage']);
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
