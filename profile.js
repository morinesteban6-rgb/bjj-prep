'use strict';

/*
  Onglet Profil (ceinture, série, niveaux de force, défis, médailles)
  et animations quand on progresse.
*/

/* ---------- Profil ---------- */

function meter(level) {
  const m = el('div', 'meter');
  m.setAttribute('aria-hidden', 'true');
  for (let i = 1; i <= 10; i++) m.append(el('span', i === level ? 'on tip' : i < level ? 'on' : ''));
  return m;
}

function challengeAmount(c, value) {
  return c.unit === 'min' ? fmtMinutes(value) : String(value);
}

// Profil en trois onglets sous le héros : Progrès, Collection, Boutique.
const PROFILE_TABS = [['progres', 'Progrès'], ['collection', 'Collection'], ['boutique', 'Boutique']];
let profileTab = 'progres';

// Le héros : mon perso en grand, mon pseudo, mon titre, ma ceinture et ma bourse.
// Ma photo de profil (celle que voient mes amis dans le Feed), réglable d'ici.
function heroPhotoRow(prof) {
  const action = typeof myPhotoAction === 'function' ? myPhotoAction(loadSession(), prof) : 'signup';
  const row = el('div', 'hero-photo');
  const label = action === 'change' ? 'Changer ma photo' : 'Ajouter ma photo';
  const face = avatarEl({ pseudo: prof ? prof.pseudo : '?', photo: prof && prof.photo, stats: typeof myPublicStats === 'function' ? myPublicStats() : {} }, 'board-avatar hero-photo-face');
  if (action === 'add' || action === 'change') {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.id = 'heroPhotoInput';
    input.className = 'visually-hidden';
    const pick = el('label', 'hero-photo-pick');
    pick.htmlFor = 'heroPhotoInput';
    pick.id = 'heroPhotoPick';
    pick.append(face, el('span', 'hero-photo-text', label));
    row.append(input, pick);
  } else {
    const go = el('button', 'hero-photo-pick');
    go.type = 'button';
    go.id = 'heroPhotoPick';
    go.dataset.photoAction = action;
    go.append(face, el('span', 'hero-photo-text', label));
    row.append(go);
  }
  return row;
}

// Photo choisie depuis l'onglet Profil : même envoi que dans le Feed.
async function profileChange(e) {
  if (e.target.id !== 'heroPhotoInput') return;
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (!/^image\//.test(file.type)) { toast('Choisis une image'); return; }
  const pick = document.getElementById('heroPhotoPick');
  if (pick) pick.classList.add('is-busy');
  try { await socialSetPhoto(file); toast('Photo enregistrée'); } catch (ex) { toast(ex.info ? 'Envoi impossible : le stockage des photos n\'est pas prêt (SQL à coller dans Supabase ?)' : 'Pas de connexion : réessaie plus tard'); }
  renderProfile();
}

function profileHero(state) {
  const b = state.belt;
  const card = el('div', 'card profile-hero');
  card.style.setProperty('--belt-color', BELT_COLORS[b.belt] || BELT_COLORS.blanche);
  const fig = el('button', 'hero-figure');
  fig.type = 'button';
  fig.id = 'heroFigure';
  fig.setAttribute('aria-label', 'Faire la victoire');
  fig.innerHTML = myMascot('idle');
  fig.dataset.rarity = bestRarity(loadChests(), myAvatar());
  setFigureBg(fig, figureOutfit());
  const info = el('div', 'hero-info');
  const prof = typeof loadProfile === 'function' ? loadProfile() : null;
  info.append(el('h2', 'hero-name', prof ? prof.pseudo : 'Mon perso'));
  const titleId = loadChests().title;
  if (titleId) info.append(el('p', 'belt-title', `« ${TITLES.find((t) => t.id === titleId).name} »`));
  const next = b.stripes === 4 ? 'la prochaine ceinture' : 'la prochaine barrette';
  const row = el('div', 'hero-belt');
  const ring = el('div', 'ring-wrap belt-ring');
  ring.setAttribute('role', 'img');
  ring.setAttribute('aria-label', `Ceinture ${b.beltLabel.toLowerCase()}, ${b.stripes} barrette${b.stripes > 1 ? 's' : ''}, ${Math.round(b.progress * 100)} % vers la suite`);
  ring.innerHTML = beltRingSvg(b);
  const txt = el('div', 'hero-belt-text');
  txt.append(el('p', 'belt-name', `Ceinture ${b.beltLabel.toLowerCase()}${b.stripes ? ` · ${b.stripes} barrette${b.stripes > 1 ? 's' : ''}` : ''}`));
  txt.append(el('p', 'muted small hero-xp', b.xpToNext == null ? `${state.xp} XP · palier maximum` : `${state.xp} XP · encore ${b.xpToNext} avant ${next}`));
  row.append(ring, txt);
  const actions = el('div', 'hero-actions');
  const edit = el('button', 'btn btn-small', 'Modifier');
  edit.type = 'button';
  edit.id = 'editAvatar';
  edit.setAttribute('aria-label', 'Modifier mon perso');
  const { coins } = shopWallet();
  const purse = iconEl('button', 'btn btn-small hero-coins', 'coffre', fmtCoins(coins));
  purse.type = 'button';
  purse.id = 'heroCoins';
  actions.append(edit, purse);
  info.append(heroPhotoRow(prof), actions);
  const gear = iconEl('button', 'hero-gear', 'reglages', '');
  gear.type = 'button';
  gear.id = 'openSettings';
  gear.dataset.goto = 'reglages';
  gear.setAttribute('aria-label', 'Réglages');
  const banner = bannerSvg(loadChests().banner);
  if (banner) {
    card.classList.add('has-banner');
    const ban = el('div', 'hero-banner');
    ban.innerHTML = banner;
    card.append(ban);
  }
  card.append(gear, fig, info, row);
  return card;
}

// Chiffres clés et XP des 8 dernières semaines.
function statsCard(state) {
  const now = new Date();
  const history = loadHistory();
  const mats = loadMats();
  const card = el('div', 'card stats-card');
  card.append(el('h2', null, 'Mes chiffres'));
  const flame = dayStreak(history, mats, settings, now);
  const monthKey = dateKey(toLocalDate(now)).slice(0, 7);
  const monthMin = mats.filter((m) => m.date.startsWith(monthKey)).reduce((n, m) => n + (m.minutes || 0), 0);
  const weeks = xpByWeek(history, mats, now, 8);
  const tiles = el('div', 'stat-tiles');
  for (const [value, label, ico] of [
    [String(flame.current), `jour${flame.current > 1 ? 's' : ''} de flamme`, 'flamme'],
    // Série de semaines pas encore lancée : on montre où en est la semaine, plutôt qu'un 0 qui a l'air figé.
    state.streak.current
      ? [String(state.streak.current), `semaine${state.streak.current > 1 ? 's' : ''} d'affilée`, 'stats']
      : [`${Math.min(state.streak.thisWeek, settings.weeklyGoal || 2)}/${settings.weeklyGoal || 2}`, 'objectif de la semaine', 'stats'],
    [String(weeks[weeks.length - 1].xp), 'XP cette semaine', 'force'],
    monthMin ? [fmtMinutes(monthMin), 'de tatami ce mois', 'profil'] : ['–', 'pas encore de JJB noté ce mois', 'profil'],
  ]) {
    const t = el('div', 'stat-tile');
    t.append(iconEl('span', 'stat-ico', ico, ''), el('span', 'stat-value', value), el('span', 'stat-label', label));
    tiles.append(t);
  }
  card.append(tiles);
  card.append(el('h3', 'stats-sub', 'XP par semaine'));
  const max = Math.max(1, ...weeks.map((w) => w.xp));
  const chart = el('div', 'xp-chart');
  chart.setAttribute('role', 'img');
  chart.setAttribute('aria-label', `XP des 8 dernières semaines : ${weeks.map((w) => w.xp).join(', ')}`);
  weeks.forEach((w, k) => {
    const col = el('div', 'xp-col' + (k === weeks.length - 1 ? ' is-now' : ''));
    const barBox = el('div', 'xp-bar-box');
    const barEl = el('span', 'xp-bar');
    barEl.style.height = `${Math.max(w.xp ? 6 : 2, Math.round((w.xp / max) * 100))}%`;
    if (w.xp === max && w.xp > 0) barEl.dataset.best = '1';
    barBox.append(el('span', 'xp-val', w.xp ? String(w.xp) : ''), barEl);
    const [, mo, d] = w.week.split('-').map(Number);
    col.append(barBox, el('span', 'xp-week', dayMonthShort(d, mo)));
    chart.append(col);
  });
  card.append(chart);
  const goal = settings.weeklyGoal || 2;
  card.append(el('p', 'muted small', `Record : ${state.streak.best} semaines d'affilée · Cette semaine : ${Math.min(state.streak.thisWeek, goal)} / ${goal} activité${goal > 1 ? 's' : ''}`));
  const share = iconEl('button', 'btn btn-small share-btn', 'export', 'Partager ma semaine');
  share.id = 'shareWeekBtn';
  share.type = 'button';
  card.append(share);
  return card;
}

// Stats avancées (Pro) : 12 semaines de séances et de volume, séries par groupe, totaux.
function weekBars(weeks, value, label) {
  const max = Math.max(1, ...weeks.map(value));
  const chart = el('div', 'xp-chart adv-chart');
  chart.setAttribute('role', 'img');
  chart.setAttribute('aria-label', `${label} des 12 dernières semaines : ${weeks.map(value).join(', ')}`);
  weeks.forEach((w, k) => {
    const v = value(w);
    const col = el('div', 'xp-col' + (k === weeks.length - 1 ? ' is-now' : ''));
    const barBox = el('div', 'xp-bar-box');
    const barEl = el('span', 'xp-bar');
    barEl.style.height = `${Math.max(v ? 6 : 2, Math.round((v / max) * 100))}%`;
    barBox.append(el('span', 'xp-val', v && (v === max || k === weeks.length - 1) ? (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v)) : ''), barEl);
    const [, mo, d] = w.week.split('-').map(Number);
    col.append(barBox, el('span', 'xp-week', (weeks.length - 1 - k) % 3 === 0 ? dayMonthShort(d, mo) : '\u00a0'));
    chart.append(col);
  });
  return chart;
}

