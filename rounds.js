'use strict';

/* Chrono de rounds pour le tatami : préparation, rounds, repos.
   Tout se calcule à partir de l'heure de départ : le chrono reste juste même écran verrouillé. */

const ROUNDS_KEY = 'bjjprep.rounds';         // derniers réglages utilisés
const ROUNDS_RUN_KEY = 'bjjprep.roundsRun';  // chrono en cours (survit à un rechargement)
const ROUND_CHOICES = [[180, '3 min'], [240, '4 min'], [300, '5 min'], [360, '6 min'], [420, '7 min'], [480, '8 min'], [600, '10 min']];
// Durée d'un combat en compétition, adultes (règles IBJJF), par ceinture.
const ROUND_PRESETS = [['blanche', 300, 'Blanche'], ['bleue', 360, 'Bleue'], ['violette', 420, 'Violette'], ['marron', 480, 'Marron'], ['noire', 600, 'Noire']];
const REST_CHOICES = [[0, 'Aucun'], [30, '30 s'], [60, '1 min'], [90, '1 min 30'], [120, '2 min']];
const ROUNDS_DEFAULTS = { roundSec: 300, restSec: 60, rounds: 5, prepSec: 10 };
const ROUNDS_MAX = 20;
const WARN_SEC = 10;

function cleanRoundsConfig(c) {
  const out = { ...ROUNDS_DEFAULTS };
  if (!c || typeof c !== 'object') return out;
  if (ROUND_CHOICES.some(([v]) => v === c.roundSec)) out.roundSec = c.roundSec;
  if (REST_CHOICES.some(([v]) => v === c.restSec)) out.restSec = c.restSec;
  if (Number.isInteger(c.rounds) && c.rounds >= 1 && c.rounds <= ROUNDS_MAX) out.rounds = c.rounds;
  return out;
}

// Où en est-on, `elapsedMs` après le départ ? done = rounds terminés.
function roundState(cfg, elapsedMs) {
  const prep = cfg.prepSec * 1000;
  const round = cfg.roundSec * 1000;
  const rest = cfg.restSec * 1000;
  let t = elapsedMs;
  if (t < prep) return { phase: 'prep', round: 1, remainingMs: prep - t, done: 0 };
  t -= prep;
  for (let r = 1; r <= cfg.rounds; r++) {
    if (t < round) return { phase: 'round', round: r, remainingMs: round - t, done: r - 1 };
    t -= round;
    if (r === cfg.rounds) break;
    if (t < rest) return { phase: 'rest', round: r, remainingMs: rest - t, done: r };
    t -= rest;
  }
  return { phase: 'done', round: cfg.rounds, remainingMs: 0, done: cfg.rounds };
}

/* ---------- Écran ---------- */

let roundsCfg = ROUNDS_DEFAULTS;
let roundsRun = null;     // { cfg, startAt, pausedAt }
let roundsTimer = null;
let roundsLastKey = null; // phase déjà annoncée (pour ne biper qu'une fois)
let roundsWarned = null;

function loadRoundsConfig() {
  try { return cleanRoundsConfig(JSON.parse(localStorage.getItem(ROUNDS_KEY))); } catch { return { ...ROUNDS_DEFAULTS }; }
}

function saveRoundsRun() {
  try {
    if (roundsRun) localStorage.setItem(ROUNDS_RUN_KEY, JSON.stringify(roundsRun));
    else localStorage.removeItem(ROUNDS_RUN_KEY);
  } catch { /* pas grave */ }
}

function loadRoundsRun() {
  try {
    const r = JSON.parse(localStorage.getItem(ROUNDS_RUN_KEY));
    if (r && Number.isFinite(r.startAt) && (r.pausedAt == null || Number.isFinite(r.pausedAt))) {
      return { cfg: cleanRoundsConfig(r.cfg), startAt: r.startAt, pausedAt: r.pausedAt ?? null };
    }
  } catch { /* abîmé */ }
  return null;
}

