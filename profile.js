'use strict';

/*
  Onglet Profil (ceinture, série, niveaux de force, défis, médailles)
  et animations quand on progresse.
*/

/* ---------- Profil ---------- */

function beltVisual(belt) {
  const wrap = el('div', 'belt belt-' + belt.belt);
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', `Ceinture ${belt.beltLabel.toLowerCase()}, ${belt.stripes} barrette${belt.stripes > 1 ? 's' : ''}`);
  const tip = el('div', 'belt-tip');
  for (let i = 0; i < 4; i++) tip.append(el('span', 'belt-stripe' + (i < belt.stripes ? ' on' : '')));
  wrap.append(tip);
  return wrap;
}

function meter(level) {
  const m = el('div', 'meter');
  m.setAttribute('aria-hidden', 'true');
  for (let i = 1; i <= 10; i++) m.append(el('span', i === level ? 'on tip' : i < level ? 'on' : ''));
  return m;
}

function challengeAmount(c, value) {
  return c.unit === 'min' ? fmtMinutes(value) : String(value);
}

function renderProfile() {
  const state = gameState(settings, loadHistory(), loadMats(), new Date());
  const nodes = [];

  // Ceinture
  const b = state.belt;
  const beltCard = el('div', 'card');
  beltCard.append(el('p', 'muted small', 'Ta ceinture BJJ Prep'));
  beltCard.append(el('p', 'belt-name', `${b.beltLabel}${b.stripes ? ` · ${b.stripes} barrette${b.stripes > 1 ? 's' : ''}` : ''}`));
  beltCard.append(beltVisual(b));
  const bar = el('div', 'progress');
  const fill = el('div', 'progress-bar');
  fill.style.width = Math.round(b.progress * 100) + '%';
  bar.append(fill);
  beltCard.append(bar);
  const next = b.stripes === 4 ? 'la prochaine ceinture' : 'la prochaine barrette';
  beltCard.append(el('p', 'muted small', b.xpToNext == null
    ? `${state.xp} points · palier maximum atteint`
    : `${state.xp} points · encore ${b.xpToNext} avant ${next}`));
  nodes.push(beltCard);

  // Série
  const s = state.streak;
  const goal = settings.weeklyGoal || 2;
  const streakCard = el('div', 'card');
  streakCard.append(iconEl('p', 'big streak-line', 'flamme', `${s.current} semaine${s.current > 1 ? 's' : ''} d'affilée`));
  streakCard.append(el('p', 'muted small', `Record : ${s.best} · Cette semaine : ${Math.min(s.thisWeek, goal)} / ${goal} activité${goal > 1 ? 's' : ''}`));
  nodes.push(streakCard);

  // Carnet de JJB
  const t = state.tatami;
  if (t.count) {
    const tatamiCard = el('div', 'card');
    tatamiCard.append(el('h2', null, 'Tatami'));
    const figures = el('div', 'tatami-figures');
    for (const [value, label] of [
      [fmtMinutes(t.minutes), 'sur le tatami'],
      [String(t.rounds), t.rounds > 1 ? 'rounds' : 'round'],
      [`${t.subsFor} / ${t.subsAgainst}`, 'soumissions placées / subies'],
    ]) {
      const f = el('div', 'tatami-figure');
      f.append(el('span', 'tatami-value', value), el('span', 'tatami-label', label));
      figures.append(f);
    }
    tatamiCard.append(figures);
    if (t.techniques.length) {
      tatamiCard.append(el('p', 'muted small tatami-tech-title', 'Les plus travaillées'));
      const ol = el('ol', 'tatami-tech');
      for (const tech of t.techniques.slice(0, 3)) {
        const li = el('li');
        li.append(el('span', null, tech.name), el('span', 'muted', `${tech.count} fois`));
        ol.append(li);
      }
      tatamiCard.append(ol);
      const all = el('button', 'btn btn-small', `Toutes mes techniques (${t.techniques.length})`);
      all.id = 'gotoTechniques';
      all.dataset.goto = 'techniques';
      tatamiCard.append(all);
    } else {
      tatamiCard.append(el('p', 'muted small', 'Note ce que tu travailles dans les détails d\'un entraînement pour voir tes techniques ici.'));
    }
    nodes.push(tatamiCard);
  }

  // Force
  const forceCard = el('div', 'card');
  forceCard.append(el('h2', null, 'Niveaux de force'));
  for (const [q, label] of QUALITIES) {
    const l = state.levels[q];
    const row = el('div', 'level-row');
    const head = el('div', 'level-head');
    head.append(el('span', 'level-name', label), el('span', 'level-value', l.level ? `${l.level} / 10` : '—'));
    row.append(head, meter(l.level));
    const ex = l.exId && EXERCISES.find((e) => e.id === l.exId);
    row.append(el('span', 'muted small', ex ? 'Grâce à : ' + ex.name : 'Pas encore évalué'));
    forceCard.append(row);
  }
  if (settings.bodyweight == null) {
    forceCard.append(el('p', 'hint', 'Ajoute ton poids de corps dans Réglages pour compter les exercices avec charge.'));
  }
  forceCard.append(el('p', 'muted small', 'Barèmes approximatifs, faits maison : un repère pour progresser, pas une mesure officielle.'));
  nodes.push(forceCard);

  // Défis
  const chCard = el('div', 'card');
  chCard.append(el('h2', null, 'Défis de la semaine'));
  chCard.append(el('p', 'muted small', `+${CHALLENGE_XP} points par défi réussi. Nouveaux défis chaque lundi.`));
  for (const c of state.challenges) {
    const row = el('div', 'challenge' + (c.done ? ' done' : ''));
    const chk = el('span', 'challenge-check');
    if (c.done) chk.append(icon('check'));
    row.append(chk);
    row.append(el('span', 'challenge-text', c.text));
    row.append(el('span', 'challenge-count', `${challengeAmount(c, c.count)} / ${challengeAmount(c, c.target)}`));
    chCard.append(row);
  }
  nodes.push(chCard);

  // Médailles
  const medCard = el('div', 'card');
  const earned = state.medals.filter((m) => m.earned).length;
  medCard.append(el('h2', null, `Médailles · ${earned} / ${state.medals.length}`));
  const grid = el('div', 'medals');
  for (const m of state.medals) {
    const md = el('div', 'medal' + (m.earned ? ' earned' : ''));
    md.append(iconEl('span', 'medal-ico', m.earned ? 'medaille' : 'cadenas', ''), el('span', 'medal-name', m.name), el('span', 'medal-desc', m.desc));
    grid.append(md);
  }
  medCard.append(grid);
  nodes.push(medCard);

  document.getElementById('profile').replaceChildren(...nodes);
}

