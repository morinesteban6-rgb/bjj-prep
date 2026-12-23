'use strict';

/* ---------- Onglet Ceinture : progression dans le temps ---------- */

// Défis réussis, semaine par semaine (leurs XP comptent à la fin de la semaine).
function challengeXpByWeek(history, mats, today) {
  const records = recordsIn(history);
  const limit = weekKey(today);
  const out = {};
  for (const wk of new Set([...history, ...mats].map((a) => weekKey(a.date)))) {
    if (wk > limit) continue;
    out[wk] = CHALLENGE_XP * challengeStatus(wk, history, mats, records).filter((c) => c.done).length;
  }
  return out;
}

// Activités datées avec leurs XP, dans l'ordre.
function datedXp(history, mats, todayKey) {
  return [
    ...history.map((h) => ({ date: h.date, xp: sessionXP(h) * activityMult(h) })),
    ...mats.map((m) => ({ date: m.date, xp: matXP(m) * activityMult(m) })),
  ].filter((a) => a.date <= todayKey).sort((a, b) => a.date.localeCompare(b.date));
}

// XP cumulée à la fin de chacune des n dernières semaines (la dernière = total actuel).
function xpCurve(history, mats, today = new Date(), n = 12) {
  const todayKey = dateKey(toLocalDate(today));
  const weeks = [weekKey(today)];
  while (weeks.length < n) weeks.unshift(previousWeek(weeks[0]));
  const acts = datedXp(history, mats, todayKey);
  const chal = challengeXpByWeek(history, mats, today);
  return weeks.map((week) => {
    const end = toLocalDate(week);
    end.setDate(end.getDate() + 6);
    const endKey = dateKey(end) < todayKey ? dateKey(end) : todayKey;
    let xp = 0;
    for (const a of acts) if (a.date <= endKey) xp += a.xp;
    for (const [wk, v] of Object.entries(chal)) if (wk <= week) xp += v;
    return { week, xp: Math.round(xp) };
  });
}

function stepLabel(step) {
  const b = beltFromXP(stepThreshold(step));
  if (!b.stripes) return `Ceinture ${b.beltLabel.toLowerCase()}`;
  return `${b.beltLabel} · ${b.stripes} barrette${b.stripes > 1 ? 's' : ''}`;
}

// Date où chaque palier a été atteint (le plus ancien d'abord).
function beltPromotions(history, mats, today = new Date()) {
  const todayKey = dateKey(toLocalDate(today));
  const acts = datedXp(history, mats, todayKey);
  const chal = challengeXpByWeek(history, mats, today);
  // les XP d'un défi arrivent avec la dernière activité de sa semaine
  const lastOfWeek = {};
  for (const a of acts) lastOfWeek[weekKey(a.date)] = a;
  for (const [wk, v] of Object.entries(chal)) if (lastOfWeek[wk]) lastOfWeek[wk].bonus = v;
  const out = [];
  let xp = 0;
  let step = 0;
  for (const a of acts) {
    xp += a.xp + (a.bonus || 0);
    const now = beltFromXP(xp).step;
    while (step < now) { step++; out.push({ step, date: a.date, label: stepLabel(step) }); }
  }
  return out;
}

// Semaines estimées avant le prochain palier, au rythme des 4 dernières semaines.
function nextStepEta(belt, lastWeeksXp) {
  if (belt.xpToNext == null) return null;
  const avg = lastWeeksXp.reduce((n, x) => n + x, 0) / lastWeeksXp.length;
  if (avg <= 0) return null;
  return Math.ceil(belt.xpToNext / avg);
}

/* ---------- Affichage ---------- */

let beltRange = 12;
const BELT_RANGES = [[12, '3 mois'], [26, '6 mois'], [52, '1 an']];
const BELT_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const dayMonth = (key) => { const d = toLocalDate(key); return `${d.getDate()} ${BELT_MONTHS[d.getMonth()]}`; };

// Une vraie ceinture vue de face : la couleur, puis le bout noir (rouge pour la noire) et ses barrettes.
function beltBarSvg(b) {
  const color = BELT_COLORS[b.belt] || BELT_COLORS.blanche;
  const tip = b.belt === 'noire' ? '#c8102e' : '#0b0b14';
  const stripes = Array.from({ length: 4 }, (_, i) => `<rect class="bb-stripe${i < b.stripes ? ' on' : ''}" x="${238 + i * 15}" y="6" width="7" height="32" rx="1"/>`).join('');
  return `<svg class="belt-bar" viewBox="0 0 320 44" role="img" aria-label="Ceinture ${b.beltLabel.toLowerCase()}, ${b.stripes} barrette${b.stripes > 1 ? 's' : ''}">`
    + `<rect x="1" y="1" width="318" height="42" rx="8" fill="${color}" stroke="rgba(255,255,255,.25)" stroke-width="2"/>`
    + `<rect x="226" y="1" width="74" height="42" fill="${tip}"/>${stripes}</svg>`;
}

