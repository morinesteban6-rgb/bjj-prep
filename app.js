'use strict';

const APP_VERSION = '0.145.0';

/* ---------- Navigation entre les onglets ---------- */

const VIEWS = ['accueil', 'seance', 'ceinture', 'nutrition', 'historique', 'profil', 'techniques', 'records', 'seances', 'seanceEdit', 'jjb', 'rounds', 'amis', 'reglages', 'sauvegarde', 'bibliotheque', 'workout'];

function showView(name) {
  if (!VIEWS.includes(name)) name = 'accueil';
  for (const v of VIEWS) {
    document.getElementById('view-' + v).hidden = v !== name;
  }
  // Les écrans secondaires (ex. Bibliothèque) allument l'onglet de leur écran parent.
  const parent = document.getElementById('view-' + name).dataset.parent;
  const back = document.getElementById('backBtn');
  back.hidden = !parent;
  back.dataset.goto = parent || '';
  if (name === 'bibliotheque') renderLibrary();
  if (name === 'seance' || name === 'accueil') renderSession();
  if (name === 'ceinture') renderBeltTab();
  if (name === 'nutrition') renderNutrition();
  if (name === 'historique') renderHistory();
  if (name === 'profil') renderProfile();
  if (name === 'techniques') renderTechniques();
  if (name === 'records') renderRecords();
  if (name === 'jjb') renderMatReview();
  if (name === 'seances') renderTemplates();
  if (name === 'sauvegarde') renderBackup();
  if (name !== 'amis') document.body.classList.remove('has-fab', 'is-reacting');
  if (name === 'amis') showSocial();
  if (name !== 'seance') stopCoach();
  onWorkoutView(name === 'workout');
  onRoundsView(name === 'rounds');
  document.body.classList.toggle('in-workout', name === 'workout');
  document.body.classList.toggle('on-home', name === 'accueil');
  // L'onglet allumé est celui de l'écran racine (Sauvegarde → Réglages → Profil).
  let root = name;
  while (document.getElementById('view-' + root).dataset.parent) root = document.getElementById('view-' + root).dataset.parent;
  for (const b of document.querySelectorAll('.navbtn')) {
    if (b.dataset.view === root) b.setAttribute('aria-current', 'page');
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

/* ---------- Sons ---------- */

// Le navigateur n'autorise le son qu'après un appui : on le prépare au tout premier, n'importe où.
for (const type of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(type, unlockSound, true);

// Un clic sec à chaque bouton. Les sons qui donnent envie sont gardés pour les exploits.
// Les boutons qui ont leur propre son (série validée, boutique) sont laissés de côté.
document.addEventListener('click', (e) => {
  const b = e.target.closest('button, summary, [role="button"]');
  if (!b || b.disabled || b.closest('[data-act="done"], [data-act="stoptimer"], .shop-btn')) return;
  unlockSound();
  playSfx('click');
}, true);

/* ---------- Réglages ---------- */

// Les choix et la lecture des réglages sont dans settings.js.
let settings = loadSettings();

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    localStorage.setItem(SETTINGS_AT_KEY, String(Date.now()));
    toast('Enregistré ✓');
  } catch {
    toast('Impossible d\'enregistrer');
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
      const on = MULTI.includes(key) ? settings[key].includes(b.dataset.value) : String(key === 'lang' ? APP_LANG : settings[key]) === b.dataset.value;
      b.setAttribute('aria-pressed', on);
    }
  }
  const bw = document.getElementById('bodyweight');
  if (document.activeElement !== bw) bw.value = settings.bodyweight == null ? '' : settings.bodyweight;
  document.getElementById('bodyweightUnit').textContent = settings.unit;
  const tw = document.getElementById('targetWeight');
  if (document.activeElement !== tw) tw.value = settings.targetWeight == null ? '' : settings.targetWeight;
  document.getElementById('targetWeightUnit').textContent = settings.unit;
  const height = document.getElementById('height');
  if (document.activeElement !== height) height.value = settings.height == null ? '' : settings.height;
  const comp = document.getElementById('compDate');
  if (document.activeElement !== comp) comp.value = settings.compDate || '';
  document.getElementById('compClear').hidden = !settings.compDate;
  // Sans compète : un bouton, pas un champ de date vide.
  const editing = document.activeElement === comp;
  document.getElementById('compRow').hidden = !settings.compDate && !editing;
  document.getElementById('compAdd').hidden = !!settings.compDate || editing;
  renderSetValues();
  renderSummary();
}

// Réglages repliés : chaque ligne montre ce qui est choisi, sans ouvrir.
const SET_EMPTY = { bjjDays: 'Aucun', prepDays: 'Auto', equipment: 'Poids du corps', sensitiveZones: 'Aucune' };
function renderSetValues() {
  for (const item of document.querySelectorAll('#view-reglages details.set-item:not(.install-card)')) {
    const parts = [];
    for (const box of item.querySelectorAll('[data-setting]')) {
      const on = [...box.children].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.split(' — ')[0]);
      parts.push(on.length ? on.join(', ') : SET_EMPTY[box.dataset.setting] || '');
    }
    if (item.querySelector('#height') && settings.height != null) parts.push(settings.height + ' cm');
    if (item.querySelector('#bodyweight')) parts.push(settings.bodyweight == null ? 'À remplir' : `${settings.bodyweight} ${settings.unit}`);
    if (item.querySelector('#compDate')) parts.push(settings.compDate ? new Date(settings.compDate + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'Aucune');
    item.querySelector('.set-val').textContent = parts.filter(Boolean).join(' · ') || 'À choisir';
  }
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
  } else if (key === 'unit' && value !== settings.unit && (settings.bodyweight != null || settings.targetWeight != null)) {
    // Le poids de corps suit l'unité choisie.
    const kgToLb = 2.20462;
    const conv = (v) => (v == null ? null : Math.round((value === 'lb' ? v * kgToLb : v / kgToLb) * 10) / 10);
    settings.bodyweight = conv(settings.bodyweight);
    settings.targetWeight = conv(settings.targetWeight);
    settings.unit = value;
  } else {
    settings[key] = NUMERIC.includes(key) ? Number(value) : value;
  }
  settings.configured = true;
  saveSettings();
  if (key === 'lang' && value !== APP_LANG) { location.reload(); return; } // toute la page repart dans l'autre langue
  renderSettings();
});