function advStatsCard() {
  if (!(typeof premiumActive === 'function' && premiumActive())) {
    return premiumTeaser('stats', 'Stats avancées', '12 semaines de séances et de volume, tes séries par groupe et ton jour le plus fort.');
  }
  const st = advancedStats(loadHistory(), loadMats(), new Date());
  const card = el('div', 'card adv-card');
  card.id = 'advStats';
  card.append(el('h2', null, 'Stats avancées'));
  const tiles = el('div', 'stat-tiles');
  const t = st.totals;
  for (const [value, label, ico] of [
    [String(t.sessions + t.mats), `séance${t.sessions + t.mats > 1 ? 's' : ''} en tout`, 'seance'],
    [String(t.sets), `série${t.sets > 1 ? 's' : ''} validée${t.sets > 1 ? 's' : ''}`, 'force'],
    [fmtMinutes(t.matMinutes), 'de tatami en tout', 'profil'],
    [st.bestDay || '-', 'ton jour le plus actif', 'stats'],
  ]) {
    const tile = el('div', 'stat-tile');
    tile.append(iconEl('span', 'stat-ico', ico, ''), el('span', 'stat-value', value), el('span', 'stat-label', label));
    tiles.append(tile);
  }
  card.append(tiles);
  card.append(el('h3', 'stats-sub', 'Séances par semaine (prépa et JJB)'), weekBars(st.weeks, (w) => w.sessions, 'Séances'));
  if (st.weeks.some((w) => w.volume)) {
    card.append(el('h3', 'stats-sub', `Volume soulevé par semaine (${settings.unit})`), weekBars(st.weeks, (w) => w.volume, 'Volume'));
  }
  card.append(el('h3', 'stats-sub', 'Séries des 30 derniers jours'));
  if (!st.cats.length) card.append(el('p', 'muted small', 'Pas encore de série ces 30 derniers jours.'));
  const top = Math.max(1, ...st.cats.map((c) => c.sets));
  const list = el('ul', 'adv-cats');
  for (const c of st.cats) {
    const li = el('li');
    li.dataset.cat = c.cat;
    const bar = el('div', 'nutri-bar');
    const fill = el('span');
    fill.style.width = `${Math.round((c.sets / top) * 100)}%`;
    bar.append(fill);
    li.append(el('span', 'adv-cat-name', c.label), el('span', 'adv-cat-val', String(c.sets)), bar);
    list.append(li);
  }
  card.append(list);
  return card;
}

// Vitrine : ce qui est déjà gagné, à compléter.
// « 21/12 », ou « 12/21 » en anglais.
function dayMonthShort(d, mo) {
  return APP_LANG === 'en' ? `${mo}/${d}` : `${d}/${mo}`;
}

function showcaseCard(state) {
  const chests = loadChests();
  const card = el('div', 'card showcase-card');
  card.append(el('h2', null, 'Ma vitrine'));
  const won = monthsWon(settings, loadHistory(), loadMats(), new Date()).length;
  const cards = techniqueCards(loadMats()).length;
  const outfits = ownedItems(chests).length;
  const grid = el('div', 'showcase');
  for (const [value, total, label, ico, go] of [
    [state.medals.filter((m) => m.earned).length, state.medals.length, 'médailles', 'medaille', 'showMedals'],
    [won, null, `trophée${won > 1 ? 's' : ''}`, 'record', 'showTrophies'],
    [cards, null, `carte${cards > 1 ? 's' : ''} de techniques`, 'bibliotheque', 'techniques'],
    [outfits, COSMETICS.length, 'objets', 'coffre', 'showWardrobe'],
  ]) {
    const t = el('button', 'showcase-tile');
    t.type = 'button';
    t.dataset.showcase = go;
    const pct = total ? Math.round((value / total) * 100) : null;
    t.append(iconEl('span', 'stat-ico', ico, ''), el('span', 'stat-value', total ? `${value}/${total}` : String(value)), el('span', 'stat-label', label));
    if (pct != null) {
      const bar = el('span', 'showcase-bar');
      const f = el('i');
      f.style.width = `${pct}%`;
      bar.append(f);
      t.append(bar);
    }
    grid.append(t);
  }
  card.append(grid);
  return card;
}

function tatamiCardEl(state) {
  const nodes = [];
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
      const all = el('button', 'btn btn-small', `Mes cartes de techniques (${t.techniques.length})`);
      all.id = 'gotoTechniques';
      all.dataset.goto = 'techniques';
      tatamiCard.append(all);
    } else {
      tatamiCard.append(el('p', 'muted small', 'Note ce que tu travailles dans les détails d\'un entraînement pour voir tes techniques ici.'));
    }
    nodes.push(tatamiCard);
  }

  return nodes[0] || null;
}

function forceCardEl(state) {
  const nodes = [];
  // Force
  const forceCard = el('div', 'card');
  forceCard.append(el('h2', null, 'Niveaux de force'));
  // Les groupes pas encore évalués sont repliés : on voit d'abord ce qui est mesuré.
  const unrated = QUALITIES.filter(([q]) => !state.levels[q].level).length;
  const more = el('details', 'level-more');
  more.append(el('summary', null, unrated === 1 ? '1 groupe pas encore évalué' : `${unrated} groupes pas encore évalués`));
  for (const [q, label] of QUALITIES) {
    const l = state.levels[q];
    const row = el('div', 'level-row');
    const head = el('div', 'level-head');
    head.append(el('span', 'level-name', label), el('span', 'level-value', l.level ? `${l.level} / 10` : '—'));
    row.append(head, meter(l.level));
    const ex = l.exId && EXERCISES.find((e) => e.id === l.exId);
    row.append(el('span', 'muted small', ex ? 'Grâce à : ' + ex.name : 'Pas encore évalué'));
    (l.level ? forceCard : more).append(row);
  }
  if (unrated) forceCard.append(more);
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

  return nodes[0];
}

