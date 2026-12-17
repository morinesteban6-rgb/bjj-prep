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
  const state = gameState(settings, loadHistory(), loadMats(), new Date(), loadWeights());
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
  const share = iconEl('button', 'btn btn-small share-btn', 'export', 'Partager ma semaine');
  share.id = 'shareWeekBtn';
  share.type = 'button';
  streakCard.append(share);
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
    const pal = palmares(loadMats());
    if (pal.comps) {
      const parts = [plural(pal.comps, 'compétition', 'compétitions')];
      if (pal.wins || pal.losses) parts.push(`${plural(pal.wins, 'victoire', 'victoires')}, ${plural(pal.losses, 'défaite', 'défaites')}`);
      const medals = MEDALS_COMP.filter(([k]) => pal[k]).map(([k, label]) => `${pal[k]} ${label.toLowerCase()}`);
      if (medals.length) parts.push(medals.join(', '));
      const line = iconEl('p', 'palmares', 'medaille', 'Palmarès : ' + parts.join(' · '));
      line.id = 'palmares';
      tatamiCard.append(line);
    }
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

  // Poids
  const weightCard = renderWeightCard(new Date());
  if (weightCard) nodes.push(weightCard);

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
  const nRecords = personalRecords(loadHistory()).length;
  if (nRecords) {
    const rec = iconEl('button', 'btn btn-small', 'record', `Mes records (${nRecords})`);
    rec.id = 'gotoRecords';
    rec.dataset.goto = 'records';
    forceCard.append(rec);
  }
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
  const state = gameState(settings, loadHistory(), loadMats(), new Date(), loadWeights());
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
  const xpBox = document.getElementById('celebrateXp');
  xpBox.hidden = item.kind !== 'xp';
  if (item.kind === 'xp') animateXp(item.reward);
  box.hidden = false;
  box.classList.remove('pop');
  void box.offsetWidth; // relance l'animation
  box.classList.add('pop');
  if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
  document.getElementById('celebrateNext').focus();
}

const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

// Compteur d'XP qui monte, barre de ceinture qui se remplit, confettis.
function animateXp(r) {
  const gain = document.getElementById('xpGain');
  const bar = document.getElementById('xpBar');
  const belt = r.to.beltLabel + (r.to.stripes ? ` · ${r.to.stripes} barrette${r.to.stripes > 1 ? 's' : ''}` : '');
  document.getElementById('xpBelt').textContent = r.levelUp ? `Nouvelle barrette ! ${belt}` : `${belt} · encore ${r.to.xpToNext} points`;
  if (reducedMotion()) {
    gain.textContent = '+' + r.gained;
    bar.style.width = (r.barTo * 100).toFixed(1) + '%';
    return;
  }
  const start = performance.now();
  const dur = 900;
  const step = (now) => {
    const e = Math.min(1, (now - start) / dur);
    const k = 1 - (1 - e) ** 3;
    gain.textContent = '+' + Math.round(r.gained * k);
    bar.style.width = ((r.barFrom + (r.barTo - r.barFrom) * k) * 100).toFixed(1) + '%';
    if (e < 1) requestAnimationFrame(step);
  };
  bar.style.width = (r.barFrom * 100).toFixed(1) + '%';
  requestAnimationFrame(step);
  confetti();
}

// Confettis aux couleurs de la BD (rouge, jaune, bleu, encre), 1,4 s.
function confetti() {
  if (reducedMotion()) return;
  const cv = document.getElementById('confetti');
  const ctx = cv.getContext && cv.getContext('2d');
  if (!ctx) return;
  const W = (cv.width = innerWidth);
  const H = (cv.height = innerHeight);
  const colors = ['#e4002b', '#ffe14d', '#1d3bff', '#000000'];
  const bits = Array.from({ length: 90 }, (_, i) => ({
    x: W / 2, y: H * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
    s: 6 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: colors[i % colors.length],
  }));
  cv.hidden = false;
  const start = performance.now();
  const frame = (now) => {
    ctx.clearRect(0, 0, W, H);
    for (const b of bits) {
      b.vy += 0.45; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r);
      ctx.fillStyle = b.c; ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
      ctx.restore();
    }
    if (now - start < 1400) requestAnimationFrame(frame);
    else { ctx.clearRect(0, 0, W, H); cv.hidden = true; }
  };
  requestAnimationFrame(frame);
}