document.getElementById('bodyweight').addEventListener('change', (e) => {
  const v = parseFloat(String(e.target.value).replace(',', '.'));
  const clean = sanitizeSettings({ ...settings, bodyweight: v }).bodyweight;
  if (e.target.value !== '' && clean == null) toast('Poids entre 20 et 400');
  settings.bodyweight = e.target.value === '' ? null : clean;
  if (clean != null) {
    try { saveWeights(recordWeight(loadWeights(), dateKey(new Date()), toKg(clean, settings.unit))); } catch { /* pas grave */ }
  }
  settings.configured = true;
  saveSettings();
  renderSettings();
});

document.getElementById('targetWeight').addEventListener('change', (e) => {
  const v = parseFloat(String(e.target.value).replace(',', '.'));
  const clean = sanitizeSettings({ targetWeight: v }).targetWeight;
  if (e.target.value !== '' && clean == null) toast('Poids entre 20 et 400');
  settings.targetWeight = e.target.value === '' ? null : clean;
  settings.configured = true;
  saveSettings();
  renderSettings();
});

document.getElementById('height').addEventListener('change', (e) => {
  const clean = sanitizeSettings({ height: parseFloat(String(e.target.value).replace(',', '.')) }).height;
  if (e.target.value !== '' && clean == null) toast('Taille entre 100 et 250 cm');
  settings.height = e.target.value === '' ? null : clean;
  settings.configured = true;
  saveSettings();
  renderSettings();
});

function setCompDate(value) {
  settings.compDate = sanitizeSettings({ compDate: value }).compDate;
  settings.configured = true;
  saveSettings();
  renderSettings();
}
document.getElementById('compDate').addEventListener('change', (e) => setCompDate(e.target.value));
document.getElementById('compAdd').addEventListener('click', () => {
  const comp = document.getElementById('compDate');
  document.getElementById('compAdd').hidden = true;
  document.getElementById('compRow').hidden = false;
  comp.focus();
  try { comp.showPicker(); } catch (e) { /* navigateur sans showPicker : le champ est ouvert, il suffit de toucher */ }
});
document.getElementById('compClear').addEventListener('click', () => {
  document.getElementById('compDate').value = '';
  setCompDate(null);
});

// Compte à rebours de la prochaine compétition (jusqu'à un an, rien une fois passée).
function renderCompCard(now) {
  const card = document.getElementById('compCard');
  const days = settings.compDate ? daysUntil(settings.compDate, now) : -1;
  card.hidden = days < 0 || days > 365;
  if (card.hidden) return;
  document.getElementById('compText').textContent = days === 0 ? 'Compétition aujourd\'hui. Bon courage !' : `Compétition ${countdownText(days)}`;
}

const WEEK_TEXT = { complete: 'Prépa complète', moderee: 'Prépa modérée', legere: 'Récup · mobilité si tu veux' };

// Les 7 prochains jours, avec une coche sur aujourd'hui si quelque chose est déjà fait.
function renderWeek(now, force = false) {
  const today = dateKey(now);
  const doneToday = loadHistory().some((h) => h.date === today) || loadMats().some((m) => m.date === today);
  document.getElementById('weekList').replaceChildren(...weekPlan(settings, now, force).map((d) => {
    const li = el('li', d.date === today ? 'week-today' : null);
    const date = parseDay(d.date);
    const name = d.date === today ? 'Auj.' : `${OPTIONS.bjjDays.find(([k]) => k === d.day)[1]} ${date.getDate()}`;
    li.append(el('span', 'week-name', name));
    let what;
    if (d.comp) what = iconEl('span', 'week-what', 'medaille', 'Compétition');
    else if (d.bjj) what = iconEl('span', 'week-what', 'kimono', d.type === 'legere' ? 'JJB · mobilité si tu veux' : 'JJB');
    else if (d.rest) what = iconEl('span', 'week-what week-rest', 'pause', 'Repos');
    else what = iconEl('span', 'week-what', d.type === 'legere' ? 'mobilite' : 'force', WEEK_TEXT[d.type]);
    li.append(what);
    const done = iconEl('span', 'week-done', 'check', 'fait');
    done.hidden = !(d.date === today && doneToday);
    li.append(done);
    return li;
  }));
}

function labelsOf(key) {
  const values = MULTI.includes(key) ? settings[key] : [settings[key]];
  return OPTIONS[key].filter(([k]) => values.includes(k)).map(([, l]) => l);
}