function roundsNow() {
  return roundState(roundsRun.cfg, (roundsRun.pausedAt ?? Date.now()) - roundsRun.startAt);
}

function fmtClock(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function renderRoundsSetup() {
  for (const box of document.querySelectorAll('[data-rounds]')) {
    for (const b of box.children) b.setAttribute('aria-pressed', String(roundsCfg[box.dataset.rounds]) === b.dataset.value);
  }
  for (const b of document.getElementById('roundsPresets').children) b.setAttribute('aria-pressed', Number(b.dataset.sec) === roundsCfg.roundSec);
  document.getElementById('roundsCount').value = String(roundsCfg.rounds);
  const total = roundsCfg.rounds * roundsCfg.roundSec + (roundsCfg.rounds - 1) * roundsCfg.restSec;
  document.getElementById('roundsTotal').textContent = `Durée totale : ${fmtClock(total * 1000)}`;
}

function showRoundsPart(part) {
  for (const p of ['Setup', 'Run', 'Done']) document.getElementById('rounds' + p).hidden = p !== part;
}

function renderRounds() {
  if (!roundsRun) {
    showRoundsPart('Setup');
    renderRoundsSetup();
    return;
  }
  const st = roundsNow();
  if (st.phase === 'done') {
    finishRounds(st.done);
    return;
  }
  showRoundsPart('Run');
  const n = roundsRun.cfg.rounds;
  const phase = { prep: 'Prêt ?', round: `Round ${st.round} / ${n}`, rest: 'Repos' }[st.phase];
  document.getElementById('roundsPhase').textContent = phase;
  document.getElementById('roundsClock').textContent = fmtClock(st.remainingMs);
  document.getElementById('roundsNext').textContent =
    st.phase === 'rest' ? `Ensuite : round ${st.round + 1} / ${n}` : st.phase === 'prep' ? 'Le premier round va commencer' : '';
  document.getElementById('roundsRun').dataset.phase = st.phase;
  const paused = roundsRun.pausedAt != null;
  setIconText(document.getElementById('roundsPause'), paused ? 'play' : 'pause', paused ? 'Reprendre' : 'Pause');
}

// Bips : début de round (2), 10 s avant la fin (1), fin de round (3).
function roundsTick() {
  if (!roundsRun || roundsRun.pausedAt != null) return;
  const st = roundsNow();
  const key = st.phase + st.round;
  if (key !== roundsLastKey) {
    if (roundsLastKey !== null) beep(st.phase === 'round' ? 2 : st.phase === 'prep' ? 0 : 3);
    roundsLastKey = key;
  }
  if (st.phase === 'round' && st.remainingMs <= WARN_SEC * 1000 && roundsWarned !== key && st.remainingMs < roundsRun.cfg.roundSec * 1000 - 1000) {
    roundsWarned = key;
    beep(1);
  }
  renderRounds();
}

function startRoundsTicking() {
  const st = roundsNow();
  roundsLastKey = st.phase + st.round; // reprise : on n'annonce pas la phase en cours
  roundsWarned = st.phase === 'round' && st.remainingMs <= WARN_SEC * 1000 ? roundsLastKey : null;
  if (!roundsTimer) roundsTimer = setInterval(roundsTick, 250);
  keepScreenOn(true);
}

function stopRoundsTicking() {
  clearInterval(roundsTimer);
  roundsTimer = null;
  if (!wo) keepScreenOn(false); // une séance de prépa en cours garde l'écran allumé
}

let roundsDoneCount = 0;

function finishRounds(done) {
  stopRoundsTicking();
  roundsRun = null;
  saveRoundsRun();
  roundsDoneCount = done;
  if (!done) { renderRounds(); return; }
  showRoundsPart('Done');
  document.getElementById('roundsDoneText').textContent = `${done} round${done > 1 ? 's' : ''} terminé${done > 1 ? 's' : ''}. Bien joué !`;
}

function onRoundsView(visible) {
  if (visible) {
    if (!roundsRun) roundsRun = loadRoundsRun();
    if (roundsRun) {
      if (roundsNow().phase === 'done') { renderRounds(); return; }
      startRoundsTicking();
    } else if (document.getElementById('roundsDone').hidden === false) {
      return; // écran de fin déjà affiché
    }
    renderRounds();
  }
  // En quittant l'écran, le chrono continue de tourner et de biper.
}

function initRoundsUI() {
  roundsCfg = loadRoundsConfig();
  for (const [key, choices] of [['roundSec', ROUND_CHOICES], ['restSec', REST_CHOICES]]) {
    const box = document.querySelector(`[data-rounds="${key}"]`);
    for (const [value, label] of choices) {
      const b = el('button', 'chip', label);
      b.type = 'button';
      b.dataset.value = String(value);
      box.append(b);
    }
    box.addEventListener('click', (e) => {
      const b = e.target.closest('.chip');
      if (!b) return;
      roundsCfg = { ...roundsCfg, [key]: Number(b.dataset.value) };
      renderRoundsSetup();
    });
  }
  const presets = document.getElementById('roundsPresets');
  for (const [belt, sec, label] of ROUND_PRESETS) {
    const b = el('button', 'chip chip-belt', label);
    b.type = 'button';
    b.dataset.sec = String(sec);
    b.dataset.belt = belt;
    b.setAttribute('aria-label', `Ceinture ${label.toLowerCase()} : ${sec / 60} min`);
    presets.append(b);
  }
  presets.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    roundsCfg = { ...roundsCfg, roundSec: Number(b.dataset.sec) };
    renderRoundsSetup();
  });
  const count = document.getElementById('roundsCount');
  const setCount = (v) => {
    roundsCfg = { ...roundsCfg, rounds: Math.min(ROUNDS_MAX, Math.max(1, Math.round(Number(v) || 1))) };
    renderRoundsSetup();
  };
  document.getElementById('roundsMinus').addEventListener('click', () => setCount(roundsCfg.rounds - 1));
  document.getElementById('roundsPlus').addEventListener('click', () => setCount(roundsCfg.rounds + 1));
  count.addEventListener('change', () => setCount(count.value));

  document.getElementById('roundsStart').addEventListener('click', () => {
    setCount(count.value); // un chiffre tapé compte même sans « change »
    try { localStorage.setItem(ROUNDS_KEY, JSON.stringify(roundsCfg)); } catch { /* pas grave */ }
    unlockSound();
    roundsRun = { cfg: { ...roundsCfg }, startAt: Date.now(), pausedAt: null };
    saveRoundsRun();
    startRoundsTicking();
    renderRounds();
  });
  document.getElementById('roundsPause').addEventListener('click', () => {
    if (!roundsRun) return;
    if (roundsRun.pausedAt == null) {
      roundsRun.pausedAt = Date.now();
    } else {
      unlockSound();
      roundsRun.startAt += Date.now() - roundsRun.pausedAt;
      roundsRun.pausedAt = null;
    }
    saveRoundsRun();
    renderRounds();
  });
  document.getElementById('roundsStop').addEventListener('click', () => {
    if (!roundsRun || !holdOk(document.getElementById('roundsStop'), 'Arrêter le chrono ?')) return;
    finishRounds(roundsNow().done);
  });
  document.getElementById('roundsAgain').addEventListener('click', () => {
    roundsDoneCount = 0;
    showRoundsPart('Setup');
    renderRoundsSetup();
  });
  document.getElementById('roundsLog').addEventListener('click', () => {
    const n = roundsDoneCount;
    roundsDoneCount = 0;
    showRoundsPart('Setup');
    showView('jjb');
    resetMatForm();
    openMatWithRounds(n);
  });
}
