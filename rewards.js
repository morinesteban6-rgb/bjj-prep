'use strict';

/*
  Défis de la semaine, médailles, et état complet du jeu.
  Tout est recalculé à partir des données. Seul ce qui a déjà été fêté est mémorisé (SEEN_KEY).
*/

const SEEN_KEY = 'bjjprep.seen';
const CHALLENGE_XP = 50;

/* ---------- Records ---------- */

// Toutes les fois où une performance a dépassé la meilleure précédente du même exercice.
function recordsIn(history) {
  const best = new Map();
  const out = [];
  const sorted = [...history].sort((a, b) => a.startedAt - b.startedAt);
  for (const h of sorted) {
    for (const ex of h.exercises || []) {
      if (!ex.log || !ex.log.length) continue;
      const b = bestOf(ex);
      if (!b) continue;
      const key = `${ex.id}|${b.metric.key}|${b.metric.key === 'weight' ? h.unit : ''}`;
      if (best.has(key) && b.value > best.get(key)) out.push({ date: h.date, exId: ex.id });
      if (!best.has(key) || b.value > best.get(key)) best.set(key, b.value);
    }
  }
  return out;
}

/* ---------- Défis ---------- */

// Ce qui s'est passé pendant une semaine (lundi 'wk').
function weekActivity(wk, history, mats, records = recordsIn(history)) {
  return {
    history: history.filter((h) => weekKey(h.date) === wk),
    mats: mats.filter((m) => weekKey(m.date) === wk),
    records: records.filter((r) => weekKey(r.date) === wk),
  };
}

const sumSets = (w) => w.history.reduce((n, h) => n + (h.exercises || []).reduce((k, e) => k + e.log.length, 0), 0);

// Liste fixe, indépendante des réglages : changer ses réglages ne change pas les points déjà gagnés.
const CHALLENGES = [
  { id: 'prepa_2', group: 'prepa', text: '2 séances de prépa', target: 2, count: (w) => w.history.length },
  { id: 'prepa_3', group: 'prepa', text: '3 séances de prépa', target: 3, count: (w) => w.history.length },
  { id: 'mat_2', group: 'mat', text: '2 entraînements de JJB', target: 2, count: (w) => w.mats.length },
  { id: 'mat_3h', group: 'mat', text: '3 h de tatami', target: 180, unit: 'min', count: (w) => w.mats.reduce((n, m) => n + m.minutes, 0) },
  { id: 'series_40', text: '40 séries', target: 40, count: sumSets },
  {
    id: 'mobilite_4', text: '4 exercices de mobilité', target: 4,
    count: (w) => w.history.reduce((n, h) => n + (h.exercises || []).filter((e) => e.cat === 'mobilite' && e.log.length).length, 0),
  },
  { id: 'record_1', text: 'Bats un record', target: 1, count: (w) => w.records.length },
];

// Défis du carnet de JJB, ajoutés à partir d'une semaine précise : les semaines d'avant
// gardent exactement leur tirage, donc les points déjà gagnés ne bougent pas.
const CHALLENGES_V2_FROM = '2026-12-21';
const sumMat = (k) => (w) => w.mats.reduce((n, m) => n + (m[k] || 0), 0);
const CHALLENGES_V2 = [
  ...CHALLENGES,
  { id: 'rounds_10', group: 'rounds', text: '10 rounds', target: 10, count: sumMat('rounds') },
  { id: 'soumissions_3', group: 'soumissions', text: '3 soumissions placées', target: 3, count: sumMat('subsFor') },
];

function weeklyChallenges(wk) {
  const rand = seededRandom('defis#' + wk);
  let pool = [...(wk >= CHALLENGES_V2_FROM ? CHALLENGES_V2 : CHALLENGES)];
  const out = [];
  while (out.length < 3) {
    const pick = pool[Math.floor(rand() * pool.length)];
    out.push(pick);
    const group = pick.group || pick.id;
    pool = pool.filter((c) => (c.group || c.id) !== group);
  }
  return out;
}

function challengeStatus(wk, history, mats, records) {
  const w = weekActivity(wk, history, mats, records);
  return weeklyChallenges(wk).map((c) => {
    const count = c.count(w);
    return { id: c.id, text: c.text, unit: c.unit || null, count: Math.min(count, c.target), target: c.target, done: count >= c.target };
  });
}

