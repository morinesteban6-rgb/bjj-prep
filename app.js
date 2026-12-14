'use strict';

const APP_VERSION = '0.3.0';

/* ---------- Navigation entre les onglets ---------- */

const VIEWS = ['seance', 'historique', 'reglages', 'sauvegarde', 'bibliotheque'];

function showView(name) {
  if (!VIEWS.includes(name)) name = 'seance';
  for (const v of VIEWS) {
    document.getElementById('view-' + v).hidden = v !== name;
  }
  // Les écrans secondaires (ex. Bibliothèque) allument l'onglet de leur écran parent.
  const parent = document.getElementById('view-' + name).dataset.parent;
  const back = document.getElementById('backBtn');
  back.hidden = !parent;
  back.dataset.goto = parent || '';
  if (name === 'bibliotheque') renderLibrary();
  for (const b of document.querySelectorAll('.navbtn')) {
    if (b.dataset.view === (parent || name)) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  document.getElementById('viewTitle').textContent =
    document.getElementById('view-' + name).dataset.title;
  if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
  window.scrollTo(0, 0);
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-view], [data-goto]');
  if (btn && (btn.dataset.view || btn.dataset.goto)) showView(btn.dataset.view || btn.dataset.goto);
});

/* ---------- Réglages ---------- */

// Les choix possibles. La clé (à gauche) est ce qui est enregistré :
// ne pas la changer, sinon les réglages déjà enregistrés seraient perdus.
const OPTIONS = {
  bjjDays: [
    ['lun', 'Lun'], ['mar', 'Mar'], ['mer', 'Mer'], ['jeu', 'Jeu'],
    ['ven', 'Ven'], ['sam', 'Sam'], ['dim', 'Dim'],
  ],
  equipment: [
    ['halteres', 'Haltères'],
    ['kettlebell', 'Kettlebell'],
    ['barre', 'Barre et disques'],
    ['banc', 'Banc'],
    ['traction', 'Barre de traction'],
    ['elastiques', 'Élastiques'],
    ['anneaux', 'Anneaux / TRX'],
    ['corde', 'Corde à sauter'],
  ],
  level: [
    ['debutant', 'Débutant — moins de 6 mois'],
    ['intermediaire', 'Intermédiaire — 6 mois à 2 ans'],
    ['avance', 'Avancé — plus de 2 ans'],
  ],
  sensitiveZones: [
    ['cou', 'Cou'],
    ['epaules', 'Épaules'],
    ['coudes', 'Coudes'],
    ['poignets', 'Poignets / doigts'],
    ['dos', 'Bas du dos'],
    ['hanches', 'Hanches'],
    ['genoux', 'Genoux'],
    ['chevilles', 'Chevilles'],
  ],
  unit: [['kg', 'kg'], ['lb', 'lb']],
};

const MULTI = ['bjjDays', 'equipment', 'sensitiveZones'];

const DEFAULT_SETTINGS = {
  bjjDays: [],
  equipment: [],
  level: 'debutant',
  sensitiveZones: [],
  unit: 'kg',
  configured: false,   // passe à true dès le premier réglage touché
};

const SETTINGS_KEY = 'bjjprep.settings';

// Lit les réglages enregistrés en ignorant tout ce qui serait abîmé ou inconnu.
function loadSettings() {
  const s = structuredClone(DEFAULT_SETTINGS);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)); } catch { /* abîmé : on repart des valeurs par défaut */ }
  if (!saved || typeof saved !== 'object') return s;
  for (const key of Object.keys(OPTIONS)) {
    const allowed = OPTIONS[key].map(([k]) => k);
    if (MULTI.includes(key)) {
      if (Array.isArray(saved[key])) s[key] = allowed.filter((k) => saved[key].includes(k));
    } else if (allowed.includes(saved[key])) {
      s[key] = saved[key];
    }
  }
  s.configured = saved.configured === true;
  return s;
}

let settings = loadSettings();

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    toast('Enregistré ✓');
  } catch {
    toast('⚠️ Impossible d\'enregistrer');
  }
}

// Crée les boutons de choix une seule fois.
function buildSettings() {
  for (const box of document.querySelectorAll('[data-setting]')) {
    const key = box.dataset.setting;
    for (const [value, label] of OPTIONS[key]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.value = value;
      b.textContent = label;
      box.append(b);
    }
  }
}

function renderSettings() {
  for (const box of document.querySelectorAll('[data-setting]')) {
    const key = box.dataset.setting;
    for (const b of box.children) {
      const on = MULTI.includes(key) ? settings[key].includes(b.dataset.value) : settings[key] === b.dataset.value;
      b.setAttribute('aria-pressed', on);
    }
  }
  renderSummary();
}

document.getElementById('view-reglages').addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  const key = chip.parentElement.dataset.setting;
  const value = chip.dataset.value;
  if (MULTI.includes(key)) {
    const list = settings[key];
    settings[key] = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
    // Garde l'ordre d'origine (lun → dim, etc.).
    settings[key] = OPTIONS[key].map(([k]) => k).filter((k) => settings[key].includes(k));
  } else {
    settings[key] = value;
  }
  settings.configured = true;
  saveSettings();
  renderSettings();
});

function labelsOf(key) {
  const values = MULTI.includes(key) ? settings[key] : [settings[key]];
  return OPTIONS[key].filter(([k]) => values.includes(k)).map(([, l]) => l);
}