// Petit résumé sur l'écran Séance.
function renderSummary() {
  const box = document.getElementById('settingsSummary');
  const btn = document.getElementById('gotoSettings');
  document.getElementById('welcomeCard').hidden = settings.configured;
  renderSession();
  if (!settings.configured) {
    box.hidden = true;
    btn.hidden = false;
    btn.textContent = 'Commencer par mes réglages';
    btn.classList.add('btn-primary');
    return;
  }
  const days = labelsOf('bjjDays');
  const equip = labelsOf('equipment');
  const zones = labelsOf('sensitiveZones');
  const rows = [
    ['kimono', 'JJB', days.length ? days.join(', ') : 'aucun jour choisi'],
    ...(settings.prepDays.length ? [['force', 'Prépa', labelsOf('prepDays').join(', ')]] : []),
    ['seance', 'Matériel', equip.length ? equip.join(', ') : 'poids du corps'],
    ['stats', 'Niveau', labelsOf('level')[0].split(' — ')[0]],
    ['blessure', 'À ménager', zones.length ? zones.join(', ') : 'rien'],
  ];
  box.replaceChildren(...rows.map(([ico, k, v]) => {
    const p = document.createElement('p');
    const strong = iconEl('strong', null, ico, k + ' : ');
    p.append(strong, v);
    return p;
  }));
  // Une fois réglé, le résumé reste prêt mais n'encombre plus l'écran : l'onglet Réglages suffit.
  box.hidden = true;
  btn.hidden = true;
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
    const b = ico ? iconEl('button', 'chip', ico, label) : el('button', 'chip', label);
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
  document.getElementById('libSearch').addEventListener('input', renderLibrary);
  document.getElementById('libMine').addEventListener('click', (e) => {
    const b = e.currentTarget;
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    renderLibrary();
  });
}

function issueText(issue) {
  if (issue.type === 'equip') {
    return 'Il faut : ' + issue.items.map((g) => g.map((i) => labelFor('equipment', i)).join(' ou ')).join(' + ');
  }
  if (issue.type === 'zones') {
    return 'Sollicite : ' + issue.items.map((z) => labelFor('sensitiveZones', z)).join(', ');
  }
  if (issue.type === 'excluded') return 'Tu ne veux plus le voir proposé';
  return 'Niveau ' + LEVEL_LABELS[issue.items[0]].toLowerCase();
}

// Ne plus proposer un exercice (ou le reproposer). Renvoie true s'il est maintenant exclu.
function toggleExcluded(id) {
  const list = settings.excluded;
  const now = !list.includes(id);
  settings.excluded = now ? [...list, id] : list.filter((k) => k !== id);
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    toast('Impossible d\'enregistrer');
  }
  return now;
}

function excludeButton(id) {
  const off = settings.excluded.includes(id);
  const b = el('button', 'btn btn-ghost btn-small', off ? 'Le reproposer' : 'Ne plus me le proposer');
  b.dataset.exclude = id;
  return b;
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
  const facts = exerciseFacts(loadHistory());
  const notes = loadExNotes();
  for (const ex of searchExercises(EXERCISES, document.getElementById('libSearch').value, libCat)) {
    const issues = exerciseIssues(ex, settings);
    if (mineOnly && issues.length) { hidden++; continue; }
    shown++;
    items.push(renderExercise(ex, issues, facts.get(ex.id), notes[ex.id]));
  }
  if (!items.length) items.push(el('p', 'muted center pick-empty', hidden ? 'Rien qui te convient ici. Décoche le filtre pour tout voir.' : 'Aucun exercice ne correspond. Essaie un autre mot.'));
  list.replaceChildren(...items);
  let count = shown + (shown > 1 ? ' exercices' : ' exercice');
  if (hidden) count += ` · ${hidden} masqué${hidden > 1 ? 's' : ''} (matériel, niveau, zones à ménager ou exclus)`;
  document.getElementById('libCount').textContent = count;
}

document.getElementById('libList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-exclude]');
  if (!b) return;
  const id = b.dataset.exclude;
  const off = toggleExcluded(id);
  renderLibrary();
  const again = document.querySelector(`#libList [data-exclude="${CSS.escape(id)}"]`);
  if (again) again.closest('details').open = true;
  toast(off ? 'Il ne sera plus proposé' : 'Il peut de nouveau être proposé');
});

function renderExercise(ex, issues, fact, note) {
  const d = el('details', 'ex lib-ex' + (issues.length ? ' ex-off' : ''));
  const sum = el('summary');
  const cat = CATEGORIES.find(([k]) => k === ex.cat);
  const txt = el('span', 'lib-txt');
  txt.append(el('span', 'ex-name', ex.name), el('span', 'ex-meta', `${cat[1]} · ${equipText(ex)}`));
  for (const i of issues) txt.append(el('span', 'ex-issue', issueText(i)));
  sum.append(miniPerso(ex.id), txt);
  d.append(sum);

  const body = el('div', 'ex-body');
  // Le personnage ne bouge que tant que la fiche est ouverte.
  const fig = el('div', 'wo-figure ex-figure');
  let stop = () => {};
  d.addEventListener('toggle', () => {
    stop();
    stop = d.open ? showExercise(fig, ex.id, figureBelt(), figureOutfit()) : () => {};
  });
  body.append(fig);
  body.append(exInfoBlock(ex.id));
  const ul = el('ul');
  for (const c of ex.cues) ul.append(el('li', null, c));
  body.append(ul);
  body.append(iconEl('p', 'ex-bjj', 'kimono', ex.bjj));
  // Ce que tu as déjà fait sur cet exercice.
  if (fact) {
    const mine = el('div', 'ex-mine');
    mine.append(iconEl('p', 'ex-mine-line', 'record', `Record : ${fact.record} (${shortDate(fact.recordDate)})`));
    mine.append(el('p', 'ex-mine-line', `Dernière fois (${shortDate(fact.lastDate)}) : ${fact.last}`));
    if (fact.max) {
      const n = (v) => String(v).replace('.', ',');
      mine.append(iconEl('p', 'ex-mine-line', 'force', `Max estimé : ≈ ${n(fact.max.value)} ${fact.max.unit}`));
      mine.append(el('p', 'ex-max-loads', fact.max.loads.map(([p, v]) => `${p} % : ${n(v)}`).join(' · ') + ' ' + fact.max.unit));
    }
    mine.append(el('p', 'muted small', `Fait sur ${fact.sessions} séance${fact.sessions > 1 ? 's' : ''}`));
    body.append(mine);
  }
  if (note) body.append(el('p', 'ex-meta ex-note', 'Ta note : ' + note));
  const facts = ['Niveau : ' + LEVEL_LABELS[ex.level]];
  if (ex.zones.length) facts.push('Sollicite : ' + ex.zones.map((z) => labelFor('sensitiveZones', z)).join(', '));
  body.append(el('p', 'muted small', facts.join(' · ')), excludeButton(ex.id));
  d.append(body);
  return d;
}