// Défis réussis sur toutes les semaines passées et en cours.
function challengesDoneCount(history, mats, today, records = recordsIn(history)) {
  const limit = weekKey(today);
  const weeks = new Set([...history, ...mats].map((a) => weekKey(a.date)).filter((wk) => wk <= limit));
  let n = 0;
  for (const wk of weeks) n += challengeStatus(wk, history, mats, records).filter((c) => c.done).length;
  return n;
}

/* ---------- Médailles ---------- */

const matMinutes = (c) => c.mats.reduce((n, m) => n + m.minutes, 0);

const MEDALS = [
  { id: 'premiere_seance', name: 'Premier pas', desc: 'Termine ta première séance de prépa', earned: (c) => c.history.length >= 1 },
  { id: 'dix_seances', name: 'Habitué', desc: '10 séances de prépa', earned: (c) => c.history.length >= 10 },
  { id: 'cinquante_seances', name: 'Pilier', desc: '50 séances de prépa', earned: (c) => c.history.length >= 50 },
  { id: 'premier_jjb', name: 'Sur le tatami', desc: 'Enregistre ton premier entraînement de JJB', earned: (c) => c.mats.length >= 1 },
  { id: 'dix_heures', name: '10 heures', desc: '10 h de tatami', earned: (c) => matMinutes(c) >= 600 },
  { id: 'cent_heures', name: '100 heures', desc: '100 h de tatami', earned: (c) => matMinutes(c) >= 6000 },
  { id: 'premiere_compet', name: 'Compétiteur', desc: 'Enregistre une compétition', earned: (c) => c.mats.some((m) => m.type === 'compet') },
  { id: 'serie_4', name: 'Un mois solide', desc: '4 semaines d\'affilée', earned: (c) => c.streak.best >= 4 },
  { id: 'serie_12', name: 'Trois mois solides', desc: '12 semaines d\'affilée', earned: (c) => c.streak.best >= 12 },
  { id: 'premier_record', name: 'Record', desc: 'Bats ton premier record', earned: (c) => c.records.length >= 1 },
  { id: 'ceinture_bleue', name: 'Bleue', desc: 'Atteins la ceinture bleue BJJ Prep', earned: (c) => c.belt.step >= 5 },
  { id: 'niveau_5', name: 'Costaud', desc: 'Atteins le niveau 5 dans une qualité', earned: (c) => Object.values(c.levels).some((l) => l.level >= 5) },
  { id: 'complet', name: 'Complet', desc: 'Sois évalué dans les 5 qualités', earned: (c) => Object.values(c.levels).every((l) => l.level >= 1) },
  { id: 'cent_rounds', name: '100 rounds', desc: 'Note 100 rounds dans ton carnet', earned: (c) => c.tatami.rounds >= 100 },
  { id: 'premiere_soumission', name: 'Première soumission', desc: 'Note ta première soumission placée', earned: (c) => c.tatami.subsFor >= 1 },
  { id: 'finisseur', name: 'Finisseur', desc: '25 soumissions placées', earned: (c) => c.tatami.subsFor >= 25 },
  { id: 'technicien', name: 'Technicien', desc: 'Note 20 techniques différentes', earned: (c) => c.tatami.techniques.length >= 20 },
  { id: 'pesee_reguliere', name: 'Sur la balance', desc: 'Pèse-toi 4 semaines différentes', earned: (c) => new Set(c.weights.map((w) => weekKey(new Date(w.date + 'T12:00:00')))).size >= 4 },
  { id: 'toujours_chaud', name: 'Toujours chaud', desc: 'Fais 10 échauffements avant le JJB', earned: (c) => c.history.filter((h) => h.label === 'Échauffement JJB').length >= 10 },
  { id: 'habitue_compet', name: 'Habitué des compétitions', desc: 'Enregistre 5 compétitions', earned: (c) => c.mats.filter((m) => m.type === 'compet').length >= 5 },
];

/* ---------- État du jeu ---------- */

/* ---------- XP doublée surprise ---------- */

