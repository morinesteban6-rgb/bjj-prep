'use strict';
/* Liste tous les textes français de l'appli (pour i18n-en.js) : node tools/textes_fr.js [sortie.json]
   Les trous des textes à variables deviennent {0}, {1}… ; le HTML est découpé comme le navigateur le fait. */
const fs = require('fs'); const path = require('path');
const ACORN = process.env.ACORN || '/opt/node-tools/node_modules/acorn';
const RACINE = path.join(__dirname, '..');
const SANS = new Set(['sw.js', 'perso3d-data.js', 'i18n.js', 'i18n-en.js']);
const LETTRES = /[A-Za-zÀ-ÿ]{2,}/;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', '#39': "'", apos: "'" };
const decoder = (s) => s.replace(/&(amp|lt|gt|quot|nbsp|#39|apos);/g, (_, e) => ENT[e]);
const net = (s) => { // renumérote les trous
  let n = 0; return decoder(s).replace(/\s+/g, ' ').trim().replace(/\{\d+\}/g, () => `{${n++}}`);
};

function morceaux(s) {
  const out = [];
  if (/<[a-z/!]/i.test(s) || /(aria-label|placeholder|title|alt)="/.test(s)) {
    for (const m of s.matchAll(/(?:aria-label|placeholder|title|alt|data-title)="([^"]*)"/g)) out.push(m[1]);
    out.push(...s.replace(/<!--[\s\S]*?-->/g, '<i>').replace(/<(style|script|svg)[\s\S]*?<\/\1>/g, '<i>').split(/<[^>]*>/).map((x) => x.replace(/<[^>]*$/, '').replace(/^[^<]*"[^<>]*>/, '')));
  } else out.push(s);
  return out.map(net).filter((x) => LETTRES.test(x.replace(/\{\d+\}/g, '')));
}

function fichier(f) {
  const acorn = require(ACORN); const src = fs.readFileSync(path.join(RACINE, f), 'utf8');
  const l = [];
  const voir = (n, parent) => {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'Literal' && typeof n.value === 'string' && !(parent && parent.type === 'Property' && parent.key === n && !parent.computed)) l.push(...morceaux(n.value));
    if (n.type === 'TemplateLiteral') { let i = 0; l.push(...morceaux(n.quasis.map((q) => q.value.cooked).reduce((a, b) => `${a}{${i++}}${b}`))); }
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach((x) => voir(x, n)); else if (v && typeof v === 'object' && k !== 'loc') voir(v, n); }
  };
  voir(acorn.parse(src, { ecmaVersion: 'latest' }), null);
  return l;
}

// Un identifiant (classe, clé, événement…) n'est pas un texte.
const technique = (s) => /^[a-z0-9_.:#[\]="'()>*,/+-]+$/.test(s) || /^[a-z]+[A-Z]\w*$/.test(s) || /^(use strict|[\w-]+\/[\w+.-]+)$/.test(s) || /^[#.][\w-]/.test(s) || /^https?:/.test(s) || /^[MmLlCcZzHhVvAaQqSs\d\s.,{}-]+$/.test(s);

function tout() {
  const r = {};
  for (const f of fs.readdirSync(RACINE).filter((x) => x.endsWith('.js') && !SANS.has(x))) {
    r[f] = [...new Set(fichier(f))].filter((s) => !technique(s));
  }
  const html = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8');
  r['index.html'] = [...new Set(morceaux(html))].filter((s) => !technique(s));
  return r;
}
module.exports = { tout, morceaux, net };
if (require.main === module) {
  const r = tout(); const vus = new Set(); let n = 0, c = 0;
  for (const f in r) { r[f] = r[f].filter((s) => !vus.has(s) && vus.add(s)); n += r[f].length; c += r[f].join('').length; console.log(f, r[f].length, r[f].join('').length); }
  console.log('total', n, 'textes', c, 'signes');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(r, null, 1));
}