/* ---------- Séance du jour ---------- */

const TODAY_KEY = 'bjjprep.today';

const FEEL_TEXT = {
  dur: 'Tes 2 dernières séances étaient dures : si tu es cuit, touche « Fatigué aujourd\'hui ». ',
  facile: 'Tes 3 dernières séances étaient faciles : monte un peu la charge. ',
};

const TIME_CHOICES = [['0', 'Normal'], ['30', '30 min'], ['20', '20 min']];

// Choix du jour : numéro de tirage (« Autre séance »), temps disponible, fatigue. Repart à zéro chaque jour.
function todayState(dateStr) {
  const out = { shuffle: 0, time: 0, tired: false, force: false, swaps: {}, added: [] };
  try {
    const t = JSON.parse(localStorage.getItem(TODAY_KEY));
    if (t && t.date === dateStr) {
      if (Number.isInteger(t.shuffle)) out.shuffle = t.shuffle;
      if (TIME_CHOICES.some(([v]) => Number(v) === t.time)) out.time = t.time;
      out.tired = t.tired === true;
      out.force = t.force === true;
      if (Array.isArray(t.added)) out.added = t.added.filter((id) => typeof id === 'string').slice(0, 20);
      if (t.swaps && typeof t.swaps === 'object') {
        for (const [id, n] of Object.entries(t.swaps)) if (Number.isInteger(n) && n > 0) out.swaps[id] = n;
      }
    }
  } catch { /* abîmé : on repart à 0 */ }
  return out;
}
const todayShuffle = (dateStr) => todayState(dateStr).shuffle;

function saveToday(dateStr, patch) {
  try {
    localStorage.setItem(TODAY_KEY, JSON.stringify({ date: dateStr, ...todayState(dateStr), ...patch }));
  } catch { /* pas grave : le choix vaut pour cette fois */ }
}

let currentSession = null;

// Flamme du jour : dessin BD (encre, rouge, cœur jaune ; cœur bleu après 30 jours).
const FLAME_TEXT = {
  off: 'Allume-la : une séance ou du JJB aujourd\'hui.',
  todo: 'Bouge aujourd\'hui pour la garder.',
  rest: 'Jour de repos prévu : elle est à l\'abri.',
  done: 'Flamme gardée aujourd\'hui.',
};
function flameSvg(tier) {
  const core = tier >= 4 ? '#ffe9b8' : '#ffd27a';
  return `<svg viewBox="0 0 64 80" class="flame-svg"><path d="M32 4 C40 18 56 26 56 48 C56 66 45 76 32 76 C19 76 8 66 8 50 C8 38 14 30 20 24 C20 34 24 38 28 40 C26 26 28 14 32 4 Z" fill="${tier ? '#ff8a4c' : '#3a3d66'}"/>`
    + (tier ? `<path d="M32 36 C38 44 44 50 44 58 C44 66 38 70 32 70 C26 70 20 66 20 58 C20 52 24 48 27 44 C28 50 30 52 32 52 C31 46 31 41 32 36 Z" fill="${core}"/>` : '')
    + '</svg>';
}
// Pose (ou remplace) un anneau de progression au fond d'un conteneur.
function setRing(id, frac, opts) {
  const box = document.getElementById(id);
  const old = box.querySelector(':scope > svg.ring');
  if (old) old.remove();
  box.insertAdjacentHTML('afterbegin', ringSvg(frac, opts));
}

function renderFlame(now) {
  const s = dayStreak(loadHistory(), loadMats(), settings, now);
  const tier = flameTier(s.current);
  const flame = document.getElementById('flame');
  flame.innerHTML = flameSvg(tier);
  flame.dataset.tier = tier;
  flame.classList.toggle('lit', s.todayDone);
  document.getElementById('flameDays').textContent = s.current;
  document.getElementById('flameUnit').textContent = s.current > 1 ? 'jours d\'affilée' : 'jour';
  const key = !s.current && !s.todayDone ? 'off' : s.todayDone ? 'done' : isRestDay(settings, now) ? 'rest' : 'todo';
  document.getElementById('flameText').textContent = FLAME_TEXT[key];
  document.getElementById('bonusBadge').hidden = !isBonusDay(dateKey(now)) || isRestDay(settings, now);
  const boostOn = loadChests().boostOn;
  const boostBadge = document.getElementById('boostBadge');
  boostBadge.hidden = !boostOn;
  if (boostOn) boostBadge.textContent = `Gourde XP ×${boostOn} bue : ta prochaine activité compte ${boostOn === 3 ? 'triple' : 'double'}`;
  const restore = restoreOffer(loadHistory(), loadMats(), settings, now);
  const restoreBtn = document.getElementById('flameRestore');
  restoreBtn.hidden = !restore;
  if (restore) restoreBtn.textContent = `Rallumer ma flamme de ${restore.streak} jours`;
  // L'anneau autour de la flamme : l'objectif de la semaine (prépa + JJB).
  const goal = settings.weeklyGoal || 2;
  const week = weeklyStreak(loadHistory(), loadMats(), goal, now).thisWeek;
  setRing('flameRing', week / goal, { size: 96, width: 8 });
  document.getElementById('flameWeek').textContent = `Semaine : ${Math.min(week, goal)} / ${goal} activité${goal > 1 ? 's' : ''}`;
  document.getElementById('flameFreeze').textContent = s.freezes
    ? `${s.freezes} gel${s.freezes > 1 ? 's' : ''} en réserve : si tu rates un jour, ${s.freezes > 1 ? 'un gel protège' : 'il protège'} ta flamme.`
    : 'Aucun gel en réserve : 3 jours actifs en redonnent un.';
}

