/* Flamme : jours d'affilée sans décrocher. Un jour compte s'il y a une activité (prépa ou JJB)
   ou si c'est un jour de repos prévu. Un jour raté prend un gel s'il en reste ; 3 jours actifs
   rapportent un gel (2 en réserve au plus, 1 au départ). Aujourd'hui ne casse jamais la flamme :
   la journée n'est pas finie. */

const STREAK_FREEZE_START = 1;
const STREAK_FREEZE_MAX = 2;
const STREAK_FREEZE_EVERY = 3;

function dayStreak(history, mats, settings, today = new Date()) {
  const active = new Set([...history, ...mats].map((a) => a.date));
  const repaired = new Set(settings.flameRepairs || []);
  const todayKey = dateKey(toLocalDate(today));
  const empty = { current: 0, best: 0, freezes: STREAK_FREEZE_START, frozen: [], todayDone: active.has(todayKey) };
  const past = [...active].filter((d) => d <= todayKey).sort();
  if (!past.length) return empty;
  let run = 0;
  let best = 0;
  let freezes = STREAK_FREEZE_START;
  let earned = 0;
  let frozen = [];
  const d = toLocalDate(past[0]);
  for (let n = 0; n < 20000; n++, d.setDate(d.getDate() + 1)) {
    const key = dateKey(d);
    if (key > todayKey) break;
    if (active.has(key)) {
      run++;
      earned++;
      if (earned % STREAK_FREEZE_EVERY === 0) freezes = Math.min(STREAK_FREEZE_MAX, freezes + 1);
    } else if (key === todayKey) {
      // la journée n'est pas finie
    } else if (run > 0 && (isRestDay(settings, d) || repaired.has(key))) {
      run++;
    } else if (run > 0 && freezes > 0) {
      freezes--;
      run++;
      frozen.push(key);
    } else {
      run = 0;
      earned = 0;
      frozen = [];
    }
    best = Math.max(best, run);
  }
  return { current: run, best, freezes, frozen, todayDone: active.has(todayKey) };
}

// Taille de la flamme : 0 éteinte, 1 étincelle, 2 (3 j), 3 (7 j), 4 (30 j).
function flameTier(n) {
  if (n >= 30) return 4;
  if (n >= 7) return 3;
  if (n >= 3) return 2;
  return n > 0 ? 1 : 0;
}

/* ---------- Rallumer la flamme ---------- */

// Une flamme d'au moins 3 jours vient de s'éteindre : rattraper les jours ratés (3 au plus, dans la semaine)
// contre des pièces. Renvoie { days, streak, price } (le moins de jours possible) ou null.
const RESTORE_MAX_DAYS = 3;
function restoreOffer(history, mats, settings, today = new Date()) {
  const active = new Set([...history, ...mats].map((a) => a.date));
  const repaired = new Set(settings.flameRepairs || []);
  const cur = dayStreak(history, mats, settings, today).current;
  const missed = [];
  const d = toLocalDate(today);
  for (let k = 1; k <= 7 && missed.length < RESTORE_MAX_DAYS; k++) {
    d.setDate(d.getDate() - 1);
    const key = dateKey(d);
    if (!active.has(key) && !repaired.has(key) && !isRestDay(settings, d)) missed.push(key);
  }
  for (let k = 1; k <= missed.length; k++) {
    const days = missed.slice(0, k);
    const streak = dayStreak(history, mats, { ...settings, flameRepairs: [...repaired, ...days] }, today).current;
    if (streak - cur - k >= 3) return { days, streak, price: Math.min(2000, Math.max(200, Math.round((streak - cur) * 2) * 10)) };
  }
  return null;
}
