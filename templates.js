'use strict';

/*
  Mes séances : séances perso enregistrées comme modèles, à relancer en un clic.
  Un modèle : { id, name, items: [{ id (exercice), sets, amount (répétitions ou secondes) }] }.
*/

const TEMPLATES_KEY = 'bjjprep.templates';
const TEMPLATE_MAX = 30;
// Sans Premium : 3 séances perso. Celles déjà faites restent, on ne peut juste plus en ajouter.
const TEMPLATE_FREE = 3;
const templateLimit = (premium) => (premium ? TEMPLATE_MAX : TEMPLATE_FREE);
const premiumNow = () => typeof premiumActive === 'function' && premiumActive();
const templateFull = () => loadTemplates().length >= templateLimit(premiumNow());
const TEMPLATE_ITEMS_MAX = 20;
const TEMPLATE_NAME_MAX = 40;

const clampInt = (v, min, max) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)));

function cleanTemplateItem(it) {
  if (!it || typeof it !== 'object') return null;
  const ex = EXERCISES.find((x) => x.id === it.id);
  if (!ex) return null;
  const time = ex.mode === 'time';
  return { id: ex.id, sets: clampInt(it.sets, 1, 10), amount: clampInt(it.amount, time ? 5 : 1, time ? 600 : 100) };
}

function cleanTemplate(t) {
  if (!t || typeof t !== 'object') return null;
  const name = typeof t.name === 'string' ? t.name.trim().slice(0, TEMPLATE_NAME_MAX) : '';
  if (!name || typeof t.id !== 'string' || !t.id || t.id.length > 40) return null;
  const items = (Array.isArray(t.items) ? t.items : []).map(cleanTemplateItem).filter(Boolean).slice(0, TEMPLATE_ITEMS_MAX);
  if (!items.length) return null;
  const out = { id: t.id, name, items };
  if (PLACES.some(([k]) => k === t.place)) out.place = t.place;
  return out;
}

// Lieu d'une séance perso : celui choisi, sinon « poids du corps » si aucun exercice ne demande de matériel.
function templatePlace(t) {
  if (PLACES.some(([k]) => k === t.place)) return t.place;
  const exs = (t.items || []).map((it) => EXERCISES.find((x) => x.id === it.id)).filter(Boolean);
  return exs.length && exs.every((ex) => !ex.equip.length) ? 'pdc' : 'salle';
}

function cleanTemplates(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const t of raw.map(cleanTemplate).filter(Boolean)) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out.slice(0, TEMPLATE_MAX);
}

function loadTemplates() {
  try { return cleanTemplates(JSON.parse(localStorage.getItem(TEMPLATES_KEY))); } catch { return []; }
}

function saveTemplates(list) {
  localStorage.setItem(TEMPLATES_KEY, JSON.stringify(cleanTemplates(list)));
}

// Crée (sans id) ou remplace (avec id) un modèle. Lève une erreur lisible si invalide.
function saveTemplate(fields, now = Date.now()) {
  const name = String(fields.name || '').trim();
  if (!name) throw new Error('Donne un nom à ta séance');
  const t = cleanTemplate({ ...fields, name, id: fields.id || 'tpl-' + now });
  if (!t) throw new Error('Ajoute au moins un exercice');
  const all = loadTemplates();
  const i = all.findIndex((x) => x.id === t.id);
  if (i >= 0) all[i] = t;
  else if (all.length >= TEMPLATE_MAX) throw new Error(`${TEMPLATE_MAX} séances au maximum`);
  else if (all.length >= templateLimit(premiumNow())) throw new Error(`${TEMPLATE_FREE} séances perso en gratuit : passe Premium pour en avoir plus`);
  else all.push(t);
  saveTemplates(all);
  return t;
}

function deleteTemplate(id) {
  saveTemplates(loadTemplates().filter((t) => t.id !== id));
}

// Dosage proposé quand on ajoute un exercice : celui d'une séance complète à ton niveau.
function newTemplateItem(id, settings) {
  const ex = EXERCISES.find((x) => x.id === id);
  const d = dosageFor(ex, ex.cat, 'complete', settings.level, settings.restPace);
  return { id, sets: d.sets, amount: d.seconds || d.reps };
}

