'use strict';

/* Choix d'exercices en plein écran : recherche, familles, liste à toucher.
   Sert à « Ajouter un exercice » (séance du jour) et au créateur de séance perso. */

const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Filtre une liste d'exercices par texte (sans accents ni majuscules) et par famille ('tout' = toutes).
function searchExercises(list, query, cat) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return list.filter((ex) => (cat === 'tout' || ex.cat === cat) && words.every((w) => fold(typeof trad === 'function' ? `${trad(ex.name)} ${ex.name}` : ex.name).includes(w)));
}

// Matériel en clair, court : « Machine », « Haltères ou Kettlebell », « Sans matériel ».
function equipText(ex) {
  if (!ex.equip.length) return 'Sans matériel';
  const name = (k) => (k === 'salle' ? 'Machine' : labelFor('equipment', k));
  return ex.equip.map((g) => g.map(name).join(' ou ')).join(' + ');
}

const picker = { list: [], taken: new Set(), onPick: null, single: false, cat: 'tout', query: '', added: 0 };

function renderPickerList() {
  const box = document.getElementById('exPickList');
  const found = searchExercises(picker.list, picker.query, picker.cat);
  const rows = found.map((ex) => {
    const cat = CATEGORIES.find(([k]) => k === ex.cat);
    const taken = picker.taken.has(ex.id);
    const b = el('button', 'pick-row' + (taken ? ' is-taken' : ''));
    b.type = 'button';
    b.dataset.pick = ex.id;
    b.disabled = taken;
    const txt = el('span', 'pick-txt');
    txt.append(el('span', 'pick-name', ex.name), el('span', 'pick-meta', `${cat[1]} · ${equipText(ex)}`));
    b.append(miniPerso(ex.id), txt, iconEl('span', 'pick-add', taken ? 'check' : picker.single ? 'melange' : 'plus', taken ? (picker.single ? 'Déjà là' : 'Ajouté') : picker.single ? 'Choisir' : 'Ajouter'));
    b.setAttribute('aria-label', taken ? `${ex.name} : déjà ajouté` : `${picker.single ? 'Choisir' : 'Ajouter'} ${ex.name}`);
    return b;
  });
  if (!rows.length) rows.push(el('p', 'muted center pick-empty', 'Aucun exercice ne correspond. Essaie un autre mot.'));
  box.replaceChildren(...rows);
  document.getElementById('exPickCount').textContent = `${found.length} exercice${found.length > 1 ? 's' : ''}`;
  for (const c of document.querySelectorAll('#exPickCats .chip')) c.setAttribute('aria-pressed', String(c.dataset.cat === picker.cat));
  const done = document.getElementById('exPickDone');
  done.classList.toggle('btn-primary', !picker.single);
  done.textContent = picker.single ? 'Annuler' : picker.added ? `Terminé · ${picker.added} ajouté${picker.added > 1 ? 's' : ''}` : 'Terminé';
}

// Ouvre le choix. list : exercices proposés ; taken : ids déjà dans la séance ; onPick(id) à chaque ajout.
function openExPicker({ title, list, taken = [], onPick, onClose, single = false }) {
  Object.assign(picker, { list, taken: new Set(taken), onPick, onClose, single, cat: 'tout', query: '', added: 0 });
  document.getElementById('exPickTitle').textContent = title;
  const cats = CATEGORIES.filter(([k]) => list.some((ex) => ex.cat === k));
  const chips = [['tout', 'Tout'], ...cats].map(([k, label]) => {
    const c = el('button', 'chip', label);
    c.type = 'button';
    c.dataset.cat = k;
    return c;
  });
  document.getElementById('exPickCats').replaceChildren(...chips);
  document.getElementById('exPickCats').hidden = cats.length < 2;
  const search = document.getElementById('exPickSearch');
  search.value = '';
  renderPickerList();
  const dlg = document.getElementById('exPicker');
  if (!dlg.open) dlg.showModal();
  document.getElementById('exPickList').scrollTop = 0;
}

function initExPicker() {
  const dlg = document.getElementById('exPicker');
  document.getElementById('exPickSearch').addEventListener('input', (e) => {
    picker.query = e.target.value;
    renderPickerList();
  });
  document.getElementById('exPickCats').addEventListener('click', (e) => {
    const c = e.target.closest('.chip');
    if (!c) return;
    picker.cat = c.dataset.cat;
    renderPickerList();
    c.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
  document.getElementById('exPickList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b || b.disabled) return;
    picker.taken.add(b.dataset.pick);
    picker.added += 1;
    const pick = picker.onPick;
    // Un seul choix (remplacer) : on ferme tout de suite.
    if (picker.single) finish();
    if (pick) pick(b.dataset.pick);
    if (dlg.open) renderPickerList();
  });
  // Fermeture : tout de suite par les boutons, ou par le retour Android / Échap (événement « close »).
  const finish = () => {
    const cb = picker.onClose;
    picker.onPick = null;
    picker.onClose = null;
    if (dlg.open) dlg.close();
    if (cb) cb(picker.added);
  };
  document.getElementById('exPickDone').addEventListener('click', finish);
  document.getElementById('exPickClose').addEventListener('click', finish);
  dlg.addEventListener('close', finish);
}
