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

test('mascotte 3D : chaque coiffure, accessoire et pose a son image, le tout léger', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { AVATAR_STYLES, MASCOT_POSES, MASCOT_VICTORY, mascotBodyRecipe, mascotHeadRecipe, SHOP_ITEMS } = loadScripts(['settings.js', 'figure.js', 'chests.js', 'mascot.js'],
    ['AVATAR_STYLES', 'MASCOT_POSES', 'MASCOT_VICTORY', 'mascotBodyRecipe', 'mascotHeadRecipe', 'SHOP_ITEMS']);
  const dir = path.join(__dirname, '..', 'assets', 'mascotte');
  const need = new Set();
  const add = (list) => { for (const r of list) { need.add(`${r.file}.webp`); if (r.masked) need.add(`${r.file}-masque.webp`); } };
  for (const pose of [...Object.values(MASCOT_POSES), ...Object.values(MASCOT_VICTORY)]) for (const nogi of [true, false]) add(mascotBodyRecipe({ pose, nogi, chain: true }));
  const accs = [null, ...SHOP_ITEMS.filter((i) => i.kind === 'acc').map((i) => i.id)];
  for (const { id } of AVATAR_STYLES) for (const acc of accs) add(mascotHeadRecipe({ style: id, beard: 'courte', band: '#e4002b', acc }));
  let total = 0;
  for (const f of need) total += fs.statSync(path.join(dir, f)).size;
  assert.ok(total < 3 * 1024 * 1024, Math.round(total / 1024) + ' Ko');
  // Chaque accessoire de la boutique se voit.
  for (const acc of accs.filter(Boolean)) {
    const files = [...mascotHeadRecipe({ style: 'court', acc }), ...mascotBodyRecipe({ pose: 'idle', chain: acc === 'chaine' })].map((r) => r.file);
    assert.ok(files.includes(acc), acc);
  }
});

test('mascotte : barbe au choix, visage de près pour la photo', () => {
  const { sanitizeAvatar, mascotSvg } = M();
  assert.strictEqual(sanitizeAvatar({ style: 'court' }).beard, 'courte');
  assert.strictEqual(sanitizeAvatar({ style: 'long' }).beard, 'sans', 'anciens persos aux cheveux longs');
  assert.strictEqual(sanitizeAvatar({ style: 'long', beard: 'courte' }).beard, 'courte');
  assert.notStrictEqual(mascotSvg(null, 'blanche', null, 'idle', 'x', 'buste').match(/viewBox="[^"]+"/)[0], mascotSvg(null, 'blanche', null).match(/viewBox="[^"]+"/)[0]);
  assert.ok(!mascotSvg(null, 'blanche', { gi: { front: '"><script>' } }).includes('<script'));
});
