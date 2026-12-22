'use strict';

/*
  Déroulé d'une séance : série par série, avec chrono de repos,
  chrono pour les exercices en durée, saisie des répétitions et des charges.

  La séance en cours est enregistrée à chaque action : si le téléphone se
  verrouille ou si l'appli se ferme, on reprend exactement au même endroit.
  Les chronos sont basés sur l'heure de fin (pas sur un compteur) : ils restent
  justes même quand l'appli passe en arrière-plan.
*/

const CURRENT_KEY = 'bjjprep.current';
const HISTORY_KEY = 'bjjprep.history';

let wo = loadCurrent();   // séance en cours, ou null

function loadCurrent() {
  try {
    const c = JSON.parse(localStorage.getItem(CURRENT_KEY));
    if (c && Array.isArray(c.items) && c.items.length && c.pos) return c;
  } catch { /* abîmé : on ignore */ }
  return null;
}

function saveCurrent() {
  try {
    if (wo) localStorage.setItem(CURRENT_KEY, JSON.stringify(wo));
    else localStorage.removeItem(CURRENT_KEY);
  } catch { /* stockage plein ou bloqué : la séance continue quand même */ }
}

function loadHistory() {
  try {
    const h = JSON.parse(localStorage.getItem(HISTORY_KEY));
    if (Array.isArray(h)) return h;
  } catch { /* abîmé */ }
  return [];
}

// Dernière fois que cet exercice a été fait : { ex, unit }.
function lastExerciseEntry(exId) {
  const h = loadHistory();
  for (let i = h.length - 1; i >= 0; i--) {
    const ex = (h[i].exercises || []).find((e) => e.id === exId);
    if (ex && ex.log && ex.log.length) return { ex, unit: h[i].unit };
  }
  return null;
}

// Dernière série enregistrée pour cet exercice (pour pré-remplir la charge).
function lastLoggedSet(exId) {
  const last = lastExerciseEntry(exId);
  return last ? { ...last.ex.log[last.ex.log.length - 1], unit: last.unit } : null;
}

/* ---------- Démarrer / reprendre ---------- */

function workoutItem(it, block) {
  return {
    id: it.ex.id,
    name: it.ex.name,
    cat: it.ex.cat,
    block,
    mode: it.ex.mode,
    loaded: !!it.ex.loaded,
    perSide: !!it.perSide,
    sets: it.sets,
    reps: it.reps || null,
    seconds: it.seconds || null,
    rest: it.rest,
    log: [],
  };
}

// Progression sans charge : tout réussi la dernière fois = 1 répétition ou 5 secondes de plus (avec un plafond).
// last : { sets, target, log } de la dernière fois. null si l'objectif ne change pas.
function raiseTarget(it, last) {
  if (!last || it.loaded || it.cat === 'mobilite' || !last.target || !last.log) return null;
  const time = it.mode === 'time';
  const base = time ? it.seconds : it.reps;
  const cap = time ? Math.round((base * 1.5) / 5) * 5 : base + 8;
  const done = last.log.length >= (last.sets || it.sets) && last.log.every((l) => (time ? l.seconds : l.reps) >= last.target);
  const goal = Math.min(cap, done ? Math.max(base, last.target) + (time ? 5 : 1) : last.target);
  return goal > base ? goal : null;
}

function withRaise(it) {
  const last = lastExerciseEntry(it.id);
  const goal = raiseTarget(it, last && last.ex);
  if (goal) { it[it.mode === 'time' ? 'seconds' : 'reps'] = goal; it.raised = goal > last.ex.target; }
  return it;
}

function startWorkout(session) {
  comboCount = 0;
  wo = {
    date: session.date,
    startedAt: Date.now(),
    type: session.type,
    label: session.label,
    unit: settings.unit,
    items: session.blocks.flatMap((b) => b.items.map((it) => withRaise(workoutItem(it, b.title)))),
    pos: { i: 0, set: 0 },
    phase: 'work',
    endAt: null,
    draft: null,
  };
  preloadPerso3d(wo.items.map((it) => it.id));
  prepareDraft();
  saveCurrent();
  unlockSound();
  showView('workout');
}

// Valeurs proposées pour la série à venir.
function prepareDraft() {
  const it = wo.items[wo.pos.i];
  let weight = 0;
  let suggest = null;
  if (it.loaded) {
    const prevThisSession = it.log[it.log.length - 1];
    const prev = prevThisSession || lastLoggedSet(it.id);
    if (prev && prev.weight != null && (!prev.unit || prev.unit === wo.unit)) weight = prev.weight;
    // Progression : si toutes les séries ont été réussies la dernière fois, on monte la charge.
    if (!prevThisSession) {
      const last = lastExerciseEntry(it.id);
      const ex = last && last.ex;
      const inc = wo.unit === 'kg' ? (isBarbell(it.id) ? 2.5 : 2) : 5;
      if (ex && last.unit === wo.unit && ex.target && ex.sets && ex.log.length >= ex.sets
          && ex.log.every((l) => l.weight > 0 && l.reps >= ex.target)) {
        weight = Math.max(...ex.log.map((l) => l.weight)) + inc;
        suggest = weight;
      }
    }
  }
  wo.draft = { reps: it.reps || 0, weight, suggest };
}

/* ---------- Avancer dans la séance ---------- */

// La prochaine série à faire : d'abord l'exercice en cours, puis les suivants, puis ceux remis à plus tard.
// from = 1 : à partir de l'exercice d'après (passer, plus tard). null quand tout est fait.
function nextPos(w = wo, from = 0) {
  const n = w.items.length;
  for (let k = from; k < n; k++) {
    const i = (w.pos.i + k) % n;
    const it = w.items[i];
    if (!it.skipped && it.log.length < it.sets) return { i, set: it.log.length };
  }
  return null;
}

// Aller à une autre série (autre exercice, retour en arrière…) : on repart en phase « à faire ».
function goTo(pos) {
  wo.pos = pos;
  wo.phase = 'work';
  wo.endAt = null;
  prepareDraft();
  saveCurrent();
  renderWorkout();
}