// Certains jours, tirés au hasard mais toujours les mêmes pour une date (environ un sur six),
// tout ce qu'on fait compte double. Seulement à partir du lancement : les points déjà gagnés ne bougent pas.
// La date seule décide (pas les réglages) : changer ses réglages ne change pas les points passés.
const BONUS_FROM = '2026-12-18';
const BONUS_KEY = 'bjjprep.bonusSeen';
const isBonusDay = (key) => typeof key === 'string' && key >= BONUS_FROM && seededRandom('xp2#' + key)() < 1 / 6;
const bonusMult = (key) => (isBonusDay(key) ? 2 : 1);
// Multiplicateur d'une activité : jour doublé surprise ou gourde d'XP (x2, x3), le plus fort des deux.
const activityMult = (a) => Math.max(bonusMult(a.date), [2, 3].includes(a.boost) ? a.boost : 1);

// Annoncer la surprise à l'ouverture : un jour doublé, pas encore annoncé, et jamais un jour de repos prévu.
function bonusToShow(settings, today, seen) {
  const key = dateKey(today);
  return isBonusDay(key) && seen !== key && !isRestDay(settings, today);
}

function gameState(settings, history, mats, today = new Date(), weights = []) {
  const records = recordsIn(history);
  const xp = history.reduce((n, h) => n + sessionXP(h) * activityMult(h), 0)
    + mats.reduce((n, m) => n + matXP(m) * activityMult(m), 0)
    + CHALLENGE_XP * challengesDoneCount(history, mats, today, records);
  const belt = beltFromXP(xp);
  const streak = weeklyStreak(history, mats, settings.weeklyGoal || 2, today);
  const levels = strengthLevels(history, settings);
  const tatami = matStats(mats);
  const ctx = { history, mats, belt, streak, levels, records, tatami, weights };
  return {
    xp,
    belt,
    streak,
    levels,
    tatami,
    challenges: challengeStatus(weekKey(today), history, mats, records),
    medals: MEDALS.map((m) => ({ id: m.id, name: m.name, desc: m.desc, earned: m.earned(ctx) })),
  };
}

/* ---------- Ce qu'il y a à fêter ---------- */

function seenFrom(state, prev) {
  const levels = {};
  for (const [q, l] of Object.entries(state.levels)) levels[q] = Math.max(l.level, prev ? prev.levels[q] || 0 : 0);
  const medals = new Set(prev ? prev.medals : []);
  for (const m of state.medals) if (m.earned) medals.add(m.id);
  return { step: Math.max(state.belt.step, prev ? prev.step : 0), levels, medals: [...medals] };
}

// Compare l'état à ce qui a déjà été fêté. La première fois (seen null), rien n'est fêté.
function diffAchievements(seen, state) {
  if (!seen) return { items: [], seen: seenFrom(state, null) };
  const items = [];
  if (state.belt.step > seen.step) {
    const prevBelt = Math.floor(seen.step / 5);
    const newBelt = prevBelt !== Math.floor(state.belt.step / 5);
    const s = state.belt.stripes;
    items.push({
      kind: 'belt',
      title: newBelt ? 'Nouvelle ceinture !' : 'Nouvelle barrette !',
      text: `Ceinture ${state.belt.beltLabel.toLowerCase()}${s ? ` · ${s} barrette${s > 1 ? 's' : ''}` : ''}`,
    });
  }
  for (const [q, label] of QUALITIES) {
    const lv = state.levels[q].level;
    if (lv > (seen.levels[q] || 0)) items.push({ kind: 'level', title: 'Niveau de force', text: `${label} : niveau ${lv}` });
  }
  for (const m of state.medals) {
    if (m.earned && !seen.medals.includes(m.id)) items.push({ kind: 'medal', title: 'Médaille : ' + m.name, text: m.desc });
  }
  return { items, seen: seenFrom(state, seen) };
}

/* ---------- Récompense de fin de séance ---------- */

// XP gagnés et position de la barre de ceinture avant / après (1 si une barrette est passée).
function xpReward(before, after) {
  const from = beltFromXP(before);
  const to = beltFromXP(after);
  const levelUp = to.step > from.step;
  return { gained: Math.max(0, after - before), from, to, levelUp, barFrom: from.progress, barTo: levelUp ? 1 : to.progress };
}