// Le personnage parle dans la bulle du coach : en garde, ou bras levés une fois la journée validée.
let stopCoach = () => {};
function renderCoach(now) {
  stopCoach();
  const done = dayStreak(loadHistory(), loadMats(), settings, now).todayDone;
  const box = document.getElementById('coachFigure');
  box.classList.toggle('happy', done);
  box.innerHTML = myMascot(done ? 'victoire' : 'garde', 'Ton personnage', 'buste');
}

// Défi du jour : un coffre à la clé. Pas de défi les jours de repos prévus.
function renderDaily(now) {
  const s = dailyStatus(settings, loadHistory(), loadMats(), now);
  const card = document.getElementById('dailyCard');
  card.hidden = !s;
  renderChestDot(now);
  if (!s) return;
  card.classList.toggle('done', s.done);
  document.getElementById('dailyText').textContent = s.text;
  setRing('dailyRing', s.count / s.target, { size: 64, width: 6, track: 'var(--line)', color: s.done ? 'var(--ok)' : 'var(--ring)' });
  document.getElementById('dailyNote').textContent = s.done
    ? 'Réussi ! Un coffre t\'attend dans Profil.'
    : `${s.count} / ${s.target} · un coffre à la clé`;
}

// Camp de compétition : missions sur les 6 semaines avant la compétition, un coffre chacune.
function renderCamp(now) {
  const c = campStatus(settings, loadHistory(), loadMats(), loadWeights(), now);
  const card = document.getElementById('campCard');
  card.hidden = !c || !c.active;
  if (card.hidden) return;
  const phase = competitionPhase(settings, now);
  document.getElementById('campNote').textContent = phase && phase.phase !== 'prepa'
    ? 'Dernière ligne droite : on récupère. Ce qui est fait est fait, garde tes forces pour le jour J.'
    : `${c.done} / ${c.missions.length} missions · un coffre par mission réussie`;
  const list = document.getElementById('campList');
  list.replaceChildren(...c.missions.map((m) => {
    const li = el('li', m.done ? 'done' : null);
    li.append(iconEl('span', 'camp-check', m.done ? 'check' : 'cadenas', m.text));
    li.append(el('span', 'camp-count', m.unit === 'min' ? `${fmtMinutes(m.count)} / ${fmtMinutes(m.target)}` : `${m.count} / ${m.target}`));
    return li;
  }));
}

// Tournoi du mois : des jours actifs, un trophée et un coffre à la clé.
function renderMonthQuest(now) {
  const q = monthlyQuest(settings, loadHistory(), loadMats(), now);
  const card = document.getElementById('questCard');
  card.classList.toggle('done', q.done);
  document.getElementById('questTitle').textContent = q.label;
  document.getElementById('questText').textContent = `${q.target} jours actifs dans le mois`;
  setRing('questRing', q.count / q.target, { size: 64, width: 6, track: 'var(--line)', color: q.done ? 'var(--ok)' : 'var(--gold)' });
  document.getElementById('questNote').textContent = q.done
    ? 'Tournoi gagné ! Trophée et coffre dans Profil.'
    : `${q.count} / ${q.target} · encore ${q.daysLeft} jour${q.daysLeft > 1 ? 's' : ''}`;
}

// Point sur l'onglet Profil tant qu'un coffre reste à ouvrir.
function renderChestDot(now = new Date()) {
  document.getElementById('chestDot').hidden = chestsToOpen(now) === 0;
}

// Semaine légère (décharge) : lundi de la semaine choisie, ou null.
const DELOAD_KEY = 'bjjprep.deload';
function deloadWeek() {
  const v = localStorage.getItem(DELOAD_KEY);
  return isDateKey(v) ? v : null;
}
function renderDeloadCard(now, active) {
  const card = document.getElementById('deloadCard');
  const offer = !active && needsDeload(loadHistory(), now, deloadWeek());
  card.hidden = !!wo || !(active || offer);
  if (card.hidden) return;
  document.getElementById('deloadText').textContent = active
    ? 'Semaine légère en cours : une série de moins partout, mêmes exercices. Garde des charges confortables.'
    : '5 semaines d\'affilée bien remplies ! Une semaine légère aide à récupérer et à repartir plus fort.';
  document.getElementById('deloadBtn').textContent = active ? 'Annuler la semaine légère' : 'Faire une semaine légère';
}
document.getElementById('deloadBtn').addEventListener('click', () => {
  const wk = weekKey(new Date());
  try {
    if (deloadWeek() === wk) localStorage.removeItem(DELOAD_KEY);
    else localStorage.setItem(DELOAD_KEY, wk);
  } catch { /* stockage bloqué : rien */ }
  renderSession();
});

// Jour de BJJ : rappel des techniques marquées « À revoir » (touche pour noter l'entraînement).
function renderReviewCard(now) {
  const names = wo ? [] : reviewForDay(settings, loadMats(), now);
  document.getElementById('reviewCard').hidden = !names.length;
  document.getElementById('reviewList').textContent = names.join(' · ');
}

// Échauffement avant le JJB et récup après : séances guidées courtes (cachées pendant une séance en cours).
const QUICK_SESSIONS = [['warmupBtn', generateWarmup, 'Échauffement avant le JJB'], ['cooldownBtn', generateCooldown, 'Récup après le JJB']];
function renderQuickButtons() {
  for (const [id, gen, text] of QUICK_SESSIONS) {
    const btn = document.getElementById(id);
    btn.hidden = !settings.configured || !!wo;
    if (!btn.hidden) setIconText(btn, 'mobilite', `${text} (≈ ${gen(settings, new Date()).minutes}\u00a0min)`);
  }
}
for (const [id, gen] of QUICK_SESSIONS) {
  document.getElementById(id).addEventListener('click', () => {
    if (!wo) startWorkout(gen(settings, new Date()));
  });
}

