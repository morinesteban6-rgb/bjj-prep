'use strict';

const APP_VERSION = '0.2.0';

/* ---------- Navigation entre les onglets ---------- */

const VIEWS = ['seance', 'historique', 'reglages', 'sauvegarde'];

function showView(name) {
  if (!VIEWS.includes(name)) name = 'seance';
  for (const v of VIEWS) {
    document.getElementById('view-' + v).hidden = v !== name;
  }
  for (const b of document.querySelectorAll('.navbtn')) {
    if (b.dataset.view === name) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  document.getElementById('viewTitle').textContent =
    document.getElementById('view-' + name).dataset.title;
  if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
  window.scrollTo(0, 0);
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-view], [data-goto]');
  if (btn) showView(btn.dataset.view || btn.dataset.goto);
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
renderSettings();
showView(location.hash.slice(1));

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