function challengesCardEl(state) {
  const nodes = [];
  // Défis
  const chCard = el('div', 'card');
  chCard.append(el('h2', null, 'Défis de la semaine'));
  chCard.append(el('p', 'muted small', `+${CHALLENGE_XP} points et un coffre par défi réussi. Nouveaux défis chaque lundi.`));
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

  return nodes[0];
}

function medalsCardEl(state) {
  const nodes = [];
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

  nodes[0].id = 'medalsCard';
  return nodes[0];
}

function renderProfile() {
  const state = gameState(settings, loadHistory(), loadMats(), new Date(), loadWeights());
  const nodes = [profileHero(state)];
  const tabs = el('div', 'profile-tabs');
  tabs.setAttribute('role', 'tablist');
  for (const [id, label] of PROFILE_TABS) {
    const t = el('button', 'profile-tab', label);
    t.type = 'button';
    t.dataset.profileTab = id;
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-selected', profileTab === id);
    if (id === 'collection' && chestsToOpen()) t.append(el('span', 'tab-dot'));
    tabs.append(t);
  }
  nodes.push(tabs);
  if (profileTab === 'progres') {
    nodes.push(statsCard(state), advStatsCard(), tatamiCardEl(state), renderWeightCard(new Date()), forceCardEl(state), challengesCardEl(state));
  } else if (profileTab === 'collection') {
    nodes.push(showcaseCard(state), chestCard(), outfitCard(), trophyCard(), medalsCardEl(state));
  } else {
    nodes.push(shopCard());
  }
  const root = document.getElementById('profile');
  root.replaceChildren(...nodes.filter(Boolean));
  if (typeof hydrateAvatars === 'function') hydrateAvatars(root);
}

// Clics du Profil (héros, onglets, vitrine) ; la boutique a son propre traitement.
function profileClick(e) {
  const tab = e.target.closest('[data-profile-tab]');
  if (tab) { profileTab = tab.dataset.profileTab; renderProfile(); playSfx('click'); return; }
  if (e.target.closest('#editAvatar')) { openAvatarEditor(); return; }
  const ph = e.target.closest('[data-photo-action]');
  if (ph) {
    toast(ph.dataset.photoAction === 'signup' ? 'Crée ton compte (gratuit) dans le Feed pour avoir une photo' : 'Choisis d\'abord ton pseudo dans le Feed');
    location.hash = 'amis';
    return;
  }
  const info = e.target.closest('#oddsInfo');
  if (info) {
    const panel = document.getElementById('oddsPanel');
    panel.hidden = !panel.hidden;
    info.setAttribute('aria-expanded', String(!panel.hidden));
    playSfx('click');
    return;
  }
  if (e.target.closest('#heroCoins')) { profileTab = 'boutique'; renderProfile(); return; }
  const fig = e.target.closest('#heroFigure');
  if (fig) {
    fig.innerHTML = myMascot('victoire');
    playSfx('coin');
    clearTimeout(profileClick.timer);
    profileClick.timer = setTimeout(() => { const f = document.getElementById('heroFigure'); if (f) f.innerHTML = myMascot('idle'); }, 2400);
    return;
  }
  const show = e.target.closest('[data-showcase]');
  if (show) {
    const go = show.dataset.showcase;
    if (go === 'techniques') { showView('techniques'); return; }
    const target = { showMedals: '#medalsCard', showTrophies: '.trophy-card', showWardrobe: '.outfit-card' }[go];
    const node = target && document.querySelector(target);
    if (node) node.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    return;
  }
  shopClick(e);
}

/* ---------- Animations ---------- */

let celebrateQueue = [];
const CELEBRATE_ICONS = { belt: 'profil', level: 'force', medal: 'medaille', chest: 'coffre', coins: 'coffre', recap: 'stats', bonus: 'fete', card: 'bibliotheque' };

// Récap de la semaine : quatre cases de BD.
function recapPanels(r) {
  const cases = [
    [r.activities, r.activities > 1 ? 'activités' : 'activité'],
    [r.matMinutes ? fmtMinutes(r.matMinutes) : '0', 'de tatami'],
    [r.sets, r.sets > 1 ? 'séries' : 'série'],
    [r.challengesDone, r.challengesDone > 1 ? 'défis réussis' : 'défi réussi'],
  ];
  return cases.map(([v, l]) => `<div class="recap-panel"><b>${v}</b><span>${l}</span></div>`).join('');
}

// Au premier passage de la semaine : le récap de la semaine passée (une seule fois).
function showWeekRecap(now = new Date()) {
  const r = recapToShow(settings, loadHistory(), loadMats(), now, loadRecapSeen());
  if (!r) return;
  saveRecapSeen(r.week);
  const start = toLocalDate(r.week);
  celebrateQueue.push({ kind: 'recap', title: `Semaine du ${start.getDate()} ${MONTHS[start.getMonth()]}`, text: r.verdict, recap: r });
  if (document.getElementById('celebrate').hidden) showNextCelebration();
}

// XP doublée surprise : révélée à la première ouverture de la journée.
function loadBonusSeen() {
  try { return localStorage.getItem(BONUS_KEY); } catch { return null; }
}
function showBonus(now = new Date()) {
  if (!bonusToShow(settings, now, loadBonusSeen())) return;
  try { localStorage.setItem(BONUS_KEY, dateKey(now)); } catch { /* tant pis : elle sera réannoncée */ }
  celebrateQueue.push({ kind: 'bonus', title: 'Surprise\u00a0: XP doublée\u00a0!', text: 'Aujourd\'hui, chaque séance et chaque entraînement de JJB comptent double. Pas d\'obligation : profites-en si c\'était prévu.' });
  if (document.getElementById('celebrate').hidden) showNextCelebration();
}

/* ---------- Coffres et tenue ---------- */

function outfitSvg(outfit, pose = 'idle') {
  return mascotSvg(myAvatar(), figureBelt(), outfit, pose, 'Ton personnage');
}
function chestSvg() {
  return '<svg viewBox="0 0 96 80" class="chest-svg" aria-hidden="true">'
    + '<path d="M10 34 V26 C10 14 18 8 30 8 H66 C78 8 86 14 86 26 V34 Z" fill="#2457c5"/>'
    + '<path d="M10 34 V26 C10 14 18 8 30 8 H66 C78 8 86 14 86 26 V28 H10 Z" fill="#6f97ea" opacity=".5"/>'
    + '<rect x="10" y="34" width="76" height="38" rx="4" fill="#f0c46c"/>'
    + '<rect x="10" y="60" width="76" height="12" rx="4" fill="#d9a548"/>'
    + '<path d="M28 8 V72 M68 8 V72" stroke="#c48f2e" stroke-width="5"/>'
    + '<rect x="40" y="28" width="16" height="20" rx="4" fill="#ffffff"/>'
    + '<circle cx="48" cy="37" r="3" fill="#0f1022"/><rect x="47" y="38" width="2" height="5" fill="#0f1022"/></svg>';
}

