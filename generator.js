'use strict';

/*
  Générateur de séance.
  Entrées : réglages, date du jour, numéro de tirage (pour « Autre séance »).
  Sortie : la séance du jour, toujours la même pour les mêmes entrées.
*/

const DAY_KEYS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
const DAY_NAMES = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

// Les 3 types de séance, et ce qu'on y met (dans l'ordre).
const SESSION_TYPES = {
  complete: {
    label: 'Séance complète',
    blocks: [
      ['Échauffement', ['mobilite', 'mobilite']],
      // L'explosif se fait frais, avant la force ; le grip après, pour ne pas gêner les tirages.
      ['Puissance', ['puissance']],
      ['Force', ['jambes', 'poussee', 'tirage']],
      ['Grip et gainage', ['grip', 'gainage']],
      ['Finisher', ['cardio']],
    ],
  },
  moderee: {
    label: 'Séance modérée',
    blocks: [
      ['Échauffement', ['mobilite', 'mobilite']],
      ['Force', ['jambes', 'poussee', 'tirage']],
      ['Gainage', ['gainage']],
      ['Retour au calme', ['mobilite']],
    ],
  },
  legere: {
    label: 'Séance légère',
    blocks: [
      ['Mobilité', ['mobilite', 'mobilite', 'mobilite']],
      ['Gainage et mouvements JJB', ['gainage', 'cardio']],
    ],
  },
};

// Séries / répétitions / durées selon le niveau.
const DOSAGE = {
  sets: { debutant: 3, intermediaire: 4, avance: 4 },
  repsLoaded: { debutant: 10, intermediaire: 8, avance: 6 },     // avec charge : plus lourd, moins de reps
  repsBody: { debutant: 10, intermediaire: 12, avance: 15 },     // poids du corps
  repsPower: { debutant: 5, intermediaire: 6, avance: 6 },       // explosif : peu de reps, qualité max
  seconds: { debutant: 30, intermediaire: 40, avance: 45 },
};