// Petit résumé sur l'écran Séance.
function renderSummary() {
  const box = document.getElementById('settingsSummary');
  const btn = document.getElementById('gotoSettings');
  if (!settings.configured) {
    box.hidden = true;
    btn.textContent = 'Commencer par mes réglages';
    return;
  }
  const days = labelsOf('bjjDays');
  const equip = labelsOf('equipment');
  const zones = labelsOf('sensitiveZones');
  const rows = [
    ['🥋 BJJ', days.length ? days.join(', ') : 'aucun jour choisi'],
    ['🏋️ Matériel', equip.length ? equip.join(', ') : 'poids du corps'],
    ['📊 Niveau', labelsOf('level')[0].split(' — ')[0]],
    ['🩹 À ménager', zones.length ? zones.join(', ') : 'rien'],
  ];
  box.replaceChildren(...rows.map(([k, v]) => {
    const p = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = k + ' : ';
    p.append(strong, v);
    return p;
  }));
  box.hidden = false;
  btn.textContent = 'Modifier mes réglages';
}

/* ---------- Bibliothèque d'exercices ---------- */

const LEVEL_LABELS = { debutant: 'Débutant', intermediaire: 'Intermédiaire', avance: 'Avancé' };
let libCat = 'tout';

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function labelFor(key, value) {
  const found = OPTIONS[key].find(([k]) => k === value);
  return found ? found[1] : value;
}

function buildLibraryFilters() {
  const box = document.getElementById('libCats');
  for (const [value, label, ico] of [['tout', 'Tout', ''], ...CATEGORIES]) {
    const b = el('button', 'chip', (ico ? ico + ' ' : '') + label);
    b.type = 'button';
    b.dataset.cat = value;
    box.append(b);
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    libCat = b.dataset.cat;
    renderLibrary();
  });
  document.getElementById('libMine').addEventListener('click', (e) => {
    const b = e.currentTarget;
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    renderLibrary();
  });
}

function issueText(issue) {
  if (issue.type === 'equip') {
    return '🚫 Il faut : ' + issue.items.map((g) => g.map((i) => labelFor('equipment', i)).join(' ou ')).join(' + ');
  }
  if (issue.type === 'zones') {
    return '🩹 Sollicite : ' + issue.items.map((z) => labelFor('sensitiveZones', z)).join(', ');
  }
  return '📊 Niveau ' + LEVEL_LABELS[issue.items[0]].toLowerCase();
}

function renderLibrary() {
  for (const b of document.getElementById('libCats').children) {
    b.setAttribute('aria-pressed', b.dataset.cat === libCat);
  }
  const mineOnly = document.getElementById('libMine').getAttribute('aria-pressed') === 'true';
  const list = document.getElementById('libList');
  let shown = 0;
  let hidden = 0;
  const items = [];
  for (const ex of EXERCISES) {
    if (libCat !== 'tout' && ex.cat !== libCat) continue;
    const issues = exerciseIssues(ex, settings);
    if (mineOnly && issues.length) { hidden++; continue; }
    shown++;
    items.push(renderExercise(ex, issues));
  }
  list.replaceChildren(...items);
  let count = shown + (shown > 1 ? ' exercices' : ' exercice');
  if (hidden) count += ` · ${hidden} masqué${hidden > 1 ? 's' : ''} (matériel, niveau ou zones à ménager)`;
  document.getElementById('libCount').textContent = count;
}

function renderExercise(ex, issues) {
  const d = el('details', 'ex' + (issues.length ? ' ex-off' : ''));
  const sum = el('summary');
  const cat = CATEGORIES.find(([k]) => k === ex.cat);
  sum.append(el('span', 'ex-name', ex.name));
  const equip = ex.equip.length
    ? ex.equip.map((g) => g.map((i) => labelFor('equipment', i)).join(' ou ')).join(' + ')
    : 'Poids du corps';
  sum.append(el('span', 'ex-meta', `${cat[2]} ${cat[1]} · ${equip} · ${ex.mode === 'time' ? '⏱️ durée' : '🔁 répétitions'}`));
  for (const i of issues) sum.append(el('span', 'ex-issue', issueText(i)));
  d.append(sum);

  const body = el('div', 'ex-body');
  const ul = el('ul');
  for (const c of ex.cues) ul.append(el('li', null, c));
  body.append(ul);
  body.append(el('p', 'ex-bjj', '🥋 ' + ex.bjj));
  const facts = ['Niveau : ' + LEVEL_LABELS[ex.level]];
  if (ex.zones.length) facts.push('Sollicite : ' + ex.zones.map((z) => labelFor('sensitiveZones', z)).join(', '));
  body.append(el('p', 'muted small', facts.join(' · ')));
  d.append(body);
  return d;
}

/* ---------- Petit message en bas de l'écran ---------- */

let toastTimer;
function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1200);
}

/* ---------- Démarrage ---------- */

document.getElementById('version').textContent = 'v' + APP_VERSION;
buildSettings();
buildLibraryFilters();
renderSettings();
showView(location.hash.slice(1));
window.addEventListener('hashchange', () => showView(location.hash.slice(1)));

/* ---------- Mode hors connexion (service worker) ---------- */

const offlineStatus = document.getElementById('offlineStatus');

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(
    () => navigator.serviceWorker.ready,
  ).then(() => {
    offlineStatus.textContent = '✅ Mode hors connexion prêt : l\'appli marche sans internet.';
  }).catch(() => {
    offlineStatus.textContent = '⚠️ Mode hors connexion indisponible ici.';
  });
} else {
  offlineStatus.textContent = '⚠️ Ce navigateur ne gère pas le mode hors connexion.';
}