function chestCard() {
  const s = loadChests();
  const n = chestsToOpen();
  const daily = dailyChestReady(s);
  const card = el('div', 'card chest-card' + (n ? ' ready' : ''));
  const art = el('div', 'chest-art');
  art.innerHTML = chestSvg();
  card.append(art);
  const body = el('div', 'chest-body');
  const title = daily ? (n > 1 ? `Coffre du jour + ${n - 1} à ouvrir` : 'Ton coffre du jour est prêt') : n ? `${n} coffre${n > 1 ? 's' : ''} à ouvrir` : 'Coffre du jour ouvert';
  body.append(el('p', 'chest-title', title));
  body.append(el('p', 'muted small', daily || n
    ? `Un coffre gratuit chaque jour, plus un par défi, tournoi ou mission réussi. ${ownedItems(s).length} / ${COSMETICS.length} objets.`
    : `Reviens demain pour le suivant. ${ownedItems(s).length} / ${COSMETICS.length} objets.`));
  const left = pityLeft(s);
  const pity = el('p', 'chest-pity', `Légendaire garanti dans ${left.legendaire} objet${left.legendaire > 1 ? 's' : ''}`);
  pity.dataset.rarity = 'legendaire';
  body.append(pity);
  card.append(body);
  const info = el('button', 'odds-info', '!');
  info.type = 'button';
  info.id = 'oddsInfo';
  info.setAttribute('aria-label', 'Voir les raretés');
  info.setAttribute('aria-expanded', 'false');
  info.setAttribute('aria-controls', 'oddsPanel');
  card.append(info, oddsPanel(s));
  if (n) {
    const btn = iconEl('button', 'btn btn-primary chest-btn', 'coffre', daily ? 'Ouvrir le coffre du jour' : 'Ouvrir un coffre');
    btn.id = 'openChestBtn';
    btn.type = 'button';
    btn.addEventListener('click', openChest);
    card.append(btn);
  }
  return card;
}

// Les raretés, derrière le petit « ! » de la carte coffre : chances, collection, garantie.
function oddsPanel(s) {
  const panel = el('div', 'odds-panel');
  panel.id = 'oddsPanel';
  panel.hidden = true;
  panel.append(el('p', 'odds-title', 'Raretés des coffres'));
  panel.append(el('p', 'muted small', `Un coffre donne des pièces, et parfois un objet : ${CHEST_ITEM_ODDS.won} % de chances pour un coffre gagné, ${CHEST_ITEM_ODDS.daily} % pour celui du jour. Tes ${FIRST_ITEMS} premiers objets sont garantis.`));
  panel.append(el('p', 'small', 'Quand un objet sort :'));
  const mine = ownedItems(s);
  const list = el('ul', 'odds-list');
  for (const r of [...RARITIES].reverse()) {
    const all = COSMETICS.filter((i) => i.rarity === r.id);
    const li = el('li');
    li.dataset.rarity = r.id;
    li.append(el('span', 'rarity-tag', r.name), el('span', 'odds-pct', `${CHEST_ODDS[r.id]} %`), el('span', 'odds-own muted', `${all.filter((i) => mine.includes(i.id)).length}/${all.length}`));
    list.append(li);
  }
  panel.append(list);
  const left = pityLeft(s);
  panel.append(el('p', 'muted small', `Garantie : un épique ou mieux dans ${left.epique} objet${left.epique > 1 ? 's' : ''} au plus tard, un légendaire dans ${left.legendaire}. Jamais un objet que tu as déjà : sinon, des pièces.`));
  return panel;
}

// Trophées : un par tournoi du mois gagné.
function trophyCard() {
  const won = monthsWon(settings, loadHistory(), loadMats(), new Date());
  const card = el('div', 'card trophy-card');
  card.append(el('h2', null, `Trophées · ${won.length}`));
  if (!won.length) {
    const q = monthlyQuest(settings, loadHistory(), loadMats(), new Date());
    card.append(el('p', 'muted small', `Gagne ton premier tournoi du mois : ${q.target} jours actifs dans le mois.`));
    return card;
  }
  const list = el('div', 'trophies');
  for (const m of won.slice().reverse()) {
    const [y, mo] = m.split('-').map(Number);
    list.append(iconEl('span', 'trophy', 'record', `${MONTH_NAMES[mo - 1]} ${y}`));
  }
  card.append(list);
  return card;
}

// Boutique : les pièces (1 pour 50 XP, plus les doublons et les pièces achetées) achètent tenues, accessoires,
// couleurs rares, animations de victoire et titres. Aperçu : mon perso qui porte l'objet.
const SHOP_TABS = [['offres', 'Offres'], ['coins', 'Pièces'], ['premium', 'Pro'], ['gi', 'Kimonos'], ['nogi', 'No-gi'], ['acc', 'Accessoires'], ['color', 'Couleurs'], ['bg', 'Fonds'], ['banner', 'Bannières'], ['frame', 'Cadres'], ['theme', 'Fonds d\'écran'], ['victory', 'Victoires'], ['title', 'Titres']];
let shopTab = 'offres';
let shopConfirm = null;
let offerInfo = null; // offre dont la fiche « i » est ouverte

function shopWallet() {
  let s = loadChests();
  const fresh = ensureOffers(s);
  if (fresh !== s) { s = fresh; saveChests(s); }
  const earned = chestsEarned(settings, loadHistory(), loadMats(), new Date(), loadWeights());
  const xp = gameState(settings, loadHistory(), loadMats(), new Date(), loadWeights()).xp;
  const bought = typeof loadBought === 'function' ? loadBought() : 0;
  return { s, earned, xp, bought, coins: coinsOf(s, earned, xp, bought) };
}

// Tout le catalogue, rangé du plus commun au légendaire.
function shopTabItems(tab) {
  if (tab === 'premium') return PREMIUM_ITEMS;
  const rank = (i) => RARITIES.findIndex((r) => r.id === i.rarity);
  const pick = {
    gi: (i) => i.kind === 'gi' && !i.nogi,
    nogi: (i) => i.kind === 'gi' && i.nogi,
    acc: (i) => i.kind === 'acc' || i.kind === 'band',
    color: (i) => ['hair', 'eyes', 'skin'].includes(i.kind),
  }[tab] || ((i) => i.kind === tab);
  return COSMETICS.filter(pick).sort((a, b) => rank(a) - rank(b));
}

function shopPreview(item) {
  const base = figureOutfit();
  if (item.kind === 'gi') return mascotSvg(myAvatar(), figureBelt(), { ...base, gi: { front: item.front, back: item.back, nogi: !!item.nogi, shorts: item.shorts || null } }, 'idle', item.name);
  if (item.kind === 'acc') return mascotSvg(myAvatar(), figureBelt(), { ...base, acc: item.id }, 'idle', item.name, 'buste');
  if (item.kind === 'band') return mascotSvg(myAvatar(), figureBelt(), { ...base, band: item.color }, 'idle', item.name, 'buste');
  if (item.kind === 'bg') return mascotSvg(myAvatar(), figureBelt(), base, 'idle', item.name);
  if (item.kind === 'banner') return bannerSvg(item.id, item.name);
  if (item.kind === 'frame') return `<div class="frame-preview" role="img" aria-label="${item.name}">${framedAvatar(myMascot('idle', item.name, 'buste'), item.id, myFrameBelt())}</div>`;
  if (item.kind === 'theme') return themeSwatch(item.id, item.name);
  if (item.kind === 'victory') return mascotSvg(myAvatar(), figureBelt(), { ...base, victory: item.id }, 'victoire', item.name);
  return mascotSvg({ ...myAvatar(), [item.kind]: item.id }, figureBelt(), base, 'idle', item.name, 'buste');
}

// Objet possédé : est-il porté (ou appliqué, pour une couleur) ?
function shopWorn(item, s) {
  if (['hair', 'eyes', 'skin'].includes(item.kind)) return myAvatar()[item.kind] === item.id;
  return s[item.kind] === item.id;
}

