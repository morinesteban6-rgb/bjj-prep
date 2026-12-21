const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const T = () => loadScripts(['settings.js', 'generator.js', 'chests.js', 'themes.js'], ['SHOP_ITEMS', 'THEMES', 'themeVars', 'sanitizeChests', 'buyItem', 'rarityOf', 'WEARABLE']);

// Contraste WCAG entre deux couleurs #rrggbb.
const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('thèmes : chaque thème du catalogue a toutes ses couleurs', () => {
  const { SHOP_ITEMS, THEMES } = T();
  const themes = SHOP_ITEMS.filter((i) => i.kind === 'theme');
  assert.ok(themes.length >= 10);
  assert.deepStrictEqual([...themes.map((t) => t.id)].sort(), [...Object.keys(THEMES)].sort());
  for (const [id, t] of Object.entries(THEMES)) {
    for (const k of ['bg', 'surface', 'surface2', 'line', 'text', 'muted', 'accent', 'accentText', 'ring']) assert.match(t[k], /^#[0-9a-f]{6}$/, `${id}.${k}`);
  }
});

test('thèmes lisibles : texte, texte secondaire et boutons assez contrastés', () => {
  const { THEMES } = T();
  for (const [id, t] of Object.entries(THEMES)) {
    assert.ok(contrast(t.text, t.surface) >= 7, `${id} texte`);
    assert.ok(contrast(t.muted, t.surface) >= 4.5, `${id} texte secondaire`);
    assert.ok(contrast(t.accentText, t.accent) >= 4.5, `${id} bouton`);
    assert.ok(contrast(t.ring, t.surface) >= 3, `${id} anneaux`);
  }
});

test('variables CSS d\'un thème, rien pour le thème classique', () => {
  const { themeVars, THEMES } = T();
  const v = themeVars('theme_ocean');
  assert.strictEqual(v['--accent'], '#2f6fd6');
  assert.strictEqual(v['--w1'], THEMES.theme_ocean.w1, 'le fond d\'écran change');
  assert.ok(!('--surface-2' in v) && !('--line' in v), 'le verre reste translucide');
  assert.deepStrictEqual(Object.keys(themeVars(null)), []);
  assert.deepStrictEqual(Object.keys(themeVars('theme_inconnu')), []);
});

test('thème acheté : appliqué tout de suite', () => {
  const { sanitizeChests, buyItem, WEARABLE } = T();
  assert.ok(WEARABLE.includes('theme'));
  const s = buyItem(sanitizeChests(null), 0, 50 * 5000, 'theme_cerise');
  assert.strictEqual(s.theme, 'theme_cerise');
  assert.strictEqual(sanitizeChests(JSON.parse(JSON.stringify(s))).theme, 'theme_cerise');
});

// Étape 134 : chaque thème est un fond d'écran sous le verre, lisible même sur sa tache la plus vive.
const mixHex = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const glassOver = (w) => mixHex(mixHex(w, '#080a14', 0.4), '#ffffff', 0.08);

test('fonds : chaque thème a son fond d\'écran, lisible sous le verre', () => {
  const { THEMES } = T();
  for (const [id, t] of Object.entries(THEMES)) {
    for (const k of ['w0', 'w1', 'w2']) assert.match(t[k] || '', /^#[0-9a-f]{6}$/, `${id}.${k}`);
    for (const w of [t.w1, t.w2]) {
      assert.ok(contrast(t.text, glassOver(w)) >= 7, `${id} texte sur verre`);
      assert.ok(contrast(t.muted, glassOver(w)) >= 4.5, `${id} texte secondaire sur verre`);
    }
  }
});

test('fonds premium dans la boutique : nouveaux, rares et chers', () => {
  const { SHOP_ITEMS, rarityOf } = T();
  const fonds = SHOP_ITEMS.filter((i) => i.kind === 'theme');
  assert.ok(fonds.every((f) => f.name.startsWith('Fond ')), 'tout s\'appelle « Fond … »');
  const premium = ['theme_aurore', 'theme_lave', 'theme_glacier', 'theme_amethyste', 'theme_emeraude', 'theme_holo', 'theme_champagne', 'theme_cosmos'];
  for (const id of premium) assert.ok(fonds.some((f) => f.id === id), id);
  assert.ok(premium.every((id) => rarityOf(id) !== 'commun'), 'aucun fond premium en commun');
  assert.strictEqual(premium.filter((id) => rarityOf(id) === 'legendaire').length, 3);
});