function renderSession() {
  const box = document.getElementById('sessionBox');
  renderQuickButtons();
  renderHomeTop();
  const nTpl = loadTemplates().length;
  document.getElementById('templatesBtn').hidden = !settings.configured || !nTpl;
  document.getElementById('templatesBtnText').textContent = `Mes séances perso (${nTpl})`;
  if (!settings.configured) { box.hidden = true; document.getElementById('homeBox').hidden = true; return; }
  const now = new Date();
  const choice = todayState(dateKey(now));
  // Toute première séance : une vraie, même si le jour tombe sur une récup.
  const force = choice.force || !loadHistory().length;
  let session = generateSession(settings, now, choice.shuffle, force);
  for (const [id, n] of Object.entries(choice.swaps)) session = swapItem(session, settings, id, n);
  const timeBox = document.getElementById('timeChips');
  const tired = document.getElementById('tiredChip');
  timeBox.hidden = session.type === 'legere';
  tired.hidden = session.type === 'legere';
  document.getElementById('forceBtn').hidden = !session.recup;
  tired.setAttribute('aria-pressed', choice.tired && session.type !== 'legere');
  if (choice.tired && session.type !== 'legere') {
    session = easeSession(session);
    session.reason = `Jour de fatigue : une série de moins, pas d'explosivité. ${session.reason}`;
  }
  const deload = deloadWeek() === weekKey(now);
  if (deload && session.type !== 'legere') {
    session = deloadSession(session);
    session.reason = `Semaine légère : une série de moins pour récupérer. ${session.reason}`;
  }
  renderDeloadCard(now, deload);
  renderFlame(now);
  renderDaily(now);
  renderMonthQuest(now);
  renderCamp(now);
  renderReviewCard(now);
  if (isRestDay(settings, now) && session.type !== 'legere') {
    session.reason = `Jour de repos prévu : récupère, ou fais la séance si tu en as envie. ${session.reason}`;
  }
  const advice = session.type === 'legere' || choice.tired ? null : feelAdvice(loadHistory());
  if (advice) session.reason = FEEL_TEXT[advice] + session.reason;
  if (choice.time && session.type !== 'legere') {
    session = fitSession(session, choice.time);
    session.reason = `Version ${choice.time} min : l'essentiel de la force, sans le superflu. ${session.reason}`;
  }
  session = addItems(session, settings, choice.added);
  for (const b of timeBox.children) b.setAttribute('aria-pressed', Number(b.dataset.value) === (session.type === 'legere' ? 0 : choice.time));
  currentSession = session;
  const prog = document.getElementById('programLine');
  prog.hidden = !session.program || !!wo;
  if (session.program) {
    const { letter, week, weeks } = session.program;
    prog.replaceChildren(
      el('span', 'prog-letter', letter),
      el('span', 'prog-text', `Séance ${letter} · semaine ${week} sur ${weeks}. ${week === weeks ? 'Dernière semaine : bats tes chiffres !' : 'Mêmes exercices de force chaque semaine, pour voir tes progrès.'}`),
    );
  }

  document.getElementById('sessionDay').textContent = 'Aujourd\'hui, ' + session.dayName;
  document.getElementById('sessionLabel').textContent = session.label;
  document.getElementById('sessionMinutes').textContent = '≈ ' + session.minutes + ' min';
  document.getElementById('sessionReason').textContent = session.reason;
  renderCoach(now);
  renderCompCard(now);
  renderWeek(now, force);

  const blocks = session.blocks.map((b) => {
    const wrap = el('div', 'block');
    wrap.append(el('h2', 'block-title', b.title));
    for (const it of b.items) wrap.append(renderSessionItem(it));
    return wrap;
  });
  document.getElementById('sessionBlocks').replaceChildren(...blocks);
  renderAddExercise(session);
  box.hidden = false;

  // Bouton principal : démarrer, ou reprendre une séance déjà commencée.
  const start = document.getElementById('startBtn');
  const shuffle = document.getElementById('shuffleBtn');
  if (wo) {
    const total = wo.items.reduce((n, it) => n + it.sets, 0);
    const done = wo.items.reduce((n, it) => n + it.log.length, 0);
    if (wo.phase === 'done') setIconText(start, 'check', 'Terminer et enregistrer la séance');
    else setIconText(start, 'play', `Reprendre la séance (${done}/${total} séries)`);
    shuffle.hidden = true;
  } else {
    setIconText(start, 'play', 'Démarrer la séance');
    shuffle.hidden = false;
  }
  const today = dateKey(now);
  renderBackupReminder();
  const done = loadHistory().some((h) => h.date === today);
  document.getElementById('doneToday').hidden = !done;
  renderHomeSession(session, done);
}

/* ---------- Accueil ---------- */