function shopCard() {
  const { s, coins } = shopWallet();
  const card = el('div', 'card shop-card');
  card.id = 'shopCard';
  const head = el('div', 'shop-head');
  const purse = el('div', 'shop-purse');
  const plus = el('button', 'shop-plus', '+');
  plus.type = 'button';
  plus.dataset.shopTab = 'coins';
  plus.setAttribute('aria-label', 'Acheter des pièces');
  purse.append(iconEl('p', 'shop-coins', 'coffre', fmtCoins(coins)), plus);
  head.append(el('h2', null, 'Boutique'), purse);
  card.append(head, el('p', 'muted small', '1 pièce pour 50 XP. Les coffres en donnent aussi.'));
  const tabs = el('div', 'shop-tabs');
  tabs.setAttribute('role', 'tablist');
  for (const [id, label] of SHOP_TABS) {
    const t = el('button', 'shop-tab', label);
    t.type = 'button';
    t.dataset.shopTab = id;
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-selected', shopTab === id);
    tabs.append(t);
  }
  card.append(tabs);
  if (shopTab === 'offres') { card.append(...offerBlocks(s, coins)); return card; }
  const mine = ownedItems(s);
  const grid = el('ul', shopTab === 'title' ? 'shop-list' : shopTab === 'coins' ? 'pay-grid' : 'shop-grid');
  grid.id = 'shopGrid';
  if (shopTab === 'coins') {
    coinsShop(grid);
  } else if (shopTab === 'title') {
    for (const t of TITLES) {
      const li = el('li');
      li.append(el('span', 'shop-name', t.name));
      const owned = s.titles.includes(t.id);
      const worn = s.title === t.id;
      const btn = el('button', 'chip shop-btn', worn ? 'Porté' : owned ? 'Porter' : shopConfirm === t.id ? 'Confirmer ?' : fmtCoins(t.price));
      btn.type = 'button';
      btn.dataset.title = t.id;
      btn.setAttribute('aria-pressed', String(worn));
      btn.disabled = !owned && coins < t.price;
      li.append(btn);
      grid.append(li);
    }
  } else {
    if (shopTab === 'premium') card.append(el('p', 'muted small shop-premium-note', 'Réservées aux membres Pro, portées tant que l\'abonnement dure. Introuvables dans les coffres.'));
    for (const item of shopTabItems(shopTab)) {
      const owned = mine.includes(item.id);
      if (item.premium && !owned) {
        const li = el('li', 'shop-item is-premium');
        li.dataset.rarity = item.rarity;
        const fig = el('div', 'shop-figure');
        fig.dataset.rarity = item.rarity;
        fig.innerHTML = shopPreview(item);
        if (item.kind === 'banner') fig.classList.add('is-banner');
        const btn = iconEl('button', 'btn btn-small btn-primary shop-buy', 'cadenas', 'Pro');
        btn.type = 'button';
        btn.dataset.premium = 'outfits';
        li.append(fig, el('p', 'shop-name', item.name), el('p', 'rarity-tag', 'Pro'), btn, previewBtn(item.id));
        grid.append(li);
        continue;
      }
      const worn = owned && shopWorn(item, s);
      const li = el('li', `shop-item${owned ? ' is-owned' : ''}${worn ? ' is-worn' : ''}`);
      li.dataset.rarity = item.rarity;
      const fig = el('div', 'shop-figure');
      fig.dataset.rarity = item.rarity;
      fig.innerHTML = shopPreview(item);
      if (item.kind === 'banner') fig.classList.add('is-banner');
      if (item.kind === 'bg') fig.dataset.bg = item.id;
      const btn = el('button', `btn btn-small ${owned ? 'btn-ghost' : 'btn-primary'} shop-buy`,
        worn ? 'Porté' : owned ? (['hair', 'eyes', 'skin'].includes(item.kind) ? 'Appliquer' : 'Porter') : shopConfirm === item.id ? 'Confirmer ?' : fmtCoins(item.price));
      btn.type = 'button';
      btn.dataset.item = item.id;
      btn.setAttribute('aria-pressed', String(worn));
      btn.disabled = !owned && coins < item.price;
      li.append(fig, el('p', 'shop-name', item.name), el('p', 'rarity-tag', item.premium ? 'Pro' : rarityInfo(item.rarity).name), btn);
      if (!owned) li.append(previewBtn(item.id));
      grid.append(li);
    }
  }
  card.append(grid);
  return card;
}

/* ---------- Offres du jour ---------- */

const KIND_LABELS = { band: 'Bandeau', bg: 'Fond', acc: 'Accessoire', hair: 'Couleur de cheveux', eyes: 'Couleur des yeux', skin: 'Couleur de peau', victory: 'Animation de victoire' };
const kindLabel = (item) => (item.kind === 'gi' ? (item.nogi ? 'Tenue no-gi' : 'Kimono') : KIND_LABELS[item.kind] || 'Objet');