/* ---------- Poids ---------- */

// Petite courbe des pesées des 90 derniers jours.
function weightSparkline(list, today) {
  const from = new Date(today); from.setDate(from.getDate() - 90);
  const pts = list.filter((w) => w.date >= dateKey(from));
  if (pts.length < 2) return null;
  const W = 300, H = 60, pad = 4;
  const t0 = parseDay(pts[0].date).getTime(), t1 = parseDay(pts[pts.length - 1].date).getTime();
  const lo = Math.min(...pts.map((w) => w.kg)), hi = Math.max(...pts.map((w) => w.kg));
  const x = (w) => pad + ((parseDay(w.date).getTime() - t0) / (t1 - t0 || 1)) * (W - 2 * pad);
  const y = (w) => pad + (hi === lo ? 0.5 : (hi - w.kg) / (hi - lo)) * (H - 2 * pad);
  const box = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'weight-spark', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
  box.append(svg('polyline', { points: pts.map((w) => `${x(w).toFixed(1)},${y(w).toFixed(1)}`).join(' ') }));
  return box;
}

function renderWeightCard(today) {
  const list = loadWeights();
  const t = weightTrend(list, today);
  if (!t) return null;
  const unit = settings.unit;
  const card = el('div', 'card weight-card');
  card.append(el('h2', null, 'Poids'));
  const fig = el('div', 'tatami-figure');
  fig.append(el('span', 'tatami-value', fmtWeight(t.kg, unit)), el('span', 'tatami-label', `le ${shortDate(t.date)}`));
  card.append(fig);
  if (t.delta != null) {
    const d = fromKg(Math.abs(t.delta), unit);
    const sign = t.delta > 0 ? '+' : t.delta < 0 ? '−' : '±';
    card.append(el('p', 'muted', `${sign}${String(d).replace('.', ',')} ${unit} depuis le ${shortDate(t.since)}`));
  }
  const spark = weightSparkline(list, today);
  if (spark) card.append(spark);
  if (settings.targetWeight != null) {
    const target = toKg(settings.targetWeight, unit);
    const diff = Math.round((t.kg - target) * 10) / 10;
    const goal = fmtWeight(target, unit);
    let text;
    if (Math.abs(diff) < 0.1) text = `Objectif atteint : ${goal}.`;
    else if (diff > 0) text = `Encore ${fmtWeight(diff, unit)} à perdre pour atteindre ${goal}.`;
    else text = `${fmtWeight(-diff, unit)} sous ton objectif de ${goal}.`;
    const days = settings.compDate ? daysUntil(settings.compDate, today) : -1;
    if (days >= 0 && days <= 365) text += ` Compétition ${countdownText(days)}.`;
    card.append(el('p', 'hint', text));
  }
  return card;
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

function renderRecords() {
  const recs = personalRecords(loadHistory());
  document.getElementById('recordsEmpty').hidden = recs.length > 0;
  document.getElementById('recordsList').replaceChildren(...recs.map((r) => {
    const li = el('li', 'record-item');
    const left = el('div');
    left.append(el('span', 'record-name', r.name), el('span', 'muted small', `le ${shortDate(r.date)} · ${r.sessions} séance${r.sessions > 1 ? 's' : ''}`));
    li.append(left, el('span', 'record-value', r.text));
    return li;
  }));
}

function toggleReview(key) {
  const list = settings.toReview;
  settings.toReview = list.includes(key) ? list.filter((k) => k !== key) : [...list, key].slice(-TO_REVIEW_MAX);
  saveSettings();
}

function initProfileUI() {
  document.getElementById('profile').addEventListener('click', (e) => {
    if (e.target.closest('#shareWeekBtn')) shareWeek();
  });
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
