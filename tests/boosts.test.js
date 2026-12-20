const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'exercises.js', 'generator.js', 'history.js', 'summary.js', 'mat.js', 'ranks.js', 'strength.js', 'rewards.js', 'streak.js', 'chests.js', 'backup.js'];
const B = () => loadScripts(FILES, ['activityMult', 'gameState', 'sessionXP', 'sanitizeChests', 'buyBoost', 'activateBoost', 'takeBoost', 'BOOSTS', 'coinsOf',
  'dayStreak', 'restoreOffer', 'sanitizeSettings', 'DEFAULT_SETTINGS', 'cleanMat', 'cleanSession', 'buyRestore']);
const plain = (x) => JSON.parse(JSON.stringify(x));
const ses = (date, extra = {}) => ({ date, startedAt: new Date(date + 'T10:00:00').getTime(), unit: 'kg', exercises: [{ id: 'tractions', cat: 'tirage', log: [{ reps: 5 }, { reps: 5 }] }], ...extra });

test('gourde d\'XP : la séance boostée compte double ou triple (pas cumulé avec l\'XP doublée surprise)', () => {
  const { activityMult, gameState, sessionXP, sanitizeSettings } = B();
  const settings = sanitizeSettings({});
  const day = '2026-12-10';
  assert.strictEqual(activityMult(ses(day)), 1);
  assert.strictEqual(activityMult(ses(day, { boost: 3 })), 3);
  assert.strictEqual(activityMult(ses('2026-12-20', { boost: 2 })), 2, 'jour doublé + gourde x2 = x2');
  const today = new Date(2026, 11, 11);
  const base = gameState(settings, [ses(day)], [], today).xp;
  const boosted = gameState(settings, [ses(day, { boost: 2 })], [], today).xp;
  assert.strictEqual(boosted - base, sessionXP(ses(day)));
});

test('gourdes : achat, activation pour la prochaine activité, une seule active', () => {
  const { sanitizeChests, buyBoost, activateBoost, takeBoost, BOOSTS, coinsOf } = B();
  const xp = 50 * 5000;
  let s = sanitizeChests(null);
  s = buyBoost(s, 0, xp, 'x2');
  assert.strictEqual(s.boosts.x2, 1);
  assert.strictEqual(coinsOf(s, 0, xp), 5000 - BOOSTS.x2.price);
  assert.strictEqual(coinsOf(sanitizeChests(plain(s)), 0, xp), 5000 - BOOSTS.x2.price, 'gardé à l\'enregistrement');
  assert.strictEqual(buyBoost(s, 0, 0, 'x3'), null, 'pas assez de pièces');
  assert.strictEqual(activateBoost(s, 'x3'), null, 'pas de gourde x3');
  s = activateBoost(s, 'x2');
  assert.strictEqual(s.boostOn, 2);
  assert.strictEqual(s.boosts.x2, 0);
  assert.strictEqual(sanitizeChests(plain(s)).boostOn, 2);
  assert.strictEqual(activateBoost(buyBoost(s, 0, xp, 'x3'), 'x3'), null, 'déjà une gourde active');
  const t = takeBoost(s);
  assert.strictEqual(t.mult, 2);
  assert.strictEqual(t.state.boostOn, null);
  assert.strictEqual(takeBoost(t.state).mult, 1);
});

test('la gourde reste sur l\'activité enregistrée (import, modification)', () => {
  const { cleanMat, cleanSession } = B();
  assert.strictEqual(cleanMat({ date: '2026-12-10', minutes: 60, type: 'cours', boost: 3 }).boost, 3);
  assert.ok(!('boost' in cleanMat({ date: '2026-12-10', minutes: 60, type: 'cours', boost: 9 })));
  assert.strictEqual(cleanSession(ses('2026-12-10', { boost: 2 })).boost, 2);
});

test('rallumer la flamme : rattrape les jours ratés récents si une flamme d\'au moins 3 jours s\'est éteinte', () => {
  const { restoreOffer, dayStreak, sanitizeSettings, sanitizeChests, buyRestore, coinsOf } = B();
  const settings = sanitizeSettings({});
  const today = new Date(2026, 11, 20);
  // 10 jours d'affilée du 5 au 14, puis plus rien (le gel du départ a pris le 15)
  const history = Array.from({ length: 10 }, (_, k) => ses(`2026-12-${String(5 + k).padStart(2, '0')}`));
  history.push(ses('2026-12-19'));
  assert.strictEqual(dayStreak(history, [], settings, today).current, 1);
  const offer = restoreOffer(history, [], settings, today);
  assert.deepStrictEqual(plain(offer.days), ['2026-12-18', '2026-12-17'], 'le moins de jours possible');
  const fixed = sanitizeSettings({ flameRepairs: offer.days });
  assert.strictEqual(dayStreak(history, [], fixed, today).current, offer.streak);
  assert.ok(offer.streak >= 15);
  assert.ok(offer.price >= 20 && offer.price <= 200 && Number.isInteger(offer.price));
  assert.strictEqual(restoreOffer(history, [], fixed, today), null, 'déjà rallumée');
  // trop de jours ratés : plus possible
  assert.strictEqual(restoreOffer(history.slice(0, 10), [], settings, new Date(2026, 11, 30)), null);
  // flamme qui n'a jamais été grande : rien à rallumer
  assert.strictEqual(restoreOffer([ses('2026-12-14'), ses('2026-12-19')], [], settings, today), null);
  const xp = 50 * 3000;
  const s = buyRestore(sanitizeChests(null), 0, xp, offer.price);
  assert.strictEqual(coinsOf(sanitizeChests(plain(s)), 0, xp), 3000 - offer.price);
  assert.strictEqual(buyRestore(sanitizeChests(null), 0, 0, offer.price), null);
});
