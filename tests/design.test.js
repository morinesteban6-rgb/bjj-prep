const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function swFiles() {
  const block = read('sw.js').match(/FILES\s*=\s*\[([\s\S]*?)\]/)[1];
  return [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

function cssVars() {
  const root = read('styles.css').match(/:root\s*\{([\s\S]*?)\}/)[1];
  return Object.fromEntries([...root.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
}

function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test('chaque fichier de FILES existe', () => {
  for (const f of swFiles()) {
    if (f === './') continue;
    assert.ok(fs.existsSync(path.join(ROOT, f)), f);
  }
});

test('les polices sont en cache', () => {
  const files = swFiles();
  for (const f of ['fonts/barlow-latin-400.woff2', 'fonts/barlow-latin-600.woff2',
    'fonts/barlow-condensed-latin-700.woff2', 'fonts/barlow-condensed-latin-800.woff2']) {
    assert.ok(files.includes(f), f);
  }
});

test('contrastes suffisants', () => {
  const v = cssVars();
  for (const [fg, bg] of [['text', 'bg'], ['text', 'surface'], ['muted', 'surface'], ['muted', 'bg'], ['accent-text', 'accent']]) {
    assert.ok(v[fg] && v[bg], `--${fg} / --${bg} manquant`);
    const r = contrast(v[fg], v[bg]);
    assert.ok(r >= 4.5, `--${fg} sur --${bg} : ${r.toFixed(2)}`);
  }
});

const APP_JS = () => fs.readdirSync(ROOT).filter((f) => f.endsWith('.js') && f !== 'sw.js');

test('aucun emoji dans l\'interface', () => {
  const bad = [];
  for (const f of ['index.html', ...APP_JS()]) {
    read(f).split('\n').forEach((l, i) => { if (/\p{Extended_Pictographic}/u.test(l)) bad.push(`${f}:${i + 1}`); });
  }
  assert.deepStrictEqual(bad, []);
});

test('chaque icône utilisée existe', () => {
  const { loadScripts } = require('./helpers/load');
  const { ICONS } = loadScripts(['icons.js'], ['ICONS']);
  const used = new Set();
  for (const m of read('index.html').matchAll(/data-icon="([\w-]+)"/g)) used.add(m[1]);
  for (const f of APP_JS()) {
    for (const m of read(f).matchAll(/\bicon\('([\w-]+)'/g)) used.add(m[1]);
    for (const m of read(f).matchAll(/data-icon="([\w-]+)"/g)) used.add(m[1]);
  }
  const { CATEGORIES } = loadScripts(['exercises.js'], ['CATEGORIES']);
  for (const c of CATEGORIES) used.add(c[2]);
  const missing = [...used].filter((n) => !Object.prototype.hasOwnProperty.call(ICONS, n));
  assert.strictEqual(missing.join(','), '');
  assert.ok(used.size >= 20, 'icônes utilisées : ' + used.size);
});

test('icônes de l\'appli aux bonnes tailles et couleurs', () => {
  const size = (f) => { const b = fs.readFileSync(path.join(ROOT, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)].join('x'); };
  assert.strictEqual(size('icons/icon-192.png'), '192x192');
  assert.strictEqual(size('icons/icon-512.png'), '512x512');
  assert.strictEqual(size('icons/icon-maskable-512.png'), '512x512');
  const m = JSON.parse(read('manifest.webmanifest'));
  const bg = cssVars().bg;
  assert.strictEqual(m.background_color, bg);
  assert.strictEqual(m.theme_color, bg);
  assert.ok(read('index.html').includes(`<meta name="theme-color" content="${bg}">`));
  const svg = read('icons/icon.svg');
  assert.ok(svg.includes(bg) && svg.includes(cssVars().ring), 'logo : fond nuit et anneau blanc');
  assert.ok(!/<text/.test(svg), 'logo sans texte');
});

test('le rouge ne sert pas pour du texte (contraste trop faible), seulement pour icônes et barrettes', () => {
  const css = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const bad = [];
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const sel = m[1].trim();
    if (/(^|[\s;])color:\s*var\(--accent\)/.test(m[2]) && !/\.ico|\.icon|medal-ico/.test(sel)) bad.push(sel);
  }
  assert.deepStrictEqual(bad, []);
});

test('style sport premium : fond nuit, blanc kimono, sans police BD', () => {
  const v = cssVars();
  assert.ok(luminance(v.bg) < 0.02, 'fond sombre');
  assert.ok(luminance(v.surface) > luminance(v.bg), 'les cartes ressortent du fond');
  assert.ok(contrast(v.ring, v.surface) >= 3, 'anneaux visibles sur les cartes');
  assert.ok(contrast(v.gold, v.surface) >= 3, 'or des récompenses visible');
  const css = read('styles.css');
  assert.ok(!css.includes('Bangers'), 'plus de police BD');
  assert.ok(css.includes('color-scheme: dark'));
  for (const old of ['#ffe14d', '#e4002b']) assert.ok(!css.toLowerCase().includes(old), 'ancienne couleur manga : ' + old);
});

test('pas de :has() dans la feuille de style (ignoré par iOS avant 15.4)', () => {
  assert.ok(!read('styles.css').includes(':has('));
});

test('aucun nom global déclaré deux fois (les scripts partagent la même portée)', () => {
  const seen = new Map();
  const dup = [];
  for (const f of APP_JS()) {
    for (const m of read(f).matchAll(/^(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      if (seen.has(m[1])) dup.push(`${m[1]} (${seen.get(m[1])} et ${f})`);
      else seen.set(m[1], f);
    }
  }
  assert.deepStrictEqual(dup, []);
});

test('aucun id HTML en double dans index.html', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepStrictEqual(dup, []);
});

// Étape 133 : design en verre. Les cartes sont du verre teinté posé sur un fond d'écran flou.
// Pire cas de lisibilité : la carte posée sur la tache la plus claire du fond (--w1).
const mixHex = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const glassOver = (w) => mixHex(mixHex(w, '#080a14', 0.4), '#ffffff', 0.08);

test('verre : fond d\'écran gris par défaut, cartes en verre lisibles', () => {
  const v = cssVars();
  for (const k of ['w0', 'w1', 'w2']) assert.match(v[k] || '', /^#[0-9a-f]{6}$/i, `--${k}`);
  assert.strictEqual(v.w1.toLowerCase(), '#55657f', 'le gris choisi');
  const css = read('styles.css');
  assert.match(css, /body::before\s*\{[^}]*var\(--w1\)/, 'fond d\'écran en taches floues');
  assert.match(css, /\.card[^{]*\{[^}]*backdrop-filter/, 'cartes en verre dépoli');
  assert.match(css, /rgba\(8, 10, 20, \.4\)/, 'verre teinté sombre (base de la lisibilité)');
  const bg = glassOver(v.w1);
  assert.ok(contrast(v.text, bg) >= 7, `texte sur verre : ${contrast(v.text, bg).toFixed(2)}`);
  assert.ok(contrast(v.muted, bg) >= 4.5, `texte secondaire sur verre : ${contrast(v.muted, bg).toFixed(2)}`);
});

test('boutons blancs : jamais de texte blanc en dur sur la couleur principale', () => {
  const css = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const bad = [];
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (/background:\s*var\(--accent\)/.test(m[2]) && /(^|[\s;])color:\s*#fff/.test(m[2])) bad.push(m[1].trim());
  }
  assert.deepStrictEqual(bad, []);
});