// Remplace l'exercice i (machine prise, douleur…). Les séries déjà faites restent : le nouveau prend la suite.
function replaceItem(w, i, ex, st) {
  const old = w.items[i];
  const it = workoutItem({ ex, ...dosageFor(ex, ex.cat, w.type, st.level, st.restPace) }, old.block);
  const done = old.log.length;
  if (done) {
    it.sets = Math.max(1, old.sets - done);
    old.sets = done;
    w.items.splice(i + 1, 0, it);
  } else {
    w.items.splice(i, 1, it);
  }
  w.pos = { i: done ? i + 1 : i, set: 0 };
  w.last = null;
  return it;
}

// Une série de plus ou de moins : jamais sous ce qui est déjà fait, ni sous 1, ni au-dessus de 10.
function changeSets(it, n) {
  it.sets = Math.min(10, Math.max(1, it.log.length, it.sets + n));
  return it.sets;
}

// Le programme de la séance, ligne par ligne.
function planRows(w) {
  return w.items.map((it, i) => {
    const done = it.log.length;
    if (it.skipped && !done) return { i, name: it.name, id: it.id, state: 'skipped', text: 'Passé' };
    if (done >= it.sets || it.skipped) return { i, name: it.name, id: it.id, state: 'done', text: `${done} série${done > 1 ? 's' : ''} faite${done > 1 ? 's' : ''}` };
    const text = done || i === w.pos.i ? `${done} / ${it.sets} séries` : `${it.sets} × ${targetText(it)}`;
    return { i, name: it.name, id: it.id, state: i === w.pos.i ? 'now' : 'todo', text };
  });
}

function logSet(entry) {
  const it = wo.items[wo.pos.i];
  it.log.push(entry);
  wo.lastAt = Date.now();
  wo.last = { i: wo.pos.i };
  announceExploits();
  const next = nextPos();
  if (!next) return finishWorkout();
  wo.pos = next;
  prepareDraft();
  if (it.rest > 0) {
    wo.phase = 'rest';
    wo.total = it.rest * 1000;
    wo.endAt = Date.now() + wo.total;
  } else {
    wo.phase = 'work';
    wo.endAt = null;
  }
  saveCurrent();
  renderWorkout();
}

// Corriger la dernière série validée : on la retire et on revient dessus (une seule fois).
function undoSet(w) {
  const it = w.last && w.items[w.last.i];
  if (!it || !it.log.length) return null;
  const entry = it.log.pop();
  w.pos = { i: w.last.i, set: it.log.length };
  w.phase = 'work';
  w.endAt = null;
  delete w.finishedAt;
  w.last = null;
  return entry;
}

function undoLastSet() {
  const entry = undoSet(wo);
  if (!entry) return;
  prepareDraft();
  if (entry.reps != null) wo.draft.reps = entry.reps;
  if (entry.weight != null) wo.draft.weight = entry.weight;
  saveCurrent();
  renderWorkout();
}

function skipExercise() {
  wo.last = null;
  wo.items[wo.pos.i].skipped = true;
  const next = nextPos();
  if (!next) return finishWorkout();
  goTo(next);
}

// Machine prise : on fait la suite, l'exercice revient à la fin.
function laterExercise() {
  const next = nextPos(wo, 1);
  if (!next) { toast('C\'est le dernier exercice : passe-le ou remplace-le'); return; }
  const { name } = wo.items[wo.pos.i];
  goTo(next);
  toast(`${name} : on y revient à la fin`);
}

function openReplace() {
  const it = wo.items[wo.pos.i];
  const taken = wo.items.map((x) => x.id);
  // À la salle, tout le matériel est là ; sinon, seulement ce que tu as.
  const gym = settings.equipment.includes('salle') || wo.items.some((x) => (EXERCISES.find((e) => e.id === x.id) || { equip: [] }).equip.some((g) => g.includes('salle')));
  const list = (gym ? catalogFor('salle', settings) : availableExercises(settings)).filter((ex) => ex.cat === it.cat && ex.id !== it.id);
  openExPicker({
    title: `Remplacer : ${it.name}`,
    list,
    taken,
    single: true,
    onPick: (id) => {
      const ex = EXERCISES.find((e) => e.id === id);
      withRaise(replaceItem(wo, wo.pos.i, ex, settings));
      preloadPerso3d([id]);
      goTo(wo.pos);
      toast(`Remplacé par : ${ex.name}`);
    },
  });
}

/* ---------- Programme de la séance (liste) ---------- */

function renderPlan() {
  document.getElementById('planList').replaceChildren(...planRows(wo).map((r) => {
    const li = el('li', `plan-row plan-${r.state}`);
    const go = el('button', 'plan-go');
    go.type = 'button';
    go.dataset.jump = r.i;
    go.disabled = r.state === 'done';
    if (r.state === 'now') go.setAttribute('aria-current', 'step');
    const txt = el('span', 'plan-txt');
    txt.append(el('span', 'plan-name', r.name), el('span', 'plan-sub', r.text));
    go.append(miniPerso(r.id), txt);
    li.append(go);
    if (r.state === 'done') li.append(iconEl('span', 'plan-check', 'check', ''));
    else {
      const sets = el('span', 'plan-sets');
      for (const [n, sign, label] of [[-1, '−', 'Une série de moins'], [1, '+', 'Une série de plus']]) {
        const b = el('button', 'plan-step', sign);
        b.type = 'button';
        b.dataset.sets = n;
        b.dataset.i = r.i;
        b.setAttribute('aria-label', `${label} : ${r.name}`);
        sets.append(b);
      }
      li.append(sets);
    }
    return li;
  }));
}

function openPlan() {
  renderPlan();
  document.getElementById('planDlg').showModal();
}

