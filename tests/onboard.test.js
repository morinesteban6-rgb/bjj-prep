const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const O = () => loadScripts(['settings.js', 'onboard.js'], ['sanitizeSettings', 'onboardNeeded', 'finishOnboarding', 'ONBOARD_STEPS', 'onboardCanContinue']);

test('réglages du profil : ancienneté, âge, taille', () => {
  const { sanitizeSettings } = O();
  const d = sanitizeSettings(null);
  assert.strictEqual([d.bjjSince, d.ageGroup, d.height].join(), ',,');
  const s = sanitizeSettings({ bjjSince: '2a5a', ageGroup: '30_39', height: 178 });
  assert.strictEqual([s.bjjSince, s.ageGroup, s.height].join(), '2a5a,30_39,178');
  const bad = sanitizeSettings({ bjjSince: 'x', ageGroup: 'y', height: 40 });
  assert.strictEqual([bad.bjjSince, bad.ageGroup, bad.height].join(), ',,');
  assert.strictEqual(sanitizeSettings({ height: 300 }).height, null);
});

test('les questions de départ ne s\'affichent qu\'au tout premier lancement', () => {
  const { sanitizeSettings, onboardNeeded } = O();
  const fresh = sanitizeSettings(null);
  assert.strictEqual(onboardNeeded(fresh, [], []), true);
  assert.strictEqual(onboardNeeded({ ...fresh, configured: true }, [], []), false);
  assert.strictEqual(onboardNeeded(fresh, [{ date: '2026-12-01' }], []), false, 'quelqu\'un qui a déjà des séances');
  assert.strictEqual(onboardNeeded(fresh, [], [{ date: '2026-12-01' }]), false);
});

test('fin des questions : réponses gardées, niveau déduit de l\'ancienneté, appli configurée', () => {
  const { sanitizeSettings, finishOnboarding } = O();
  const s = finishOnboarding(sanitizeSettings(null), {
    bjjSince: 'lt6m', standard: 'f', ageGroup: '18_29', height: 165, bodyweight: 58, unit: 'kg',
    bjjDays: ['mar', 'jeu'], equipment: ['halteres'], sensitiveZones: ['genoux'],
  });
  assert.strictEqual(s.configured, true);
  assert.strictEqual([s.bjjSince, s.standard, s.ageGroup, s.height, s.bodyweight, s.level].join(), 'lt6m,f,18_29,165,58,debutant');
  assert.strictEqual(s.bjjDays.join(), 'mar,jeu');
  assert.strictEqual(finishOnboarding(sanitizeSettings(null), { bjjSince: '6m2a' }).level, 'intermediaire');
  assert.strictEqual(finishOnboarding(sanitizeSettings(null), { bjjSince: 'gt5a' }).level, 'avance');
  const junk = finishOnboarding(sanitizeSettings(null), { height: 'abc', bodyweight: 2, standard: 'z' });
  assert.strictEqual([junk.height, junk.bodyweight, junk.standard].join(), ',,h');
});

test('étapes : les questions obligatoires attendent une réponse, les autres peuvent être passées', () => {
  const { ONBOARD_STEPS, onboardCanContinue } = O();
  const keys = ONBOARD_STEPS.map((s) => s.key);
  assert.strictEqual(keys.join(), 'bjjSince,standard,ageGroup,height,bodyweight,bjjDays,equipment,sensitiveZones');
  const since = ONBOARD_STEPS.find((s) => s.key === 'bjjSince');
  assert.strictEqual(onboardCanContinue(since, {}), false);
  assert.strictEqual(onboardCanContinue(since, { bjjSince: 'lt6m' }), true);
  const height = ONBOARD_STEPS.find((s) => s.key === 'height');
  assert.strictEqual(onboardCanContinue(height, {}), true, 'facultatif');
  assert.strictEqual(onboardCanContinue(height, { height: 20 }), false, 'valeur tapée mais fausse');
  assert.strictEqual(onboardCanContinue(height, { height: 180 }), true);
});
