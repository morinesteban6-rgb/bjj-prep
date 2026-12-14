'use strict';

/*
  Entraînements de JJB (tatami) : stockage.
  Chaque entraînement : { id, date: 'YYYY-MM-DD', startedAt, minutes (1 à 600), type }.
  L'écran pour en enregistrer un est plus bas dans ce fichier.
*/

const MAT_KEY = 'bjjprep.mat';
const MAT_TYPES = [['cours', 'Cours'], ['openmat', 'Open mat'], ['compet', 'Compétition']];

// Renvoie un entraînement propre, ou null s'il est invalide.
function cleanMat(m) {
  if (!m || typeof m !== 'object') return null;
  if (typeof m.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(m.date)) return null;
  const minutes = m.minutes;
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0 || minutes > 600) return null;
  if (!MAT_TYPES.some(([k]) => k === m.type)) return null;
  const startedAt = typeof m.startedAt === 'number' && Number.isFinite(m.startedAt) ? m.startedAt : 0;
  const id = typeof m.id === 'string' && m.id && m.id.length <= 40 ? m.id : 'mat-' + startedAt;
  return { id, date: m.date, startedAt, minutes: Math.round(minutes), type: m.type };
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

function addMat({ minutes, type, date }, now = new Date()) {
  const [y, mo, d] = date.split('-').map(Number);
  const mat = cleanMat({
    id: 'mat-' + now.getTime(),
    date,
    startedAt: new Date(y, mo - 1, d, 12).getTime(),
    minutes,
    type,
  });
  if (!mat) throw new Error('Entraînement invalide');
  saveMats([...loadMats(), mat]);
  return mat;
}

function deleteMat(id) {
  saveMats(loadMats().filter((m) => m.id !== id));
}
