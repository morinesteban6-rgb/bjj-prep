const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const M = () => loadScripts(['settings.js', 'figure.js', 'mascot.js'], ['sanitizeAvatar', 'DEFAULT_AVATAR', 'AVATAR_SKINS', 'AVATAR_HAIR_COLORS', 'AVATAR_EYES', 'AVATAR_STYLES', 'mascotSvg', 'sanitizeSettings']);

test('apparence : valeurs sûres même abîmées', () => {
  const { sanitizeAvatar, DEFAULT_AVATAR } = M();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(sanitizeAvatar(null))), JSON.parse(JSON.stringify(DEFAULT_AVATAR)));
  const a = sanitizeAvatar({ skin: 'fonce', hair: 'roux', style: 'long', eyes: 'vert', extra: 1 });
  assert.strictEqual([a.skin, a.hair, a.style, a.eyes].join(), 'fonce,roux,long,vert');
  assert.strictEqual(a.extra, undefined);
  const b = sanitizeAvatar({ skin: '<script>', hair: 5, style: 'nimporte', eyes: null });
  assert.strictEqual([b.skin, b.hair, b.style, b.eyes].join(), [DEFAULT_AVATAR.skin, DEFAULT_AVATAR.hair, DEFAULT_AVATAR.style, DEFAULT_AVATAR.eyes].join());
});

test('apparence gardée dans les réglages', () => {
  const { sanitizeSettings } = M();
  assert.strictEqual(sanitizeSettings({}).avatar, null);
  assert.strictEqual(sanitizeSettings({ avatar: { skin: 'brun' } }).avatar.skin, 'brun');
});

test('la mascotte porte ses couleurs, sa ceinture et sa tenue', () => {
  const { mascotSvg, AVATAR_SKINS, AVATAR_HAIR_COLORS, AVATAR_EYES } = M();
  const av = { skin: 'brun', hair: 'roux', style: 'chignon', eyes: 'vert' };
  const col = (list, id) => list.find((x) => x.id === id).color;
  const svg = mascotSvg(av, 'bleue', null, 'idle', 'Ton personnage');
  for (const c of [col(AVATAR_SKINS, 'brun'), col(AVATAR_HAIR_COLORS, 'roux'), col(AVATAR_EYES, 'vert'), '#1d3bff']) assert.ok(svg.includes(c), c);
  assert.ok(svg.includes('aria-label="Ton personnage"'));
  assert.ok(svg.includes('data-pose="idle"'));
  const nogi = mascotSvg(av, 'bleue', { gi: { front: '#e4002b', back: '#a3001f', nogi: true, shorts: '#222222' }, band: '#ffe14d' }, 'victoire');
  assert.ok(!nogi.includes('class="m-belt"'), 'pas de ceinture en no-gi');
  assert.ok(nogi.includes('#ffe14d') && nogi.includes('#e4002b'));
  assert.notStrictEqual(mascotSvg(av, 'blanche', null, 'victoire'), mascotSvg(av, 'blanche', null, 'idle'));
  // pose inconnue : pose normale ; ceinture inconnue : blanche
  assert.ok(mascotSvg(null, 'nimporte', null, 'zzz').includes('data-pose="idle"'));
});

test('le perso créé à l\'accueil part dans les réglages', () => {
  const { finishOnboarding } = loadScripts(['settings.js', 'figure.js', 'mascot.js', 'onboard.js'], ['finishOnboarding']);
  const s = finishOnboarding({}, { avatar: { skin: 'brun', style: 'long', hair: 'nimporte' } });
  assert.strictEqual([s.avatar.skin, s.avatar.style, s.avatar.hair].join(), 'brun,long,brun');
});