// Générateur de nombres pseudo-aléatoires à partir d'un texte (même texte = même suite).
function seededRandom(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

function dateKey(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

// Jours de force de la semaine. Choisis par le joueur, sinon trouvés par l'appli : 3 au plus (2 avec
// beaucoup de JJB), jamais deux de suite, et si possible pas la veille d'un JJB.
const WEEK_DAYS = [...DAY_KEYS.slice(1), 'dim'];
function trainDays(settings) {
  const { bjjDays: bjj, prepDays: prep = [] } = settings;
  const free = WEEK_DAYS.filter((d) => !bjj.includes(d));
  if (prep.length) return free.filter((d) => prep.includes(d));
  const next = (d) => WEEK_DAYS[(WEEK_DAYS.indexOf(d) + 1) % 7];
  const max = bjj.length >= 4 ? 2 : 3;
  let best = [];
  let top = 0;
  for (let mask = 1; mask < 1 << free.length; mask++) {
    const days = free.filter((d, i) => mask & (1 << i));
    if (days.length > max || days.some((d) => days.includes(next(d)))) continue;
    const score = days.length * 10 + days.filter((d) => !bjj.includes(next(d))).length;
    if (score > top) { top = score; best = days; }
  }
  return best;
}

// Choisit le type de séance selon les jours de BJJ. force : le joueur veut sa séance de force un jour de récup.
function sessionTypeFor(settings, date, force = false) {
  const today = DAY_KEYS[date.getDay()];
  const tomorrow = DAY_KEYS[(date.getDay() + 1) % 7];
  const bjj = settings.bjjDays;
  if (bjj.includes(today)) {
    return {
      type: 'legere',
      reason: 'JJB aujourd\'hui : juste de quoi bouger, avant ou après l\'entraînement. Le repos est aussi une bonne option.',
    };
  }
  if (!force && !(settings.prepDays || []).length && !trainDays(settings).includes(today)) {
    return {
      type: 'legere',
      recup: true,
      reason: 'Jour de récup : tes muscles se renforcent entre deux séances de force. Un peu de mobilité, ou repos.',
    };
  }
  if (bjj.includes(tomorrow)) {
    return {
      type: 'moderee',
      reason: 'JJB demain : séance modérée, sans grip ni puissance, pour arriver frais au tatami.',
    };
  }
  return {
    type: 'complete',
    reason: bjj.length
      ? 'Pas de JJB aujourd\'hui ni demain : c\'est le bon jour pour une vraie séance.'
      : 'Aucun jour de JJB choisi : séance complète.',
  };
}

// Jours calendaires entre aujourd'hui et une date 'YYYY-MM-DD' (négatif si passée).
function daysUntil(key, now) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

const COMP_PREPA_DAYS = 42;

function countdownText(days) {
  if (days === 0) return 'aujourd\'hui';
  if (days === 1) return 'demain';
  if (days < 14) return `dans ${days} jours`;
  return `dans ${Math.floor(days / 7)} semaines`;
}

// Phase de préparation à la compétition, ou null s'il n'y en a pas.
function competitionPhase(settings, date) {
  if (!settings.compDate) return null;
  const days = daysUntil(settings.compDate, date);
  let phase = null;
  if (days === 0) phase = 'jour';
  else if (days >= 1 && days <= 2) phase = 'veille';
  else if (days >= 3 && days <= 7) phase = 'affutage';
  else if (days >= 8 && days <= COMP_PREPA_DAYS) phase = 'prepa';
  return phase && { phase, days, when: countdownText(days) };
}

// Ajuste le type de séance à l'approche d'une compétition.
function withCompetition(base, comp) {
  if (!comp) return base;
  if (comp.phase === 'jour') {
    return { type: 'legere', reason: 'Jour de compétition : juste de la mobilité pour te réveiller le corps. Bon courage !' };
  }
  if (comp.phase === 'veille') {
    return { type: 'legere', reason: `Compétition ${comp.when} : on ne se fatigue plus, juste de la mobilité.` };
  }
  if (comp.phase === 'affutage') {
    return base.type === 'complete'
      ? { type: 'moderee', reason: `Compétition ${comp.when} : affûtage, on garde la force sans se fatiguer.` }
      : { type: base.type, reason: `Compétition ${comp.when}. ${base.reason}` };
  }
  return { type: base.type, reason: `Compétition ${comp.when}. ${base.reason}` };
}

// Temps de repos choisi : × 2/3 (court) ou × 1,5 (long), arrondi au quart de minute.
const REST_PACE = { court: 2 / 3, normal: 1, long: 1.5 };
const paceRest = (rest, pace) => (rest ? Math.max(30, Math.round((rest * (REST_PACE[pace] || 1)) / 15) * 15) : 0);

function dosageFor(ex, cat, type, level, pace = 'normal') {
  let sets = DOSAGE.sets[level];
  if (type === 'moderee') sets = Math.max(2, sets - 1);
  if (type === 'legere') sets = 2;

  const perSide = !!ex.perSide;
  if (cat === 'mobilite') {
    return ex.mode === 'time'
      ? { sets: 1, seconds: 60, rest: 0, perSide }
      : { sets: 1, reps: ex.reps || 8, rest: 0, perSide };
  }
  if (ex.mode === 'time') {
    return { sets, seconds: DOSAGE.seconds[level], rest: paceRest(60, pace), perSide };
  }
  const rest = cat === 'puissance' || ex.loaded || ex.reps ? 90 : 60;
  let reps;
  if (ex.reps) reps = ex.reps;
  else if (cat === 'puissance') reps = DOSAGE.repsPower[level];
  else if (ex.loaded) reps = DOSAGE.repsLoaded[level];
  else reps = DOSAGE.repsBody[level];
  return { sets, reps, rest: paceRest(rest, pace), perSide };
}

// Durée estimée en minutes (environ 3 s par répétition).
function estimateMinutes(blocks) {
  let s = 0;
  for (const b of blocks) {
    for (const it of b.items) {
      const work = (it.seconds || it.reps * 3) * (it.perSide ? 2 : 1);
      s += it.sets * work + Math.max(0, it.sets - 1) * it.rest + 30; // + 30 s pour s'installer
    }
  }
  return Math.max(5, Math.round(s / 60 / 5) * 5);
}

/* Programme : pour progresser, il faut refaire les mêmes mouvements. Les exercices de force restent donc
   les mêmes pendant 4 semaines, avec deux séances qui alternent :
   A = squat, pousser devant soi, tirer du haut ; B = hanches, pousser au-dessus, tirer vers soi. */
const PROGRAM_WEEKS = 4;
const PROGRAM_PATTERNS = {
  jambes: [
    ['squat_barre', 'squat_goblet', 'squat_bulgare', 'fentes_arriere', 'squat_pdc', 'presse_cuisses', 'hack_squat', 'smith_squat'],
    ['souleve_terre', 'sdt_roumain', 'pont_fessier', 'nordic', 'copenhague', 'leg_curl_assis', 'leg_curl_allonge'],
  ],
  poussee: [
    ['developpe_couche', 'developpe_halteres', 'pompes', 'pompes_inclinees', 'chest_press'],
    ['developpe_militaire', 'shoulder_press_machine'],
  ],
  tirage: [
    ['tractions', 'tractions_negatives', 'tirage_vertical'],
    ['rowing_barre', 'rowing_haltere', 'rowing_inverse', 'face_pull', 'tirage_horizontal'],
  ],
};
const PROGRAM_IDS = new Set(Object.values(PROGRAM_PATTERNS).flat(2));

// Exercices que l'appli peut proposer d'elle-même : pas le catalogue, sauf les machines de force du programme.
const suggestable = (settings) => availableExercises(settings)
  .filter((ex) => !ex.stretch && (!ex.catalog || PROGRAM_IDS.has(ex.id)));

// Où on en est : séance A ou B, semaine 1 à 4 du bloc, numéro du bloc.
function programFor(settings, date) {
  // Numéro de la semaine (le lundi 5 janvier 1970 commence la semaine 0).
  const day = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const wk = Math.floor((day - 4) / 7);
  const train = trainDays(settings);
  // Un jour sans force prévue : on prend la prochaine séance de la semaine.
  const today = WEEK_DAYS.indexOf(DAY_KEYS[date.getDay()]);
  const rank = Math.max(0, train.findIndex((d) => WEEK_DAYS.indexOf(d) >= today));
  // Nombre impair de séances par semaine : on décale d'une semaine à l'autre pour que A et B s'équilibrent.
  const k = (rank + (train.length % 2 ? wk : 0)) % 2;
  return { letter: 'AB'[k], pattern: k, week: (wk % PROGRAM_WEEKS) + 1, weeks: PROGRAM_WEEKS, block: Math.floor(wk / PROGRAM_WEEKS) };
}

// Garde les meilleurs choix pour la force : le bon mouvement, puis avec charge, puis à la hauteur du niveau.
function programChoices(choices, cat, pattern, level) {
  let list = choices;
  const keep = (f) => { const l = list.filter(f); if (l.length) list = l; };
  keep((ex) => PROGRAM_PATTERNS[cat][pattern].includes(ex.id));
  keep((ex) => ex.loaded);
  if (level !== 'debutant') keep((ex) => ex.level !== 'debutant');
  return list;
}

function generateSession(settings, date, shuffle = 0, force = false) {
  const comp = competitionPhase(settings, date);
  const { type, reason, recup = false } = withCompetition(sessionTypeFor(settings, date, force), comp);
  const rand = seededRandom(dateKey(date) + '#' + shuffle);
  const pool = suggestable(settings);
  const used = new Set();
  const program = type === 'legere' ? null : programFor(settings, date);

  const blocks = [];
  const plan = [...SESSION_TYPES[type].blocks];
  // Prépa compét : du cardio en plus, pour tenir les rounds.
  if (comp && comp.phase === 'prepa' && type === 'complete') plan.push(['Cardio compét', ['cardio', 'cardio']]);
  for (const [title, cats] of plan) {
    const items = [];
    for (const cat of cats) {
      const choices = pool.filter((ex) => ex.cat === cat && !used.has(ex.id));
      if (!choices.length) continue; // rien de faisable dans cette catégorie : on saute
      // La force suit le programme (sauf « Autre séance ») ; le reste change chaque jour pour varier.
      const best = program && PROGRAM_PATTERNS[cat] && !shuffle ? programChoices(choices, cat, program.pattern, settings.level) : choices;
      const draw = best === choices ? rand : seededRandom(`programme#${program.block}#${program.letter}#${cat}`);
      const ex = best[Math.floor(draw() * best.length)];
      used.add(ex.id);
      items.push({ ex, ...dosageFor(ex, cat, type, settings.level, settings.restPace) });
    }
    if (items.length) blocks.push({ title, items });
  }

  return {
    date: dateKey(date),
    dayName: DAY_NAMES[date.getDay()],
    type,
    label: recup ? 'Récup et mobilité' : SESSION_TYPES[type].label,
    reason,
    recup,
    blocks,
    minutes: estimateMinutes(blocks),
    program: shuffle ? null : program,
  };
}

// Jour de repos prévu : des jours de prépa sont choisis, et ce n'est ni l'un d'eux ni un jour de JJB.
function isRestDay(settings, date) {
  const day = DAY_KEYS[date.getDay()];
  const prep = settings.prepDays || [];
  return prep.length > 0 && !prep.includes(day) && !settings.bjjDays.includes(day);
}

// Les 7 jours à venir (aujourd'hui compris) : JJB prévu, type de prépa conseillé, compétition.
function weekPlan(settings, from, force = false) {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12);
    const day = DAY_KEYS[d.getDay()];
    const { type } = withCompetition(sessionTypeFor(settings, d, force && i === 0), competitionPhase(settings, d));
    days.push({ date: dateKey(d), day, bjj: settings.bjjDays.includes(day), type, comp: settings.compDate === dateKey(d), rest: isRestDay(settings, d) });
  }
  return days;
}