function beltHeroCard(state, history, mats, now) {
  const b = state.belt;
  const card = el('div', 'card belt-hero');
  card.id = 'beltHero';
  card.style.setProperty('--belt-color', BELT_COLORS[b.belt] || BELT_COLORS.blanche);
  card.insertAdjacentHTML('beforeend', beltBarSvg(b));
  card.append(el('h2', 'belt-hero-name', stepLabel(b.step)));
  const bar = el('div', 'home-bar belt-hero-bar');
  const fill = el('span', 'home-fill');
  fill.style.width = `${Math.round(b.progress * 100)}%`;
  bar.append(fill);
  card.append(bar);
  const next = b.stripes === 4 ? 'la prochaine ceinture' : 'la prochaine barrette';
  card.append(el('p', 'belt-hero-xp', b.xpToNext == null
    ? `${fmtInt(Math.round(state.xp))} XP · tout en haut, respect.`
    : `${fmtInt(Math.round(state.xp))} XP · encore ${fmtInt(Math.round(b.xpToNext))} avant ${next}`));
  const eta = nextStepEta(b, xpByWeek(history, mats, now, 4).map((w) => w.xp));
  if (eta) card.append(el('p', 'muted small', eta <= 1 ? 'À ton rythme, c\'est pour cette semaine.' : `À ton rythme : dans environ ${eta} semaines.`));
  else if (b.xpToNext != null) card.append(el('p', 'muted small', 'Une séance ou un entraînement et la barre repart.'));
  return card;
}