function untilMidnight(now = new Date()) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const min = Math.max(1, Math.ceil((end - now) / 60000));
  return min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`;
}

function offerBlocks(s, coins) {
  const premium = typeof premiumActive === 'function' && premiumActive();
  const mine = ownedItems(s);
  const nodes = [el('p', 'muted small offer-timer', `Nouvelles offres dans ${untilMidnight()}.`)];
  for (const [which, title] of [['reg', 'Offres du jour'], ['pro', 'Offres Pro']]) {
    const head = el('div', 'offer-head');
    const h = el('h3', 'offer-title');
    if (which === 'pro' && !premium) h.append(icon('cadenas', 'premium-lock'), document.createTextNode(' '));
    h.append(document.createTextNode(title));
    const confirm = shopConfirm === 'reroll-' + which;
    const rr = el('button', 'chip offer-reroll', confirm ? 'Confirmer ?' : `↻ ${OFFER_REROLL}`);
    rr.type = 'button';
    rr.dataset.reroll = which;
    rr.setAttribute('aria-label', confirm ? `Confirmer : d'autres offres pour ${fmtCoins(OFFER_REROLL)}` : `D'autres offres pour ${fmtCoins(OFFER_REROLL)}`);
    rr.disabled = coins < OFFER_REROLL || (which === 'pro' && !premium);
    head.append(h, rr);
    nodes.push(head);
    if (which === 'pro') nodes.push(el('p', 'muted small', premium ? 'Des objets plus rares, à -40 ou -50 %, pour les membres Pro.' : 'Des objets plus rares, à -40 ou -50 %. Réservées aux membres Pro.'));
    const grid = el('ul', 'shop-grid offer-grid');
    grid.dataset.offers = which;
    for (const o of s.offers[which]) {
      const item = shopItem(o.id);
      const price = offerPrice(o.id, o.off);
      const owned = mine.includes(o.id);
      const worn = owned && shopWorn(item, s);
      const li = el('li', `shop-item offer${owned ? ' is-owned' : ''}${worn ? ' is-worn' : ''}`);
      li.dataset.rarity = item.rarity;
      const info = el('button', 'offer-i', 'i');
      info.type = 'button';
      info.dataset.offerInfo = o.id;
      info.setAttribute('aria-label', `En savoir plus : ${item.name}`);
      info.setAttribute('aria-expanded', String(offerInfo === o.id));
      const fig = el('div', 'shop-figure');
      fig.dataset.rarity = item.rarity;
      fig.innerHTML = shopPreview(item);
      if (item.kind === 'banner') fig.classList.add('is-banner');
      if (item.kind === 'bg') fig.dataset.bg = item.id;
      li.append(el('span', 'offer-off', `-${o.off} %`), info, fig, el('p', 'shop-name', item.name), el('p', 'rarity-tag', rarityInfo(item.rarity).name));
      if (offerInfo === o.id) li.append(el('p', 'muted small offer-info', `${kindLabel(item)}. Prix normal : ${fmtCoins(item.price)}. ${['hair', 'eyes', 'skin'].includes(item.kind) ? 'S\'applique à ton perso.' : 'Se porte tout de suite.'}`));
      let btn;
      if (owned) {
        btn = el('button', 'btn btn-small btn-ghost shop-buy', worn ? 'Porté' : (['hair', 'eyes', 'skin'].includes(item.kind) ? 'Appliquer' : 'Porter'));
        btn.dataset.item = o.id;
        btn.setAttribute('aria-pressed', String(worn));
      } else if (which === 'pro' && !premium) {
        btn = iconEl('button', 'btn btn-small btn-primary shop-buy', 'cadenas', 'Pro');
        btn.dataset.premium = 'offers';
      } else {
        li.append(el('p', 'offer-was', fmtCoins(item.price)));
        btn = el('button', 'btn btn-small btn-primary shop-buy', shopConfirm === o.id ? 'Confirmer ?' : fmtCoins(price));
        btn.dataset.offer = o.id;
        btn.disabled = coins < price;
      }
      btn.type = 'button';
      li.append(btn);
      if (!owned) {
        const peek = previewBtn(o.id);
        peek.dataset.previewOffer = which;
        li.append(peek);
      }
      grid.append(li);
    }
    if (!s.offers[which].length) nodes.push(el('p', 'muted small', 'Tu as déjà tout ce qu\'il y avait à proposer ici.'));
    nodes.push(grid);
  }
  nodes.push(...boostBlocks(s, coins));
  return nodes;
}

// Gourde dessinée (x2 violette, x3 dorée).
function boostSvg(mult) {
  const c = mult === 3 ? '#f0c46c' : '#5b8def';
  return `<svg viewBox="0 0 80 100" class="boost-svg" aria-hidden="true"><rect x="31" y="6" width="18" height="12" rx="3" fill="#2b2550" stroke="#0f1022" stroke-width="3"/>`
    + `<path d="M26 22h28l6 14v50a8 8 0 0 1-8 8H28a8 8 0 0 1-8-8V36z" fill="${c}" stroke="#0f1022" stroke-width="4" stroke-linejoin="round"/>`
    + `<rect x="24" y="44" width="32" height="26" rx="5" fill="#0f1022" opacity=".85"/>`
    + `<text x="40" y="63" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="20" fill="${c}">×${mult}</text></svg>`;
}

function boostBlocks(s, coins) {
  const head = el('div', 'offer-head');
  head.append(el('h3', 'offer-title', 'Boosts'));
  const nodes = [head, el('p', 'muted small', s.boostOn
    ? `Gourde ×${s.boostOn} bue : ta prochaine séance de prépa ou de JJB compte ${s.boostOn === 3 ? 'triple' : 'double'}.`
    : 'Achète une gourde, garde-la, et bois-la avant une grosse séance : elle compte double ou triple.')];
  const grid = el('ul', 'shop-grid boost-grid');
  for (const [id, b] of Object.entries(BOOSTS)) {
    const li = el('li', 'shop-item boost-item');
    li.dataset.boost = id;
    const fig = el('div', 'shop-figure boost-figure');
    fig.innerHTML = boostSvg(b.mult);
    const have = s.boosts[id];
    li.append(fig, el('p', 'shop-name', b.name), el('p', 'rarity-tag boost-stock', have ? `En réserve : ${have}` : 'Consommable'));
    const buy = el('button', 'btn btn-small btn-primary shop-buy', shopConfirm === 'boost-' + id ? 'Confirmer ?' : fmtCoins(b.price));
    buy.type = 'button';
    buy.dataset.boostBuy = id;
    buy.disabled = coins < b.price;
    li.append(buy);
    if (have) {
      const use = el('button', 'btn btn-small boost-use', 'Boire');
      use.type = 'button';
      use.dataset.boostUse = id;
      use.disabled = !!s.boostOn;
      li.append(use);
    }
    grid.append(li);
  }
  nodes.push(grid);
  const offer = restoreOffer(loadHistory(), loadMats(), settings, new Date());
  if (offer) {
    const card = el('div', 'restore-card');
    card.id = 'restoreCard';
    const txt = el('div');
    txt.append(el('p', 'shop-name', 'Rallumer la flamme'), el('p', 'muted small', `Ta flamme s'est éteinte\u00a0: rattrape ${offer.days.length > 1 ? `les ${offer.days.length} derniers jours ratés` : 'le jour raté'} et repars à ${offer.streak} jours.`));
    const fl = el('div', 'restore-flame');
    fl.innerHTML = flameSvg(flameTier(offer.streak));
    const btn = el('button', 'btn btn-small btn-primary shop-buy', shopConfirm === 'restore' ? 'Confirmer ?' : fmtCoins(offer.price));
    btn.type = 'button';
    btn.dataset.restore = '1';
    btn.disabled = coins < offer.price;
    card.append(fl, txt, btn);
    nodes.push(card);
  }
  return nodes;
}

// Un clic dans les boosts : acheter (en deux temps), boire, rallumer la flamme (en deux temps).
function boostClick(e) {
  const buy = e.target.closest('[data-boost-buy]');
  const use = e.target.closest('[data-boost-use]');
  const restore = e.target.closest('[data-restore]');
  const btn = buy || use || restore;
  if (!btn) return false;
  if (btn.disabled) return true;
  const { s, earned, xp, bought } = shopWallet();
  if (use) {
    const next = activateBoost(s, use.dataset.boostUse);
    if (next) { saveChests(next); unlockSound(); playSfx('coin'); toast(`Gourde bue : ta prochaine activité compte ${next.boostOn === 3 ? 'triple' : 'double'} !`); }
    refreshShop();
    return true;
  }
  const key = buy ? 'boost-' + buy.dataset.boostBuy : 'restore';
  if (shopConfirm !== key) { shopConfirm = key; playSfx('click'); refreshShop(); return true; }
  shopConfirm = null;
  if (buy) {
    const next = buyBoost(s, earned, xp, buy.dataset.boostBuy, bought);
    if (next) { saveChests(next); unlockSound(); playSfx('coin'); toast(`Acheté : ${BOOSTS[buy.dataset.boostBuy].name}`); }
  } else {
    const offer = restoreOffer(loadHistory(), loadMats(), settings, new Date());
    const next = offer && buyRestore(s, earned, xp, offer.price, bought);
    if (next) {
      saveChests(next);
      settings.flameRepairs = [...(settings.flameRepairs || []), ...offer.days];
      saveSettings();
      unlockSound();
      playSfx('exploit');
      toast(`Flamme rallumée : ${offer.streak} jours d'affilée !`);
    }
  }
  refreshShop();
  return true;
}

// Un clic dans les offres du jour : fiche, autres offres (en deux temps), achat (en deux temps).
function offerClick(e) {
  const info = e.target.closest('[data-offer-info]');
  if (info) { offerInfo = offerInfo === info.dataset.offerInfo ? null : info.dataset.offerInfo; playSfx('click'); refreshShop(); return true; }
  const rr = e.target.closest('[data-reroll]');
  const buy = e.target.closest('[data-offer]');
  if (!rr && !buy) return false;
  if ((rr || buy).disabled) return true;
  const key = rr ? 'reroll-' + rr.dataset.reroll : buy.dataset.offer;
  if (shopConfirm !== key) { shopConfirm = key; playSfx('click'); refreshShop(); return true; }
  shopConfirm = null;
  if (buy) { purchaseOffer(key); refreshShop(); return true; }
  const { s, earned, xp, bought } = shopWallet();
  const next = rerollOffers(s, rr.dataset.reroll, earned, xp, bought);
  if (!next) { refreshShop(); return true; }
  saveChests(next);
  unlockSound();
  playSfx('coin');
  toast('Nouvelles offres !');
  refreshShop();
  return true;
}

// Achat confirmé d'une offre du jour, au prix réduit (depuis les offres ou l'aperçu). Renvoie true si c'est acheté.
function purchaseOffer(id) {
  const { s, earned, xp, bought } = shopWallet();
  const next = buyOffer(s, earned, xp, id, bought, typeof premiumActive === 'function' && premiumActive());
  if (!next) return false;
  saveChests(next);
  unlockSound();
  playSfx('coin');
  const item = shopItem(id);
  if (['hair', 'eyes', 'skin'].includes(item.kind)) { settings.avatar = { ...myAvatar(), [item.kind]: id }; saveSettings(); }
  toast(`Acheté : ${item.name}`);
  return true;
}