// Récup après le JJB : les étirements faisables, 45 s chacun (par côté si besoin).
function generateCooldown(settings, date) {
  const items = availableExercises(settings).filter((ex) => ex.stretch)
    .map((ex) => ({ ex, sets: 1, seconds: 45, rest: 0, perSide: !!ex.perSide }));
  const blocks = items.length ? [{ title: 'Étirements', items }] : [];
  return {
    date: dateKey(date),
    dayName: DAY_NAMES[date.getDay()],
    type: 'legere',
    label: 'Récup après le JJB',
    reason: 'Après le tatami : étirements doux, sans forcer, pour mieux récupérer.',
    blocks,
    minutes: estimateMinutes(blocks),
  };
}

// Échauffement court avant le JJB : mobilité, puis les mouvements de base du tatami.
const WARMUP_MOVES = ['shrimps', 'releve_technique', 'marche_ours', 'pont_rotation'];

function generateWarmup(settings, date) {
  const rand = seededRandom('echauffement#' + dateKey(date));
  const pool = availableExercises(settings).filter((ex) => !ex.stretch && !ex.catalog);
  const mob = pool.filter((ex) => ex.cat === 'mobilite');
  const first = mob.find((ex) => ex.id === 'rotations') || mob[0];
  const others = mob.filter((ex) => ex !== first);
  const mobility = [first, others.length ? others[Math.floor(rand() * others.length)] : null].filter(Boolean)
    .map((ex) => ({ ex, ...dosageFor(ex, 'mobilite', 'legere', settings.level) }));
  const moves = WARMUP_MOVES.map((id) => pool.find((ex) => ex.id === id)).filter(Boolean)
    .map((ex) => (ex.mode === 'time'
      ? { ex, sets: 1, seconds: 40, rest: 0, perSide: !!ex.perSide }
      : { ex, sets: 1, reps: ex.reps || 8, rest: 0, perSide: !!ex.perSide }));
  const blocks = [['Mobilité', mobility], ['Mouvements de JJB', moves]]
    .filter(([, items]) => items.length)
    .map(([title, items]) => ({ title, items }));
  return {
    date: dateKey(date),
    dayName: DAY_NAMES[date.getDay()],
    type: 'legere',
    label: 'Échauffement JJB',
    reason: 'Pour arriver chaud au cours : mobilité, puis les mouvements de base du tatami.',
    blocks,
    minutes: estimateMinutes(blocks),
  };
}