function initPlan() {
  const note = document.getElementById('noteDlg');
  document.getElementById('noteCancel').addEventListener('click', () => note.close());
  document.getElementById('noteSave').addEventListener('click', () => {
    try { setExNote(note.dataset.ex, document.getElementById('noteText').value); } catch { toast('Impossible d\'enregistrer la note'); return; }
    note.close();
    if (wo) renderWorkout();
  });
  const dlg = document.getElementById('planDlg');
  document.getElementById('planClose').addEventListener('click', () => dlg.close());
  document.getElementById('planList').addEventListener('click', (e) => {
    if (!wo) return;
    const s = e.target.closest('[data-sets]');
    if (s) {
      changeSets(wo.items[Number(s.dataset.i)], Number(s.dataset.sets));
      saveCurrent();
      renderPlan();
      if (!nextPos()) { dlg.close(); finishWorkout(); return; }
      const head = document.getElementById('woSet');
      if (head) head.textContent = setText(wo.items[wo.pos.i]);
      return;
    }
    const b = e.target.closest('[data-jump]');
    if (!b) return;
    const i = Number(b.dataset.jump);
    dlg.close();
    if (i === wo.pos.i && wo.phase !== 'rest') return;
    delete wo.items[i].skipped;
    stopTicking();
    goTo({ i, set: wo.items[i].log.length });
  });
}

function finishWorkout() {
  wo.phase = 'done';
  wo.endAt = null;
  wo.finishedAt = Date.now();
  saveCurrent();
  renderWorkout();
}

// Bilan de fin de séance : un titre et trois tuiles (durée, records battus, XP gagnés).
function doneSummary({ minutes, records, xp }) {
  const m = Math.max(1, Math.round(minutes));
  const duree = m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
  const title = records > 1 ? 'Batteur de record !' : (records === 1 ? 'Nouveau record !' : 'Bravo !');
  return {
    title,
    tiles: [
      { id: 'duree', label: 'Durée', value: duree, icon: 'chrono' },
      { id: 'records', label: 'Records', value: String(records), icon: 'record' },
      { id: 'xp', label: 'XP', value: String(Math.round(xp)), icon: 'force' },
    ],
  };
}

// La séance en cours, telle qu'elle serait enregistrée dans l'historique.
function woEntry() {
  return entryFromWo(wo, wo.finishedAt || Date.now());
}

function entryFromWo(w, finishedAt) {
  return {
    id: String(w.startedAt),
    date: w.date,
    startedAt: w.startedAt,
    finishedAt,
    type: w.type,
    label: w.label,
    unit: w.unit,
    exercises: w.items.filter((it) => it.log.length).map((it) => ({
      id: it.id, name: it.name, cat: it.cat, mode: it.mode, loaded: it.loaded, log: it.log,
      sets: it.sets, target: it.reps || it.seconds || null,
    })),
  };
}

// Séance commencée un jour d'avant et pas finie : après minuit, on ne la propose plus.
// null si elle est du jour (on continue) ; sinon { entry } : ce qui a été fait, rangé à sa vraie date (ou null si rien).
function expireWorkout(w, today, now = new Date()) {
  if (!w || !w.date || w.date >= today) return null;
  if (w.lastAt && now.getTime() - w.lastAt < 60 * 60000) return null; // en plein effort autour de minuit
  if (!w.items.some((it) => it.log.length)) return { entry: null };
  const [y, m, d] = w.date.split('-').map(Number);
  const endOfDay = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
  const end = w.finishedAt || w.lastAt || Math.min(now.getTime(), endOfDay);
  return { entry: entryFromWo(w, Math.max(w.startedAt, Math.min(end, endOfDay))) };
}

// Range la séance d'un jour d'avant (sans fête ni gourde : la journée est passée). Vrai si quelque chose a changé.
function closeStaleWorkout(now = new Date()) {
  const r = expireWorkout(wo, dateKey(now), now);
  if (!r) return false;
  if (r.entry) {
    const h = loadHistory();
    if (!h.some((x) => x.id === r.entry.id)) h.push(r.entry);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(h)); } catch { return false; }
  }
  wo = null;
  saveCurrent();
  if (typeof toast === 'function') setTimeout(() => toast(r.entry ? 'Ta séance d\'hier pas finie est rangée dans l\'historique d\'hier' : 'Nouvelle journée : nouvelle séance'), 1200);
  return true;
}

// Exploit en pleine séance (record battu, défi du jour réussi) : fanfare, vibration et message, une seule fois.
function announceExploits() {
  const seen = wo.announced || { daily: false, records: [] };
  const ex = liveExploits(settings, loadHistory(), loadMats(), new Date(), woEntry(), seen);
  if (!ex.daily && !ex.records.length) return;
  wo.announced = { daily: seen.daily || ex.daily, records: [...seen.records, ...ex.records] };
  const names = ex.records.map((id) => (wo.items.find((it) => it.id === id) || {}).name).filter(Boolean);
  setTimeout(() => playSfx('exploit'), 220);
  const touched = !navigator.userActivation || navigator.userActivation.hasBeenActive;
  if (navigator.vibrate && touched) navigator.vibrate([40, 60, 40, 60, 120]);
  toast(names.length ? `Record battu : ${names.join(', ')} !` : 'Défi du jour réussi ! Un coffre t\'attend.');
}