// Courbe de l'XP cumulée, avec les paliers en pointillé.
function beltChartSvg(curve) {
  const W = 340, H = 200, L = 6, R = 6, T = 16, B = 24;
  const first = beltFromXP(curve[0].xp).step;
  const last = beltFromXP(curve[curve.length - 1].xp).step;
  const yMin = stepThreshold(first);
  const yMax = Math.max(stepThreshold(Math.min(MAX_STEP, last + 1)), curve[curve.length - 1].xp, yMin + 95);
  const x = (i) => L + (i / Math.max(1, curve.length - 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - yMin) / (yMax - yMin)) * (H - T - B);
  let grid = '';
  let lastLabelY = -Infinity;
  for (let s = last + 1; s >= first; s--) {
    if (s > MAX_STEP) continue;
    const yy = y(stepThreshold(s));
    if (yy < T - 1 || yy > H - B + 1) continue;
    const isBelt = s % STRIPES_PER_BELT === 0;
    grid += `<line class="belt-grid${isBelt ? ' is-belt' : ''}" x1="${L}" x2="${W - R}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}"/>`;
    if (yy - lastLabelY >= 13) {
      grid += `<text class="belt-grid-label" x="${L + 2}" y="${(yy - 4).toFixed(1)}">${s === last + 1 ? 'Prochain : ' : ''}${stepLabel(s)}</text>`;
      lastLabelY = yy;
    }
  }
  let months = '';
  let lastX = -99;
  curve.forEach((p, i) => {
    const d = toLocalDate(p.week);
    const prev = i ? toLocalDate(curve[i - 1].week) : null;
    if (prev && prev.getMonth() === d.getMonth()) return;
    if (x(i) - lastX < 34 || x(i) > W - 20) return;
    months += `<text class="belt-month" x="${x(i).toFixed(1)}" y="${H - 6}">${BELT_MONTHS[d.getMonth()]}</text>`;
    lastX = x(i);
  });
  const pts = curve.map((p, i) => `${x(i).toFixed(1)},${y(p.xp).toFixed(1)}`);
  const line = `M${pts.join(' L')}`;
  const area = `${line} L${x(curve.length - 1).toFixed(1)},${H - B} L${x(0).toFixed(1)},${H - B} Z`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="XP cumulée sur ${curve.length} semaines : de ${fmtInt(curve[0].xp)} à ${fmtInt(curve[curve.length - 1].xp)} XP">`
    + `<defs><linearGradient id="beltArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1efe8" stop-opacity=".35"/><stop offset="1" stop-color="#f1efe8" stop-opacity="0"/></linearGradient></defs>`
    + grid + `<path class="belt-area" d="${area}" fill="url(#beltArea)"/><path class="belt-line" d="${line}"/>`
    + `<circle class="belt-now" cx="${x(curve.length - 1).toFixed(1)}" cy="${y(curve[curve.length - 1].xp).toFixed(1)}" r="5"/>`
    + `<line class="belt-guide" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/><circle class="belt-dot" r="5" visibility="hidden"/>`
    + months + `<rect class="belt-hit" x="0" y="0" width="${W}" height="${H}" fill="transparent"/></svg>`;
}

function beltChartCard(history, mats, now) {
  const card = el('div', 'card belt-chart-card');
  card.append(el('h2', null, 'Ma progression'));
  const chips = el('div', 'chips belt-ranges');
  for (const [n, label] of BELT_RANGES) {
    const c = el('button', 'chip', label);
    c.type = 'button';
    c.dataset.range = String(n);
    c.setAttribute('aria-pressed', String(beltRange === n));
    chips.append(c);
  }
  const curve = xpCurve(history, mats, now, beltRange);
  const box = el('div', 'belt-chart');
  box.id = 'beltChart';
  box.innerHTML = beltChartSvg(curve);
  box.dataset.curve = JSON.stringify(curve);
  const tip = el('p', 'xp-tip');
  tip.id = 'beltTip';
  tip.hidden = true;
  box.append(tip);
  const gained = curve[curve.length - 1].xp - curve[0].xp;
  card.append(chips, box, el('p', 'muted small', gained > 0 ? `+${fmtInt(gained)} XP sur la période` : 'Rien sur cette période. Fais une séance et la courbe démarre.'));
  return card;
}

function beltPromosCard(history, mats, now) {
  const card = el('div', 'card belt-promos-card');
  card.append(el('h2', null, 'Mes passages'));
  const promos = beltPromotions(history, mats, now).reverse();
  if (!promos.length) {
    card.append(el('p', 'muted', `Ta première barrette arrive à ${stepThreshold(1)} XP : une heure de tatami et demie suffit.`));
    return card;
  }
  const list = el('ol', 'belt-promos');
  list.id = 'beltPromos';
  for (const p of promos) {
    const li = el('li', p.step % STRIPES_PER_BELT === 0 ? 'is-belt' : null);
    const dot = el('span', 'belt-dot-ico');
    dot.style.background = BELT_COLORS[beltFromXP(stepThreshold(p.step)).belt];
    li.append(dot, el('span', 'belt-promo-name', p.label), el('span', 'muted small', dayMonth(p.date)));
    list.append(li);
  }
  card.append(list);
  return card;
}

function renderBeltTab() {
  const now = new Date();
  const history = loadHistory();
  const mats = loadMats();
  const state = gameState(settings, history, mats, now, loadWeights());
  document.getElementById('beltTab').replaceChildren(beltHeroCard(state, history, mats, now), beltChartCard(history, mats, now), beltPromosCard(history, mats, now));
}

// Toucher la courbe : la semaine et son XP.
function beltPoint(e) {
  const box = e.target.closest('#beltChart');
  if (!box) return;
  const svg = box.querySelector('svg');
  const curve = JSON.parse(box.dataset.curve);
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const px = ((e.clientX - r.left) / r.width) * vb.width;
  const i = Math.max(0, Math.min(curve.length - 1, Math.round(((px - 6) / (vb.width - 12)) * (curve.length - 1))));
  const pts = svg.querySelector('.belt-line').getAttribute('d').slice(1).split(' L').map((s) => s.split(',').map(Number));
  const [cx, cy] = pts[i];
  const guide = svg.querySelector('.belt-guide');
  guide.setAttribute('x1', cx);
  guide.setAttribute('x2', cx);
  guide.setAttribute('visibility', 'visible');
  const dot = svg.querySelector('.belt-dot');
  dot.setAttribute('cx', cx);
  dot.setAttribute('cy', cy);
  dot.setAttribute('visibility', 'visible');
  const tip = document.getElementById('beltTip');
  tip.textContent = `Semaine du ${dayMonth(curve[i].week)} · ${fmtInt(curve[i].xp)} XP`;
  tip.hidden = false;
  const left = (cx / vb.width) * r.width;
  tip.style.left = `${Math.max(70, Math.min(r.width - 70, left))}px`;
}

const beltTabEl = typeof document !== 'undefined' ? document.getElementById('beltTab') : null;
if (beltTabEl) {
  beltTabEl.addEventListener('pointerdown', beltPoint);
  beltTabEl.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') beltPoint(e); });
  beltTabEl.addEventListener('click', (e) => {
    const c = e.target.closest('[data-range]');
    if (!c) return;
    beltRange = Number(c.dataset.range);
    renderBeltTab();
  });
}