// Raccourcit une séance pour tenir dans `maxMinutes` : on retire d'abord le finisher, la puissance,
// le grip et le gainage, puis une partie de l'échauffement, puis des séries. La force reste.
const FIT_DROP_ORDER = ['cardio', 'puissance', 'grip', 'gainage'];

// « Changer » : remplace l'exercice d'origine origId par le step-ième autre exercice faisable
// de la même famille (absent de la séance), en boucle : step 0 ou un tour complet = l'original. L'original n'est pas modifié.
function swapItem(session, settings, origId, step) {
  const items = session.blocks.flatMap((b) => b.items);
  const cur = items.find((it) => (it.orig || it.ex.id) === origId);
  if (!cur || !step) return session;
  const inSession = new Set(items.map((it) => it.ex.id));
  inSession.add(origId);
  const others = suggestable(settings)
    .filter((ex) => ex.cat === cur.ex.cat && (!inSession.has(ex.id) || ex.id === cur.ex.id) && ex.id !== origId)
    .sort((a, b) => a.id.localeCompare(b.id));
  const k = step % (others.length + 1); // après le dernier, retour à l'original
  if (!k) return session;
  const ex = others[k - 1];
  const blocks = session.blocks.map((b) => ({
    ...b,
    items: b.items.map((it) => (it === cur ? { ex, ...dosageFor(ex, ex.cat, session.type, settings.level, settings.restPace), orig: origId } : it)),
  }));
  return { ...session, blocks, minutes: estimateMinutes(blocks) };
}

