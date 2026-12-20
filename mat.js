'use strict';

/*
  Entraînements de JJB (tatami) : stockage.
  Chaque entraînement : { id, date: 'YYYY-MM-DD', startedAt, minutes (1 à 600), type }
  et, en option (carnet) : rounds, subsFor (soumissions placées), subsAgainst (subies) : entiers 1 à 99,
  notes : texte de 300 caractères au plus. Un détail absent n'a pas été noté.
  L'écran pour en enregistrer un est plus bas dans ce fichier.
*/

const MAT_KEY = 'bjjprep.mat';
const MAT_TYPES = [['cours', 'Cours'], ['openmat', 'Open mat'], ['compet', 'Compétition']];
const MAT_COUNT_KEYS = ['rounds', 'subsFor', 'subsAgainst'];
const MAT_NOTES_MAX = 300;
// Compétition : combats gagnés / perdus (1 à 20) et médaille.
const MAT_RESULT_KEYS = ['wins', 'losses'];
const MEDALS_COMP = [['or', 'Or'], ['argent', 'Argent'], ['bronze', 'Bronze']];

// Renvoie un entraînement propre, ou null s'il est invalide.
function cleanMat(m) {
  if (!m || typeof m !== 'object') return null;
  if (typeof m.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(m.date)) return null;
  const minutes = m.minutes;
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0 || minutes > 600) return null;
  if (!MAT_TYPES.some(([k]) => k === m.type)) return null;
  const startedAt = typeof m.startedAt === 'number' && Number.isFinite(m.startedAt) ? m.startedAt : 0;
  const id = typeof m.id === 'string' && m.id && m.id.length <= 40 ? m.id : 'mat-' + startedAt;
  const out = { id, date: m.date, startedAt, minutes: Math.round(minutes), type: m.type };
  if ([2, 3].includes(m.boost)) out.boost = m.boost; // gourde d'XP bue pour cet entraînement
  for (const k of MAT_COUNT_KEYS) {
    const v = m[k];
    if (Number.isInteger(v) && v >= 1 && v <= 99) out[k] = v;
  }
  if (typeof m.notes === 'string') {
    const notes = m.notes.trim().slice(0, MAT_NOTES_MAX);
    if (notes) out.notes = notes;
  }
  if (out.type === 'compet') {
    for (const k of MAT_RESULT_KEYS) if (Number.isInteger(m[k]) && m[k] >= 1 && m[k] <= 20) out[k] = m[k];
    if (MEDALS_COMP.some(([k]) => k === m.medal)) out.medal = m.medal;
  }
  return out;
}

// Palmarès : nombre de compétitions, combats et médailles.
function palmares(mats) {
  const p = { comps: 0, wins: 0, losses: 0, or: 0, argent: 0, bronze: 0 };
  for (const m of mats) {
    if (m.type !== 'compet') continue;
    p.comps++;
    p.wins += m.wins || 0;
    p.losses += m.losses || 0;
    if (m.medal) p[m.medal]++;
  }
  return p;
}

// Techniques d'une note : morceaux séparés par virgule, point-virgule ou retour à la ligne.
function techniquesOf(notes) {
  if (typeof notes !== 'string') return [];
  return notes.split(/[,;\n]+/).map((t) => t.trim()).filter(Boolean);
}

