'use strict';

/*
  Historique et progression : chiffres clés, séances par semaine,
  courbe de progression par exercice, liste des séances passées.
*/

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const SVG_NS = 'http://www.w3.org/2000/svg';

function parseDay(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function shortDate(str) {
  const d = parseDay(str);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
function longDate(str) {
  const d = parseDay(str);
  const day = DAY_NAMES[d.getDay()];
  return `${day[0].toUpperCase() + day.slice(1)} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
// Lundi de la semaine d'une date.
function mondayOf(d) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}

function svg(tag, attrs = {}) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

/* ---------- Meilleure performance d'une séance pour un exercice ---------- */

// Ce qu'on suit : la charge (exos chargés), sinon les répétitions, sinon la durée.
function metricOf(ex) {
  if (ex.mode === 'time') return { key: 'seconds', unit: 's', label: 'Durée tenue' };
  if (ex.loaded && ex.log.some((l) => l.weight > 0)) return { key: 'weight', unit: null, label: 'Charge max' };
  return { key: 'reps', unit: 'reps', label: 'Répétitions max' };
}

function bestOf(ex) {
  const m = metricOf(ex);
  let best = null;
  for (const l of ex.log) {
    const v = l[m.key] || 0;
    // À charge égale, on garde la série avec le plus de répétitions.
    if (!best || v > best.value || (m.key === 'weight' && v === best.value && (l.reps || 0) > (best.reps || 0))) {
      best = { value: v, reps: l.reps, weight: l.weight, seconds: l.seconds };
    }
  }
  return best && best.value > 0 ? { ...best, metric: m } : null;
}

function bestText(b, unit) {
  if (b.metric.key === 'weight') return `${String(b.weight).replace('.', ',')} ${unit} × ${b.reps}`;
  if (b.metric.key === 'seconds') return `${b.seconds} s`;
  return `${b.reps} reps`;
}

// Points de la courbe d'un exercice : une valeur par séance.
function seriesFor(exId, history) {
  const pts = [];
  for (const h of history) {
    const ex = (h.exercises || []).find((e) => e.id === exId);
    if (!ex || !ex.log || !ex.log.length) continue;
    const b = bestOf(ex);
    if (b) pts.push({ date: h.date, unit: h.unit, best: b });
  }
  // Ne mélange pas les unités : on garde celle de la séance la plus récente.
  if (pts.length && pts[pts.length - 1].best.metric.key === 'weight') {
    const unit = pts[pts.length - 1].unit;
    return pts.filter((p) => p.unit === unit && p.best.metric.key === 'weight');
  }
  return pts.filter((p) => p.best.metric.key !== 'weight');
}

// Records battus pendant une séance (pour le récapitulatif de fin).
function newRecords(items, unit) {
  const history = loadHistory();
  const recs = [];
  for (const it of items) {
    if (!it.log.length) continue;
    const now = bestOf({ mode: it.mode, loaded: it.loaded, log: it.log });
    if (!now) continue;
    const prev = seriesFor(it.id, history).filter((p) => p.best.metric.key === now.metric.key);
    if (!prev.length) continue; // première fois : pas un record, juste une référence
    const before = Math.max(...prev.map((p) => p.best.value));
    if (now.value > before) recs.push(`${it.name} : ${bestText(now, unit)}`);
  }
  return recs;
}

// Mes records : meilleure performance de chaque exercice (même unité que la dernière fois), triés par nom.
// Texte des séries d'un exercice : « 4 × 8 à 20 kg » si toutes pareilles, sinon « 5×82,5 · 4×82,5 kg », « 6 · 6 · 5 » ou « 45 s ».
function setsText(log, unit) {
  const n = (v) => String(v).replace('.', ',');
  const a = log[0];
  if (log.length > 1 && log.every((l) => l.reps === a.reps && l.seconds === a.seconds && l.weight === a.weight)) {
    return `${log.length} × ${a.seconds ? `${a.seconds} s` : a.reps}${a.weight ? ` à ${n(a.weight)} ${unit}` : ''}`;
  }
  const txt = log.map((l) => (l.seconds ? `${l.seconds} s` : (l.weight ? `${l.reps}×${n(l.weight)}` : `${l.reps}`))).join(' · ');
  return txt + (log.some((l) => l.weight) ? ' ' + unit : '');
}

// Max estimé (1RM, Epley) d'un exercice chargé, dans l'unité de la dernière séance, et les charges
// à 90, 80 et 70 % arrondies au palier de disques (2,5 kg ou 5 lb). Séries de 10 reps max seulement.
const MAX_REPS_FOR_ESTIMATE = 10;
const MAX_PERCENTS = [90, 80, 70];
function maxEstimate(exId, history) {
  const pts = seriesFor(exId, history);
  if (!pts.length || pts[0].best.metric.key !== 'weight') return null;
  const unit = pts[pts.length - 1].unit;
  let best = 0;
  for (const h of history) {
    if (h.unit !== unit) continue;
    for (const ex of h.exercises || []) {
      if (ex.id !== exId || !ex.log) continue;
      for (const l of ex.log) {
        if (l.weight > 0 && l.reps >= 1 && l.reps <= MAX_REPS_FOR_ESTIMATE) best = Math.max(best, e1rm(l.weight, l.reps));
      }
    }
  }
  if (!best) return null;
  const step = unit === 'lb' ? 5 : 2.5;
  const value = unit === 'lb' ? Math.round(best) : Math.round(best * 2) / 2;
  return { value, unit, loads: MAX_PERCENTS.map((p) => [p, Math.round((best * p) / 100 / step) * step]) };
}

// Fiche de chaque exercice déjà fait : record (et sa date), dernière fois, nombre de séances, max estimé.
function exerciseFacts(list) {
  const history = [...list].sort((a, b) => a.startedAt - b.startedAt);
  const out = new Map();
  for (const r of personalRecords(history)) out.set(r.id, { record: r.text, recordDate: r.date, sessions: r.sessions });
  for (const h of history) {
    for (const ex of h.exercises || []) {
      const f = out.get(ex.id);
      if (f && ex.log && ex.log.length) { f.last = setsText(ex.log, h.unit); f.lastDate = h.date; }
    }
  }
  for (const [id, f] of out) f.max = maxEstimate(id, history);
  return out;
}

function personalRecords(list) {
  const history = [...list].sort((a, b) => a.startedAt - b.startedAt);
  const names = new Map();
  for (const h of history) for (const ex of h.exercises || []) if (ex.log && ex.log.length) names.set(ex.id, ex.name);
  const out = [];
  for (const [id, name] of names) {
    const pts = seriesFor(id, history);
    if (!pts.length) continue;
    let best = pts[0];
    for (const p of pts) if (p.best.value > best.best.value) best = p;
    out.push({ id, name, text: bestText(best.best, best.unit), date: best.date, sessions: pts.length });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/* ---------- Graphiques ---------- */

function chartWidth(box) {
  return Math.max(260, Math.min(600, box.clientWidth || 320));
}

// Séances par semaine, sur les 8 dernières semaines.
function renderWeeksChart(box, readout, history) {
  const weeks = [];
  const thisMonday = mondayOf(new Date());
  for (let k = 7; k >= 0; k--) {
    const m = new Date(thisMonday);
    m.setDate(m.getDate() - k * 7);
    weeks.push({ start: m, count: 0 });
  }
  for (const h of history) {
    const t = mondayOf(parseDay(h.date)).getTime();
    const w = weeks.find((x) => x.start.getTime() === t);
    if (w) w.count++;
  }

  const W = chartWidth(box);
  const H = 150;
  const pad = { top: 22, bottom: 24, left: 4, right: 4 };
  const plotH = H - pad.top - pad.bottom;
  const max = Math.max(3, ...weeks.map((w) => w.count));
  const slot = (W - pad.left - pad.right) / weeks.length;
  const barW = Math.min(24, slot * 0.5);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': 'Séances par semaine, 8 dernières semaines' });
  const baseY = pad.top + plotH;

  const label = (w) => {
    const isNow = w.start.getTime() === thisMonday.getTime();
    return `${isNow ? 'Cette semaine' : 'Semaine du ' + w.start.getDate() + ' ' + MONTHS[w.start.getMonth()]} : ${w.count} séance${w.count > 1 ? 's' : ''}`;
  };

  weeks.forEach((w, idx) => {
    const cx = pad.left + slot * idx + slot / 2;
    if (w.count > 0) {
      const h = (w.count / max) * plotH;
      const x = cx - barW / 2;
      const y = baseY - h;
      const r = Math.min(4, h);
      // Barre arrondie en haut, carrée en bas.
      s.append(svg('path', {
        d: `M${x},${baseY} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${baseY} Z`,
        class: 'c-bar',
      }));
      const t = svg('text', { x: cx, y: y - 6, class: 'c-val', 'text-anchor': 'middle' });
      t.textContent = w.count;
      s.append(t);
    }
    if (idx === 0 || idx === weeks.length - 1 || idx === 4) {
      const last = idx === weeks.length - 1;
      const t = svg('text', {
        x: idx === 0 ? pad.left : last ? W - pad.right : cx, y: H - 6, class: 'c-axis',
        'text-anchor': idx === 0 ? 'start' : last ? 'end' : 'middle',
      });
      t.textContent = idx === weeks.length - 1 ? 'cette sem.' : `${w.start.getDate()} ${MONTHS[w.start.getMonth()]}`;
      s.append(t);
    }
    // Zone de toucher : toute la colonne.
    const hit = svg('rect', { x: cx - slot / 2, y: pad.top - 20, width: slot, height: plotH + 20, class: 'c-hit', tabindex: 0, 'aria-label': label(w) });
    const show = () => { readout.textContent = label(w); };
    hit.addEventListener('pointerenter', show);
    hit.addEventListener('click', show);
    hit.addEventListener('focus', show);
    s.append(hit);
  });
  s.append(svg('line', { x1: pad.left, x2: W - pad.right, y1: baseY + 0.5, y2: baseY + 0.5, class: 'c-grid' }));

  box.replaceChildren(s);
  readout.textContent = label(weeks[weeks.length - 1]);
}

// Courbe de progression d'un exercice.
function renderProgressChart(box, readout, table, pts) {
  if (pts.length < 2) {
    box.replaceChildren(el('p', 'muted small', pts.length
      ? 'Une seule séance pour l\'instant : la courbe apparaîtra à la prochaine.'
      : 'Pas encore de données.'));
    readout.textContent = '';
    table.replaceChildren();
    return;
  }
  const unit = pts[pts.length - 1].unit;
  const W = chartWidth(box);
  const H = 170;
  const pad = { top: 16, bottom: 24, left: 36, right: 44 };
  const values = pts.map((p) => p.best.value);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (lo === hi) { lo = Math.max(0, lo - 1); hi += 1; }
  const span = hi - lo;
  // Échelle sur des nombres ronds.
  const step = span <= 5 ? 1 : span <= 20 ? 5 : span <= 50 ? 10 : 20;
  lo = Math.max(0, Math.floor((lo - span * 0.1) / step) * step);
  hi = Math.ceil((hi + span * 0.1) / step) * step;
  const x = (i) => pad.left + (i / (pts.length - 1)) * (W - pad.left - pad.right);
  const y = (v) => pad.top + (1 - (v - lo) / (hi - lo)) * (H - pad.top - pad.bottom);
  const fmtV = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
  const valText = (p) => bestText(p.best, unit);

  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': 'Progression de l\'exercice' });
  // Repères : bas et haut de l'échelle.
  for (const v of [lo, hi]) {
    s.append(svg('line', { x1: pad.left, x2: W - pad.right, y1: Math.round(y(v)) + 0.5, y2: Math.round(y(v)) + 0.5, class: 'c-grid' }));
    const t = svg('text', { x: pad.left - 6, y: y(v) + 4, class: 'c-axis', 'text-anchor': 'end' });
    t.textContent = fmtV(v);
    s.append(t);
  }
  for (const [i, anchor] of [[0, 'start'], [pts.length - 1, 'end']]) {
    const t = svg('text', { x: x(i), y: H - 6, class: 'c-axis', 'text-anchor': anchor });
    t.textContent = shortDate(pts[i].date);
    s.append(t);
  }
  s.append(svg('polyline', { points: pts.map((p, i) => `${x(i)},${y(p.best.value)}`).join(' '), class: 'c-line' }));

  pts.forEach((p, i) => {
    s.append(svg('circle', { cx: x(i), cy: y(p.best.value), r: 4.5, class: 'c-dot' }));
  });
  // Valeur affichée seulement au dernier point.
  const last = pts[pts.length - 1];
  const lt = svg('text', { x: x(pts.length - 1) + 8, y: y(last.best.value) + 4, class: 'c-val' });
  lt.textContent = fmtV(last.best.value);
  s.append(lt);

  // Zones de toucher larges autour de chaque point.
  pts.forEach((p, i) => {
    const hit = svg('circle', { cx: x(i), cy: y(p.best.value), r: 18, class: 'c-hit', tabindex: 0, 'aria-label': `${shortDate(p.date)} : ${valText(p)}` });
    const show = () => { readout.textContent = `${shortDate(p.date)} : ${valText(p)}`; };
    hit.addEventListener('pointerenter', show);
    hit.addEventListener('click', show);
    hit.addEventListener('focus', show);
    s.append(hit);
  });
  box.replaceChildren(s);
  readout.textContent = `Dernière fois (${shortDate(last.date)}) : ${valText(last)}`;

  // Tableau des valeurs, replié.
  const d = el('details', 'c-table');
  d.append(el('summary', null, 'Voir les valeurs'));
  const tbl = el('table');
  for (const p of [...pts].reverse()) {
    const tr = el('tr');
    tr.append(el('td', null, shortDate(p.date)), el('td', null, valText(p)));
    tbl.append(tr);
  }
  d.append(tbl);
  table.replaceChildren(d);
}

/* ---------- Écran Historique ---------- */

let progressExId = null;

/* ---------- Bilan du mois ---------- */

let monthOffset = 0; // 0 = ce mois-ci, -1 = le mois dernier…

const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

// Calendrier du mois : case claire = prépa, point rouge = JJB.
function monthCalendar(history, mats, d) {
  const g = monthDays({ history, mats }, d.getFullYear(), d.getMonth());
  const today = dateKey(new Date());
  const cal = el('div', 'cal');
  cal.setAttribute('role', 'img');
  const prepN = g.days.filter((x) => x.prep).length;
  const matN = g.days.filter((x) => x.mat).length;
  cal.setAttribute('aria-label', `Calendrier : ${plural(prepN, 'jour de prépa', 'jours de prépa')}, ${plural(matN, 'jour de JJB', 'jours de JJB')}`);
  for (const l of APP_LANG === 'en' ? 'MTWTFSS' : 'LMMJVSD') cal.append(el('span', 'cal-head', l));
  for (let i = 0; i < g.lead; i++) cal.append(el('span', 'cal-day cal-empty'));
  for (const x of g.days) {
    const c = el('span', 'cal-day' + (x.prep ? ' prep' : '') + (x.mat ? ' mat' : '') + (x.date === today ? ' today' : ''), String(x.day));
    cal.append(c);
  }
  const wrap = el('div', 'cal-wrap');
  const legend = el('p', 'cal-legend muted small');
  legend.append(el('span', 'cal-key prep'), ' prépa ', el('span', 'cal-key mat'), ' JJB');
  wrap.append(cal, legend);
  return wrap;
}

function renderMonth(history, mats) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const name = MONTH_NAMES[d.getMonth()];
  const prevName = MONTH_NAMES[(d.getMonth() + 11) % 12];
  document.getElementById('monthTitle').textContent = `${name[0].toUpperCase() + name.slice(1)} ${d.getFullYear()}`;
  document.getElementById('monthNext').disabled = monthOffset >= 0;
  const s = monthSummary({ history, mats, weights: loadWeights() }, d.getFullYear(), d.getMonth());
  const body = [];
  if (!s.activities) {
    body.push(el('p', 'muted', 'Rien d\'enregistré ce mois-ci.'));
  } else {
    const figures = el('div', 'tatami-figures');
    for (const [value, label] of [
      [String(s.preps), s.preps > 1 ? 'séances de prépa' : 'séance de prépa'],
      [String(s.mats), s.mats > 1 ? 'entraînements de JJB' : 'entraînement de JJB'],
      [fmtMinutes(s.matMinutes), 'sur le tatami'],
    ]) {
      const f = el('div', 'tatami-figure');
      f.append(el('span', 'tatami-value', value), el('span', 'tatami-label', label));
      figures.append(f);
    }
    body.push(figures, monthCalendar(history, mats, d));
    const detail = [];
    if (s.rounds) detail.push(plural(s.rounds, 'round', 'rounds'));
    if (s.subsFor) detail.push(plural(s.subsFor, 'soumission placée', 'soumissions placées'));
    if (s.subsAgainst) detail.push(plural(s.subsAgainst, 'subie', 'subies'));
    if (detail.length) body.push(el('p', null, detail.join(' · ')));
    if (s.topTechnique) body.push(el('p', null, `Technique du mois : ${s.topTechnique}`));
    if (s.weightDelta != null) {
      const v = fromKg(Math.abs(s.weightDelta), settings.unit);
      const sign = s.weightDelta > 0 ? '+' : s.weightDelta < 0 ? '−' : '±';
      body.push(el('p', null, `Poids : ${sign}${String(v).replace('.', ',')} ${settings.unit}`));
    }
    const diff = s.activities - s.previousActivities;
    const cmp = diff > 0 ? `${diff} de plus qu'en ${prevName}` : diff < 0 ? `${-diff} de moins qu'en ${prevName}` : `autant qu'en ${prevName}`;
    body.push(el('p', 'hint', `${plural(s.activities, 'activité', 'activités')}, ${cmp}.`));
  }
  document.getElementById('monthBody').replaceChildren(...body);
}

// Bilan de l'année en cours (carte cachée tant qu'il n'y a rien cette année).
function renderYear(history, mats) {
  const year = new Date().getFullYear();
  const y = yearSummary({ history, mats }, year);
  document.getElementById('yearCard').hidden = !y.activities;
  if (!y.activities) return;
  document.getElementById('yearTitle').textContent = `Mon année ${year}`;
  const figures = el('div', 'tatami-figures');
  for (const [value, label] of [
    [String(y.activeDays), y.activeDays > 1 ? 'jours d\'entraînement' : 'jour d\'entraînement'],
    [String(y.preps), y.preps > 1 ? 'séances de prépa' : 'séance de prépa'],
    [fmtMinutes(y.matMinutes), 'sur le tatami'],
  ]) {
    const f = el('div', 'tatami-figure');
    f.append(el('span', 'tatami-value', value), el('span', 'tatami-label', label));
    figures.append(f);
  }
  const body = [figures];
  if (y.comps) body.push(el('p', null, `${plural(y.comps, 'compétition', 'compétitions')} · ${y.wins} V – ${y.losses} D · ${plural(y.medals, 'médaille', 'médailles')}`));
  if (y.topTechnique) body.push(el('p', null, `Technique de l'année : ${y.topTechnique}`));
  if (y.bestMonth != null) body.push(el('p', 'hint', `Mois le plus actif : ${MONTH_NAMES[y.bestMonth]}.`));
  document.getElementById('yearBody').replaceChildren(...body);
}

async function shareYear() {
  const year = new Date().getFullYear();
  const text = trad(yearText(yearSummary({ history: loadHistory(), mats: loadMats() }, year), year));
  try {
    if (navigator.share) {
      await navigator.share({ title: trad(`Mon année ${year}`), text });
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Bilan copié : colle-le où tu veux');
  } catch {
    toast('Partage impossible sur ce téléphone');
  }
}

// Équilibre des familles : une barre par famille, le nombre de séries écrit à côté.
const LAG_TEXT = { jambes: 'Les jambes sont', poussee: 'La poussée est', tirage: 'Le tirage est' };
function renderBalance(history, now) {
  const b = categoryBalance(history, now);
  document.getElementById('balanceCard').hidden = b.total === 0;
  if (!b.total) return;
  const max = Math.max(...b.rows.map((r) => r.sets));
  document.getElementById('balanceList').replaceChildren(...b.rows.map((r) => {
    const li = el('li', 'balance-row' + (r.cat === b.lagging ? ' lagging' : ''));
    li.setAttribute('aria-label', `${r.label} : ${r.sets} série${r.sets > 1 ? 's' : ''}`);
    const track = el('span', 'balance-track');
    const bar = el('span', 'balance-bar');
    bar.style.width = r.sets ? `${Math.max(2, (r.sets / max) * 100)}%` : '0';
    track.append(bar);
    li.append(el('span', 'balance-label', r.label), track, el('span', 'balance-value', String(r.sets)));
    return li;
  }));
  const hint = document.getElementById('balanceHint');
  hint.hidden = !b.lagging;
  if (b.lagging) setIconText(hint, 'attention', `${LAG_TEXT[b.lagging]} en retard : ajoute-en à tes prochaines séances.`);
}

function renderHistory() {
  const history = loadHistory().sort((a, b) => a.startedAt - b.startedAt);
  const mats = loadMats();
  const empty = document.getElementById('histEmpty');
  const content = document.getElementById('histContent');
  if (!history.length && !mats.length) {
    empty.hidden = false;
    content.hidden = true;
    return;
  }
  empty.hidden = true;
  content.hidden = false;
  renderMonth(history, mats);
  renderYear(history, mats);

  // Chiffres clés.
  const now = new Date();
  const monday = mondayOf(now).getTime();
  const week = history.filter((h) => parseDay(h.date).getTime() >= monday).length;
  const month = history.filter((h) => {
    const d = parseDay(h.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  const tiles = [['Cette semaine', week], ['Ce mois-ci', month], ['Au total', history.length]];
  document.getElementById('histTiles').replaceChildren(...tiles.map(([l, v]) => {
    const t = el('div', 'tile');
    t.append(el('span', 'tile-value', v), el('span', 'tile-label', l));
    return t;
  }));

  renderWeeksChart(document.getElementById('weeksChart'), document.getElementById('weeksReadout'), history);
  renderBalance(history, now);

  // Choix de l'exercice à suivre : ceux déjà faits, le plus récent d'abord.
  const seen = new Map();
  for (const h of [...history].reverse()) {
    for (const ex of h.exercises || []) {
      if (!seen.has(ex.id) && ex.cat !== 'mobilite' && ex.log && ex.log.length) seen.set(ex.id, ex.name);
    }
  }
  const select = document.getElementById('progressSelect');
  const opts = [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  select.replaceChildren(...opts.map(([id, name]) => {
    const o = el('option', null, name);
    o.value = id;
    return o;
  }));
  if (!progressExId || !seen.has(progressExId)) {
    // Par défaut : l'exercice avec le plus de séances.
    let bestId = null;
    let bestN = 0;
    for (const id of seen.keys()) {
      const n = seriesFor(id, history).length;
      if (n > bestN) { bestN = n; bestId = id; }
    }
    progressExId = bestId;
  }
  document.getElementById('progressCard').hidden = !progressExId;
  if (progressExId) {
    select.value = progressExId;
    renderProgress(history);
  }

  renderSessionList(history, mats);
}

function renderProgress(history) {
  const pts = seriesFor(progressExId, history);
  const record = document.getElementById('progressRecord');
  if (pts.length) {
    const unit = pts[pts.length - 1].unit;
    const best = pts.reduce((a, p) => (p.best.value > a.best.value ? p : a));
    setIconText(record, 'record', `Record : ${bestText(best.best, unit)} (${shortDate(best.date)}) · ${best.best.metric.label.toLowerCase()}`);
  } else {
    record.textContent = '';
  }
  renderProgressChart(document.getElementById('progressChart'), document.getElementById('progressReadout'), document.getElementById('progressTable'), pts);
}

// « 6 rounds · 2 placées · 1 subie » (seulement ce qui a été noté).
const MEDAL_TEXT = { or: 'médaille d\'or', argent: 'médaille d\'argent', bronze: 'médaille de bronze' };

function matCountsText(m) {
  const parts = [];
  if (m.rounds) parts.push(`${m.rounds} round${m.rounds > 1 ? 's' : ''}`);
  if (m.subsFor) parts.push(`${m.subsFor} placée${m.subsFor > 1 ? 's' : ''}`);
  if (m.subsAgainst) parts.push(`${m.subsAgainst} subie${m.subsAgainst > 1 ? 's' : ''}`);
  if (m.wins || m.losses) parts.push(`${m.wins || 0} V – ${m.losses || 0} D`);
  if (m.medal) parts.push(MEDAL_TEXT[m.medal]);
  return parts.join(' · ');
}

// Masque les séances dont le texte ne contient pas la recherche (sans accents ni majuscules).
const HIST_KINDS = [['tout', 'Tout'], ['prep', 'Prépa'], ['mat', 'JJB'], ['compet', 'Compét']];
let histKind = 'tout';
// Les plus récentes d'abord ; le reste vient avec « Voir plus » (une recherche regarde tout).
const HIST_PAGE = 10;
let histMax = HIST_PAGE;

function filterSessions(query) {
  const q = techniqueKey(query || '');
  let shown = 0;
  for (const item of document.querySelectorAll('#histList > details')) {
    // Le texte des boutons (« Modifier », « Supprimer… ») ne compte pas.
    let text = item.textContent;
    for (const btn of item.querySelectorAll('button')) text = text.replace(btn.textContent, ' ');
    const kinds = item.dataset.kind.split(' ');
    item.hidden = (Boolean(q) && !techniqueKey(text).includes(q)) || (histKind !== 'tout' && !kinds.includes(histKind));
    if (item.hidden) continue;
    shown++;
    if (!q && shown > histMax) item.hidden = true;
  }
  const more = document.getElementById('histMore');
  const left = q ? 0 : Math.max(0, shown - histMax);
  more.hidden = !left;
  more.textContent = `Voir plus (${left})`;
  for (const b of document.getElementById('histKinds').children) b.setAttribute('aria-pressed', b.dataset.kind === histKind);
  document.getElementById('histSearchEmpty').hidden = (!q && histKind === 'tout') || shown > 0;
}

function renderMatItem(m) {
  const d = el('details', 'ex hist mat');
  d.dataset.kind = m.type === 'compet' ? 'mat compet' : 'mat';
  const sum = el('summary');
  sum.append(el('span', 'ex-name', longDate(m.date)));
  sum.append(iconEl('span', 'ex-meta', 'kimono', matLabel(m)));
  const counts = matCountsText(m);
  if (counts) sum.append(el('span', 'ex-meta mat-counts', counts));
  d.append(sum);
  const body = el('div', 'ex-body');
  if (m.notes) body.append(el('p', 'mat-notes-text', m.notes));
  const actions = el('div', 'mat-actions');
  const edit = el('button', 'btn btn-small', 'Modifier');
  edit.dataset.editMat = m.id;
  edit.setAttribute('aria-label', 'Modifier cet entraînement');
  const del = el('button', 'btn btn-ghost btn-small hold', 'Supprimer');
  del.dataset.deleteMat = m.id;
  del.setAttribute('aria-label', 'Supprimer cet entraînement');
  actions.append(edit, del);
  body.append(actions);
  d.append(body);
  return d;
}

// Séances de prépa et entraînements de JJB mélangés, du plus récent au plus ancien.
function renderSessionList(history, mats = []) {
  const list = document.getElementById('histList');
  const all = [...history.map((h) => ({ at: h.startedAt, h })), ...mats.map((m) => ({ at: m.startedAt, m }))]
    .sort((a, b) => b.at - a.at);
  const items = all.map(({ h, m }) => {
    if (m) return renderMatItem(m);
    const d = el('details', 'ex hist');
    d.dataset.kind = 'prep';
    const sum = el('summary');
    const sets = (h.exercises || []).reduce((n, e) => n + e.log.length, 0);
    const minutes = Math.max(1, Math.round((h.finishedAt - h.startedAt) / 60000));
    sum.append(el('span', 'ex-name', longDate(h.date)));
    const feel = FEELS.find(([k]) => k === h.feel);
    sum.append(el('span', 'ex-meta', `${h.label} · ${minutes} min · ${sets} série${sets > 1 ? 's' : ''}${feel ? ' · ressenti ' + feel[1].toLowerCase() : ''}`));
    d.append(sum);
    const body = el('div', 'ex-body');
    const ul = el('ul');
    for (const ex of h.exercises || []) {
      ul.append(el('li', null, `${ex.name} : ${setsText(ex.log, h.unit)}`));
    }
    body.append(ul);
    if (h.note) body.append(el('p', 'mat-notes-text', h.note));
    const actions = el('div', 'mat-actions actions-3');
    const again = el('button', 'btn btn-small', 'Refaire');
    again.dataset.repeatSession = h.id;
    again.setAttribute('aria-label', 'Refaire cette séance');
    const del = el('button', 'btn btn-ghost btn-small hold', 'Supprimer');
    del.dataset.deleteSession = h.id;
    del.setAttribute('aria-label', 'Supprimer cette séance');
    const keep = el('button', 'btn btn-small', 'Garder');
    keep.dataset.keepSession = h.id;
    keep.setAttribute('aria-label', 'Garder comme séance perso');
    actions.append(again, keep, del);
    body.append(actions);
    d.append(body);
    return d;
  });
  list.replaceChildren(...items);
  filterSessions(document.getElementById('histSearch').value);
}

function initHistoryUI() {
  document.getElementById('monthPrev').addEventListener('click', () => { monthOffset--; renderHistory(); });
  document.getElementById('yearShare').addEventListener('click', shareYear);
  document.getElementById('monthNext').addEventListener('click', () => { if (monthOffset < 0) monthOffset++; renderHistory(); });
  document.getElementById('histMore').addEventListener('click', () => {
    histMax += 20;
    filterSessions(document.getElementById('histSearch').value);
  });
  document.getElementById('histSearch').addEventListener('input', (e) => filterSessions(e.target.value));
  const kinds = document.getElementById('histKinds');
  for (const [kind, label] of HIST_KINDS) {
    const b = el('button', 'chip', label);
    b.type = 'button';
    b.dataset.kind = kind;
    kinds.append(b);
  }
  kinds.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    histKind = b.dataset.kind;
    filterSessions(document.getElementById('histSearch').value);
  });
  document.getElementById('progressSelect').addEventListener('change', (e) => {
    progressExId = e.target.value;
    renderProgress(loadHistory().sort((a, b) => a.startedAt - b.startedAt));
  });
  document.getElementById('histList').addEventListener('click', (e) => {
    const be = e.target.closest('[data-edit-mat]');
    if (be) {
      openMatForEdit(be.dataset.editMat);
      return;
    }
    const br = e.target.closest('[data-repeat-session]');
    if (br) {
      if (wo) { toast('Termine d\'abord ta séance en cours'); return; }
      const h = loadHistory().find((x) => x.id === br.dataset.repeatSession);
      const session = h && repeatSession(h, settings, new Date());
      if (!session) { toast('Exercices introuvables'); return; }
      startWorkout(session);
      return;
    }
    const bk = e.target.closest('[data-keep-session]');
    if (bk) {
      const h = loadHistory().find((x) => x.id === bk.dataset.keepSession);
      if (h) keepAsTemplate(`${h.label} du ${shortDate(h.date)}`, (name) => templateFromEntry(h, name));
      return;
    }
    const bm = e.target.closest('[data-delete-mat]');
    if (bm) {
      if (!holdOk(bm, 'Supprimer définitivement cet entraînement de JJB ?')) return;
      try {
        deleteMat(bm.dataset.deleteMat);
        toast('Entraînement supprimé');
      } catch {
        toast('Impossible de supprimer');
      }
      renderHistory();
      return;
    }
    const b = e.target.closest('[data-delete-session]');
    if (!b) return;
    if (!holdOk(b, 'Supprimer définitivement cette séance de l\'historique ?')) return;
    const h = loadHistory().filter((x) => x.id !== b.dataset.deleteSession);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(h));
      toast('Séance supprimée');
    } catch {
      toast('Impossible de supprimer');
    }
    renderHistory();
  });
  // Les graphiques prennent la largeur de l'écran : on les redessine si elle change.
  let t;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (!document.getElementById('view-historique').hidden) renderHistory();
    }, 200);
  });
}