function saveToHistory() {
  if (!wo || !wo.items.some((it) => it.log.length)) return;
  const entry = {
    ...woEntry(),
    ...(isFeel(wo.feel) ? { feel: wo.feel } : {}),
    ...(wo.note && wo.note.trim() ? { note: wo.note.trim().slice(0, SESSION_NOTE_MAX) } : {}),
  };
  const h = loadHistory();
  const xpBefore = gameState(settings, h, loadMats(), new Date(), loadWeights()).xp;
  const chestsBefore = chestsEarned(settings, h, loadMats(), new Date(), loadWeights());
  const monthBefore = monthlyQuest(settings, h, loadMats(), new Date()).done;
  const daysBefore = dayStreak(h, loadMats(), settings, new Date()).current;
  // la gourde d'XP bue avant la séance s'applique à celle-ci
  const drink = takeBoost(loadChests());
  if (drink.mult > 1) entry.boost = drink.mult;
  h.push(entry);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(h));
    if (drink.mult > 1) saveChests(drink.state);
  } catch {
    toast('Impossible d\'enregistrer : mémoire pleine ?');
    return;
  }
  wo = null;
  saveCurrent();
  toast('Séance enregistrée');
  showView('accueil');
  // D'abord la récompense de la séance, puis ce qu'elle a débloqué.
  const xpAfter = gameState(settings, h, loadMats(), new Date(), loadWeights()).xp;
  const days = dayStreak(h, loadMats(), settings, new Date()).current;
  const chests = chestsEarned(settings, h, loadMats(), new Date(), loadWeights()) - chestsBefore;
  const month = monthlyQuest(settings, h, loadMats(), new Date());
  const monthText = month.done && !monthBefore ? ` ${month.label} gagné !` : '';
  const chestText = monthText + (chests > 0 ? ` ${chests > 1 ? `${chests} coffres gagnés` : 'Un coffre gagné'} : ouvre-le dans Profil.` : '');
  const bonusText = entry.boost ? ` Gourde : XP ×${entry.boost} !` : isBonusDay(entry.date) ? ' XP doublée aujourd\'hui !' : '';
  celebrateQueue.push({ kind: 'xp', title: 'Séance validée !', text: `Flamme : ${days} jour${days > 1 ? 's' : ''} d'affilée.${bonusText}${chestText}`, reward: xpReward(xpBefore, xpAfter), flame: days > daysBefore });
  checkAchievements();
  if (document.getElementById('celebrate').hidden) showNextCelebration();
}

// Série validée : petite vibration, un « pop », et une onomatopée de BD.
let onoCount = 0;
let comboCount = 0; // séries validées dans la séance en cours : le son monte à chaque fois
function setFeedback() {
  if (navigator.vibrate) navigator.vibrate(25);
  playSfx('check', comboCount++);
  const ono = el('div', 'onomatopee', onomatopoeia(onoCount++));
  ono.setAttribute('aria-hidden', 'true');
  document.body.append(ono);
  setTimeout(() => ono.remove(), 700);
}

function abandonWorkout(btn) {
  const empty = !wo.items.some((it) => it.log.length);
  if (!empty && !holdOk(btn, 'Supprimer cette séance sans l\'enregistrer ?')) return;
  wo = null;
  saveCurrent();
  showView('seance');
}

// Quitter en pleine séance : garder les séries faites, tout effacer, ou continuer.
function quitChoices(w) {
  const sets = w.items.reduce((n, x) => n + x.log.length, 0);
  if (!sets) return { sets, text: 'Aucune série faite pour l\'instant : rien ne sera enregistré.', actions: ['drop', 'stay'] };
  return {
    sets,
    text: `Tu as déjà fait ${sets} série${sets > 1 ? 's' : ''}. Tu peux finir ici et les enregistrer, ou tout effacer.`,
    actions: ['finish', 'drop', 'stay'],
  };
}

function openQuit() {
  const c = quitChoices(wo);
  document.getElementById('quitText').textContent = c.text;
  document.getElementById('quitFinish').hidden = !c.actions.includes('finish');
  document.getElementById('quitDlg').showModal();
}

function initQuit() {
  const dlg = document.getElementById('quitDlg');
  const close = () => { if (dlg.open) dlg.close(); };
  document.getElementById('quitStay').addEventListener('click', close);
  document.getElementById('quitFinish').addEventListener('click', () => { close(); if (wo) { stopTicking(); finishWorkout(); } });
  document.getElementById('quitDrop').addEventListener('click', () => {
    close();
    stopTicking();
    wo = null;
    saveCurrent();
    showView('seance');
  });
}

/* ---------- Son, vibration, écran allumé ---------- */

let audioCtx = null;

// Les navigateurs n'autorisent le son qu'après un appui : on le prépare au démarrage.
function unlockSound() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { audioCtx = null; }
}

// Joue une suite de notes courtes (forme d'onde « square » façon arcade, « triangle » plus doux).
function playNotes(notes, type = 'square', vol = 0.12) {
  if (!audioCtx || !notes.length) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const t0 = audioCtx.currentTime + 0.01;
  for (const n of notes) {
    const t = t0 + n.at;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = n.f;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + n.dur + 0.02);
  }
}

// Les sons d'ambiance se coupent dans Réglages (les bips du minuteur, eux, restent).
const soundOn = () => settings.sound !== 'off';

// Petit jingle d'arcade pour les célébrations (si le son a été autorisé).
function playJingle(kind) {
  if (soundOn()) playNotes(jingleNotes(kind));
}

// Petit son : click (boutons), check (combo), coin, tick, exploit, drum, flame.
function playSfx(name, combo = 0) {
  if (!soundOn()) return;
  const square = ['check', 'coin', 'click', 'exploit'].includes(name);
  const vol = name === 'click' ? 0.05 : name === 'tick' ? 0.06 : 0.1;
  playNotes(sfxNotes(name, combo), square ? 'square' : 'triangle', vol);
}

function beep(times = 1) {
  if (navigator.vibrate) navigator.vibrate(times > 1 ? [200, 100, 200, 100, 400] : 300);
  if (!audioCtx) return;
  for (let k = 0; k < times; k++) {
    const t = audioCtx.currentTime + k * 0.25;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = k === times - 1 ? 1175 : 880;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  }
}