// Haut de l'accueil : photo du perso, barre d'XP de la ceinture, bourse avec un « + ».
function renderHomeTop() {
  const state = gameState(settings, loadHistory(), loadMats(), new Date(), loadWeights());
  const b = state.belt;
  const av = document.getElementById('homeAvatar');
  // Ma photo de profil si j'en ai une (bordure à la couleur de ma ceinture), sinon mon perso.
  const prof = typeof loadProfile === 'function' ? loadProfile() : null;
  if (prof && typeof photoPathOk === 'function' && photoPathOk(prof.photo)) {
    const face = avatarEl({ pseudo: prof.pseudo, photo: prof.photo, stats: {} }, 'home-photo');
    face.style.setProperty('--belt', BELT_COLORS[b.belt] || BELT_COLORS.blanche);
    av.replaceChildren(face);
    av.classList.remove('has-frame');
    hydrateAvatars(av);
  } else {
    av.innerHTML = framedAvatar(myMascot('idle', 'Mon profil', 'buste'), loadChests().frame, { color: BELT_COLORS[b.belt] || BELT_COLORS.blanche, stripes: b.stripes });
    av.classList.toggle('has-frame', !!loadChests().frame);
  }
  av.dataset.rarity = bestRarity(loadChests(), myAvatar());
  const xp = document.getElementById('homeXp');
  xp.style.setProperty('--belt-color', BELT_COLORS[b.belt] || BELT_COLORS.blanche);
  const bar = el('div', 'home-bar');
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-label', `Ceinture ${b.beltLabel.toLowerCase()}, ${Math.round(b.progress * 100)} % vers la suite`);
  bar.setAttribute('aria-valuenow', String(Math.round(b.progress * 100)));
  const fill = el('span', 'home-fill');
  fill.style.width = `${Math.round(b.progress * 100)}%`;
  bar.append(fill);
  xp.replaceChildren(bar, el('p', 'home-xp-text', `${fmtInt(Math.round(state.xp))} XP`));
  const { coins } = shopWallet();
  const purse = document.getElementById('homeCoins');
  purse.setAttribute('aria-label', `${fmtCoins(coins)}, ouvrir la boutique`);
  purse.replaceChildren(icon('coffre'), el('span', 'home-coins-n', fmtInt(coins)), el('span', 'home-plus', '+'));
}

function fmtInt(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
}

// Carte « Ta séance du jour » : le résumé, le détail est dans l'onglet Séance.
function renderHomeSession(session, done) {
  document.getElementById('homeBox').hidden = false;
  document.getElementById('homeDay').textContent = 'Ta séance du jour · ' + session.dayName;
  document.getElementById('homeLabel').textContent = session.label;
  document.getElementById('homeMinutes').textContent = '≈ ' + session.minutes + ' min';
  document.getElementById('homeState').hidden = !done;
  const go = document.getElementById('homeGo');
  if (wo) setIconText(go, 'play', 'Reprendre ma séance');
  else setIconText(go, done ? 'seance' : 'play', done ? 'Revoir ma séance' : 'Voir ma séance');
}

document.getElementById('flameRestore').addEventListener('click', () => {
  profileTab = 'boutique';
  shopTab = 'offres';
  showView('profil');
  setTimeout(() => { const c = document.getElementById('restoreCard'); if (c) c.scrollIntoView({ block: 'center' }); }, 50);
});

document.getElementById('homeCoins').addEventListener('click', () => {
  profileTab = 'boutique';
  shopTab = 'coins';
  showView('profil');
});

// Outils de la séance du jour (ajouter, autre séance, garder) : cachés pendant une séance en cours.
function renderAddExercise(session) {
  document.getElementById('sessionTools').hidden = !!wo;
  const n = session.blocks.reduce((k, b) => k + b.items.length, 0);
  document.getElementById('sessionCount').textContent = `${n} exercice${n > 1 ? 's' : ''}`;
}

function dosageText(it) {
  const amount = (it.seconds ? it.seconds + ' s' : it.reps) + (it.perSide ? ' par côté' : '');
  let txt = it.sets === 1 ? amount : `${it.sets} × ${amount}`;
  if (it.rest && it.sets > 1) txt += ` · repos ${it.rest} s`;
  return txt;
}

function renderSessionItem(it) {
  const d = el('details', 'ex');
  const sum = el('summary');
  sum.append(miniPerso(it.ex.id), el('span', 'ex-name', it.ex.name));
  sum.append(el('span', 'ex-dose', dosageText(it)));
  d.append(sum);
  const body = el('div', 'ex-body');
  // Le mouvement s'anime à l'ouverture, comme dans la bibliothèque.
  const fig = el('div', 'wo-figure ex-figure');
  let stop = () => {};
  d.addEventListener('toggle', () => {
    stop();
    stop = d.open ? showExercise(fig, it.ex.id, figureBelt(), figureOutfit()) : () => {};
  });
  const ul = el('ol');
  for (const c of it.ex.cues) ul.append(el('li', null, c));
  body.append(fig, exInfoBlock(it.ex.id), ul, iconEl('p', 'ex-bjj', 'kimono', it.ex.bjj));
  const note = loadExNotes()[it.ex.id];
  if (note) sum.append(el('span', 'ex-meta ex-note', 'Ta note : ' + note));
  if (!wo) {
    const swap = iconEl('button', 'btn btn-small', 'melange', 'Changer d\'exercice');
    swap.dataset.swap = it.orig || it.ex.id;
    if (it.added) {
      const un = el('button', 'btn btn-ghost btn-small', 'Retirer de la séance');
      un.dataset.unadd = it.ex.id;
      body.append(un);
    } else {
      body.append(swap, excludeButton(it.ex.id));
    }
  }
  d.append(body);
  return d;
}

// « Changer d'exercice » : un autre de la même famille, gardé pour la journée.
document.getElementById('sessionBlocks').addEventListener('click', (e) => {
  const u = e.target.closest('[data-unadd]');
  if (u && !wo) {
    const date = dateKey(new Date());
    saveToday(date, { added: todayState(date).added.filter((id) => id !== u.dataset.unadd) });
    renderSession();
    return;
  }
  const x = e.target.closest('[data-exclude]');
  if (x && !wo) {
    toggleExcluded(x.dataset.exclude);
    renderSession();
    toast('Exercice retiré : tu peux le reproposer depuis Exercices');
    return;
  }
  const b = e.target.closest('[data-swap]');
  if (!b || wo) return;
  const id = b.dataset.swap;
  const date = dateKey(new Date());
  const swaps = { ...todayState(date).swaps };
  const before = currentSession.blocks.flatMap((x) => x.items).find((it) => (it.orig || it.ex.id) === id);
  swaps[id] = (swaps[id] || 0) + 1;
  saveToday(date, { swaps });
  renderSession();
  const after = currentSession.blocks.flatMap((x) => x.items).find((it) => (it.orig || it.ex.id) === id);
  if (!after || after.ex.id === before.ex.id) toast('Pas d\'autre exercice de ce type avec ton matériel');
  else if (after.ex.id === id) toast('Retour à l\'exercice de départ');
  const open = document.querySelector(`#sessionBlocks [data-swap="${CSS.escape(id)}"]`);
  if (open) open.closest('details').open = true;
});