// Onomatopée lancée à chaque série validée.
const ONOMATOPOEIAS = ['OSS !', 'BAM !', 'POW !', 'YOSH !', 'BOUM !', 'TCHAK !', 'WHAM !'];
function onomatopoeia(n) {
  return ONOMATOPOEIAS[((n % ONOMATOPOEIAS.length) + ONOMATOPOEIAS.length) % ONOMATOPOEIAS.length];
}

/* ---------- Jingles ---------- */

// Notes (fréquence en Hz, départ et durée en secondes) d'un petit jingle d'arcade qui monte.
const JINGLES = {
  xp: [523, 659, 784, 1047],
  chest: [784, 988, 1175, 1568, 2093],
  belt: [523, 659, 784, 1047, 1319],
  medal: [659, 784, 988, 1319],
  level: [587, 740, 880, 1175],
  bonus: [523, 784, 1047, 1319, 1568, 2093],
  card: [880, 1109, 1319, 1760],
};
function jingleNotes(kind) {
  const f = JINGLES[kind] || JINGLES.xp;
  return f.map((hz, i) => ({ f: hz, at: i * 0.09, dur: i === f.length - 1 ? 0.35 : 0.1 }));
}

// Petits sons de l'interface (fréquence en Hz, départ et durée en secondes).
// « check » : la série validée, qui monte d'un demi-ton à chaque série (combo), jusqu'à une octave.
const SFX = {
  // Boutons de l'interface : un seul clic sec (une attaque aiguë et un petit corps grave), sans mélodie.
  click: [{ f: 3200, at: 0, dur: 0.008 }, { f: 150, at: 0, dur: 0.022 }],
  coin: [{ f: 988, at: 0, dur: 0.08 }, { f: 1319, at: 0.08, dur: 0.25 }],
  tick: [{ f: 2000, at: 0, dur: 0.02 }],
  // La roulette s'arrête juste à côté du légendaire : un petit « oh non » qui descend.
  miss: [{ f: 523, at: 0, dur: 0.09 }, { f: 392, at: 0.1, dur: 0.18 }],
  // Exploit pendant la séance (record battu, défi du jour réussi) : une petite fanfare qui monte.
  exploit: [{ f: 659, at: 0, dur: 0.07 }, { f: 880, at: 0.07, dur: 0.07 }, { f: 1175, at: 0.14, dur: 0.07 }, { f: 1760, at: 0.21, dur: 0.17 }],
};
function sfxNotes(name, combo = 0) {
  if (name === 'check') {
    const k = Math.min(12, Math.max(0, Math.floor(combo) || 0));
    const f = 523.25 * 2 ** (k / 12);
    return [{ f, at: 0, dur: 0.06 }, { f: f * 1.5, at: 0.06, dur: 0.1 }];
  }
  if (name === 'drum') {
    // Roulement de tambour avant l'ouverture d'un coffre : les coups se rapprochent.
    const notes = [];
    let at = 0;
    for (let i = 0; i < 12; i++) {
      notes.push({ f: i % 2 ? 150 : 130, at: Math.round(at * 1000) / 1000, dur: 0.04 });
      at += Math.max(0.035, 0.11 - i * 0.008);
    }
    return notes;
  }
  if (name === 'flame') {
    // La flamme du jour qui s'allume : un souffle qui monte.
    return [330, 440, 587, 784, 1047].map((f, i) => ({ f, at: i * 0.05, dur: i === 4 ? 0.18 : 0.06 }));
  }
  return SFX[name] ? SFX[name].map((n) => ({ ...n })) : [];
}

// XP gagnés semaine par semaine (n dernières semaines, la plus ancienne d'abord) : le graphique du Profil.
function xpByWeek(history, mats, today = new Date(), n = 8) {
  const todayKey = dateKey(toLocalDate(today));
  const weeks = [weekKey(today)];
  while (weeks.length < n) weeks.unshift(previousWeek(weeks[0]));
  const xp = Object.fromEntries(weeks.map((w) => [w, 0]));
  for (const h of history) if (h.date <= todayKey && weekKey(h.date) in xp) xp[weekKey(h.date)] += sessionXP(h) * activityMult(h);
  for (const m of mats) if (m.date <= todayKey && weekKey(m.date) in xp) xp[weekKey(m.date)] += matXP(m) * activityMult(m);
  return weeks.map((week) => ({ week, xp: Math.round(xp[week]) }));
}