/* ---------- Animations ---------- */

let celebrateQueue = [];
const CELEBRATE_ICONS = { belt: 'profil', level: 'force', medal: 'medaille' };

function loadSeen() {
  try {
    const s = JSON.parse(localStorage.getItem(SEEN_KEY));
    if (s && typeof s.step === 'number' && s.levels && Array.isArray(s.medals)) return s;
  } catch { /* abîmé : on repart de zéro, sans animation */ }
  return null;
}

// Compare l'état du jeu à ce qui a déjà été fêté, et fête ce qui est nouveau.
// silent : enregistre ce qui est gagné sans le fêter (après un import, pas d'avalanche).
function checkAchievements({ silent = false } = {}) {
  const state = gameState(settings, loadHistory(), loadMats(), new Date());
  const { items, seen } = silent
    ? { items: [], seen: seenFrom(state, loadSeen()) }
    : diffAchievements(loadSeen(), state);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* pas grave */ }
  if (items.length) {
    celebrateQueue.push(...items);
    showNextCelebration();
  }
}

function showNextCelebration() {
  const box = document.getElementById('celebrate');
  const item = celebrateQueue.shift();
  if (!item) {
    box.hidden = true;
    return;
  }
  setIconText(document.getElementById('celebrateIco'), CELEBRATE_ICONS[item.kind] || 'fete', '');
  document.getElementById('celebrateTitle').textContent = item.title;
  document.getElementById('celebrateText').textContent = item.text;
  box.hidden = false;
  box.classList.remove('pop');
  void box.offsetWidth; // relance l'animation
  box.classList.add('pop');
  if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
  document.getElementById('celebrateNext').focus();
}

/* ---------- Mes techniques ---------- */

const openTechniques = new Set(); // techniques dépliées, gardées d'un affichage à l'autre

function renderTechniques() {
  const mats = loadMats();
  const review = new Set(settings.toReview);
  // À revoir d'abord, puis le classement habituel (le tri est stable).
  const techs = matStats(mats).techniques.sort((a, b) => review.has(b.key) - review.has(a.key));
  document.getElementById('techEmpty').hidden = techs.length > 0;
  document.getElementById('techList').replaceChildren(...techs.map((t) => {
    const d = el('details', 'ex hist tech-item');
    d.dataset.key = t.key;
    d.open = openTechniques.has(t.key);
    d.addEventListener('toggle', () => (d.open ? openTechniques.add(t.key) : openTechniques.delete(t.key)));
    const sum = el('summary');
    sum.append(el('span', 'ex-name', t.name));
    const meta = el('span', 'ex-meta', `${t.count} fois · dernière fois le ${shortDate(t.last)}`);
    sum.append(meta);
    if (review.has(t.key)) sum.append(el('span', 'pill tech-pill', 'À revoir'));
    d.append(sum);
    const body = el('div', 'ex-body');
    const toggle = el('button', 'chip chip-toggle', 'À revoir');
    toggle.type = 'button';
    toggle.dataset.review = t.key;
    toggle.setAttribute('aria-pressed', review.has(t.key));
    const ul = el('ul', 'tech-log');
    for (const m of techniqueLog(mats, t.key)) {
      const li = el('li');
      li.append(el('span', 'tech-log-date', longDate(m.date)), el('span', 'mat-notes-text', m.notes));
      ul.append(li);
    }
    body.append(toggle, ul);
    d.append(body);
    return d;
  }));
}

function toggleReview(key) {
  const list = settings.toReview;
  settings.toReview = list.includes(key) ? list.filter((k) => k !== key) : [...list, key].slice(-TO_REVIEW_MAX);
  saveSettings();
}

function initProfileUI() {
  document.getElementById('techList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-review]');
    if (!btn) return;
    toggleReview(btn.dataset.review);
    renderTechniques();
  });
  document.getElementById('celebrateNext').addEventListener('click', () => {
    showNextCelebration();
    if (!document.getElementById('view-profil').hidden) renderProfile();
  });
}
