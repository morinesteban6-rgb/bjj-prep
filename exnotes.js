'use strict';

/* Notes personnelles par exercice (réglage du banc, prise, charge de départ…). Sans affichage. */

const EXNOTES_KEY = 'bjjprep.exnotes';
const EXNOTE_MAX = 120;

// { idExercice: 'texte' } : ne garde que des textes non vides, ids raisonnables.
function cleanExNotes(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, text] of Object.entries(raw)) {
    if (id.length > 60 || typeof text !== 'string') continue;
    const t = text.trim().slice(0, EXNOTE_MAX);
    if (t) out[id] = t;
  }
  return out;
}

function loadExNotes() {
  try { return cleanExNotes(JSON.parse(localStorage.getItem(EXNOTES_KEY))); } catch { return {}; }
}

function saveExNotes(notes) {
  localStorage.setItem(EXNOTES_KEY, JSON.stringify(cleanExNotes(notes)));
}

// Texte vide : la note est supprimée.
function setExNote(id, text) {
  const notes = loadExNotes();
  const t = String(text || '').trim().slice(0, EXNOTE_MAX);
  if (t) notes[id] = t;
  else delete notes[id];
  saveExNotes(notes);
  return t;
}