// Achat confirmé d'un cosmétique (depuis la boutique ou l'aperçu). Renvoie true si c'est acheté.
function purchaseCosmetic(id) {
  const { s, earned, xp, bought } = shopWallet();
  const next = buyItem(s, earned, xp, id, bought);
  if (!next) return false;
  saveChests(next);
  const item = shopItem(id);
  if (['hair', 'eyes', 'skin'].includes(item.kind)) { settings.avatar = { ...myAvatar(), [item.kind]: id }; saveSettings(); }
  unlockSound();
  playSfx('coin');
  toast(`Acheté : ${item.name}`);
  return true;
}

// Bouton « Aperçu » sous un cosmétique.
function previewBtn(id) {
  const b = el('button', 'shop-peek', 'Aperçu');
  b.type = 'button';
  b.dataset.preview = id;
  return b;
}

// Un clic dans la boutique : onglet, aperçu, achat (en deux temps), porter ou retirer.
function shopClick(e) {
  const peek = e.target.closest('[data-preview]');
  if (peek) {
    const which = peek.dataset.previewOffer;
    if (!which) { openShopPreview(peek.dataset.preview); return; }
    const o = loadChests().offers[which].find((x) => x.id === peek.dataset.preview);
    const locked = which === 'pro' && !(typeof premiumActive === 'function' && premiumActive());
    openShopPreview(o.id, { price: offerPrice(o.id, o.off), locked });
    return;
  }
  const tab = e.target.closest('[data-shop-tab]');
  if (tab) { shopTab = tab.dataset.shopTab; shopConfirm = null; refreshShop(); return; }
  if (offerClick(e)) return;
  if (boostClick(e)) return;
  const pack = e.target.closest('[data-pack]');
  if (pack) { if (!pack.disabled) buyPack(pack.dataset.pack); return; }
  const check = e.target.closest('#payConsent, #payParent');
  if (check) { payForm[check.id === 'payConsent' ? 'consent' : 'parent'] = check.checked; refreshShop(); return; }
  // Seulement les boutons de la boutique : les écrans ont aussi un data-title (leur titre).
  const btn = e.target.closest('button[data-item], button[data-title]');
  if (!btn || btn.disabled) return;
  const { s, earned, xp, bought } = shopWallet();
  const id = btn.dataset.item || btn.dataset.title;
  const isTitle = !!btn.dataset.title;
  const owned = isTitle ? s.titles.includes(id) : ownedItems(s).includes(id);
  if (!owned) {
    if (shopConfirm !== id) { shopConfirm = id; playSfx('click'); refreshShop(); return; }
    shopConfirm = null;
    if (isTitle) {
      const next = buyTitle(s, earned, id, xp, bought);
      if (!next) { refreshShop(); return; }
      saveChests(next);
      unlockSound();
      playSfx('coin');
      toast(`Acheté : ${TITLES.find((t) => t.id === id).name}`);
    } else if (!purchaseCosmetic(id)) { refreshShop(); return; }
  } else if (isTitle) {
    s.title = s.title === id ? null : id;
    saveChests(s);
    playSfx('click');
  } else {
    const item = shopItem(id);
    if (['hair', 'eyes', 'skin'].includes(item.kind)) {
      const free = { hair: DEFAULT_AVATAR.hair, eyes: DEFAULT_AVATAR.eyes, skin: DEFAULT_AVATAR.skin };
      const cur = myAvatar();
      settings.avatar = { ...cur, [item.kind]: cur[item.kind] === id ? free[item.kind] : id };
      saveSettings();
    } else {
      s[item.kind] = s[item.kind] === id ? null : id;
      saveChests(s);
    }
    playSfx('click');
  }
  renderProfile();
  if (typeof renderCoach === 'function') renderCoach(new Date());
}

// Redessine seulement la boutique (garde la position dans la page).
function refreshShop() {
  const old = document.getElementById('shopCard');
  if (old) old.replaceWith(shopCard());
  // le héros suit : nouvelle tenue, bourse à jour
  const hero = document.querySelector('#profile .profile-hero');
  if (hero) hero.replaceWith(profileHero(gameState(settings, loadHistory(), loadMats(), new Date(), loadWeights())));
}

function outfitCard() {
  const s = loadChests();
  const card = el('div', 'card outfit-card');
  card.append(el('h2', null, 'Ma tenue'));
  const fig = el('div', 'outfit-figure');
  fig.innerHTML = outfitSvg(chestOutfit(s));
  fig.dataset.rarity = bestRarity(s, myAvatar());
  setFigureBg(fig, chestOutfit(s));
  card.append(fig);
  // Garde-robe : objets des coffres et de la boutique, côte à côte.
  const owned = ownedItems(s).map(shopItem).filter((it) => WEARABLE.includes(it.kind));
  const row = (label, kind, none) => {
    card.append(el('p', 'muted small', label));
    const chips = el('div', 'chips');
    for (const [id, name, rarity] of [[null, none, null], ...owned.filter((u) => u.kind === kind).map((u) => [u.id, u.name, u.rarity])]) {
      const c = el('button', 'chip', name);
      if (rarity) c.dataset.rarity = rarity;
      c.type = 'button';
      c.dataset.outfit = kind;
      c.setAttribute('aria-pressed', String(s[kind] === id));
      c.addEventListener('click', () => {
        const cur = loadChests();
        cur[kind] = id;
        saveChests(sanitizeChests(cur));
        renderProfile();
      });
      chips.append(c);
    }
    card.append(chips);
  };
  row('Tenue', 'gi', 'Kimono blanc');
  row('Bandeau', 'band', 'Aucun');
  if (owned.some((u) => u.kind === 'bg')) row('Fond', 'bg', 'Classique');
  if (owned.some((u) => u.kind === 'banner')) row('Bannière', 'banner', 'Aucune');
  if (owned.some((u) => u.kind === 'frame')) row('Cadre', 'frame', 'Aucun');
  if (owned.some((u) => u.kind === 'theme')) row('Fond d\'écran', 'theme', 'Gris (classique)');
  if (owned.some((u) => u.kind === 'acc')) row('Accessoire', 'acc', 'Aucun');
  if (owned.some((u) => u.kind === 'victory')) row('Victoire', 'victory', 'Classique');
  if (!owned.length) card.append(el('p', 'muted small', 'Ouvre des coffres pour débloquer des kimonos, des bandeaux et des fonds.'));
  return card;
}

// Ouverture d'un coffre : il tremble de plus en plus fort sur un roulement de tambour, puis s'ouvre.
let chestOpening = false;
function openChest() {
  if (!chestsToOpen() || chestOpening) return;
  unlockSound(); // l'appui sur le bouton autorise le son
  const s = loadChests();
  const opened = openChestState(s, { daily: dailyChestReady(s) });
  if (reducedMotion()) {
    revealChest(opened);
    return;
  }
  chestOpening = true;
  document.getElementById('openChestBtn').disabled = true;
  const svg = document.querySelector('.chest-card .chest-svg');
  if (svg) svg.classList.add('opening');
  playSfx('drum');
  spinWheel(opened.result, () => {
    chestOpening = false;
    revealChest(opened);
  });
}