document.getElementById('startBtn').addEventListener('click', () => {
  if (wo) showView('workout');
  else if (currentSession) startWorkout(currentSession);
});

for (const [value, label] of TIME_CHOICES) {
  const b = el('button', 'chip', label);
  b.type = 'button';
  b.dataset.value = value;
  document.getElementById('timeChips').append(b);
}
document.getElementById('timeChips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b || wo) return;
  saveToday(dateKey(new Date()), { time: Number(b.dataset.value) });
  renderSession();
});

// « Ajouter » : le catalogue des exercices faisables avec ton matériel ; ils vont en fin de séance.
document.getElementById('addExBtn').addEventListener('click', () => {
  if (wo || !currentSession) return;
  const inSession = currentSession.blocks.flatMap((b) => b.items.map((it) => it.ex.id));
  openExPicker({
    title: 'Ajouter à la séance',
    list: availableExercises(settings),
    taken: inSession,
    onPick: (id) => {
      const date = dateKey(new Date());
      saveToday(date, { added: [...todayState(date).added, id] });
    },
    onClose: (added) => {
      if (!added) return;
      renderSession();
      toast(added > 1 ? `${added} exercices ajoutés en fin de séance` : 'Exercice ajouté en fin de séance');
    },
  });
});

// Séance perso : on choisit le lieu, puis on compose.
document.getElementById('persoCard').addEventListener('click', (e) => {
  const b = e.target.closest('[data-new-place]');
  if (!b) return;
  if (templateFull()) { if (typeof premiumGate === 'function') premiumGate('programs'); return; }
  openTplEditor(null, b.dataset.newPlace);
});

document.getElementById('keepTodayBtn').addEventListener('click', () => {
  if (!currentSession || wo) return;
  keepAsTemplate(`${currentSession.label} du ${shortDate(currentSession.date)}`, (name) => templateFromSession(currentSession, name));
});

document.getElementById('forceBtn').addEventListener('click', () => {
  saveToday(dateKey(new Date()), { force: true, shuffle: 0 });
  renderSession();
});
document.getElementById('tiredChip').addEventListener('click', () => {
  if (wo) return;
  const date = dateKey(new Date());
  saveToday(date, { tired: !todayState(date).tired });
  renderSession();
});

document.getElementById('shuffleBtn').addEventListener('click', () => {
  const date = dateKey(new Date());
  saveToday(date, { shuffle: todayShuffle(date) + 1, swaps: {} });
  renderSession();
  toast('Nouvelle séance');
});

// Si l'appli reste ouverte jusqu'au lendemain, on met la séance à jour au retour.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && currentSession && currentSession.date !== dateKey(new Date())) renderSession();
});

/* ---------- Petit message en bas de l'écran ---------- */

let toastTimer;
function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), Math.max(1500, text.length * 55)); // le temps de lire
}

/* ---------- Démarrage ---------- */

document.getElementById('version').textContent = 'v' + APP_VERSION;
buildSettings();
buildLibraryFilters();
initWorkoutUI();
initHistoryUI();
initBackupUI();
initMatUI();
initTemplatesUI();
initExPicker();
initInstallUI();
initRoundsUI();
hydrateIcons(document);
initProfileUI();
handleFriendLink(); // lien d'invitation « #ami=OSS-… » : gardé jusqu'à ce qu'on puisse l'utiliser
const authLink = handleAuthRedirect(); // avant showView : l'adresse peut porter une session
renderSettings();
closeStaleWorkout(); // séance pas finie d'un jour d'avant : rangée, plus proposée
showView(location.hash.slice(1));
initOnboardUI();
initAccountUI();
initSocialUI();
document.getElementById('profile').addEventListener('click', profileClick);
document.getElementById('profile').addEventListener('change', profileChange);
checkAchievements(); // au tout premier lancement : mémorise l'état sans rien fêter
handlePayReturn(); // retour de la page de paiement des pièces
if (authLink === 'recovery') openAccountPage('newpass');
else if (!authLink && onboardNeeded(settings, loadHistory(), loadMats())) openOnboarding();
else if (!wo) {
  showWeekRecap();
  showBonus();
}
hideSplash();
window.addEventListener('hashchange', () => showView(location.hash.slice(1)));

/* ---------- Mode hors connexion (service worker) ---------- */

const offlineStatus = document.getElementById('offlineStatus');

if (isNativeApp()) {
  // Appli Android/iOS : les fichiers sont déjà dans le téléphone, pas besoin de service worker.
  setIconText(offlineStatus, 'check', 'Mode hors connexion prêt : l\'appli marche sans internet.');
} else if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(
    () => navigator.serviceWorker.ready,
  ).then(() => {
    setIconText(offlineStatus, 'check', 'Mode hors connexion prêt : l\'appli marche sans internet.');
  }).catch(() => {
    setIconText(offlineStatus, 'attention', 'Mode hors connexion indisponible ici.');
  });
} else {
  setIconText(offlineStatus, 'attention', 'Ce navigateur ne gère pas le mode hors connexion.');
}
