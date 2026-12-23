'use strict';

/* ---------- Langue de l'appli ----------
   Tout le code est écrit en français. En anglais, chaque texte est traduit au moment où il arrive
   à l'écran (dictionnaire EN_TEXTS dans i18n-en.js, trous {0}, {1}…). trad() sert aux rares endroits
   hors de la page : recherche, partage, exports. */

const LANG_LIST = ['fr', 'en'];

// Le choix fait dans Réglages, sinon la langue du téléphone.
function readLang(saved, phone) {
  if (saved && LANG_LIST.includes(saved.lang)) return saved.lang;
  return !phone || /^fr\b/i.test(phone) ? 'fr' : 'en';
}
const APP_LANG = (() => {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('bjjprep.settings')); } catch { /* abîmé : langue du téléphone */ }
  return readLang(saved, typeof navigator === 'object' && navigator ? navigator.language : '');
})();

const EN_MONTHS = { janv: 1, janvier: 1, 'févr': 2, 'février': 2, mars: 3, avr: 4, avril: 4, mai: 5, juin: 6, juil: 7, juillet: 7, 'août': 8, sept: 9, septembre: 9, oct: 10, octobre: 10, nov: 11, novembre: 11, 'déc': 12, 'décembre': 12 };
const EN_MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EN_DAYS = { lundi: 'Monday', mardi: 'Tuesday', mercredi: 'Wednesday', jeudi: 'Thursday', vendredi: 'Friday', samedi: 'Saturday', dimanche: 'Sunday' };