// Garder une séance de l'historique comme séance perso (séries prévues, sinon faites).
function templateFromEntry(entry, name, now = Date.now()) {
  const items = (entry.exercises || []).map((e) => ({
    id: e.id,
    sets: Number.isInteger(e.sets) && e.sets > 0 ? e.sets : Math.max(1, (e.log || []).length),
    amount: e.target || (((e.log || [])[0]) || {}).seconds || (((e.log || [])[0]) || {}).reps,
  }));
  return saveTemplate({ name, items }, now);
}

// Garder la séance du jour (telle qu'affichée) comme séance perso.
function templateFromSession(session, name, now = Date.now()) {
  const items = session.blocks.flatMap((b) => b.items).map((it) => ({ id: it.ex.id, sets: it.sets, amount: it.seconds || it.reps }));
  return saveTemplate({ name, items }, now);
}

function templateSession(t, settings, date) {
  return customSession({
    type: 'complete',
    label: t.name,
    reason: 'Ta séance perso. Les charges sont reprises de la dernière fois.',
    title: t.name,
    exercises: t.items.map((it) => ({ id: it.id, sets: it.sets, target: it.amount })),
  }, settings, date);
}

/* ---------- Écrans ---------- */

let tplDraft = { id: null, name: '', place: null, items: [] };

function templateMeta(t) {
  const s = templateSession(t, settings, new Date());
  const n = t.items.length;
  return `${n} exercice${n > 1 ? 's' : ''}${s ? ` · ≈ ${s.minutes} min` : ''}`;
}

function renderTemplates() {
  const list = loadTemplates();
  document.getElementById('tplEmpty').hidden = list.length > 0;
  const tplNew = document.getElementById('tplNew');
  tplNew.hidden = list.length >= TEMPLATE_MAX;
  const locked = templateFull();
  tplNew.classList.toggle('is-locked', locked);
  tplNew.lastChild.textContent = locked ? 'Créer une séance (Premium)' : 'Créer une séance';
  const quota = document.getElementById('tplQuota');
  if (quota) {
    quota.hidden = premiumNow();
    quota.textContent = `${Math.min(list.length, TEMPLATE_FREE)} / ${TEMPLATE_FREE} séances perso en gratuit. Illimitées avec Premium.`;
  }
  document.getElementById('tplList').replaceChildren(...list.map((t) => {
    const card = el('div', 'card tpl-card');
    const place = PLACES.find(([k]) => k === templatePlace(t));
    card.append(el('h2', null, t.name), el('p', 'muted small', `${place[1]} · ${templateMeta(t)}`));
    card.append(el('p', 'small tpl-exlist', t.items.map((it) => EXERCISES.find((x) => x.id === it.id).name).join(' · ')));
    const go = iconEl('button', 'btn btn-primary', 'play', 'Lancer');
    go.dataset.tplStart = t.id;
    go.setAttribute('aria-label', `Lancer ${t.name}`);
    const actions = el('div', 'mat-actions');
    const edit = el('button', 'btn btn-small', 'Modifier');
    edit.dataset.tplEdit = t.id;
    edit.setAttribute('aria-label', `Modifier ${t.name}`);
    const del = el('button', 'btn btn-ghost btn-small hold', 'Supprimer');
    del.dataset.tplDelete = t.id;
    del.setAttribute('aria-label', `Supprimer ${t.name}`);
    actions.append(edit, del);
    card.append(go, actions);
    return card;
  }));
}