// La roulette : les cases de rareté défilent sous le repère, ralentissent avec un tic à chaque case,
// et s'arrêtent sur la rareté déjà tirée ou sur les pièces (parfois au ras d'une case dorée).
const WHEEL_MS = 4200;
function spinWheel({ rarity, coins }, done) {
  const w = wheelStrip(rarity);
  const box = el('div', 'loot');
  box.id = 'loot';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Ouverture du coffre');
  const card = el('div', 'loot-card');
  const win = el('div', 'loot-window');
  const strip = el('div', 'loot-strip');
  w.tiles.forEach((r, i) => {
    const t = el('div', 'loot-tile', r === 'pieces' ? 'Pièces' : rarityInfo(r).name);
    t.dataset.rarity = r;
    if (i === w.stop) t.id = 'lootHit';
    strip.append(t);
  });
  win.append(strip, el('div', 'loot-marker'));
  const note = el('p', 'loot-note', 'Le coffre s\'ouvre…');
  note.setAttribute('aria-live', 'polite');
  card.append(win, note);
  box.append(card);
  document.body.append(box);
  const tile = strip.firstElementChild.getBoundingClientRect().width + 8; // largeur + écart
  const center = win.clientWidth / 2;
  const target = center - (w.stop + 0.5 + w.offset) * tile;
  const start = center - tile * 2;
  const t0 = performance.now();
  let last = -1;
  const frame = (now) => {
    const k = Math.min(1, (now - t0) / WHEEL_MS);
    const ease = 1 - (1 - k) ** 4;
    const x = start + (target - start) * ease;
    strip.style.transform = `translateX(${x}px)`;
    const idx = Math.floor((center - x) / tile);
    if (idx !== last) { last = idx; playSfx('tick'); }
    if (k < 1) { requestAnimationFrame(frame); return; }
    strip.children[w.stop].classList.add('is-hit');
    if (w.nearMiss) { note.textContent = 'Juste à côté du légendaire !'; playSfx('miss'); } else note.textContent = rarity === 'pieces' ? `+${fmtCoins(coins)} !` : `${rarityInfo(rarity).name} !`;
    box.dataset.rarity = rarity;
    setTimeout(() => { box.remove(); done(); }, w.nearMiss ? 1300 : 900);
  };
  requestAnimationFrame(frame);
}

function revealChest({ state, result }) {
  saveChests(sanitizeChests(state));
  if (result.rarity === 'pieces') {
    celebrateQueue.push({ kind: 'coins', title: `+${fmtCoins(result.coins)} !`, text: 'Elles sont dans ta bourse.' });
    showNextCelebration();
    playSfx('coin');
    renderProfile();
    renderChestDot();
    if (typeof renderCoach === 'function') renderCoach(new Date());
    return;
  }
  const r = rarityInfo(result.rarity);
  const item = result.item && shopItem(result.item);
  // une couleur rare sortie du coffre s'applique tout de suite au perso
  if (item && ['hair', 'eyes', 'skin'].includes(item.kind)) {
    settings.avatar = { ...myAvatar(), [item.kind]: item.id };
    saveSettings();
  }
  const text = item
    ? `${item.name} débloqué${['gi', 'band', 'bg', 'acc'].includes(item.kind) ? '. Ton perso le porte déjà.' : item.kind === 'victory' ? '. Ta nouvelle victoire est prête.' : ' et appliqué à ton perso.'}`
    : `Tu as déjà tous les objets ${r.name.toLowerCase()}s : +${fmtCoins(result.coins)}.`;
  celebrateQueue.push({ kind: 'chest', title: `${r.name} !`, text, outfit: chestOutfit(loadChests()), rarity: result.rarity });
  showNextCelebration();
  if (result.rarity === 'epique' || result.rarity === 'legendaire') playSfx('exploit');
  renderProfile();
  renderChestDot();
  if (typeof renderCoach === 'function') renderCoach(new Date());
}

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
  const figBox = document.getElementById('celebrateFigure');
  // Coffre : la nouvelle tenue ; ceinture : le personnage avec sa nouvelle ceinture.
  const recapBox = document.getElementById('celebrateRecap');
  recapBox.hidden = item.kind !== 'recap';
  box.classList.toggle('is-recap', item.kind === 'recap');
  if (item.kind === 'recap') recapBox.innerHTML = recapPanels(item.recap);
  const withFigure = item.kind === 'chest' || item.kind === 'belt' || item.kind === 'recap';
  figBox.hidden = !withFigure;
  if (withFigure) {
    const outfit = item.outfit || figureOutfit();
    const happy = item.kind !== 'recap' || item.recap.goalMet;
    figBox.innerHTML = outfitSvg(outfit, happy ? 'victoire' : 'idle');
    setFigureBg(figBox, outfit);
    if (item.rarity) figBox.dataset.rarity = item.rarity; else delete figBox.dataset.rarity;
    if (happy && !reducedMotion()) confetti();
  }
  if (item.rarity) box.dataset.rarity = item.rarity; else delete box.dataset.rarity;
  box.hidden = false;
  box.classList.remove('pop');
  void box.offsetWidth; // relance l'animation
  box.classList.add('pop');
  // Le navigateur refuse de vibrer avant le premier appui (récap affiché à l'ouverture).
  const touched = !navigator.userActivation || navigator.userActivation.hasBeenActive;
  if (navigator.vibrate && touched) navigator.vibrate([60, 40, 120]);
  playJingle(item.kind);
  // La flamme du jour vient de s'allumer ou de grandir.
  if (item.flame) setTimeout(() => playSfx('flame'), 650);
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
  let lastShown = 0;
  let lastTick = 0;
  const step = (now) => {
    const e = Math.min(1, (now - start) / dur);
    const k = 1 - (1 - e) ** 3;
    const shown = Math.round(r.gained * k);
    if (shown !== lastShown && now - lastTick > 55) { playSfx('tick'); lastTick = now; }
    lastShown = shown;
    gain.textContent = '+' + shown;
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
  const colors = ['#5b8def', '#f0c46c', '#4fd6a0', '#ffffff'];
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

function techCollection(cards) {
  const parts = [`${cards.length} carte${cards.length > 1 ? 's' : ''}`];
  for (const r of CARD_RARITIES.slice(1)) {
    const n = cards.filter((c) => c.rarity.id === r.id).length;
    if (n) parts.push(`${n} ${r.label.toLowerCase()}${n > 1 ? 's' : ''}`);
  }
  return parts.join(', ');
}

function renderTechniques() {
  const mats = loadMats();
  const review = new Set(settings.toReview);
  // À revoir d'abord, puis le classement habituel (le tri est stable).
  const cards = techniqueCards(mats).sort((a, b) => review.has(b.key) - review.has(a.key));
  document.getElementById('techEmpty').hidden = cards.length > 0;
  const head = document.getElementById('techCollection');
  head.hidden = !cards.length;
  head.textContent = techCollection(cards);
  document.getElementById('techList').replaceChildren(...cards.map((t) => {
    const d = el('details', `ex hist tech-item tech-card rarity-${t.rarity.id} fam-${t.family.id}`);
    d.dataset.key = t.key;
    d.open = openTechniques.has(t.key);
    d.addEventListener('toggle', () => (d.open ? openTechniques.add(t.key) : openTechniques.delete(t.key)));
    const sum = el('summary');
    sum.append(iconEl('span', 'tech-fam', t.family.icon, t.family.label));
    sum.append(el('span', 'ex-name', t.name));
    const rar = el('span', 'tech-rarity');
    const pips = el('span', 'tech-pips');
    pips.setAttribute('aria-hidden', 'true');
    CARD_RARITIES.forEach((r, i) => pips.append(el('i', i <= CARD_RARITIES.indexOf(t.rarity) ? 'on' : null)));
    rar.append(pips, el('span', null, t.rarity.label));
    sum.append(rar);
    const meta = el('span', 'ex-meta', `${t.count} fois` + (t.next ? ` · encore ${t.next.remaining} pour ${t.next.label}` : ''));
    sum.append(meta);
    if (review.has(t.key)) sum.append(el('span', 'pill tech-pill', 'À revoir'));
    d.append(sum);
    const body = el('div', 'ex-body');
    body.append(el('p', 'muted small', `Dernière fois le ${shortDate(t.last)}`));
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