let wakeLock = null;
async function keepScreenOn(on) {
  try {
    if (on && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch { /* pas grave */ }
}

/* ---------- Chrono ---------- */

let tickTimer = null;

function remainingMs() {
  return Math.max(0, wo.endAt - Date.now());
}

function fmt(sec) {
  const s = Math.ceil(sec);
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s);
}

// « 45 s » ou « 1:30 » (jamais « 1:30 s »).
const fmtDuration = (sec) => (sec >= 60 ? fmt(sec) : `${Math.ceil(sec)} s`);

function tick() {
  if (!wo || !['rest', 'timer', 'prep'].includes(wo.phase)) return;
  const left = remainingMs();
  const clock = document.getElementById('woClock');
  if (clock) clock.textContent = fmt(left / 1000);
  updateClockRing(left);
  // Les 3 dernières secondes s'entendent : pas besoin de regarder l'écran.
  const sec = Math.ceil(left / 1000);
  if (left > 0 && sec <= 3 && sec !== lastTickSec) shortBeep();
  lastTickSec = sec;

  // Exercice en durée « par côté » : signal à mi-parcours pour changer de côté.
  if (wo.phase === 'timer' && wo.halfAt && !wo.halfDone && Date.now() >= wo.halfAt) {
    wo.halfDone = true;
    saveCurrent();
    beep(1);
    const hint = document.getElementById('woHint');
    if (hint) setIconText(hint, 'alterner', 'Change de côté !');
  }

  if (left > 0) return;
  if (wo.phase === 'prep') {
    beep(1);
    runTimer();
  } else if (wo.phase === 'rest') {
    beep(2);
    wo.phase = 'work';
    wo.endAt = null;
    saveCurrent();
    renderWorkout();
  } else {
    beep(2);
    const it = wo.items[wo.pos.i];
    logSet({ seconds: it.seconds });
  }
}

let lastTickSec = 0;
function shortBeep() {
  if (audioCtx) playNotes([{ f: 660, at: 0, dur: 0.09 }], 'sine', 0.22);
}

// Anneau autour du chrono : il se vide avec le temps qui reste.
function updateClockRing(left) {
  const arc = document.querySelector('#wo .clock-ring .ring-arc');
  if (!arc || !wo.total) return;
  const c = Number(arc.getAttribute('stroke-dasharray').split(' ')[0]);
  arc.setAttribute('stroke-dashoffset', (c * (1 - Math.min(1, left / wo.total))).toFixed(1));
}
function clockEl() {
  const box = el('div', 'clock-ring');
  box.innerHTML = ringSvg(1, { size: 190, width: 9, track: 'var(--line)', color: wo.phase === 'timer' ? 'var(--ok)' : 'var(--ring)' });
  const t = el('p', 'wo-clock', fmt(remainingMs() / 1000));
  t.id = 'woClock';
  box.append(t);
  return box;
}

// Exercice en durée : 5 secondes pour se placer, puis le chrono part tout seul.
const PREP_SECONDS = 5;
function prepTimer() {
  wo.phase = 'prep';
  wo.total = PREP_SECONDS * 1000;
  wo.endAt = Date.now() + wo.total;
  saveCurrent();
  renderWorkout();
}
function runTimer() {
  const it = wo.items[wo.pos.i];
  wo.phase = 'timer';
  wo.total = it.seconds * (it.perSide ? 2 : 1) * 1000;
  wo.endAt = Date.now() + wo.total;
  wo.halfAt = it.perSide ? Date.now() + it.seconds * 1000 : null;
  wo.halfDone = false;
  wo.timerStart = Date.now();
  saveCurrent();
  renderWorkout();
}

function startTicking() {
  if (!tickTimer) tickTimer = setInterval(tick, 250);
}
function stopTicking() {
  clearInterval(tickTimer);
  tickTimer = null;
}

/* ---------- Affichage ---------- */

// La charge monte du plus petit écart qu'on peut vraiment mettre : 2,5 kg à la barre, 1 kg ailleurs.
const weightStep = (id) => (wo.unit !== 'kg' ? 5 : isBarbell(id) ? 2.5 : 1);

function stepper(label, field, value, step, unitLabel) {
  const box = el('div', 'stepper');
  box.append(el('span', 'stepper-label', label));
  const row = el('div', 'stepper-row');
  const minus = el('button', 'stepbtn', '−');
  minus.type = 'button';
  minus.dataset.field = field;
  minus.dataset.step = -step;
  minus.setAttribute('aria-label', label + ' moins ' + step);
  const input = el('input', 'stepval');
  input.type = 'number';
  input.inputMode = 'decimal';
  input.min = '0';
  input.step = 'any';
  input.value = value;
  input.dataset.field = field;
  input.setAttribute('aria-label', label);
  const plus = el('button', 'stepbtn', '+');
  plus.type = 'button';
  plus.dataset.field = field;
  plus.dataset.step = step;
  plus.setAttribute('aria-label', label + ' plus ' + step);
  row.append(minus, input, plus);
  box.append(row);
  if (unitLabel) box.append(el('span', 'stepper-unit', unitLabel));
  return box;
}

function targetText(it) {
  const side = it.perSide ? ' par côté' : '';
  return it.seconds ? `${it.seconds} s${side}` : `${it.reps}${side}`;
}

function progressBar() {
  const total = wo.items.reduce((n, it) => n + it.sets, 0);
  const done = wo.items.reduce((n, it) => n + it.log.length, 0);
  const wrap = el('div', 'progress');
  const bar = el('div', 'progress-bar');
  bar.style.width = Math.round((done / total) * 100) + '%';
  wrap.append(bar);
  return wrap;
}

// Temps écoulé depuis le début de la séance : « 12:34 », ou « 1:02:03 » au-delà d'une heure.
function elapsedText(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

let elapsedTimer = null;
function updateElapsed() {
  const e = document.getElementById('woElapsed');
  if (e && wo) e.textContent = elapsedText(Date.now() - wo.startedAt);
}

function exerciseHeader(it) {
  const head = el('div', 'wo-head');
  const line = el('div', 'muted small wo-headline');
  const plan = iconEl('button', 'wo-plan', 'seance', `Exercice ${wo.pos.i + 1} sur ${wo.items.length}`);
  plan.type = 'button';
  plan.dataset.act = 'plan';
  plan.setAttribute('aria-label', `Exercice ${wo.pos.i + 1} sur ${wo.items.length}, voir tout le programme`);
  line.append(plan, el('span', 'wo-block', it.block));
  const time = el('span', 'wo-elapsed');
  time.id = 'woElapsed';
  time.textContent = elapsedText(Date.now() - wo.startedAt);
  time.setAttribute('aria-label', 'Temps écoulé');
  line.append(time);
  head.append(line);
  head.append(progressBar());
  return head;
}

// Ta note sur l'exercice (réglage, prise…), modifiable pendant la séance.
function exNoteEl(id) {
  const note = loadExNotes()[id];
  const wrap = el('div', 'ex-note-row');
  if (note) wrap.append(el('p', 'ex-note', 'Ta note : ' + note));
  const b = el('button', 'btn btn-ghost btn-small', note ? 'Modifier la note' : 'Ajouter une note');
  b.dataset.act = 'note';
  wrap.append(b);
  return wrap;
}

// Consignes : ouvertes à la première série (le moment où on en a besoin), repliées ensuite.
function cuesFor(id, open) {
  const ex = EXERCISES.find((e) => e.id === id);
  const d = el('details', 'wo-cues');
  d.open = open;
  d.append(el('summary', null, 'Comment faire'));
  const ol = el('ol');
  for (const c of (ex ? ex.cues : [])) ol.append(el('li', null, c));
  d.append(ol, exInfoBlock(id));
  return d;
}

const setText = (it) => (it.sets > 1 ? `Série ${wo.pos.set + 1} sur ${it.sets}` : 'Une seule série');

// « La dernière fois : 12, 12, 10 » ou « 3 × 8 à 40 kg ».
function lastTimeText(it) {
  const last = lastExerciseEntry(it.id);
  if (!last || it.cat === 'mobilite') return '';
  const { log } = last.ex;
  const val = (l) => (l.seconds ? `${l.seconds} s` : String(l.reps));
  const same = log.every((l) => val(l) === val(log[0]));
  const load = it.loaded ? Math.max(0, ...log.map((l) => l.weight || 0)) : 0;
  const reps = same && log.length > 1 ? `${log.length} × ${val(log[0])}` : log.map(val).join(', ');
  return `La dernière fois : ${reps}${load ? ` à ${plateNum(load)} ${last.unit || wo.unit}` : ''}`;
}

function undoButton() {
  const b = iconEl('button', 'btn btn-ghost btn-small wo-undo', 'retour', 'Corriger la dernière série');
  b.dataset.act = 'undo';
  return b;
}

// Personnage animé qui montre le mouvement (ceinture à la couleur de ton grade).
let stopFigure = () => {};
function figureBelt() {
  try { return gameState(settings, loadHistory(), loadMats()).belt.belt; } catch { return 'blanche'; }
}
function figureOutfit() {
  return chestOutfit(loadChests());
}
function figurePanel(exId, cls = '') {
  const box = el('div', 'wo-figure ' + cls);
  stopFigure = showExercise(box, exId, figureBelt(), figureOutfit());
  return box;
}

function quitButton() {
  const b = iconEl('button', 'btn btn-ghost wo-quit', 'fermer', 'Quitter la séance');
  b.dataset.act = 'quit';
  return b;
}

function renderWorkout() {
  stopFigure();
  const root = document.getElementById('wo');
  if (!wo) {
    stopTicking();
    root.replaceChildren(el('p', 'muted', 'Aucune séance en cours.'));
    return;
  }
  const it = wo.items[wo.pos.i];
  const nodes = [];

  if (wo.phase === 'done') {
    stopTicking();
    const sets = wo.items.reduce((n, x) => n + x.log.length, 0);
    const minutes = Math.max(1, Math.round(((wo.finishedAt || Date.now()) - wo.startedAt) / 60000));
    let volume = 0;
    for (const x of wo.items) for (const l of x.log) if (l.weight && l.reps) volume += l.weight * l.reps;
    // Tout passé : rien à enregistrer (une séance vide ne compte pas pour la série).
    if (!sets) {
      const card = el('div', 'card wo-done');
      card.append(el('p', 'wo-big', 'Aucune série faite'));
      card.append(el('p', 'muted', 'Tu as passé tous les exercices : il n\'y a rien à enregistrer.'));
      const close = el('button', 'btn btn-primary', 'Fermer la séance');
      close.dataset.act = 'abandon';
      root.replaceChildren(card, close);
      keepScreenOn(false);
      return;
    }
    const card = el('div', 'card wo-done');
    const recs = newRecords(wo.items, wo.unit);
    const entry = woEntry();
    const xp = sessionXP(entry) * (typeof activityMult === 'function' ? activityMult(entry) : 1);
    const sum = doneSummary({ minutes, records: recs.length, xp });
    card.append(el('p', 'wo-big', sum.title));
    if (typeof myMascot === 'function') {
      const m = el('div', 'done-mascot');
      m.innerHTML = myMascot(recs.length ? 'victoire' : 'idle', 'Ton personnage');
      card.append(m);
    }
    const tiles = el('div', 'done-tiles');
    for (const t of sum.tiles) {
      const tile = el('div', `done-tile done-tile-${t.id}`);
      tile.append(iconEl('p', 'done-tile-label', t.icon, t.label), el('p', 'done-tile-value', t.value));
      tiles.append(tile);
    }
    card.append(tiles);
    card.append(el('p', 'muted', `${sets} série${sets > 1 ? 's' : ''}${volume ? ` · ${Math.round(volume)} ${wo.unit} soulevés` : ''}`));
    if (recs.length) {
      const r = el('div', 'records');
      r.append(iconEl('p', 'records-title', 'record', `Nouveau${recs.length > 1 ? 'x' : ''} record${recs.length > 1 ? 's' : ''} !`));
      for (const t of recs) r.append(el('p', null, t));
      card.append(r);
    }
    const list = el('ul', 'wo-recap');
    for (const x of wo.items) {
      if (!x.log.length) continue;
      const sets = x.log.map((l) => l.seconds ? `${l.seconds} s` : (l.weight ? `${l.reps}×${l.weight}` : `${l.reps}`)).join(' · ');
      list.append(el('li', null, `${x.name} : ${sets}`));
    }
    card.append(list);
    card.append(el('p', 'stepper-label wo-feel-title', 'Ressenti ?'));
    const feels = el('div', 'chips chips-time wo-feel');
    for (const [key, label] of FEELS) {
      const b = el('button', 'chip', label);
      b.type = 'button';
      b.dataset.act = 'feel';
      b.dataset.feel = key;
      b.setAttribute('aria-pressed', wo.feel === key);
      feels.append(b);
    }
    card.append(feels);
    const note = el('textarea', 'mat-notes wo-note');
    note.id = 'woNote';
    note.maxLength = SESSION_NOTE_MAX;
    note.rows = 2;
    note.placeholder = 'Une note sur la séance ? (facultatif)';
    note.setAttribute('aria-label', 'Note sur la séance');
    note.value = wo.note || '';
    card.append(note);
    const save = iconEl('button', 'btn btn-primary', 'check', 'Enregistrer la séance');
    save.dataset.act = 'save';
    const drop = el('button', 'btn btn-ghost hold', 'Supprimer sans enregistrer');
    drop.dataset.act = 'abandon';
    nodes.push(card, save);
    if (wo.last) nodes.push(undoButton());
    nodes.push(drop);
    root.replaceChildren(...nodes);
    keepScreenOn(false);
    return;
  }

  nodes.push(exerciseHeader(it));

  if (wo.phase === 'rest') {
    const card = el('div', 'card wo-timer');
    card.append(el('p', 'wo-phase', 'Repos'));
    card.append(clockEl());
    card.append(el('p', 'wo-next-label', wo.pos.set ? 'Ensuite, même exercice' : 'Ensuite, nouvel exercice'));
    card.append(el('p', 'wo-next-name', it.name));
    const load = it.loaded && wo.draft && wo.draft.weight ? ` à ${plateNum(wo.draft.weight)} ${wo.unit}` : '';
    card.append(el('p', 'muted', `${setText(it)} · ${targetText(it)}${load}`));
    card.append(figurePanel(it.id, 'wo-figure-next'));
    const row = el('div', 'btn-row');
    const less = el('button', 'btn', '−15 s');
    less.dataset.act = 'less';
    const more = el('button', 'btn', '+30 s');
    more.dataset.act = 'more';
    const skip = iconEl('button', 'btn btn-primary', 'passer', 'Passer');
    skip.dataset.act = 'skiprest';
    row.classList.add('btn-row-3');
    row.append(less, more, skip);
    nodes.push(card, row);
    if (wo.last) nodes.push(undoButton());
    nodes.push(quitButton());
    root.replaceChildren(...nodes);
    startTicking();
    return;
  }

  if (wo.phase === 'prep') {
    const card = el('div', 'card wo-timer');
    card.append(el('p', 'wo-phase', 'Mets-toi en place'), figurePanel(it.id, 'wo-figure-small'), clockEl());
    card.append(el('p', 'muted', `${it.name} · ${targetText(it)}`));
    const now = iconEl('button', 'btn btn-primary', 'play', 'Commencer tout de suite');
    now.dataset.act = 'starttimer';
    const back = el('button', 'btn btn-ghost', 'Annuler');
    back.dataset.act = 'skiprest';
    nodes.push(card, now, back);
    root.replaceChildren(...nodes);
    startTicking();
    return;
  }

  if (wo.phase === 'timer') {
    const card = el('div', 'card wo-timer');
    card.append(el('p', 'wo-phase', it.name));
    card.append(figurePanel(it.id, 'wo-figure-small'));
    card.append(clockEl());
    const hint = el('p', 'muted', it.perSide ? (wo.halfDone ? 'Deuxième côté' : 'Premier côté') : `Série ${wo.pos.set + 1} sur ${it.sets}`);
    hint.id = 'woHint';
    card.append(hint);
    const stop = iconEl('button', 'btn', 'stop', 'Arrêter ici');
    stop.dataset.act = 'stoptimer';
    nodes.push(card, stop, quitButton());
    root.replaceChildren(...nodes);
    startTicking();
    return;
  }

  // Phase « work » : l'exercice et la série à faire.
  stopTicking();
  const card = el('div', 'card wo-work');
  card.append(el('p', 'wo-name', it.name));
  const setLine = el('p', 'wo-set', setText(it));
  setLine.id = 'woSet';
  const goal = el('div', 'wo-goal');
  goal.append(setLine, el('p', 'wo-target', 'Objectif : ' + targetText(it)));
  card.append(goal, figurePanel(it.id));
  if (!it.log.length) {
    const text = lastTimeText(it);
    if (text) card.append(el('p', 'muted small wo-last', text));
    else if (it.loaded) card.append(el('p', 'muted small wo-last', 'Première fois : prends une charge qui te laisse 2 ou 3 répétitions en réserve. Elle montera toute seule ensuite.'));
    if (wo.draft.suggest) {
      card.append(iconEl('p', 'suggest', 'historique', `Toutes tes séries réussies la dernière fois : on passe à ${plateNum(wo.draft.suggest)} ${wo.unit}. Ajuste si besoin.`));
    }
  }
  if (it.raised && !it.log.length) card.append(iconEl('p', 'suggest', 'historique', `Tout réussi la dernière fois : on monte à ${targetText(it)}.`));
  card.append(cuesFor(it.id, !it.log.length), exNoteEl(it.id));
  nodes.push(card);

  if (it.mode === 'reps') {
    // Répétitions, charge et « Série faite » restent sous le pouce, même pendant qu'on lit les consignes.
    const dock = el('div', 'wo-dock');
    const inputs = el('div', it.loaded ? 'steppers steppers-2' : 'steppers');
    inputs.append(stepper('Répétitions faites', 'reps', wo.draft.reps, 1));
    if (it.loaded) inputs.append(stepper(`Charge (${wo.unit})`, 'weight', wo.draft.weight, weightStep(it.id)));
    dock.append(inputs);
    if (isBarbell(it.id)) {
      const plates = el('p', 'muted small center', platesText(wo.draft.weight, wo.unit));
      plates.id = 'woPlates';
      nodes.push(plates);
      // Avant la 1re série : les séries d'échauffement (repliées).
      if (wo.pos.set === 0 && !it.log.length) {
        const d = el('details', 'card wo-warmup');
        d.id = 'woWarmup';
        d.append(el('summary', null, 'Séries d\'échauffement'), el('ul', 'wo-warmup-list'));
        nodes.push(d);
      }
    }
    const done = iconEl('button', 'btn btn-primary btn-big', 'check', 'Série faite');
    done.dataset.act = 'done';
    dock.append(done);
    nodes.push(dock);
  } else {
    const go = iconEl('button', 'btn btn-primary btn-big', 'play', `Lancer ${fmtDuration(it.seconds * (it.perSide ? 2 : 1))}`);
    go.dataset.act = 'starttimer';
    go.classList.add('wo-go');
    nodes.push(go);
    if (it.perSide) nodes.push(el('p', 'muted small center', 'Un bip à mi-temps pour changer de côté.'));
  }

  const row = el('div', 'wo-tools');
  for (const [act, ico, label, aria] of [
    ['replace', 'melange', 'Remplacer', 'Remplacer cet exercice'],
    ['later', 'chrono', 'Plus tard', 'Faire cet exercice à la fin'],
    ['skipex', 'passer', 'Passer', 'Passer l\'exercice'],
    ['pause', 'pause', 'Pause', 'Mettre la séance en pause'],
  ]) {
    const b = iconEl('button', 'tool-btn', ico, label);
    b.type = 'button';
    b.dataset.act = act;
    b.setAttribute('aria-label', aria);
    row.append(b);
  }
  nodes.push(row, quitButton());
  root.replaceChildren(...nodes);
  updatePlates();
}

/* ---------- Actions ---------- */

// Disques à mettre sur la barre, suivant la charge saisie.
function updatePlates() {
  const p = document.getElementById('woPlates');
  if (p && wo && wo.draft) p.textContent = platesText(wo.draft.weight, wo.unit);
  const warm = document.getElementById('woWarmup');
  if (!warm || !wo || !wo.draft) return;
  const sets = warmupSets(wo.draft.weight, wo.unit);
  warm.hidden = !sets.length;
  warm.querySelector('ul').replaceChildren(...sets.map((x) => {
    const r = platesFor(x.weight, wo.unit);
    const how = r.plates.length ? `par côté : ${r.plates.map(plateNum).join(' + ')}` : 'barre seule';
    return el('li', null, `${x.reps} × ${plateNum(x.weight)} ${wo.unit} · ${how}`);
  }));
}

function readDraftInputs() {
  for (const input of document.querySelectorAll('#wo .stepval')) {
    const v = parseFloat(String(input.value).replace(',', '.'));
    wo.draft[input.dataset.field] = Number.isFinite(v) && v >= 0 ? v : 0;
  }
}

function initWorkoutUI() {
  const root = document.getElementById('wo');
  initQuit();
  initPlan();

  root.addEventListener('click', (e) => {
    if (!wo) return;
    const stepBtn = e.target.closest('.stepbtn');
    if (stepBtn) {
      readDraftInputs();
      const f = stepBtn.dataset.field;
      const v = Math.max(0, Math.round((wo.draft[f] + Number(stepBtn.dataset.step)) * 100) / 100);
      wo.draft[f] = v;
      root.querySelector(`.stepval[data-field="${f}"]`).value = v;
      updatePlates();
      saveCurrent();
      return;
    }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    unlockSound();
    const it = wo.items[wo.pos.i];
    switch (btn.dataset.act) {
      case 'note': {
        const dlg = document.getElementById('noteDlg');
        document.getElementById('noteFor').textContent = it.name;
        document.getElementById('noteText').value = loadExNotes()[it.id] || '';
        dlg.dataset.ex = it.id;
        dlg.showModal();
        break;
      }
      case 'feel':
        wo.feel = wo.feel === btn.dataset.feel ? undefined : btn.dataset.feel;
        saveCurrent();
        renderWorkout();
        break;
      case 'done': {
        readDraftInputs();
        const entry = { reps: wo.draft.reps };
        if (it.loaded) entry.weight = wo.draft.weight;
        setFeedback();
        logSet(entry);
        break;
      }
      case 'starttimer':
        if (wo.phase === 'prep') runTimer();
        else prepTimer();
        break;
      case 'stoptimer': {
        const done = Math.round((Date.now() - wo.timerStart) / 1000 / (it.perSide ? 2 : 1));
        setFeedback();
        logSet({ seconds: Math.max(1, Math.min(it.seconds, done)) });
        break;
      }
      case 'less':
        wo.endAt = Math.max(Date.now(), wo.endAt - 15000);
        saveCurrent();
        tick();
        break;
      case 'more':
        wo.endAt += 30000;
        wo.total = Math.max(wo.total || 0, remainingMs());
        saveCurrent();
        tick();
        break;
      case 'skiprest':
        wo.phase = 'work';
        wo.endAt = null;
        saveCurrent();
        renderWorkout();
        break;
      case 'undo':
        undoLastSet();
        break;
      case 'skipex':
        skipExercise();
        break;
      case 'later':
        laterExercise();
        break;
      case 'replace':
        openReplace();
        break;
      case 'plan':
        openPlan();
        break;
      case 'pause':
        showView('seance');
        break;
      case 'save':
        saveToHistory();
        break;
      case 'abandon':
        abandonWorkout(btn);
        break;
      case 'quit':
        openQuit();
        break;
    }
  });

  root.addEventListener('change', (e) => {
    if (e.target.classList.contains('stepval') && wo) {
      readDraftInputs();
      saveCurrent();
    }
  });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'woNote' && wo) {
      wo.note = e.target.value;
      saveCurrent();
      return;
    }
    if (e.target.classList.contains('stepval') && wo) {
      readDraftInputs();
      updatePlates();
    }
  });

  // Au retour dans l'appli : rattraper un chrono qui a fini pendant l'absence.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !wo) return;
    if (!document.getElementById('view-workout').hidden) {
      keepScreenOn(true);
      tick();
    }
  });
}

// Appelé par showView quand on entre ou sort de l'écran de séance.
function onWorkoutView(visible) {
  clearInterval(elapsedTimer);
  elapsedTimer = null;
  if (visible) {
    renderWorkout();
    keepScreenOn(!!wo && wo.phase !== 'done');
    updateElapsed();
    elapsedTimer = setInterval(updateElapsed, 1000);
  } else {
    stopTicking();
    stopFigure();
    keepScreenOn(false);
  }
}