function tplMini(label, field, i, value, step) {
  const box = el('div', 'tpl-mini');
  box.append(el('span', 'stepper-label', label));
  const row = el('div', 'tpl-mini-row');
  const minus = el('button', 'stepbtn', '−');
  minus.type = 'button';
  Object.assign(minus.dataset, { tplField: field, tplI: i, tplDelta: -step });
  minus.setAttribute('aria-label', `${label} moins ${step}`);
  const input = el('input', 'stepval');
  input.type = 'number';
  input.inputMode = 'numeric';
  input.value = value;
  Object.assign(input.dataset, { tplField: field, tplI: i });
  input.setAttribute('aria-label', label);
  const plus = el('button', 'stepbtn', '+');
  plus.type = 'button';
  Object.assign(plus.dataset, { tplField: field, tplI: i, tplDelta: step });
  plus.setAttribute('aria-label', `${label} plus ${step}`);
  row.append(minus, input, plus);
  box.append(row);
  return box;
}

function renderTplEditor() {
  const items = tplDraft.items.map((it, i) => {
    const ex = EXERCISES.find((x) => x.id === it.id);
    const time = ex.mode === 'time';
    const card = el('div', 'card tpl-item');
    card.append(el('p', 'tpl-item-name', `${i + 1}. ${ex.name}`));
    const dose = el('div', 'tpl-dose');
    dose.append(tplMini('Séries', 'sets', i, it.sets, 1),
      tplMini(time ? (ex.perSide ? 'Secondes / côté' : 'Secondes') : (ex.perSide ? 'Répét. / côté' : 'Répétitions'), 'amount', i, it.amount, time ? 5 : 1));
    const actions = el('div', 'tpl-item-actions');
    const up = el('button', 'btn btn-ghost btn-small', '↑');
    Object.assign(up.dataset, { tplMove: -1, tplI: i });
    up.setAttribute('aria-label', `Monter ${ex.name}`);
    up.disabled = i === 0;
    const down = el('button', 'btn btn-ghost btn-small', '↓');
    Object.assign(down.dataset, { tplMove: 1, tplI: i });
    down.setAttribute('aria-label', `Descendre ${ex.name}`);
    down.disabled = i === tplDraft.items.length - 1;
    const rm = el('button', 'btn btn-ghost btn-small', 'Retirer');
    rm.dataset.tplRemove = i;
    rm.setAttribute('aria-label', `Retirer ${ex.name}`);
    actions.append(up, down, rm);
    card.append(dose, actions);
    return card;
  });
  document.getElementById('tplItems').replaceChildren(...items);
  document.getElementById('tplItemsEmpty').hidden = items.length > 0;

  // Lieu choisi : il décide du catalogue proposé.
  for (const t of document.querySelectorAll('#tplPlace [data-place]')) t.setAttribute('aria-pressed', String(t.dataset.place === tplDraft.place));
  const add = document.getElementById('tplAddBtn');
  add.hidden = tplDraft.items.length >= TEMPLATE_ITEMS_MAX;
  add.disabled = !tplDraft.place;
  setIconText(add, 'plus', 'Ajouter des exercices');
  document.getElementById('tplItemsEmpty').textContent = tplDraft.place
    ? 'Touche « Ajouter des exercices » pour choisir dans le catalogue.'
    : 'Choisis où tu t\'entraînes, puis ajoute tes exercices.';
  renderTplMinutes();
}

function renderTplMinutes() {
  const s = tplDraft.items.length ? templateSession({ name: 'x', items: tplDraft.items }, settings, new Date()) : null;
  document.getElementById('tplMinutes').textContent = s ? `≈ ${s.minutes} min` : '';
}

function openTplEditor(t, place = null) {
  tplDraft = t ? { ...structuredClone(t), place: templatePlace(t) } : { id: null, name: '', place, items: [] };
  document.getElementById('tplName').value = tplDraft.name;
  renderTplEditor();
  showView('seanceEdit');
  document.getElementById('backBtn').dataset.goto = 'seances';
}

// Relit les chiffres tapés (même sans « change ») avant d'enregistrer ou de redessiner.
function readTplInputs() {
  for (const input of document.querySelectorAll('#tplItems .stepval')) {
    const it = tplDraft.items[Number(input.dataset.tplI)];
    if (it) it[input.dataset.tplField] = Number(input.value);
  }
  tplDraft.items = tplDraft.items.map(cleanTemplateItem).filter(Boolean);
}