// Exercices ajoutés à la main : un bloc « Ajouts » à la fin (déjà présent ou non faisable : ignoré).
function addItems(session, settings, ids) {
  const inSession = new Set(session.blocks.flatMap((b) => b.items.map((it) => it.ex.id)));
  const pool = availableExercises(settings);
  const items = [];
  for (const id of ids) {
    const ex = pool.find((e) => e.id === id);
    if (!ex || inSession.has(id)) continue;
    inSession.add(id);
    items.push({ ex, ...dosageFor(ex, ex.cat, session.type, settings.level, settings.restPace), added: true });
  }
  if (!items.length) return session;
  const blocks = [...session.blocks, { title: 'Ajouts', items }];
  return { ...session, blocks, minutes: estimateMinutes(blocks) };
}

// Jour de fatigue : pas d'explosivité ni de cardio, une série de moins (la mobilité reste).
const EASE_DROP = ['puissance', 'cardio'];

function easeSession(session) {
  const blocks = session.blocks
    .map((b) => ({
      title: b.title,
      items: b.items.filter((it) => !EASE_DROP.includes(it.ex.cat))
        .map((it) => (it.ex.cat === 'mobilite' ? { ...it } : { ...it, sets: Math.max(1, it.sets - 1) })),
    }))
    .filter((b) => b.items.length);
  if (!blocks.length) return session;
  return { ...session, blocks, minutes: estimateMinutes(blocks) };
}

// Semaine légère (décharge) : mêmes exercices, une série de moins (jamais sous 2), la mobilité ne bouge pas.
function deloadSession(session) {
  const blocks = session.blocks.map((b) => ({
    ...b,
    items: b.items.map((it) => (it.ex.cat !== 'mobilite' && it.sets > 2 ? { ...it, sets: it.sets - 1 } : { ...it })),
  }));
  return { ...session, blocks, minutes: estimateMinutes(blocks) };
}

function fitSession(session, maxMinutes) {
  let blocks = session.blocks.map((b) => ({ title: b.title, items: b.items.map((it) => ({ ...it })) }));
  const est = () => estimateMinutes(blocks);
  const all = () => blocks.flatMap((b) => b.items);
  const removeLast = (pred) => {
    for (let i = blocks.length - 1; i >= 0; i--) {
      const j = blocks[i].items.map(pred).lastIndexOf(true);
      if (j >= 0) { blocks[i].items.splice(j, 1); return true; }
    }
    return false;
  };
  for (const cat of FIT_DROP_ORDER) {
    while (est() > maxMinutes && removeLast((it) => it.ex.cat === cat));
  }
  while (est() > maxMinutes && all().filter((it) => it.ex.cat === 'mobilite').length > 1 && removeLast((it) => it.ex.cat === 'mobilite'));
  while (est() > maxMinutes) {
    const big = all().filter((it) => it.ex.cat !== 'mobilite' && it.sets > 2).sort((a, b) => b.sets - a.sets)[0];
    if (!big) break;
    big.sets--;
  }
  blocks = blocks.filter((b) => b.items.length);
  return { ...session, blocks, minutes: estimateMinutes(blocks) };
}

// Séance construite à partir d'une liste { id, sets, target } (séance refaite, modèle perso).
// Les exercices inconnus sont sautés ; null s'il n'en reste aucun.
function customSession({ type, label, reason, title, exercises }, settings, date) {
  const items = (exercises || []).map((e) => {
    const ex = EXERCISES.find((x) => x.id === e.id);
    if (!ex) return null;
    const sets = Number.isInteger(e.sets) && e.sets > 0 ? e.sets : Math.max(1, (e.log || []).length);
    const base = dosageFor(ex, ex.cat, type, settings.level, settings.restPace);
    const amount = Number(e.target) > 0 ? Number(e.target) : (base.seconds || base.reps);
    const dose = ex.mode === 'time' ? { seconds: amount } : { reps: amount };
    return { ex, sets, ...dose, rest: sets > 1 ? base.rest : 0, perSide: !!ex.perSide };
  }).filter(Boolean);
  if (!items.length) return null;
  const blocks = [{ title, items }];
  return {
    date: dateKey(date),
    dayName: DAY_NAMES[date.getDay()],
    type,
    label,
    reason,
    blocks,
    minutes: estimateMinutes(blocks),
  };
}

// Refaire une séance de l'historique : mêmes exercices, mêmes séries et objectifs.
// Les charges sont proposées en séance à partir de la dernière fois, comme d'habitude.
function repeatSession(entry, settings, date) {
  const [y, m, d] = entry.date.split('-').map(Number);
  const when = new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return customSession({
    type: entry.type,
    label: entry.label,
    reason: `Même séance que le ${when} : bats ta perf de la dernière fois.`,
    title: 'Même séance',
    exercises: entry.exercises,
  }, settings, date);
}