// Clé de comparaison d'une technique : sans accents, sans majuscules, espaces simplifiés.
function techniqueKey(t) {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// Totaux du carnet. Les techniques sont classées par nombre d'entraînements, puis par ordre d'apparition.
function matStats(mats) {
  const s = { count: mats.length, minutes: 0, rounds: 0, subsFor: 0, subsAgainst: 0, techniques: [] };
  const byKey = new Map();
  for (const m of mats) {
    s.minutes += m.minutes;
    for (const k of MAT_COUNT_KEYS) s[k] += m[k] || 0;
    const keys = new Set();
    for (const t of techniquesOf(m.notes)) {
      const key = techniqueKey(t);
      if (keys.has(key)) continue;
      keys.add(key);
      if (!byKey.has(key)) byKey.set(key, { name: t, key, count: 0, order: byKey.size, first: m.date, last: m.date });
      const e = byKey.get(key);
      e.count++;
      if (m.date < e.first) e.first = m.date;
      if (m.date > e.last) e.last = m.date;
    }
  }
  s.techniques = [...byKey.values()]
    .sort((a, b) => b.count - a.count || a.order - b.order)
    .map(({ name, key, count, first, last }) => ({ name, key, count, first, last }));
  return s;
}

// Les jours de BJJ : les techniques marquées « À revoir » (noms tels que notés), sinon rien.
function reviewForDay(settings, mats, date) {
  if (!settings.bjjDays.includes(DAY_KEYS[date.getDay()])) return [];
  const names = new Map(matStats(mats).techniques.map((t) => [t.key, t.name]));
  return settings.toReview.filter((k) => names.has(k)).map((k) => names.get(k));
}

// Entraînements où une technique (par sa clé) a été notée, du plus récent au plus ancien.
function techniqueLog(mats, key) {
  return mats
    .filter((m) => techniquesOf(m.notes).some((t) => techniqueKey(t) === key))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.startedAt - a.startedAt));
}

function loadMats() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(MAT_KEY)); } catch { /* abîmé */ }
  if (!Array.isArray(raw)) return [];
  return raw.map(cleanMat).filter(Boolean).sort((a, b) => a.startedAt - b.startedAt);
}

function saveMats(list) {
  localStorage.setItem(MAT_KEY, JSON.stringify(list));
}

// fields : minutes, type, date et les détails facultatifs (rounds, soumissions, notes, résultat de compét).
function addMat(fields, now = new Date()) {
  const [y, mo, d] = fields.date.split('-').map(Number);
  const mat = cleanMat({ ...fields, id: 'mat-' + now.getTime(), startedAt: new Date(y, mo - 1, d, 12).getTime() });
  if (!mat) throw new Error('Entraînement invalide');
  saveMats([...loadMats(), mat]);
  return mat;
}

// Remplace les champs modifiables (durée, type, détails) ; l'id, la date et l'heure restent.
function updateMat(id, fields) {
  const all = loadMats();
  const i = all.findIndex((m) => m.id === id);
  if (i < 0) throw new Error('Entraînement introuvable');
  const { id: keepId, date, startedAt, boost } = all[i];
  const mat = cleanMat({ ...fields, id: keepId, date, startedAt, boost });
  if (!mat) throw new Error('Entraînement invalide');
  all[i] = mat;
  saveMats(all);
  return mat;
}

function deleteMat(id) {
  saveMats(loadMats().filter((m) => m.id !== id));
}

/* ---------- Affichage ---------- */