function initTemplatesUI() {
  document.getElementById('tplNew').addEventListener('click', () => {
    if (templateFull()) { if (typeof premiumGate === 'function') premiumGate('programs'); return; }
    openTplEditor(null);
  });
  document.getElementById('tplList').addEventListener('click', (e) => {
    const go = e.target.closest('[data-tpl-start]');
    if (go) {
      if (wo) { toast('Termine d\'abord ta séance en cours'); return; }
      const t = loadTemplates().find((x) => x.id === go.dataset.tplStart);
      const session = t && templateSession(t, settings, new Date());
      if (session) startWorkout(session);
      return;
    }
    const ed = e.target.closest('[data-tpl-edit]');
    if (ed) {
      openTplEditor(loadTemplates().find((x) => x.id === ed.dataset.tplEdit));
      return;
    }
    const del = e.target.closest('[data-tpl-delete]');
    if (del) {
      if (!holdOk(del, 'Supprimer cette séance perso ? Ton historique est gardé.')) return;
      deleteTemplate(del.dataset.tplDelete);
      toast('Séance supprimée');
      renderTemplates();
    }
  });
  const items = document.getElementById('tplItems');
  items.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    readTplInputs();
    const i = Number(b.dataset.tplI ?? b.dataset.tplRemove);
    if (b.dataset.tplDelta) {
      const it = tplDraft.items[i];
      it[b.dataset.tplField] += Number(b.dataset.tplDelta);
      tplDraft.items[i] = cleanTemplateItem(it);
    } else if (b.dataset.tplMove) {
      const j = i + Number(b.dataset.tplMove);
      if (j < 0 || j >= tplDraft.items.length) return;
      [tplDraft.items[i], tplDraft.items[j]] = [tplDraft.items[j], tplDraft.items[i]];
    } else if (b.dataset.tplRemove !== undefined) {
      tplDraft.items.splice(i, 1);
    }
    renderTplEditor();
  });
  // Chiffre tapé : on corrige la valeur sur place, sans tout redessiner (le toucher suivant n'est pas perdu).
  items.addEventListener('change', () => {
    readTplInputs();
    for (const input of document.querySelectorAll('#tplItems .stepval')) {
      const it = tplDraft.items[Number(input.dataset.tplI)];
      if (it) input.value = it[input.dataset.tplField];
    }
    renderTplMinutes();
  });
  document.getElementById('tplPlace').addEventListener('click', (e) => {
    const b = e.target.closest('[data-place]');
    if (!b) return;
    readTplInputs();
    tplDraft.place = b.dataset.place;
    renderTplEditor();
  });
  document.getElementById('tplAddBtn').addEventListener('click', () => {
    if (!tplDraft.place) return;
    readTplInputs();
    const place = PLACES.find(([k]) => k === tplDraft.place);
    openExPicker({
      title: place[1],
      list: catalogFor(tplDraft.place, settings),
      taken: tplDraft.items.map((it) => it.id),
      onPick: (id) => {
        if (tplDraft.items.length >= TEMPLATE_ITEMS_MAX) { toast(`${TEMPLATE_ITEMS_MAX} exercices au maximum`); return; }
        tplDraft.items.push(newTemplateItem(id, settings));
        renderTplEditor();
      },
    });
  });
  document.getElementById('tplSave').addEventListener('click', () => {
    readTplInputs();
    tplDraft.name = document.getElementById('tplName').value;
    try {
      saveTemplate(tplDraft);
    } catch (err) {
      toast(err.message);
      return;
    }
    toast('Séance enregistrée');
    showView('seances');
  });
}

// Demande un nom puis enregistre ; make(name) crée la séance perso. Annuler : rien.
function keepAsTemplate(defaultName, make) {
  if (templateFull() && typeof premiumGate === 'function') { premiumGate('programs'); return; }
  const name = prompt('Nom de ta séance perso', defaultName.slice(0, TEMPLATE_NAME_MAX));
  if (name === null) return;
  try {
    make(name);
  } catch (err) {
    toast(err.message);
    return;
  }
  toast('Ajoutée à tes séances perso');
}
