'use strict';

/*
  Partie sociale : un pseudo, un code ami (OSS-XXXXXX) à donner à qui on veut, et un classement de la
  semaine entre amis. Il faut un compte (account.js) et la table profiles (supabase/social.sql).
  Ce que voient les amis : pseudo, ceinture, flamme, chiffres de la semaine, médailles, nombre de cartes.
  Jamais : poids, taille, âge, zones sensibles, notes d'entraînement.
*/

const PROFILE_KEY = 'bjjprep.profile';
const FRIENDS_KEY = 'bjjprep.friends';
const STATS_HASH_KEY = 'bjjprep.statsHash';
const PENDING_FRIEND_KEY = 'bjjprep.pendingFriend';
const PUBLISHED_KEY = 'bjjprep.published';
const FEED_KEY = 'bjjprep.feed';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans I, O, 0, 1 : faciles à lire et à dicter

function pseudoOk(v) {
  return /^[A-Za-z0-9_.-]{3,20}$/.test(String(v || ''));
}

function makeFriendCode(rng = Math.random) {
  let s = 'OSS-';
  for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.min(CODE_CHARS.length - 1, Math.floor(rng() * CODE_CHARS.length))];
  return s;
}

// Code tapé à la main (avec ou sans « OSS- ») ou lu dans un lien « #ami=… ».
function friendCodeFrom(text) {
  let s = String(text || '').trim();
  const m = s.match(/[#&?]ami=([^&]+)/);
  if (m) s = decodeURIComponent(m[1]);
  else if (s.startsWith('#')) return null;
  s = s.toUpperCase().replace(/\s+/g, '');
  if (!s.startsWith('OSS-')) s = 'OSS-' + s;
  return /^OSS-[A-Z0-9]{6}$/.test(s) ? s : null;
}

const friendLink = (base, code) => `${base}#ami=${code}`;

// Ce que les amis voient de toi (rien de privé).
function publicStats(s, history, mats, today = new Date(), chests = null) {
  const wk = weekKey(today);
  const todayKey = dateKey(toLocalDate(today));
  const inWeek = (a) => a.date <= todayKey && weekKey(a.date) === wk;
  const hw = history.filter(inWeek);
  const mw = mats.filter(inWeek);
  const state = gameState(s, history, mats, today);
  const flame = dayStreak(history, mats, s, today);
  const cards = techniqueCards(mats);
  const count = (id) => cards.filter((c) => c.rarity.id === id).length;
  const b = state.belt;
  return {
    v: 1,
    week: wk,
    xpWeek: Math.round(hw.reduce((n, h) => n + sessionXP(h) * bonusMult(h.date), 0) + mw.reduce((n, m) => n + matXP(m) * bonusMult(m.date), 0)),
    daysWeek: new Set([...hw, ...mw].map((a) => a.date)).size,
    activitiesWeek: hw.length + mw.length,
    matWeek: mw.reduce((n, m) => n + (m.minutes || 0), 0),
    xp: Math.round(state.xp),
    belt: { step: b.step, belt: b.belt, beltLabel: b.beltLabel, stripes: b.stripes, progress: Math.round(b.progress * 100) / 100 },
    flame: flame.current,
    flameBest: flame.best,
    medals: state.medals.filter((m) => m.earned).map((m) => m.id),
    cards: { total: cards.length, rare: count('rare'), epique: count('epique'), legendaire: count('legendaire') },
    outfit: chests && typeof chestOutfit === 'function' ? chestOutfit(chests) : null,
  };
}

// Classement : seuls les chiffres de la semaine en cours comptent.
function leaderboard(rows, myId, metric, week) {
  const list = rows.map((r) => ({
    id: r.user_id,
    pseudo: r.pseudo,
    stats: r.stats || {},
    value: r.stats && r.stats.week === week ? Number(r.stats[metric]) || 0 : 0,
    me: r.user_id === myId,
  }));
  list.sort((a, b) => b.value - a.value || a.pseudo.localeCompare(b.pseudo, 'fr'));
  list.forEach((r, i) => { r.rank = i > 0 && list[i - 1].value === r.value ? list[i - 1].rank : i + 1; });
  return list;
}

/* ---------- Fil d'activité ---------- */

const FEED_DAYS = 7;
const FLAME_STEPS = [7, 30, 100, 365];

// Ce qui peut aller dans le fil des amis (jamais les notes).
function feedItems(s, history, mats, today = new Date()) {
  const now = today.getTime();
  const recent = (t) => t >= now - FEED_DAYS * 86400e3;
  const items = [];
  for (const h of history) {
    const at = h.finishedAt || h.startedAt;
    if (!recent(at)) continue;
    items.push({
      key: 'h:' + h.id, kind: 'session', at,
      payload: {
        label: h.label || 'Prépa',
        minutes: h.finishedAt ? Math.max(1, Math.round((h.finishedAt - h.startedAt) / 60000)) : null,
        sets: (h.exercises || []).reduce((n, e) => n + (e.log ? e.log.length : 0), 0),
        exercises: (h.exercises || []).length,
      },
    });
  }
  for (const m of mats) {
    if (!recent(m.startedAt)) continue;
    const payload = { minutes: m.minutes, type: m.type };
    for (const k of ['rounds', 'subsFor', 'wins', 'losses', 'medal']) if (m[k] != null) payload[k] = m[k];
    items.push({ key: 'm:' + m.id, kind: 'mat', at: Math.min(m.startedAt, now), payload });
  }
  const state = gameState(s, history, mats, today);
  if (state.belt.step > 0) items.push({ key: 'belt:' + state.belt.step, kind: 'belt', at: now, payload: { beltLabel: state.belt.beltLabel, stripes: state.belt.stripes, belt: state.belt.belt } });
  for (const m of state.medals) if (m.earned) items.push({ key: 'medal:' + m.id, kind: 'medal', at: now, payload: { name: m.name } });
  const flame = dayStreak(history, mats, s, today);
  const start = toLocalDate(today);
  start.setDate(start.getDate() - Math.max(0, flame.current - 1));
  for (const n of FLAME_STEPS) if (flame.current >= n) items.push({ key: `flame:${n}:${dateKey(start)}`, kind: 'flame', at: now, payload: { days: n } });
  return items;
}

// Ce qu'il reste à publier. La première fois, seuls les entraînements des dernières 48 h partent :
// le reste est marqué comme déjà publié (pas de déluge dans le fil des amis).
function activitiesToPublish(items, published, now = Date.now()) {
  if (!published) {
    return {
      publish: items.filter((i) => (i.kind === 'session' || i.kind === 'mat') && i.at >= now - 2 * 86400e3),
      published: items.map((i) => i.key),
    };
  }
  const done = new Set(published);
  const publish = items.filter((i) => !done.has(i.key));
  return { publish, published: [...published, ...publish.map((i) => i.key)].slice(-600) };
}

function durationText(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
const nPlural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
const MEDAL_WORDS = { or: 'médaille d\'or', argent: 'médaille d\'argent', bronze: 'médaille de bronze' };

function activityText(a) {
  const p = a.payload || {};
  if (a.kind === 'mat') {
    const details = [];
    if (p.type === 'compet') {
      if (p.wins) details.push(nPlural(p.wins, 'victoire', 'victoires'));
      if (p.losses) details.push(nPlural(p.losses, 'défaite', 'défaites'));
      if (MEDAL_WORDS[p.medal]) details.push(MEDAL_WORDS[p.medal]);
      return 'était en compétition' + (details.length ? ' : ' + details.join(', ') : '');
    }
    if (p.rounds) details.push(nPlural(p.rounds, 'round', 'rounds'));
    if (p.subsFor) details.push(nPlural(p.subsFor, 'soumission placée', 'soumissions placées'));
    const what = p.type === 'openmat' ? `a fait ${durationText(p.minutes)} d'open mat` : `a fait ${durationText(p.minutes)} de JJB`;
    return what + (details.length ? ' : ' + details.join(', ') : '');
  }
  if (a.kind === 'session') {
    const parts = [nPlural(p.sets || 0, 'série', 'séries')];
    return `a fait sa prépa (${p.label || 'Prépa'}) : ${parts[0]}${p.minutes ? ` en ${p.minutes} min` : ''}`;
  }
  if (a.kind === 'belt') {
    const label = String(p.beltLabel || '').toLowerCase();
    if (!p.stripes) return `passe ceinture ${label}`;
    return `gagne sa ${p.stripes === 1 ? '1re' : p.stripes + 'e'} barrette de ceinture ${label}`;
  }
  if (a.kind === 'medal') return `gagne la médaille « ${p.name} »`;
  if (a.kind === 'flame') return `tient sa flamme depuis ${p.days} jours`;
  if (a.kind === 'challenge') return p.text || 'a relevé un défi';
  return 'a progressé';
}

function timeAgo(t, now = Date.now()) {
  const s = Math.max(0, (now - t) / 1000);
  if (s < 60) return 'à l\'instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 2 * 86400) return 'hier';
  return `il y a ${Math.floor(s / 86400)} jours`;
}

/* ---------- Profil public d'un ami ---------- */

// Ce qu'on affiche sur la fiche d'un ami, à partir de ses chiffres publics.
function friendProfile(stats, week) {
  const st = stats || {};
  const b = st.belt || { beltLabel: 'Blanche', stripes: 0, progress: 0 };
  const label = String(b.beltLabel || 'Blanche').toLowerCase();
  const fresh = st.week === week;
  const n = (k) => (fresh ? st[k] || 0 : 0);
  const names = new Map(MEDALS.map((m) => [m.id, m.name]));
  const c = st.cards || {};
  const extra = [];
  if (c.rare) extra.push(nPlural(c.rare, 'rare', 'rares'));
  if (c.epique) extra.push(nPlural(c.epique, 'épique', 'épiques'));
  if (c.legendaire) extra.push(nPlural(c.legendaire, 'légendaire', 'légendaires'));
  const extraText = extra.length > 1 ? `${extra.slice(0, -1).join(', ')} et ${extra[extra.length - 1]}` : extra[0];
  return {
    belt: `Ceinture ${label}${b.stripes ? `, ${nPlural(b.stripes, 'barrette', 'barrettes')}` : ''}`,
    beltId: b.belt || 'blanche',
    progress: Math.round((b.progress || 0) * 100),
    flame: st.flame ? `Flamme de ${nPlural(st.flame, 'jour', 'jours')}${st.flameBest > st.flame ? ` (record ${st.flameBest})` : ''}` : 'Pas de flamme en ce moment',
    week: [['XP', String(n('xpWeek'))], ['Jours actifs', String(n('daysWeek'))], ['Tatami', durationText(n('matWeek'))]],
    medals: (st.medals || []).filter((id) => names.has(id)).map((id) => names.get(id)),
    cards: c.total ? `${nPlural(c.total, 'carte de technique', 'cartes de techniques')}${extraText ? `, dont ${extraText}` : ''}` : 'Aucune carte de technique',
    xp: st.xp || 0,
  };
}

/* ---------- Serveur ---------- */

const loadProfile = () => readJson(PROFILE_KEY);
const loadFriendsCache = () => readJson(FRIENDS_KEY) || [];

async function socialToken() {
  const s = loadSession();
  if (!s || !s.user) return null;
  return { token: await accessToken(), id: s.user.id };
}

// Mon profil sur le serveur (null si pas encore de pseudo).
async function socialFetchProfile() {
  const t = await socialToken();
  if (!t) return null;
  const rows = await supaFetch(`/rest/v1/profiles?select=user_id,pseudo,friend_code&user_id=eq.${t.id}`, { token: t.token });
  const p = rows && rows[0] ? rows[0] : null;
  writeJson(PROFILE_KEY, p);
  return p;
}

function myPublicStats() {
  return publicStats(settings, loadHistory(), loadMats(), new Date(), loadChests());
}

// Crée le profil ; renvoie un code d'erreur lisible ('pseudo_taken') au lieu de lancer pour les cas prévus.
async function socialCreateProfile(pseudo) {
  const t = await socialToken();
  if (!t) return { error: 'no_session' };
  for (let i = 0; i < 4; i++) {
    try {
      const rows = await supaFetch('/rest/v1/profiles', {
        method: 'POST',
        token: t.token,
        headers: { Prefer: 'return=representation' },
        body: { user_id: t.id, pseudo, friend_code: makeFriendCode(), stats: myPublicStats() },
      });
      writeJson(PROFILE_KEY, { user_id: t.id, pseudo, friend_code: rows[0].friend_code });
      writeJson(STATS_HASH_KEY, null);
      return { ok: true };
    } catch (e) {
      const msg = e.info ? `${e.info.message || ''} ${e.info.details || ''}` : '';
      if (e.status === 409 && /pseudo/i.test(msg)) return { error: 'pseudo_taken' };
      if (e.status === 409 && /friend_code/i.test(msg)) continue; // code déjà pris : on en tire un autre
      if (e.status === 409 && /user_id|pkey/i.test(msg)) { await socialFetchProfile(); return { ok: true }; }
      throw e;
    }
  }
  return { error: 'server' };
}

async function socialRename(pseudo) {
  const t = await socialToken();
  try {
    await supaFetch(`/rest/v1/profiles?user_id=eq.${t.id}`, { method: 'PATCH', token: t.token, body: { pseudo } });
  } catch (e) {
    if (e.status === 409) return { error: 'pseudo_taken' };
    throw e;
  }
  writeJson(PROFILE_KEY, { ...loadProfile(), pseudo });
  return { ok: true };
}

// Envoie mes chiffres publics quand ils ont changé.
async function socialPushStats() {
  const p = loadProfile();
  const t = await socialToken();
  if (!p || !t) return;
  const stats = myPublicStats();
  const hash = payloadHash(stats);
  if (hash === localStorage.getItem(STATS_HASH_KEY)) return;
  await supaFetch(`/rest/v1/profiles?user_id=eq.${t.id}`, { method: 'PATCH', token: t.token, body: { stats, updated_at: new Date().toISOString() } });
  try { localStorage.setItem(STATS_HASH_KEY, hash); } catch { /* pas grave */ }
}

// Moi et mes amis (les règles de la base ne renvoient que ceux-là).
async function socialFetchFriends() {
  const t = await socialToken();
  if (!t) return [];
  const rows = await supaFetch('/rest/v1/profiles?select=user_id,pseudo,stats&order=pseudo', { token: t.token });
  writeJson(FRIENDS_KEY, rows || []);
  return rows || [];
}

// Publie dans mon fil ce qui est nouveau (séances, JJB, ceinture, médailles, flamme).
async function socialPublish() {
  const p = loadProfile();
  const t = await socialToken();
  if (!p || !t) return;
  const items = feedItems(settings, loadHistory(), loadMats(), new Date());
  const { publish, published } = activitiesToPublish(items, readJson(PUBLISHED_KEY), Date.now());
  if (publish.length) {
    await supaFetch('/rest/v1/activities?on_conflict=user_id,key', {
      method: 'POST',
      token: t.token,
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: publish.map((i) => ({ user_id: t.id, key: i.key, kind: i.kind, payload: i.payload, created_at: new Date(i.at).toISOString() })),
    });
  }
  writeJson(PUBLISHED_KEY, published);
}

// Les 50 dernières activités visibles (les miennes et celles de mes amis), avec leurs « Oss ».
async function socialFetchFeed() {
  const t = await socialToken();
  if (!t) return [];
  const rows = await supaFetch('/rest/v1/activities?select=id,user_id,kind,payload,created_at,reactions(user_id)&order=created_at.desc&limit=50', { token: t.token });
  writeJson(FEED_KEY, rows || []);
  return rows || [];
}

async function socialOss(activityId, on) {
  const t = await socialToken();
  if (on) await supaFetch('/rest/v1/reactions', { method: 'POST', token: t.token, headers: { Prefer: 'return=minimal' }, body: { activity_id: activityId, user_id: t.id } });
  else await supaFetch(`/rest/v1/reactions?activity_id=eq.${activityId}&user_id=eq.${t.id}`, { method: 'DELETE', token: t.token });
}

const ADD_FRIEND_ERRORS = {
  not_found: 'Aucun pratiquant avec ce code. Vérifie-le avec ton ami.',
  self: 'C\'est ton propre code !',
  no_profile: 'Choisis d\'abord ton pseudo.',
  too_many: 'Tu as atteint 200 amis.',
  not_authenticated: 'Connecte-toi d\'abord.',
};

async function socialAddFriend(code) {
  const t = await socialToken();
  if (!t) return { error: ADD_FRIEND_ERRORS.not_authenticated };
  const res = await supaFetch('/rest/v1/rpc/add_friend', { method: 'POST', token: t.token, body: { code } });
  if (res && res.error) return { error: ADD_FRIEND_ERRORS[res.error] || 'Impossible d\'ajouter cet ami.' };
  return { ok: true, pseudo: res.pseudo };
}

async function socialRemoveFriend(id) {
  const t = await socialToken();
  await supaFetch('/rest/v1/rpc/remove_friend', { method: 'POST', token: t.token, body: { other: id } });
}

/* ---------- Écran Amis ---------- */

const SOCIAL_METRICS = [['xpWeek', 'XP'], ['daysWeek', 'Jours'], ['activitiesWeek', 'Activités']];
const social = { metric: 'xpWeek', loading: false, error: '' };

function metricText(metric, v) {
  if (metric === 'xpWeek') return `${v} XP`;
  if (metric === 'daysWeek') return `${v} jour${v > 1 ? 's' : ''}`;
  return `${v} activité${v > 1 ? 's' : ''}`;
}

function boardRow(r) {
  const li = el('li', 'board-row' + (r.me ? ' is-me' : '') + (r.rank <= 3 && r.value > 0 ? ` podium-${r.rank}` : ''));
  li.dataset.user = r.id;
  li.tabIndex = 0;
  li.setAttribute('role', 'button');
  li.append(el('span', 'board-rank', String(r.rank)));
  // Pastille : l'initiale entourée de la couleur de sa ceinture.
  const av = el('span', 'board-avatar', r.pseudo.charAt(0));
  av.setAttribute('aria-hidden', 'true');
  if (r.stats.belt && typeof BELT_COLORS === 'object') av.style.setProperty('--belt', BELT_COLORS[r.stats.belt.belt] || BELT_COLORS.blanche);
  li.append(av);
  const who = el('span', 'board-who');
  who.append(el('span', 'board-name', r.me ? `${r.pseudo} (toi)` : r.pseudo));
  const sub = [];
  if (r.stats.belt) sub.push(String(r.stats.belt.beltLabel || ''));
  if (r.stats.flame) sub.push(`flamme ${r.stats.flame} j`);
  who.append(el('span', 'board-sub', sub.join(', ')));
  li.append(who, el('span', 'board-value', metricText(social.metric, r.value)));
  return li;
}

function feedRow(a, names, myId, now) {
  const li = el('li', 'feed-row');
  li.dataset.activity = a.id;
  li.dataset.user = a.user_id;
  const who = names.get(a.user_id) || { pseudo: '?', stats: {} };
  const av = el('span', 'board-avatar', who.pseudo.charAt(0));
  av.setAttribute('aria-hidden', 'true');
  if (who.stats && who.stats.belt && typeof BELT_COLORS === 'object') av.style.setProperty('--belt', BELT_COLORS[who.stats.belt.belt] || BELT_COLORS.blanche);
  const body = el('div', 'feed-body');
  const line = el('p', 'feed-text');
  line.append(el('strong', null, a.user_id === myId ? `${who.pseudo} (toi)` : who.pseudo), ' ', activityText(a));
  body.append(line, el('span', 'feed-time', timeAgo(Date.parse(a.created_at), now)));
  const oss = a.reactions || [];
  const mine = oss.some((r) => r.user_id === myId);
  let b;
  if (a.user_id === myId) {
    b = el('span', 'oss-count', oss.length ? `Oss ${oss.length}` : '');
  } else {
    b = el('button', 'oss-btn', oss.length ? `Oss ${oss.length}` : 'Oss');
    b.type = 'button';
    b.dataset.oss = a.id;
    b.setAttribute('aria-pressed', mine);
  }
  li.append(av, body, b);
  return li;
}

function feedCard(rows, profile) {
  const card = el('div', 'card social-feed');
  card.append(el('h2', null, 'Fil des amis'));
  const feed = readJson(FEED_KEY) || [];
  if (!feed.length) {
    card.append(el('p', 'muted small', 'Les séances, le JJB et les médailles de tes amis apparaîtront ici. Envoie-leur un « Oss » pour les encourager.'));
    return card;
  }
  const names = new Map(rows.map((r) => [r.user_id, r]));
  const ul = el('ul', 'feed');
  ul.id = 'feed';
  const now = Date.now();
  ul.append(...feed.slice(0, 30).map((a) => feedRow(a, names, profile.user_id, now)));
  card.append(ul);
  return card;
}

// Fiche d'un ami : son personnage, sa ceinture, sa flamme, sa semaine, ses médailles et ses cartes.
function openFriendSheet(userId) {
  const dlg = document.getElementById('friendSheet');
  const profile = loadProfile();
  if (!dlg || !profile) return;
  const isMe = userId === profile.user_id;
  const row = isMe ? { user_id: userId, pseudo: profile.pseudo, stats: myPublicStats() } : loadFriendsCache().find((r) => r.user_id === userId);
  if (!row) return;
  const p = friendProfile(row.stats, weekKey(new Date()));
  const nodes = [];
  const fig = el('div', 'friend-figure');
  fig.innerHTML = `<svg viewBox="0 -28 200 188" class="figure" role="img" aria-label="Personnage de ${row.pseudo}">${figureMarkup(FIGURE_VICTORY, p.beltId, (row.stats && row.stats.outfit) || null)}</svg>`;
  const name = el('h2', 'friend-name', isMe ? `${row.pseudo} (toi)` : row.pseudo);
  name.id = 'friendSheetName';
  name.tabIndex = -1;
  name.autofocus = true; // le focus va sur le nom, pas sur « Fermer » tout en bas
  nodes.push(fig, name);
  if (isMe) nodes.push(el('p', 'muted small friend-note', 'C\'est ce que voient tes amis. Ton poids, ta taille, tes notes et tes zones sensibles restent privés.'));
  const belt = el('div', 'friend-belt');
  belt.style.setProperty('--belt', BELT_COLORS[p.beltId] || BELT_COLORS.blanche);
  belt.append(el('p', 'friend-belt-name', p.belt));
  const bar = el('div', 'friend-bar');
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuenow', p.progress);
  bar.setAttribute('aria-valuemin', 0);
  bar.setAttribute('aria-valuemax', 100);
  bar.setAttribute('aria-label', 'Vers la suite');
  const fill = el('i');
  fill.style.width = `${p.progress}%`;
  bar.append(fill);
  belt.append(bar, el('p', 'muted small', `${p.xp} XP au total`));
  nodes.push(belt, iconEl('p', 'friend-flame', 'flamme', p.flame));
  const wk = el('div', 'friend-week');
  wk.setAttribute('aria-label', 'Cette semaine');
  for (const [k, v] of p.week) {
    const c = el('div', 'friend-stat');
    c.append(el('span', 'friend-stat-v', v), el('span', 'friend-stat-k', k));
    wk.append(c);
  }
  nodes.push(el('h3', 'friend-h', 'Cette semaine'), wk);
  nodes.push(el('h3', 'friend-h', `Médailles (${p.medals.length})`));
  if (p.medals.length) {
    const ul = el('ul', 'friend-medals');
    for (const m of p.medals) ul.append(iconEl('li', 'friend-medal', 'medaille', m));
    nodes.push(ul);
  } else nodes.push(el('p', 'muted small', 'Pas encore de médaille.'));
  nodes.push(iconEl('p', 'friend-cards', 'bibliotheque', p.cards));
  const close = el('button', 'btn btn-primary friend-close', 'Fermer');
  close.type = 'button';
  close.id = 'friendClose';
  nodes.push(close);
  dlg.replaceChildren(...nodes);
  dlg.dataset.user = userId;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

function renderSocial() {
  const box = document.getElementById('social');
  if (!box) return;
  const session = loadSession();
  const profile = loadProfile();
  const nodes = [];
  if (!session || !session.user) {
    const c = el('div', 'card social-gate');
    c.append(el('h2', null, 'Progresse avec tes partenaires'), el('p', 'muted', 'Crée un compte pour ajouter tes amis du club, comparer votre semaine et vous lancer des défis.'));
    const b = el('button', 'btn btn-primary', 'Créer un compte');
    b.type = 'button';
    b.id = 'socialSignup';
    const l = el('button', 'btn', 'Se connecter');
    l.type = 'button';
    l.id = 'socialLogin';
    c.append(b, l);
    nodes.push(c);
  } else if (!profile) {
    const c = el('div', 'card social-gate');
    c.append(el('h2', null, 'Choisis ton pseudo'), el('p', 'muted', 'C\'est le nom que verront tes amis. 3 à 20 caractères : lettres, chiffres, point, tiret.'));
    const input = document.createElement('input');
    input.id = 'pseudoInput';
    input.className = 'social-input';
    input.maxLength = 20;
    input.autocomplete = 'nickname';
    input.autocapitalize = 'off';
    input.spellcheck = false;
    input.placeholder = 'ex. lea_bjj';
    input.value = (session.user.email || '').split('@')[0].replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 20);
    const err = el('p', 'onboard-error');
    err.id = 'pseudoError';
    err.setAttribute('role', 'alert');
    const b = el('button', 'btn btn-primary', 'C\'est mon pseudo');
    b.type = 'button';
    b.id = 'pseudoSave';
    c.append(input, err, b);
    nodes.push(c);
  } else {
    const week = weekKey(new Date());
    let rows = loadFriendsCache();
    if (!rows.some((r) => r.user_id === profile.user_id)) rows = [...rows, { user_id: profile.user_id, pseudo: profile.pseudo, stats: myPublicStats() }];
    else rows = rows.map((r) => (r.user_id === profile.user_id ? { ...r, pseudo: profile.pseudo, stats: myPublicStats() } : r));
    const board = el('div', 'card social-board');
    board.append(el('h2', null, 'Classement de la semaine'));
    const chips = el('div', 'chips social-metrics');
    for (const [k, label] of SOCIAL_METRICS) {
      const c = el('button', 'chip', label);
      c.type = 'button';
      c.dataset.metric = k;
      c.setAttribute('aria-pressed', social.metric === k);
      chips.append(c);
    }
    board.append(chips);
    const ol = el('ol', 'board');
    ol.id = 'board';
    ol.append(...leaderboard(rows, profile.user_id, social.metric, week).map(boardRow));
    board.append(ol);
    const friends = rows.filter((r) => r.user_id !== profile.user_id);
    if (!friends.length) board.append(el('p', 'muted small', 'Tu es seul pour l\'instant : invite un partenaire avec ton code ci-dessous.'));
    if (social.error) board.append(el('p', 'onboard-error', social.error));
    nodes.push(board);
    nodes.push(feedCard(rows, profile));

    const inv = el('div', 'card social-invite');
    inv.append(el('h2', null, 'Ajouter un ami'));
    inv.append(el('p', 'muted small', 'Donne ton code ou ton lien à un partenaire : vous serez amis dès qu\'il l\'utilise.'));
    const code = el('p', 'friend-code', profile.friend_code);
    code.id = 'myFriendCode';
    const share = el('button', 'btn btn-primary', 'Partager mon lien');
    share.type = 'button';
    share.id = 'shareFriendLink';
    inv.append(code, share);
    const row = el('div', 'social-add');
    const input = document.createElement('input');
    input.id = 'friendCodeInput';
    input.className = 'social-input';
    input.placeholder = 'Code d\'un ami (OSS-…)';
    input.autocapitalize = 'characters';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.maxLength = 12;
    const add = el('button', 'btn', 'Ajouter');
    add.type = 'button';
    add.id = 'addFriendBtn';
    row.append(input, add);
    const err = el('p', 'onboard-error');
    err.id = 'friendError';
    err.setAttribute('role', 'alert');
    inv.append(row, err);
    nodes.push(inv);

    if (friends.length) {
      const d = el('details', 'card social-friends');
      d.append(el('summary', null, `Mes amis (${friends.length})`));
      const ul = el('ul', 'friend-list');
      for (const f of friends) {
        const li = el('li');
        const rm = el('button', 'btn btn-small btn-ghost', 'Retirer');
        rm.type = 'button';
        rm.dataset.remove = f.user_id;
        rm.dataset.pseudo = f.pseudo;
        li.append(el('span', null, f.pseudo), rm);
        ul.append(li);
      }
      d.append(ul);
      nodes.push(d);
    }
    const me = el('p', 'muted small social-me');
    me.append(`Ton pseudo : ${profile.pseudo}. `);
    const rn = el('button', 'onboard-link', 'Changer');
    rn.type = 'button';
    rn.id = 'renamePseudo';
    me.append(rn);
    nodes.push(me);
  }
  box.replaceChildren(...nodes);
}

// Rafraîchit depuis le serveur (profil, amis, mes chiffres), puis redessine.
async function refreshSocial() {
  if (!loadSession() || social.loading) return;
  social.loading = true;
  try {
    const p = loadProfile() || await socialFetchProfile();
    if (p) {
      await socialPushStats();
      await socialFetchFriends();
      await socialHandlePending();
      // Le fil ne doit pas bloquer le classement s'il échoue.
      try { await socialPublish(); await socialFetchFeed(); } catch (e) { if (!e.info) throw e; }
    }
    social.error = '';
  } catch (e) {
    social.error = e.info ? 'Le serveur des amis ne répond pas comme prévu.' : 'Pas de connexion : classement de la dernière visite.';
  } finally {
    social.loading = false;
    if (!document.getElementById('view-amis').hidden) renderSocial();
  }
}

// Lien d'invitation ouvert avant d'avoir un compte ou un pseudo : on l'utilise dès que possible.
async function socialHandlePending() {
  const code = localStorage.getItem(PENDING_FRIEND_KEY);
  if (!code || !loadProfile()) return;
  const r = await socialAddFriend(code);
  localStorage.removeItem(PENDING_FRIEND_KEY);
  if (r.ok) {
    toast(`Tu es maintenant ami avec ${r.pseudo}`);
    await socialFetchFriends();
  } else if (!/propre code/.test(r.error)) toast(r.error);
}

// Au lancement : « #ami=OSS-… » dans l'adresse. Renvoie true si un code a été trouvé.
function handleFriendLink() {
  const code = /[#&]ami=/.test(location.hash) ? friendCodeFrom(location.hash) : null;
  if (!/[#&]ami=/.test(location.hash)) return false;
  history.replaceState(null, '', location.pathname + location.search + '#amis');
  if (!code) return false;
  try { localStorage.setItem(PENDING_FRIEND_KEY, code); } catch { /* pas grave */ }
  return true;
}

function initSocialUI() {
  const box = document.getElementById('social');
  box.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('#socialSignup')) openAccountPage('signup');
    else if (t.closest('#socialLogin')) openAccountPage('login');
    else if (t.closest('[data-metric]')) {
      social.metric = t.closest('[data-metric]').dataset.metric;
      renderSocial();
    } else if (t.closest('#pseudoSave')) {
      const pseudo = document.getElementById('pseudoInput').value.trim();
      const err = document.getElementById('pseudoError');
      if (!pseudoOk(pseudo)) { err.textContent = '3 à 20 caractères : lettres sans accent, chiffres, point, tiret ou souligné.'; return; }
      t.disabled = true;
      try {
        const r = await socialCreateProfile(pseudo);
        if (r.error === 'pseudo_taken') { err.textContent = 'Ce pseudo est déjà pris, essaie une variante.'; return; }
        if (r.error) { err.textContent = 'Connecte-toi d\'abord.'; return; }
        toast(`Bienvenue ${pseudo} !`);
        renderSocial();
        refreshSocial();
      } catch (ex) {
        err.textContent = ex.info ? 'Le serveur des amis n\'est pas prêt (script social.sql à lancer dans Supabase ?).' : 'Pas de connexion : réessaie quand tu as du réseau.';
      } finally {
        t.disabled = false;
      }
    } else if (t.closest('#shareFriendLink')) {
      const p = loadProfile();
      const url = friendLink(location.origin + location.pathname, p.friend_code);
      const text = `Ajoute-moi sur BJJ Prep (code ${p.friend_code}) : ${url}`;
      try {
        if (navigator.share) { await navigator.share({ title: 'BJJ Prep', text, url }); return; }
      } catch (ex) { if (ex && ex.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); toast('Lien copié : colle-le dans un message'); } catch { toast(p.friend_code); }
    } else if (t.closest('#addFriendBtn')) {
      const err = document.getElementById('friendError');
      const code = friendCodeFrom(document.getElementById('friendCodeInput').value);
      if (!code) { err.textContent = 'Un code ressemble à OSS-K7P2QX.'; return; }
      t.disabled = true;
      try {
        const r = await socialAddFriend(code);
        if (r.error) { err.textContent = r.error; return; }
        toast(`Tu es maintenant ami avec ${r.pseudo}`);
        await socialFetchFriends();
        renderSocial();
      } catch (ex) {
        err.textContent = ex.info ? 'Impossible d\'ajouter cet ami pour le moment.' : 'Pas de connexion : réessaie quand tu as du réseau.';
      } finally {
        t.disabled = false;
      }
    } else if (t.closest('[data-remove]')) {
      const b = t.closest('[data-remove]');
      if (!confirm(`Retirer ${b.dataset.pseudo} de tes amis ?`)) return;
      try {
        await socialRemoveFriend(b.dataset.remove);
        writeJson(FRIENDS_KEY, loadFriendsCache().filter((r) => r.user_id !== b.dataset.remove));
        renderSocial();
      } catch { toast('Impossible pour le moment'); }
    } else if (t.closest('[data-oss]')) {
      const b = t.closest('[data-oss]');
      const id = Number(b.dataset.oss);
      const on = b.getAttribute('aria-pressed') !== 'true';
      const me = loadSession().user.id;
      const update = (add) => writeJson(FEED_KEY, (readJson(FEED_KEY) || []).map((a) => (a.id !== id ? a : {
        ...a, reactions: add ? [...(a.reactions || []).filter((r) => r.user_id !== me), { user_id: me }] : (a.reactions || []).filter((r) => r.user_id !== me),
      })));
      update(on);
      renderSocial();
      if (on) {
        if (typeof playSfx === 'function') playSfx('coin');
        const nb = document.querySelector(`[data-oss="${id}"]`);
        if (nb) nb.classList.add('oss-pop');
      }
      try { await socialOss(id, on); } catch { update(!on); renderSocial(); toast('Pas de connexion : « Oss » non envoyé'); }
    } else if (t.closest('.board-row, .feed-row .board-avatar, .feed-text strong')) {
      const r = t.closest('[data-user]');
      if (r) openFriendSheet(r.dataset.user);
    } else if (t.closest('#renamePseudo')) {
      const next = prompt('Nouveau pseudo (3 à 20 caractères)', loadProfile().pseudo);
      if (next == null) return;
      const pseudo = next.trim();
      if (!pseudoOk(pseudo)) { toast('Pseudo : 3 à 20 lettres sans accent, chiffres, point ou tiret'); return; }
      try {
        const r = await socialRename(pseudo);
        toast(r.error ? 'Ce pseudo est déjà pris' : 'Pseudo changé ✓');
        renderSocial();
      } catch { toast('Impossible pour le moment'); }
    }
  });
  const dlg = document.getElementById('friendSheet');
  dlg.addEventListener('click', (e) => {
    // Bouton Fermer, ou clic sur le fond (hors de la feuille).
    if (e.target.closest('#friendClose') || e.target === dlg) dlg.close();
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.closest('.board-row')) { e.preventDefault(); openFriendSheet(e.target.closest('.board-row').dataset.user); return; }
    if (e.key !== 'Enter') return;
    if (e.target.id === 'pseudoInput') document.getElementById('pseudoSave').click();
    if (e.target.id === 'friendCodeInput') document.getElementById('addFriendBtn').click();
  });
}

function showSocial() {
  renderSocial();
  refreshSocial();
}