// « mar. 23 déc. », « 1er mai 2026 », « lundi », « décembre 2026 » -> anglais, ou null.
function frDateToEn(s) {
  const near = s.match(/^(lun|mar|mer|jeu|ven|sam|dim)\.? (\d{1,2})$/i); // « Mer 23 »
  if (near) return `${{ lun: 'Mon', mar: 'Tue', mer: 'Wed', jeu: 'Thu', ven: 'Fri', sam: 'Sat', dim: 'Sun' }[near[1].toLowerCase()]} ${near[2]}`;
  const m = s.match(/^(?:(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s*)?(?:(\d{1,2})(?:er)?\s+)?(?:([a-zéûA-ZÉÛ]+)(\.?))?(?:\s+(\d{4}))?$/i);
  if (!m || !(m[1] || m[3])) return null;
  const day = m[1] && EN_DAYS[m[1].toLowerCase()];
  const n = m[3] && EN_MONTHS[m[3].toLowerCase()];
  if (m[3] && !n) return null;
  if (!n) return m[2] || m[5] ? null : day;
  const short = m[4] || /^(mars|mai|juin|août)$/i.test(m[3]);
  const full = !m[4] && (day || !m[2] || !short);
  const name = full ? EN_MONTH_NAMES[n - 1] : EN_MONTH_NAMES[n - 1].slice(0, 3);
  return `${day ? `${day}, ` : ''}${name}${m[2] ? ` ${m[2]}` : ''}${m[5] ? `${m[2] ? ',' : ''} ${m[5]}` : ''}`;
}

// 1 250 -> 1,250 ; 82,5 -> 82.5
const frNumbersToEn = (s) => s.replace(/(\d),(\d)/g, '$1.$2').replace(/(\d) (?=\d{3}(?!\d))/g, '$1,');

// Fabrique le traducteur à partir du dictionnaire { français: anglais }.
function makeTranslator(dict) {
  const exact = new Map(); const lower = new Map(); const patterns = [];
  const LETTER = /[A-Za-zÀ-ÿ]/;
  const flat = (s) => s.replace(/[\u00a0\u202f\s]+/g, ' ').trim();
  // « · encore {0} pour {1} » s'affiche collé à un autre texte : on l'apprend aussi sans son séparateur.
  const entries = Object.entries(dict);
  for (const [fr, en] of [...entries]) {
    const sep = fr.match(/^([·,.]) (?=.)/);
    const bare = sep && fr.slice(2);
    if (sep && !(bare in dict)) entries.push([bare, en.startsWith(sep[0]) ? en.slice(2) : en]);
  }
  for (const [frRaw, en] of entries) {
    const fr = flat(frRaw);
    if (!/\{\d+\}/.test(fr)) {
      exact.set(fr, en);
      if (!lower.has(fr.toLowerCase())) lower.set(fr.toLowerCase(), en);
      continue;
    }
    // {s}, {ies}, {es} : pluriel anglais selon le nombre du trou 0 ; {s1} : selon le trou 1… ; {#0} : le trou doit être un nombre
    const counts = new Set([...en.matchAll(/\{(?:s|ies|es|#)(\d*)\}/g)].map((m) => Number(m[1] || 0)));
    let re = ''; let last = 0;
    for (const m of fr.matchAll(/\{(\d+)\}/g)) {
      re += fr.slice(last, m.index).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const n = Number(m[1]); const before = fr[m.index - 1] || ' ';
      if (counts.has(n)) re += '(\\d[\\d ]*)';
      else if (LETTER.test(before) && !en.includes(m[0])) re += '((?:e?s|x|e)?)';
      else re += before === ' ' || m.index === 0 ? '(.+?)' : '(.*?)';
      last = m.index + m[0].length;
    }
    re += fr.slice(last).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const literals = fr.split(/\{\d+\}/);
    patterns.push({ re: new RegExp(`^${re}$`), en, key: literals.reduce((a, b) => (b.length > a.length ? b : a), ''), weight: literals.join('').length, multi: /[.!?] (?:[A-ZÀ-Ü]|\{\d)/.test(fr) });
  }
  patterns.sort((a, b) => b.weight - a.weight);

  const upperFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const lowerFirst = (s) => (/^(BJJ|XP|PR|I\b|[A-Z]{2}|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|Pro\b|Feed|Oss)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
  const sameCase = (src, out) => {
    const a = src.charAt(0);
    if (a !== a.toUpperCase()) return lowerFirst(out);
    return a !== a.toLowerCase() ? upperFirst(out) : out;
  };
  const cache = new Map();

  // Plusieurs phrases à la suite : chacune est traduite à part, si toutes sont connues.
  const SENTENCE = /(?<=[.!?]) (?=[A-ZÀ-Ü\d«])/;
  function bySentence(s) {
    if (patterns.some((p) => p.multi && p.re.test(s))) return null;
    const parts = s.split(SENTENCE);
    if (parts.length < 2) return null;
    const out = parts.map(one);
    return out.every((x, i) => x !== parts[i]) ? out.join(' ') : null;
  }

  function byPattern(s, weak) {
    for (const p of patterns) {
      if ((p.weight <= 4) !== weak) continue;
      if (!s.includes(p.key)) continue;
      const m = s.match(p.re);
      if (!m) continue;
      const out = p.en.replace(/\{(s|ies|es|=|#)?(\d*)\}/g, (_, kind, n) => { // {=0} : recopié sans traduire
        const v = m[Number(n || 0) + 1] || '';
        if (kind === '=') return v;
        if (!kind || kind === '#') return one(v);
        const single = Number(v.replace(/\s/g, '')) === 1;
        return kind === 'ies' ? (single ? 'y' : 'ies') : single ? '' : kind;
      });
      return sameCase(s, out.replace(/  +/g, ' '));
    }
    return null;
  }

  function find(s) {
    if (exact.has(s)) return exact.get(s);
    if (!LETTER.test(s)) return frNumbersToEn(s);
    const date = frDateToEn(s);
    if (date) return date;
    const rank = s.match(/^(\d+)(?:e|er|re|ère)$/); // 2e -> 2nd
    if (rank) { const n = Number(rank[1]); return n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
    const who = s.match(/^([\w.-]{3,20}) ((?:a|était|gagne|tient|remporte|passe) .+)$/); // « lea_bjj a fait 1 h de JJB »
    if (who) return `${who[1]} ${one(who[2])}`;
    if (lower.has(s.toLowerCase()) && s !== s.toUpperCase()) return sameCase(s, lower.get(s.toLowerCase()));
    const lines = bySentence(s);
    if (lines != null) return lines;
    const strong = byPattern(s, false);
    if (strong != null) return strong;
    // Rien d'exact : on traduit morceau par morceau (« 3 séries · 8 reps », « Poids, Force »).
    for (const sep of [' · ', ' — ', ' | ', ' + ', ', ', ' : ', ' ≈ ', ' × ', ' / ']) {
      if (!s.includes(sep)) continue;
      const parts = s.split(sep);
      const out = parts.map((x, i) => (sep === ' : ' && i < parts.length - 1 && exact.has(`${x} :`) ? exact.get(`${x} :`).replace(/:$/, '') : one(x)));
      if (sep === ' : ' || out.some((x, i) => x !== parts[i])) return out.join(sep === ' : ' ? ': ' : sep);
    }
    const weak = byPattern(s, true); // « Haltères ou Kettlebell » : après les morceaux
    if (weak != null) return weak;
    if (s.length > 2 && s === s.toUpperCase() && s !== s.toLowerCase()) { // MA SEMAINE, CEINTURE BLEUE
      const low = upperFirst(s.toLowerCase()); const out = one(low);
      if (out !== low) return out.toUpperCase();
    }
    const tail = s.match(/^([«“(•·+\-–.,!? ]*)(.*?)([»”).,:;!?… ]*)$/); // ponctuation autour d'un texte connu
    if (tail && tail[2] && tail[2] !== s) {
      const out = one(tail[2]);
      if (out !== tail[2]) return `${tail[1].replace(/« ?/g, '“')}${out}${tail[3].replace(/ ?»/g, '”').replace(/ ([:;!?])/g, '$1')}`;
    }
    return frNumbersToEn(s);
  }

  // Un texte : espaces du bord gardés, résultat retenu.
  function one(raw) {
    const str = String(raw);
    if (cache.has(str)) return cache.get(str);
    const s = flat(str);
    let out = str;
    if (s) {
      const t = find(s);
      if (t !== s) out = /^\s*/.exec(str)[0] + t + /\s*$/.exec(str)[0];
    }
    if (cache.size > 6000) cache.clear();
    cache.set(str, out);
    return out;
  }
  // Un message sur plusieurs lignes : entier d'abord, puis ligne par ligne.
  return (raw) => {
    const whole = one(raw);
    return whole === raw && String(raw).includes('\n') ? String(raw).split('\n').map(one).join('\n') : whole;
  };
}

// Le texte dans la langue de l'appli (en français : inchangé).
const trad = APP_LANG === 'en' && typeof EN_TEXTS === 'object' ? makeTranslator(EN_TEXTS) : (s) => s;

/* ---------- La page en anglais ---------- */

// Ce que les gens écrivent eux-mêmes ne se traduit pas.
const NO_TRANSLATE = '[data-notr], script, style, textarea, .post-caption, .my-post-caption, .comment-text, .tpl-card h2, .tech-item .ex-name, .mat-notes, .wo-note';
const TR_ATTRS = ['aria-label', 'placeholder', 'title', 'alt', 'data-title', 'aria-description'];

function translatePage(root, tr = trad) {
  const written = new WeakMap(); // nœud -> dernier texte écrit ici (pour ne pas le retraduire)
  const skip = (e) => { const z = e.closest(NO_TRANSLATE); return z && !(e.tagName === 'STRONG' && z.classList.contains('comment-text')); }; // « Léa (toi) »
  const textNode = (n) => {
    const v = n.nodeValue;
    if (!v || !v.trim() || written.get(n) === v || !n.parentElement || skip(n.parentElement)) return;
    const t = tr(v);
    written.set(n, t);
    if (t !== v) n.nodeValue = t;
  };
  const attrs = (e) => {
    for (const a of TR_ATTRS) {
      const v = e.getAttribute(a);
      if (!v) continue;
      const seen = written.get(e) || {};
      if (seen[a] === v) continue;
      const t = tr(v);
      written.set(e, { ...seen, [a]: t });
      if (t !== v) e.setAttribute(a, t);
    }
  };
  const walk = (n) => {
    if (n.nodeType === 3) { textNode(n); return; }
    if (n.nodeType !== 1 && n.nodeType !== 11 && n.nodeType !== 9) return;
    if (n.nodeType === 1) attrs(n);
    const w = document.createTreeWalker(n, 5); // éléments + textes
    while (w.nextNode()) { if (w.currentNode.nodeType === 3) textNode(w.currentNode); else attrs(w.currentNode); }
  };
  walk(root);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') textNode(m.target);
      else attrs(m.target);
    }
  }).observe(root, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: TR_ATTRS });
}

if (APP_LANG === 'en' && typeof document === 'object' && document.documentElement && typeof MutationObserver === 'function') {
  document.documentElement.lang = 'en';
  translatePage(document.documentElement);
  for (const name of ['alert', 'confirm', 'prompt']) {
    const native = window[name].bind(window);
    window[name] = (msg, ...rest) => native(trad(String(msg ?? '')), ...rest.map((x) => (typeof x === 'string' ? trad(x) : x)));
  }
}