function fmtMinutes(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

function matLabel(mat) {
  const type = MAT_TYPES.find(([k]) => k === mat.type);
  return `${type ? type[1] : mat.type} · ${fmtMinutes(mat.minutes)}`;
}

const MAT_CHOICES = {
  day: [['auj', 'Aujourd\'hui'], ['hier', 'Hier']],
  minutes: [['60', '1 h'], ['90', '1 h 30'], ['120', '2 h'], ['autre', 'Autre']],
  type: MAT_TYPES,
  medal: [['', 'Aucune'], ...MEDALS_COMP],
};
const MAT_DEFAULTS = { day: 'auj', minutes: '90', type: 'cours', medal: '' };
const MAT_COUNTERS = [['rounds', 'Rounds'], ['subsFor', 'Soumissions placées'], ['subsAgainst', 'Soumissions subies']];
const MAT_RESULT_COUNTERS = [['wins', 'Combats gagnés'], ['losses', 'Combats perdus']];
const emptyMatCounts = () => ({ rounds: 0, subsFor: 0, subsAgainst: 0, wins: 0, losses: 0 });
let matCounts = emptyMatCounts();

// Compteur − / + (même allure que pendant la séance).
function matCounter(key, label) {
  const box = el('div', 'stepper');
  box.dataset.counter = key;
  box.append(el('span', 'stepper-label', label));
  const row = el('div', 'stepper-row');
  const minus = el('button', 'stepbtn', '−');
  minus.type = 'button';
  minus.dataset.step = '-1';
  minus.setAttribute('aria-label', label + ' : moins un');
  const input = document.createElement('input');
  input.className = 'stepval';
  input.type = 'number';
  input.inputMode = 'numeric';
  input.min = '0';
  input.max = MAT_RESULT_KEYS.includes(key) ? '20' : '99';
  input.setAttribute('aria-label', label);
  const plus = el('button', 'stepbtn', '+');
  plus.type = 'button';
  plus.dataset.step = '1';
  plus.setAttribute('aria-label', label + ' : plus un');
  row.append(minus, input, plus);
  box.append(row);
  return box;
}

const clampCount = (v, key) => Math.min(MAT_RESULT_KEYS.includes(key) ? 20 : 99, Math.max(0, Math.round(Number(v) || 0)));

// Relit les champs au moment d'enregistrer : un chiffre tapé compte même sans « change ».
function readMatCounters() {
  for (const box of document.querySelectorAll('[data-counter]')) {
    matCounts[box.dataset.counter] = clampCount(box.querySelector('input').value, box.dataset.counter);
  }
  return { ...matCounts };
}

function renderMatCounters() {
  for (const box of document.querySelectorAll('[data-counter]')) {
    box.querySelector('input').value = String(matCounts[box.dataset.counter]);
  }
}
let matDraft = { ...MAT_DEFAULTS };
let matEditId = null; // id de l'entraînement en cours de modification, sinon null

// Techniques marquées « À revoir », proposées en raccourcis dans les détails.
function renderMatReview() {
  const names = new Map(matStats(loadMats()).techniques.map((t) => [t.key, t.name]));
  const keys = settings.toReview.filter((k) => names.has(k));
  document.getElementById('matReviewBox').hidden = !keys.length;
  document.getElementById('matDetailsHint').textContent = keys.length ? `facultatif · ${keys.length} à revoir` : 'facultatif';
  document.getElementById('matReview').replaceChildren(...keys.map((k) => {
    const b = el('button', 'chip', names.get(k));
    b.type = 'button';
    b.dataset.tech = names.get(k);
    return b;
  }));
}

function setMatEditMode(mat) {
  matEditId = mat ? mat.id : null;
  document.getElementById('matWhenCard').hidden = !!mat;
  const date = document.getElementById('matEditDate');
  date.hidden = !mat;
  date.textContent = mat ? `Entraînement du ${longDate(mat.date).toLowerCase()}` : '';
  document.getElementById('matSaveText').textContent = mat ? 'Mettre à jour' : 'Enregistrer';
}

function resetMatForm() {
  setMatEditMode(null);
  matDraft = { ...MAT_DEFAULTS };
  matCounts = emptyMatCounts();
  document.getElementById('matOther').value = '';
  document.getElementById('matNotes').value = '';
  document.getElementById('matDetails').open = false;
  renderMatForm();
  renderMatCounters();
}

// Depuis le chrono de rounds : formulaire prêt, rounds déjà notés.
function openMatWithRounds(n) {
  matCounts.rounds = clampCount(n);
  document.getElementById('matDetails').open = true;
  renderMatCounters();
}

// Depuis l'Historique : formulaire prérempli, la date d'origine est gardée.
function openMatForEdit(id) {
  const mat = loadMats().find((m) => m.id === id);
  if (!mat) return;
  resetMatForm();
  const preset = MAT_CHOICES.minutes.some(([v]) => v === String(mat.minutes));
  matDraft = { ...MAT_DEFAULTS, minutes: preset ? String(mat.minutes) : 'autre', type: mat.type, medal: mat.medal || '' };
  document.getElementById('matOther').value = preset ? '' : String(mat.minutes);
  matCounts = { ...emptyMatCounts(), ...Object.fromEntries([...MAT_COUNT_KEYS, ...MAT_RESULT_KEYS].map((k) => [k, mat[k] || 0])) };
  document.getElementById('matNotes').value = mat.notes || '';
  document.getElementById('matDetails').open = !!(mat.rounds || mat.subsFor || mat.subsAgainst || mat.notes);
  renderMatForm();
  renderMatCounters();
  showView('jjb');
  setMatEditMode(mat);
  document.getElementById('viewTitle').textContent = 'Modifier l\'entraînement';
  const back = document.getElementById('backBtn');
  back.dataset.goto = 'historique';
}

function renderMatForm() {
  for (const box of document.querySelectorAll('[data-mat]')) {
    for (const b of box.children) b.setAttribute('aria-pressed', matDraft[box.dataset.mat] === b.dataset.value);
  }
  document.getElementById('matOtherRow').hidden = matDraft.minutes !== 'autre';
  document.getElementById('matResult').hidden = matDraft.type !== 'compet';
}

function initMatUI() {
  for (const box of document.querySelectorAll('[data-mat]')) {
    for (const [value, label] of MAT_CHOICES[box.dataset.mat]) {
      const b = el('button', 'chip', label);
      b.type = 'button';
      b.dataset.value = value;
      box.append(b);
    }
    box.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      matDraft[box.dataset.mat] = chip.dataset.value;
      renderMatForm();
      if (chip.dataset.value === 'autre') document.getElementById('matOther').focus();
    });
  }
  document.getElementById('matCounters').append(...MAT_COUNTERS.map(([k, label]) => matCounter(k, label)));
  document.getElementById('matResultCounters').append(...MAT_RESULT_COUNTERS.map(([k, label]) => matCounter(k, label)));
  for (const counters of [document.getElementById('matCounters'), document.getElementById('matResultCounters')]) {
    counters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-step]');
      if (!btn) return;
      const key = btn.closest('[data-counter]').dataset.counter;
      matCounts[key] = clampCount(matCounts[key] + Number(btn.dataset.step), key);
      renderMatCounters();
    });
    counters.addEventListener('change', (e) => {
      const box = e.target.closest('[data-counter]');
      if (!box) return;
      matCounts[box.dataset.counter] = clampCount(e.target.value, box.dataset.counter);
      renderMatCounters();
    });
  }
  document.getElementById('matReview').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-tech]');
    if (!chip) return;
    const notes = document.getElementById('matNotes');
    const name = chip.dataset.tech;
    if (techniquesOf(notes.value).some((t) => techniqueKey(t) === techniqueKey(name))) return;
    const base = notes.value.replace(/[\s,;]+$/, '');
    notes.value = (base ? base + ', ' : '') + name;
  });
  document.getElementById('matBtn').addEventListener('click', resetMatForm);
  document.getElementById('matSave').addEventListener('click', () => {
    let minutes = Number(matDraft.minutes);
    if (matDraft.minutes === 'autre') minutes = Math.round(parseFloat(document.getElementById('matOther').value));
    if (!(minutes >= 1 && minutes <= 600)) {
      toast('Durée entre 1 et 600 minutes');
      return;
    }
    const cardsBefore = typeof techniqueCards === 'function' ? techniqueCards(loadMats()) : null;
    if (matEditId) {
      try {
        updateMat(matEditId, { minutes, type: matDraft.type, ...readMatCounters(), medal: matDraft.medal, notes: document.getElementById('matNotes').value });
      } catch {
        toast('Impossible d\'enregistrer');
        return;
      }
      setMatEditMode(null);
      toast('Entraînement modifié');
      showView('historique');
      if (typeof checkAchievements === 'function') checkAchievements();
      if (cardsBefore) announceCards(cardsBefore);
      return;
    }
    const day = new Date();
    if (matDraft.day === 'hier') day.setDate(day.getDate() - 1);
    const drink = typeof takeBoost === 'function' ? takeBoost(loadChests()) : { mult: 1 };
    try {
      addMat({
        minutes, type: matDraft.type, date: dateKey(day),
        ...readMatCounters(), medal: matDraft.medal, notes: document.getElementById('matNotes').value,
        ...(drink.mult > 1 ? { boost: drink.mult } : {}),
      });
    } catch {
      toast('Impossible d\'enregistrer');
      return;
    }
    if (drink.mult > 1) saveChests(drink.state);
    toast(drink.mult > 1 ? `Entraînement enregistré : XP ×${drink.mult} !` : 'Entraînement enregistré');
    showView('accueil');
    if (typeof checkAchievements === 'function') checkAchievements();
    if (cardsBefore) announceCards(cardsBefore);
  });
  renderMatForm();
  renderMatCounters();
}
