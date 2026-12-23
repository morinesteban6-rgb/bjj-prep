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
const PUBLIC_FEED_KEY = 'bjjprep.feedPublic';
const MY_POSTS_KEY = 'bjjprep.myPosts';
const DUELS_KEY = 'bjjprep.duels';
const REQUESTS_KEY = 'bjjprep.friendRequests';
const NUDGED_KEY = 'bjjprep.nudged';
const HIDDEN_KEY = 'bjjprep.hiddenPosts';
const HIDDEN_COMMENTS_KEY = 'bjjprep.hiddenComments';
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
    xpWeek: Math.round(hw.reduce((n, h) => n + sessionXP(h) * activityMult(h), 0) + mw.reduce((n, m) => n + matXP(m) * activityMult(m), 0)),
    daysWeek: new Set([...hw, ...mw].map((a) => a.date)).size,
    activitiesWeek: hw.length + mw.length,
    matWeek: mw.reduce((n, m) => n + (m.minutes || 0), 0),
    xp: Math.round(state.xp),
    belt: { step: b.step, belt: b.belt, beltLabel: b.beltLabel, stripes: b.stripes, progress: Math.round(b.progress * 100) / 100 },
    flame: flame.current,
    lastDay: [...history, ...mats].map((a) => a.date).filter((d) => d && d <= todayKey).sort().pop() || null,
    flameBest: flame.best,
    medals: state.medals.filter((m) => m.earned).map((m) => m.id),
    cards: { total: cards.length, rare: count('rare'), epique: count('epique'), legendaire: count('legendaire') },
    outfit: chests && typeof chestOutfit === 'function' ? chestOutfit(chests) : null,
    banner: chests && chests.banner ? chests.banner : null,
    avatar: s.avatar && typeof sanitizeAvatar === 'function' ? sanitizeAvatar(s.avatar, chests && typeof ownedItems === 'function' ? ownedItems(chests) : []) : null,
  };
}

// Classement : seuls les chiffres de la semaine en cours comptent.
// Les chiffres « de la semaine » ne comptent que s'ils sont de cette semaine ; la série et l'XP total, toujours.
const SOCIAL_WEEKLY = ['xpWeek', 'daysWeek', 'activitiesWeek'];
function leaderboard(rows, myId, metric, week) {
  const list = rows.map((r) => ({
    id: r.user_id,
    pseudo: r.pseudo,
    stats: r.stats || {},
    photo: photoPathOk(r.photo) ? r.photo : null,
    value: r.stats && (!SOCIAL_WEEKLY.includes(metric) || r.stats.week === week) ? Number(r.stats[metric]) || 0 : 0,
    me: r.user_id === myId,
  }));
  list.sort((a, b) => b.value - a.value || a.pseudo.localeCompare(b.pseudo, 'fr'));
  list.forEach((r, i) => { r.rank = i > 0 && list[i - 1].value === r.value ? list[i - 1].rank : i + 1; });
  return list;
}

// Photo de profil : « <id du compte>/<nom>.jpg » dans le stockage privé « avatars ».
const PHOTO_SIZE = 256;
function photoPathOk(path) {
  return typeof path === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[a-z0-9]{1,24}\.jpg$/.test(path);
}
// Carré centré dans la photo, réduit à 256 px au plus (jamais agrandi).
function cropSquare(w, h, size = PHOTO_SIZE) {
  const s = Math.min(w, h);
  return { sx: Math.round((w - s) / 2), sy: Math.round((h - s) / 2), s, size: Math.min(size, s) };
}
// Un nouveau nom à chaque photo : l'ancienne ne reste pas en cache chez les amis.
function newPhotoPath(uid, rand = Math.random()) {
  return `${uid}/${Date.now().toString(36)}${Math.floor(rand * 1e6).toString(36)}.jpg`;
}

// Photos de séance : 4 par publication, côté le plus long réduit à 1280 px.
const POST_PHOTO_MAX = 4;
const POST_PHOTO_SIZE = 1280;
function fitBox(w, h, max = POST_PHOTO_SIZE) {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}
function postPhotos(payload) {
  const list = payload && Array.isArray(payload.photos) ? payload.photos : [];
  return list.filter(photoPathOk).slice(0, POST_PHOTO_MAX);
}
function withPostPhoto(payload, path) {
  const list = postPhotos(payload);
  if (list.length >= POST_PHOTO_MAX) return null;
  return { ...payload, photos: [...list, path] };
}
function withoutPostPhoto(payload, path) {
  return { ...payload, photos: postPhotos(payload).filter((p) => p !== path) };
}
// Nouveau post façon story : une séance à partager (ou rien), des photos, une légende courte.
const CAPTION_MAX = 140;
function buildPost(item, photos, caption, now = Date.now(), rand = Math.random()) {
  const payload = item ? { ...item.payload } : {};
  const text = String(caption || '').replace(/\s+/g, ' ').trim().slice(0, CAPTION_MAX);
  if (text) payload.caption = text;
  const list = (photos || []).filter(photoPathOk).slice(0, POST_PHOTO_MAX);
  if (list.length) payload.photos = list;
  return {
    key: item ? item.key : `p:${now.toString(36)}${Math.floor(rand * 1e6).toString(36)}`,
    kind: item ? item.kind : 'photo',
    payload,
    created_at: new Date(item ? item.at : now).toISOString(),
  };
}
function composerReady({ item, photos, caption = '' }) {
  return Boolean(item) || photos > 0 || String(caption).trim().length > 0;
}
// Bouton « Poster » : ma dernière séance et mon dernier succès (nouveau, déjà posté, ou rien).
const WIN_ORDER = ['belt', 'flame', 'medal'];
function postChoices(items, handled) {
  const done = new Set(handled || []);
  const sessions = items.filter((i) => i.kind === 'session' || i.kind === 'mat').sort((a, b) => b.at - a.at);
  const last = sessions[0] || null;
  const wins = items.filter((i) => WIN_ORDER.includes(i.kind))
    .sort((a, b) => WIN_ORDER.indexOf(a.kind) - WIN_ORDER.indexOf(b.kind) || (b.payload.days || 0) - (a.payload.days || 0));
  const freshWin = wins.find((i) => !done.has(i.key));
  const win = freshWin || wins[0] || null;
  const state = (i, fresh) => (!i ? 'none' : fresh ? 'new' : 'shared');
  return {
    session: { item: last, state: state(last, last && !done.has(last.key)) },
    win: { item: win, state: state(win, Boolean(freshWin)) },
  };
}
// En haut du fil : les amis qui ont publié ces 48 dernières heures, le plus récent d'abord.
const STORY_HOURS = 48;
function storyPeople(rows, myId, now = Date.now()) {
  const seen = [];
  const sorted = [...rows].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  for (const a of sorted) {
    if (a.user_id === myId || seen.includes(a.user_id)) continue;
    if (now - Date.parse(a.created_at) > STORY_HOURS * 3600e3) continue;
    seen.push(a.user_id);
  }
  return seen.slice(0, 12);
}

// Commentaires : 280 caractères, les 2 derniers visibles tant qu'on n'a pas tout ouvert.
const COMMENT_MAX = 280;
function commentOk(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, COMMENT_MAX);
  return t || null;
}
function commentsView(comments, open) {
  const list = [...(comments || [])].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  if (open || list.length <= 2) return { shown: list, more: 0 };
  return { shown: list.slice(-2), more: list.length - 2 };
}
function canDeleteComment(c, post, myId) {
  return c.user_id === myId || post.user_id === myId;
}
// Réactions selfie : la mienne d'abord, 5 visibles, le reste en « +N ».
const REALMOJI_KINDS = [['oss', 'Oss', 'like'], ['feu', 'Ça chauffe', 'flamme'], ['fort', 'Costaud', 'force'], ['bravo', 'Bravo', 'fete'], ['record', 'Record', 'record']];
const REALMOJI_SHOWN = 5;
function realmojiRow(list, myId) {
  const ok = (list || []).filter((r) => REALMOJI_KINDS.some(([k]) => k === r.kind) && photoPathOk(r.photo) && r.photo.startsWith(r.user_id + '/'));
  const mine = ok.find((r) => r.user_id === myId) || null;
  const ordered = mine ? [mine, ...ok.filter((r) => r !== mine)] : ok;
  return { mine, shown: ordered.slice(0, REALMOJI_SHOWN), more: Math.max(0, ordered.length - REALMOJI_SHOWN) };
}

// Bouton photo de l'onglet Profil : il faut un compte, puis un pseudo, avant d'ajouter une photo.
function myPhotoAction(session, profile) {
  if (!session || !session.user) return 'signup';
  if (!profile || !profile.pseudo) return 'pseudo';
  return photoPathOk(profile.photo) ? 'change' : 'add';
}
// Mes posts : les miens (sans doublon), du plus récent au plus ancien, avec leurs compteurs.
function myPostsView(rows, myId) {
  const seen = new Set();
  return (rows || []).filter((a) => a && a.user_id === myId && !seen.has(a.id) && seen.add(a.id))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((a) => ({ ...a, counts: { oss: (a.reactions || []).length, reactions: (a.realmojis || []).length, comments: (a.comments || []).length, photos: postPhotos(a.payload).length } }));
}
// Retire un post d'un fil gardé (liste, ou { rows, names } pour Découverte).
function dropPost(cache, id) {
  if (!cache) return cache;
  const keep = (rows) => rows.filter((a) => String(a.id) !== String(id));
  return Array.isArray(cache) ? keep(cache) : { ...cache, rows: keep(cache.rows || []) };
}

// Publications que j'ai masquées (ou signalées) : elles ne s'affichent plus chez moi.
function visibleFeed(rows, hidden) {
  const h = new Set((hidden || []).map(Number));
  return rows.filter((a) => !h.has(Number(a.id)));
}

// Flemme : jours sans séance d'un ami depuis son dernier jour actif (null si on ne sait pas).
const IDLE_DAYS = 3;
function idleDays(stats, today = new Date()) {
  if (!stats || !/^\d{4}-\d{2}-\d{2}$/.test(stats.lastDay || '')) return null;
  const [y, m, d] = stats.lastDay.split('-').map(Number);
  const t = toLocalDate(today);
  return Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(y, m - 1, d)) / 86400000);
}
// Amis à relancer : 3 jours ou plus sans séance, les plus endormis d'abord.
function slackers(rows, myId, today = new Date()) {
  return rows.filter((r) => r.user_id !== myId)
    .map((r) => ({ id: r.user_id, pseudo: r.pseudo, stats: r.stats || {}, days: idleDays(r.stats, today) }))
    .filter((r) => r.days !== null && r.days >= IDLE_DAYS)
    .sort((a, b) => b.days - a.days || a.pseudo.localeCompare(b.pseudo, 'fr'));
}
function nudgeText(pseudo, days) {
  return `${pseudo}, ça fait ${days} jours sans séance… On s'y remet ? Je t'attends sur BJJ Prep. Oss !`;
}

// Ma place dans le classement : rang et « top X % ».
function myPlace(list) {
  const me = list.find((r) => r.me);
  if (!me) return null;
  return { rank: me.rank, top: Math.max(1, Math.round((me.rank / list.length) * 100)) };
}

// Podium affiché 2e, 1er, 3e (null si la place est vide).
function podiumSlots(list) {
  return [list[1] || null, list[0] || null, list[2] || null];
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

// Ce qu'il reste à partager : rien ne part sans un choix (qui peut voir). La première fois, seuls les
// entraînements des dernières 48 h sont proposés ; le reste est rangé comme déjà traité.
function sharesPending(items, handled, now = Date.now()) {
  let done = handled;
  if (!done) {
    const fresh = (i) => (i.kind === 'session' || i.kind === 'mat') && i.at >= now - 2 * 86400e3;
    done = items.filter((i) => !fresh(i)).map((i) => i.key);
  }
  const set = new Set(done);
  return { pending: items.filter((i) => !set.has(i.key)), handled: done };
}

// Moi seul, amis, tout le monde. Avant 18 ans : jamais « tout le monde ».
function audienceOptions(s) {
  return OPTIONS.feedAudience.filter(([k]) => !(k === 'public' && s.ageGroup === 'lt18'));
}

function feedAudience(s) {
  const ok = audienceOptions(s).some(([k]) => k === s.feedAudience);
  return ok ? s.feedAudience : 'friends';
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
  if (a.kind === 'photo') return 'a partagé une photo';
  return 'a progressé';
}

// Carte du fil : un titre, les chiffres clés (au plus 4) et un badge pour les exploits.
const POST_MAT_TITLES = { cours: 'Cours de JJB', openmat: 'Open mat', compet: 'Compétition' };
const MEDAL_LABELS = { or: 'Or', argent: 'Argent', bronze: 'Bronze' };
function postView(a) {
  const p = a.payload || {};
  const stats = [];
  const add = (label, v) => { if (v) stats.push([label, String(v)]); };
  if (a.kind === 'session') {
    if (p.minutes) add('Durée', durationText(p.minutes));
    stats.push(['Séries', String(p.sets || 0)]);
    add('Exercices', p.exercises);
    return { title: String(p.label || 'Prépa'), stats, badge: null };
  }
  if (a.kind === 'mat') {
    if (p.minutes) add('Durée', durationText(p.minutes));
    if (p.type === 'compet') { add('Victoires', p.wins); add('Défaites', p.losses); add('Médaille', MEDAL_LABELS[p.medal]); } else { add('Rounds', p.rounds); add('Soumissions', p.subsFor); }
    return { title: POST_MAT_TITLES[p.type] || 'JJB', stats: stats.slice(0, 4), badge: null };
  }
  if (a.kind === 'belt') {
    const label = String(p.beltLabel || '').toLowerCase();
    const title = p.stripes ? `${p.stripes === 1 ? '1re' : p.stripes + 'e'} barrette, ceinture ${label}` : `Ceinture ${label} !`;
    return { title, stats, badge: 'kimono' };
  }
  if (a.kind === 'medal') return { title: `Médaille « ${p.name} »`, stats, badge: 'medaille' };
  if (a.kind === 'flame') return { title: `${p.days} jours de flamme`, stats, badge: 'flamme' };
  if (a.kind === 'challenge') return { title: p.text || 'Défi relevé', stats, badge: 'record' };
  if (a.kind === 'photo') return { title: '', stats, badge: null };
  return { title: 'A progressé', stats, badge: 'fete' };
}

// Recherche dans mes amis : sans accents ni majuscules.
const foldText = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function friendMatches(pseudo, query) {
  return foldText(pseudo).includes(foldText(query).trim());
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

/* ---------- Défis entre amis ---------- */

// Défi de la semaine : le premier qui atteint l'objectif gagne un coffre.
const DUEL_KINDS = {
  activities: { label: 'Activités', stat: 'activitiesWeek', presets: [3, 5, 7] },
  days: { label: 'Jours actifs', stat: 'daysWeek', presets: [3, 4, 5] },
  mat: { label: 'Tatami', stat: 'matWeek', presets: [120, 180, 300] },
};

function duelGoal(kind, target) {
  if (kind === 'days') return nPlural(target, 'jour actif', 'jours actifs');
  if (kind === 'mat') return `${durationText(target)} de tatami`;
  return nPlural(target, 'activité', 'activités');
}

// État d'un défi vu par `myId` : invited, waiting, running, won, lost, declined, over.
function duelStatus(ch, myId, statsById, week) {
  const other = ch.from_user === myId ? ch.to_user : ch.from_user;
  const stat = (DUEL_KINDS[ch.kind] || DUEL_KINDS.activities).stat;
  const value = (id) => {
    const st = statsById[id];
    return st && st.week === ch.week ? st[stat] || 0 : 0;
  };
  const mine = value(myId);
  const theirs = value(other);
  let state;
  if (ch.status === 'declined') state = 'declined';
  else if (ch.winner) state = ch.winner === myId ? 'won' : 'lost';
  else if (ch.week < week) state = 'over';
  else if (ch.status === 'pending') state = ch.to_user === myId ? 'invited' : 'waiting';
  else state = 'running';
  return { other, mine, theirs, state, claim: state === 'running' && mine >= ch.target };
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
  const rows = await supaFetch(`/rest/v1/profiles?select=user_id,pseudo,friend_code,photo&user_id=eq.${t.id}`, { token: t.token });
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

// Photos de profil : lues avec son compte (le stockage est privé), gardées en mémoire le temps de la visite.
const photoUrls = new Map();
function loadPhoto(path, bucket = 'avatars') {
  if (!photoPathOk(path)) return Promise.resolve(null);
  const key = `${bucket}:${path}`;
  if (!photoUrls.has(key)) {
    photoUrls.set(key, (async () => {
      const t = await socialToken();
      if (!t) return null;
      const res = await fetch(`${SUPA_URL}/storage/v1/object/authenticated/${bucket}/${path}`, { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${t.token}` } });
      if (!res.ok) throw new Error('photo');
      return URL.createObjectURL(await res.blob());
    })().catch(() => { photoUrls.delete(key); return null; }));
  }
  return photoUrls.get(key);
}

// Pose les photos dans les pastilles qui en ont une (l'initiale reste dessous tant qu'elle charge).
function hydrateAvatars(root) {
  for (const av of root.querySelectorAll('[data-photo], [data-post-photo]')) {
    const post = 'postPhoto' in av.dataset;
    const path = post ? av.dataset.postPhoto : av.dataset.photo;
    loadPhoto(path, post ? 'posts' : 'avatars').then((url) => {
      if (!url || (post ? av.dataset.postPhoto : av.dataset.photo) !== path || av.querySelector('img')) return;
      const img = document.createElement('img');
      img.className = post ? 'post-photo-img' : 'avatar-img';
      img.alt = '';
      img.decoding = 'async';
      img.src = url;
      av.classList.add('has-photo');
      av.append(img);
    });
  }
}

// La photo choisie, recadrée en carré et réduite (256 px, JPEG) avant l'envoi.
async function imageToJpeg(file, mode = 'square') {
  let img;
  if (typeof createImageBitmap === 'function') img = await createImageBitmap(file);
  else {
    img = new Image();
    img.src = URL.createObjectURL(file);
    await img.decode();
  }
  const cv = document.createElement('canvas');
  if (mode === 'fit') {
    const f = fitBox(img.width, img.height);
    cv.width = f.w;
    cv.height = f.h;
    cv.getContext('2d').drawImage(img, 0, 0, f.w, f.h);
  } else {
    const c = cropSquare(img.width, img.height);
    cv.width = c.size;
    cv.height = c.size;
    cv.getContext('2d').drawImage(img, c.sx, c.sy, c.s, c.s, 0, 0, c.size, c.size);
  }
  if (img.close) img.close();
  return new Promise((ok, ko) => cv.toBlob((b) => (b ? ok(b) : ko(new Error('image'))), 'image/jpeg', 0.85));
}

function storageHeaders(t, extra = {}) {
  return { apikey: SUPA_KEY, Authorization: `Bearer ${t.token}`, ...extra };
}

function rememberMyPhoto(t, path) {
  writeJson(PROFILE_KEY, { ...loadProfile(), photo: path });
  writeJson(FRIENDS_KEY, loadFriendsCache().map((r) => (r.user_id === t.id ? { ...r, photo: path } : r)));
}

async function socialSetPhoto(file) {
  const t = await socialToken();
  if (!t) return;
  const blob = await imageToJpeg(file);
  const path = newPhotoPath(t.id);
  const res = await fetch(`${SUPA_URL}/storage/v1/object/avatars/${path}`, { method: 'POST', headers: storageHeaders(t, { 'Content-Type': 'image/jpeg' }), body: blob });
  if (!res.ok) { const e = new Error('upload'); e.info = { status: res.status }; throw e; }
  const old = (loadProfile() || {}).photo;
  await supaFetch(`/rest/v1/profiles?user_id=eq.${t.id}`, { method: 'PATCH', token: t.token, body: { photo: path } });
  photoUrls.set(`avatars:${path}`, Promise.resolve(URL.createObjectURL(blob)));
  rememberMyPhoto(t, path);
  if (photoPathOk(old)) fetch(`${SUPA_URL}/storage/v1/object/avatars/${old}`, { method: 'DELETE', headers: storageHeaders(t) }).catch(() => {});
}

async function socialRemovePhoto() {
  const t = await socialToken();
  if (!t) return;
  const old = (loadProfile() || {}).photo;
  await supaFetch(`/rest/v1/profiles?user_id=eq.${t.id}`, { method: 'PATCH', token: t.token, body: { photo: null } });
  rememberMyPhoto(t, null);
  if (photoPathOk(old)) fetch(`${SUPA_URL}/storage/v1/object/avatars/${old}`, { method: 'DELETE', headers: storageHeaders(t) }).catch(() => {});
}

// Photos de séance : change la liste de photos d'une de mes publications dans les fils gardés.
function cachePostPhotos(id, photos) {
  const fix = (a) => (a.id === id ? { ...a, payload: { ...a.payload, photos } } : a);
  writeJson(FEED_KEY, (readJson(FEED_KEY) || []).map(fix));
  const pub = readJson(PUBLIC_FEED_KEY);
  if (pub) writeJson(PUBLIC_FEED_KEY, { ...pub, rows: (pub.rows || []).map(fix) });
}

function myPost(id) {
  const pub = readJson(PUBLIC_FEED_KEY) || {};
  return [...(readJson(FEED_KEY) || []), ...(pub.rows || [])].find((a) => a.id === id);
}

// Ajoute jusqu'à 4 photos à une de mes publications (réduites à 1280 px avant l'envoi).
async function socialAddPostPhotos(id, files) {
  const t = await socialToken();
  if (!t) return 0;
  const a = myPost(id);
  if (!a || a.user_id !== t.id) return 0;
  let payload = a.payload || {};
  const sent = [];
  for (const file of files) {
    const path = newPhotoPath(t.id);
    const next = withPostPhoto(payload, path);
    if (!next) break;
    const blob = await imageToJpeg(file, 'fit');
    const res = await fetch(`${SUPA_URL}/storage/v1/object/posts/${path}`, { method: 'POST', headers: storageHeaders(t, { 'Content-Type': 'image/jpeg' }), body: blob });
    if (!res.ok) { const e = new Error('upload'); e.info = { status: res.status }; throw e; }
    photoUrls.set(`posts:${path}`, Promise.resolve(URL.createObjectURL(blob)));
    sent.push(path);
    payload = next;
  }
  if (!sent.length) return 0;
  try {
    await supaFetch('/rest/v1/rpc/set_post_photos', { method: 'POST', token: t.token, body: { activity: id, photos: postPhotos(payload) } });
  } catch (ex) {
    for (const p of sent) fetch(`${SUPA_URL}/storage/v1/object/posts/${p}`, { method: 'DELETE', headers: storageHeaders(t) }).catch(() => {});
    throw ex;
  }
  cachePostPhotos(id, postPhotos(payload));
  return sent.length;
}

async function socialRemovePostPhoto(id, path) {
  const t = await socialToken();
  if (!t) return;
  const a = myPost(id);
  if (!a || a.user_id !== t.id) return;
  const photos = postPhotos(withoutPostPhoto(a.payload, path));
  await supaFetch('/rest/v1/rpc/set_post_photos', { method: 'POST', token: t.token, body: { activity: id, photos } });
  cachePostPhotos(id, photos);
  fetch(`${SUPA_URL}/storage/v1/object/posts/${path}`, { method: 'DELETE', headers: storageHeaders(t) }).catch(() => {});
}

// Masquer un post chez moi ; le signaler le masque aussi (3 signalements le cachent pour tout le monde).
function hidePost(id) {
  const list = (readJson(HIDDEN_KEY) || []).filter((x) => x !== id);
  writeJson(HIDDEN_KEY, [...list, id].slice(-300));
}

async function socialReport(id, reason) {
  const t = await socialToken();
  if (!t) return;
  try {
    await supaFetch('/rest/v1/reports', { method: 'POST', token: t.token, headers: { Prefer: 'return=minimal' }, body: { activity_id: id, reason } });
  } catch (ex) {
    if (!(ex.status === 409 || (ex.info && ex.info.code === '23505'))) throw ex;
  }
  hidePost(id);
}

// Moi et mes amis (les règles de la base ne renvoient que ceux-là).
async function socialFetchFriends() {
  const t = await socialToken();
  if (!t) return [];
  const rows = await supaFetch('/rest/v1/profiles?select=user_id,pseudo,stats,photo&order=pseudo', { token: t.token });
  writeJson(FRIENDS_KEY, rows || []);
  return rows || [];
}

// Ce que je peux encore partager (nouvelles séances, JJB, ceinture, médailles, flamme).
function sharePending() {
  const items = feedItems(settings, loadHistory(), loadMats(), new Date());
  const r = sharesPending(items, readJson(PUBLISHED_KEY), Date.now());
  if (!readJson(PUBLISHED_KEY)) writeJson(PUBLISHED_KEY, r.handled);
  return r.pending;
}

function markShared(keys) {
  const done = readJson(PUBLISHED_KEY) || [];
  writeJson(PUBLISHED_KEY, [...done, ...keys.filter((k) => !done.includes(k))].slice(-600));
}

// Nouveau post : photos envoyées d'abord (réduites), puis la publication avec le public choisi.
async function socialPost({ item, files, caption, audience }) {
  const t = await socialToken();
  if (!t) { const e = new Error('session'); e.info = null; throw e; }
  const paths = [];
  const drop = () => { for (const p of paths) fetch(`${SUPA_URL}/storage/v1/object/posts/${p}`, { method: 'DELETE', headers: storageHeaders(t) }).catch(() => {}); };
  try {
    for (const file of files.slice(0, POST_PHOTO_MAX)) {
      const blob = await imageToJpeg(file, 'fit');
      const path = newPhotoPath(t.id);
      const res = await fetch(`${SUPA_URL}/storage/v1/object/posts/${path}`, { method: 'POST', headers: storageHeaders(t, { 'Content-Type': 'image/jpeg' }), body: blob });
      if (!res.ok) { const e = new Error('upload'); e.info = { status: res.status, storage: true }; throw e; }
      photoUrls.set(`posts:${path}`, Promise.resolve(URL.createObjectURL(blob)));
      paths.push(path);
    }
    const post = buildPost(item, paths, caption);
    await supaFetch('/rest/v1/activities?on_conflict=user_id,key', {
      method: 'POST',
      token: t.token,
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: [{ user_id: t.id, ...post, visibility: audience }],
    });
  } catch (ex) { drop(); throw ex; }
  if (item) markShared([item.key]);
}

async function socialSetVisibility(id, visibility) {
  const t = await socialToken();
  await supaFetch(`/rest/v1/activities?id=eq.${Number(id)}`, { method: 'PATCH', token: t.token, headers: { Prefer: 'return=minimal' }, body: { visibility } });
}

// Posts avec leurs Oss, réactions selfie et commentaires. Si le serveur n'a pas encore les réactions
// et commentaires (SQL pas recollé), on lit le fil sans eux plutôt que de tout casser.
const FEED_SELECT = 'id,user_id,kind,payload,visibility,created_at,reactions(user_id)';
const FEED_SELECT_FULL = `${FEED_SELECT},realmojis(user_id,pseudo,kind,photo),comments(id,user_id,pseudo,body,created_at)`;
let feedFull = true;
async function feedQuery(filter, token) {
  if (feedFull) {
    try {
      return await supaFetch(`/rest/v1/activities?select=${FEED_SELECT_FULL}&${filter}`, { token });
    } catch (ex) {
      if (!(ex.status === 400 && ex.info)) throw ex;
      feedFull = false;
    }
  }
  return supaFetch(`/rest/v1/activities?select=${FEED_SELECT}&${filter}`, { token });
}

// Change un post dans les fils gardés (Amis et Découverte).
function patchActivity(id, fn) {
  const fix = (a) => (a.id === id ? fn(a) : a);
  writeJson(FEED_KEY, (readJson(FEED_KEY) || []).map(fix));
  const pub = readJson(PUBLIC_FEED_KEY);
  if (pub) writeJson(PUBLIC_FEED_KEY, { ...pub, rows: (pub.rows || []).map(fix) });
}

async function socialComment(id, text) {
  const t = await socialToken();
  const body = commentOk(text);
  if (!t || !body) return null;
  const rows = await supaFetch('/rest/v1/comments', { method: 'POST', token: t.token, headers: { Prefer: 'return=representation' }, body: { activity_id: id, body } });
  const c = rows && rows[0] ? rows[0] : { id: Date.now(), user_id: t.id, pseudo: (loadProfile() || {}).pseudo || '?', body, created_at: new Date().toISOString() };
  patchActivity(id, (a) => ({ ...a, comments: [...(a.comments || []), { id: c.id, user_id: c.user_id, pseudo: c.pseudo, body: c.body, created_at: c.created_at }] }));
  return c;
}

async function socialDeleteComment(id, commentId) {
  const t = await socialToken();
  if (!t) return;
  await supaFetch(`/rest/v1/comments?id=eq.${Number(commentId)}`, { method: 'DELETE', token: t.token });
  patchActivity(id, (a) => ({ ...a, comments: (a.comments || []).filter((c) => c.id !== commentId) }));
}

async function socialReportComment(commentId) {
  const t = await socialToken();
  if (!t) return;
  try {
    await supaFetch('/rest/v1/comment_reports', { method: 'POST', token: t.token, headers: { Prefer: 'return=minimal' }, body: { comment_id: commentId } });
  } catch (ex) {
    if (!(ex.status === 409 || (ex.info && ex.info.code === '23505'))) throw ex;
  }
  writeJson(HIDDEN_COMMENTS_KEY, [...(readJson(HIDDEN_COMMENTS_KEY) || []).filter((x) => x !== commentId), commentId].slice(-500));
}

// Réaction selfie : la photo (carré 256 px) dans le stockage « posts », puis la réaction (une par post).
async function socialRealmoji(id, kind, file) {
  const t = await socialToken();
  if (!t) return;
  const blob = await imageToJpeg(file);
  const path = newPhotoPath(t.id);
  const res = await fetch(`${SUPA_URL}/storage/v1/object/posts/${path}`, { method: 'POST', headers: storageHeaders(t, { 'Content-Type': 'image/jpeg' }), body: blob });
  if (!res.ok) { const e = new Error('upload'); e.info = { status: res.status, storage: true }; throw e; }
  photoUrls.set(`posts:${path}`, Promise.resolve(URL.createObjectURL(blob)));
  const a = myPostAny(id);
  const old = a && (a.realmojis || []).find((r) => r.user_id === t.id);
  try {
    await supaFetch('/rest/v1/realmojis?on_conflict=activity_id,user_id', { method: 'POST', token: t.token, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { activity_id: id, kind, photo: path } });
  } catch (ex) {
    fetch(`${SUPA_URL}/storage/v1/object/posts/${path}`, { method: 'DELETE', headers: storageHeaders(t) }).catch(() => {});
    throw ex;
  }
  const mine = { user_id: t.id, pseudo: (loadProfile() || {}).pseudo || '?', kind, photo: path };
  patchActivity(id, (x) => ({ ...x, realmojis: [...(x.realmojis || []).filter((r) => r.user_id !== t.id), mine] }));
  if (old && photoPathOk(old.photo) && old.photo !== path) fetch(`${SUPA_URL}/storage/v1/object/posts/${old.photo}`, { method: 'DELETE', headers: storageHeaders(t) }).catch(() => {});
}

async function socialRemoveRealmoji(id) {
  const t = await socialToken();
  if (!t) return;
  const a = myPostAny(id);
  const old = a && (a.realmojis || []).find((r) => r.user_id === t.id);
  await supaFetch(`/rest/v1/realmojis?activity_id=eq.${Number(id)}&user_id=eq.${t.id}`, { method: 'DELETE', token: t.token });
  patchActivity(id, (x) => ({ ...x, realmojis: (x.realmojis || []).filter((r) => r.user_id !== t.id) }));
  if (old && photoPathOk(old.photo)) fetch(`${SUPA_URL}/storage/v1/object/posts/${old.photo}`, { method: 'DELETE', headers: storageHeaders(t) }).catch(() => {});
}

function myPostAny(id) {
  const pub = readJson(PUBLIC_FEED_KEY) || {};
  return [...(readJson(FEED_KEY) || []), ...(pub.rows || [])].find((a) => a.id === id);
}

// Fil « Amis » : mes publications et celles de mes amis (50 dernières), avec leurs « Oss ».
async function socialFetchFeed() {
  const t = await socialToken();
  if (!t) return [];
  const ids = [t.id, ...loadFriendsCache().map((r) => r.user_id)].slice(0, 201);
  const rows = await feedQuery(`user_id=in.(${ids.join(',')})&order=created_at.desc&limit=50`, t.token);
  writeJson(FEED_KEY, rows || []);
  return rows || [];
}

// Tous mes posts (200 derniers), pour l'écran « Mes posts ».
async function socialFetchMyPosts() {
  const t = await socialToken();
  if (!t) return [];
  const rows = await feedQuery(`user_id=eq.${t.id}&order=created_at.desc&limit=200`, t.token) || [];
  writeJson(MY_POSTS_KEY, rows);
  return rows;
}

// Supprimer un de mes posts : le serveur emporte ses Oss, réactions et commentaires ; je retire ses photos.
async function socialDeletePost(id) {
  const t = await socialToken();
  if (!t) throw new Error('pas de session');
  const row = myPostAny(id) || (readJson(MY_POSTS_KEY) || []).find((a) => String(a.id) === String(id));
  await supaFetch(`/rest/v1/activities?id=eq.${Number(id)}&user_id=eq.${t.id}`, { method: 'DELETE', token: t.token, headers: { Prefer: 'return=minimal' } });
  for (const path of postPhotos(row && row.payload)) {
    if (path.startsWith(t.id + '/')) fetch(`${SUPA_URL}/storage/v1/object/posts/${path}`, { method: 'DELETE', headers: storageHeaders(t) }).catch(() => {});
  }
  for (const k of [FEED_KEY, PUBLIC_FEED_KEY, MY_POSTS_KEY]) {
    const c = readJson(k);
    if (c) writeJson(k, dropPost(c, id));
  }
}

// Fil « Tout le monde » : les publications publiques, avec le pseudo de leurs auteurs.
async function socialFetchPublic() {
  const t = await socialToken();
  if (!t) return null;
  const rows = await feedQuery('visibility=eq.public&order=created_at.desc&limit=50', t.token) || [];
  const known = new Set([t.id, ...loadFriendsCache().map((r) => r.user_id)]);
  const unknown = [...new Set(rows.map((a) => a.user_id).filter((id) => !known.has(id)))];
  const names = unknown.length ? await supaFetch('/rest/v1/rpc/public_names', { method: 'POST', token: t.token, body: { ids: unknown } }) || [] : [];
  const data = { rows, names };
  writeJson(PUBLIC_FEED_KEY, data);
  return data;
}

async function socialOss(activityId, on) {
  const t = await socialToken();
  if (on) await supaFetch('/rest/v1/reactions', { method: 'POST', token: t.token, headers: { Prefer: 'return=minimal' }, body: { activity_id: activityId, user_id: t.id } });
  else await supaFetch(`/rest/v1/reactions?activity_id=eq.${activityId}&user_id=eq.${t.id}`, { method: 'DELETE', token: t.token });
}

/* Défis : lire, lancer, répondre, réclamer la victoire. */
async function socialFetchDuels() {
  const t = await socialToken();
  if (!t) return [];
  const rows = await supaFetch('/rest/v1/challenges?select=id,from_user,to_user,kind,target,week,status,winner,created_at&order=created_at.desc&limit=30', { token: t.token });
  writeJson(DUELS_KEY, rows || []);
  return rows || [];
}

async function socialCreateDuel(to, kind, target) {
  const t = await socialToken();
  const rows = await supaFetch('/rest/v1/challenges', {
    method: 'POST',
    token: t.token,
    headers: { Prefer: 'return=representation' },
    body: { from_user: t.id, to_user: to, kind, target, week: weekKey(new Date()) },
  });
  writeJson(DUELS_KEY, [...(rows || []), ...(readJson(DUELS_KEY) || [])]);
}

async function socialAnswerDuel(id, accept) {
  const t = await socialToken();
  await supaFetch(`/rest/v1/challenges?id=eq.${id}&status=eq.pending`, { method: 'PATCH', token: t.token, body: { status: accept ? 'accepted' : 'declined' } });
  writeJson(DUELS_KEY, (readJson(DUELS_KEY) || []).map((d) => (d.id === id ? { ...d, status: accept ? 'accepted' : 'declined' } : d)));
}

function duelStatsById() {
  const map = {};
  for (const r of loadFriendsCache()) map[r.user_id] = r.stats || {};
  const p = loadProfile();
  if (p) map[p.user_id] = myPublicStats();
  return map;
}

// Objectif atteint en premier : je réclame la victoire (la base refuse si l'autre l'a déjà eue).
async function socialClaimDuels() {
  const t = await socialToken();
  const p = loadProfile();
  if (!t || !p) return;
  const week = weekKey(new Date());
  const stats = duelStatsById();
  for (const d of readJson(DUELS_KEY) || []) {
    if (!duelStatus(d, t.id, stats, week).claim) continue;
    const rows = await supaFetch(`/rest/v1/challenges?id=eq.${d.id}&winner=is.null&status=eq.accepted`, {
      method: 'PATCH', token: t.token, headers: { Prefer: 'return=representation' }, body: { winner: t.id, status: 'done' },
    });
    if (rows && rows[0]) writeJson(DUELS_KEY, (readJson(DUELS_KEY) || []).map((x) => (x.id === d.id ? rows[0] : x)));
  }
}

// Chaque défi gagné donne un coffre (une seule fois) et une ligne dans le fil des amis.
async function socialRewardDuels() {
  const t = await socialToken();
  if (!t) return;
  const chests = loadChests();
  const names = new Map(loadFriendsCache().map((r) => [r.user_id, r.pseudo]));
  const won = (readJson(DUELS_KEY) || []).filter((d) => d.winner === t.id && !chests.duels.includes(d.id));
  if (!won.length) return;
  saveChests({ ...chests, duels: [...chests.duels, ...won.map((d) => d.id)] });
  for (const d of won) {
    const other = names.get(d.from_user === t.id ? d.to_user : d.from_user) || 'ton ami';
    const goal = duelGoal(d.kind, d.target);
    celebrateQueue.push({ kind: 'chest', title: 'Défi gagné\u00a0!', text: `Tu as battu ${other} : ${goal} en premier. Un coffre t'attend dans Profil.` });
    try {
      await supaFetch('/rest/v1/activities?on_conflict=user_id,key', {
        method: 'POST', token: t.token, headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: [{ user_id: t.id, key: 'duel:' + d.id, kind: 'challenge', payload: { text: `remporte son défi contre ${other} : ${goal}` } }],
      });
    } catch { /* la victoire compte quand même */ }
  }
  if (document.getElementById('celebrate').hidden) showNextCelebration();
  if (typeof renderChestDot === 'function') renderChestDot();
}

async function socialDuelsTick() {
  await socialFetchDuels();
  await socialClaimDuels();
  await socialRewardDuels();
  updateDuelDot();
}

function updateDuelDot() {
  const dot = document.getElementById('duelDot');
  const p = loadProfile();
  if (!dot) return;
  const week = weekKey(new Date());
  const duel = (readJson(DUELS_KEY) || []).some((d) => duelStatus(d, p ? p.user_id : '', {}, week).state === 'invited');
  const request = (readJson(REQUESTS_KEY) || []).some((r) => r.incoming);
  let share = false;
  try { share = !!p && sharePending().length > 0; } catch { /* pas de point */ }
  dot.hidden = !p || !(duel || request || share);
}

const ADD_FRIEND_ERRORS = {
  not_found: 'Aucun pratiquant avec ce code. Vérifie-le avec ton ami.',
  self: 'C\'est ton propre code !',
  no_profile: 'Choisis d\'abord ton pseudo.',
  too_many: 'Tu as atteint 200 amis.',
  too_many_requests: 'Tu as déjà 50 demandes en attente.',
  not_authenticated: 'Connecte-toi d\'abord.',
};

async function socialAddFriend(code) {
  const t = await socialToken();
  if (!t) return { error: ADD_FRIEND_ERRORS.not_authenticated };
  const res = await supaFetch('/rest/v1/rpc/add_friend', { method: 'POST', token: t.token, body: { code } });
  if (res && res.error) return { error: ADD_FRIEND_ERRORS[res.error] || 'Impossible d\'ajouter cet ami.' };
  return { ok: true, pseudo: res.pseudo, status: res.status || 'friends', text: friendAddMessage(res) };
}

function friendAddMessage(res) {
  const status = res.status || 'friends';
  if (status === 'sent') return `Demande envoyée à ${res.pseudo} : vous serez amis dès qu'il l'accepte`;
  if (status === 'already') return `${res.pseudo} est déjà ton ami`;
  return `Tu es maintenant ami avec ${res.pseudo}`;
}

// Demandes reçues (incoming) et envoyées, avec le pseudo de l'autre.
async function socialFetchRequests() {
  const t = await socialToken();
  if (!t) return [];
  const rows = await supaFetch('/rest/v1/rpc/list_friend_requests', { method: 'POST', token: t.token, body: {} });
  writeJson(REQUESTS_KEY, Array.isArray(rows) ? rows : []);
  return rows || [];
}

async function socialAnswerRequest(other, accept) {
  const t = await socialToken();
  const res = await supaFetch('/rest/v1/rpc/answer_friend_request', { method: 'POST', token: t.token, body: { other, accept } });
  writeJson(REQUESTS_KEY, (readJson(REQUESTS_KEY) || []).filter((r) => r.user_id !== other));
  return res || {};
}

async function socialCancelRequest(other) {
  const t = await socialToken();
  await supaFetch(`/rest/v1/friend_requests?from_user=eq.${t.id}&to_user=eq.${other}`, { method: 'DELETE', token: t.token });
  writeJson(REQUESTS_KEY, (readJson(REQUESTS_KEY) || []).filter((r) => r.user_id !== other));
}

async function socialRemoveFriend(id) {
  const t = await socialToken();
  await supaFetch('/rest/v1/rpc/remove_friend', { method: 'POST', token: t.token, body: { other: id } });
}

/* ---------- Écran Amis ---------- */

const SOCIAL_METRICS = [['xpWeek', 'XP'], ['daysWeek', 'Jours'], ['flame', 'Série'], ['xp', 'Ceinture']];
const social = { metric: 'xpWeek', feedTab: 'amis', screen: 'feed', query: '', menuOpen: false, menuPost: null, reactPost: null, reactKind: null, confirmDel: null, openComments: null, drafts: {}, sending: false, loading: false, error: '' };

function metricText(metric, v, stats = {}) {
  if (metric === 'xpWeek') return `${v} XP`;
  if (metric === 'flame') return `${v} j`;
  if (metric === 'xp') return stats.belt && stats.belt.beltLabel ? String(stats.belt.beltLabel) : `${v} XP`;
  if (metric === 'daysWeek') return `${v} jour${v > 1 ? 's' : ''}`;
  return `${v} activité${v > 1 ? 's' : ''}`;
}

// Lauriers du podium : deux branches de feuilles autour de la pastille.
function laurelSvg() {
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const deg = 250 - i * 18; // de bas à gauche vers le haut, ouvert en haut
    const a = deg * Math.PI / 180;
    const x = 50 + Math.cos(a) * 42;
    const y = 50 - Math.sin(a) * 42;
    const rot = Math.atan2(-Math.cos(a), -Math.sin(a)) * 180 / Math.PI - 90 - 50;
    leaves.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(4.2 + i * 0.25).toFixed(1)}" ry="${(8.5 + i * 0.3).toFixed(1)}" transform="rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`);
  }
  const branch = leaves.join('');
  return `<svg class="laurel" viewBox="0 0 100 100" aria-hidden="true"><g>${branch}</g><g transform="translate(100 0) scale(-1 1)">${branch}</g></svg>`;
}

// Podium : 2e à gauche, 1er au centre (plus grand), 3e à droite.
function podiumEl(list) {
  const wrap = el('div', 'podium');
  wrap.id = 'podium';
  podiumSlots(list).forEach((r, i) => {
    const place = [2, 1, 3][i];
    const slot = el('div', `podium-slot podium-place-${place}`);
    if (!r) {
      slot.classList.add('is-empty');
      slot.append(el('span', 'podium-name', '—'));
      const av = el('span', 'podium-avatar');
      av.innerHTML = laurelSvg();
      slot.append(av);
      wrap.append(slot);
      return;
    }
    slot.dataset.user = r.id;
    slot.tabIndex = 0;
    slot.setAttribute('role', 'button');
    slot.setAttribute('aria-label', `${place}e : ${r.pseudo}, ${metricText(social.metric, r.value, r.stats)}`);
    if (r.me) slot.classList.add('is-me');
    slot.append(el('span', 'podium-name', r.pseudo));
    const av = el('span', 'podium-avatar');
    av.innerHTML = laurelSvg();
    const face = el('span', 'podium-face', r.pseudo.charAt(0));
    if (r.stats.belt && typeof BELT_COLORS === 'object') face.style.setProperty('--belt', BELT_COLORS[r.stats.belt.belt] || BELT_COLORS.blanche);
    if (r.photo) face.dataset.photo = r.photo;
    av.append(face);
    slot.append(av, el('span', 'podium-value', metricText(social.metric, r.value, r.stats)));
    wrap.append(slot);
  });
  return wrap;
}

// Barre « ta place » sous le classement.
function myPlaceEl(list) {
  const p = myPlace(list);
  if (!p) return null;
  const me = list.find((r) => r.me);
  const bar = el('div', 'my-place');
  bar.id = 'myPlace';
  bar.append(el('span', 'my-place-rank', `#${p.rank}`));
  const who = el('span', 'my-place-who');
  who.append(el('span', 'my-place-name', me.pseudo), el('span', 'my-place-top', p.rank === 1 ? 'Tu es en tête !' : `Top ${p.top} %`));
  bar.append(who, el('span', 'my-place-value', metricText(social.metric, me.value, me.stats)));
  return bar;
}

function boardRow(r) {
  const li = el('li', 'board-row' + (r.me ? ' is-me' : '') + (r.rank <= 3 && r.value > 0 ? ` podium-${r.rank}` : ''));
  li.dataset.user = r.id;
  li.tabIndex = 0;
  li.setAttribute('role', 'button');
  li.append(el('span', 'board-rank', String(r.rank)));
  li.append(avatarEl(r, 'board-avatar'));
  const who = el('span', 'board-who');
  who.append(el('span', 'board-name', r.me ? `${r.pseudo} (toi)` : r.pseudo));
  const sub = [];
  if (r.stats.belt) sub.push(String(r.stats.belt.beltLabel || ''));
  if (r.stats.flame) sub.push(`flamme ${r.stats.flame} j`);
  who.append(el('span', 'board-sub', sub.join(', ')));
  li.append(who, el('span', 'board-value', metricText(social.metric, r.value, r.stats)));
  return li;
}

function feedRow(a, names, myId, now) {
  const li = el('li', 'feed-row post card');
  li.dataset.activity = a.id;
  li.dataset.user = a.user_id;
  const who = names.get(a.user_id) || { pseudo: '?', stats: {} };
  const head = el('div', 'post-head');
  const av = avatarEl(who, 'board-avatar post-avatar');
  const id = el('div', 'post-who');
  const line = el('p', 'feed-text');
  line.append(el('strong', null, a.user_id === myId ? `${who.pseudo} (toi)` : who.pseudo));
  const sub = [];
  if (who.stats && who.stats.belt && who.stats.belt.beltLabel) sub.push(`Ceinture ${String(who.stats.belt.beltLabel).toLowerCase()}`);
  id.append(line, el('span', 'feed-time', [timeAgo(Date.parse(a.created_at), now), ...sub].join(' · ')));
  head.append(av, id);
  if (a.user_id === myId) {
    const aud = el('button', 'feed-aud', audienceLabel(a.visibility));
    aud.type = 'button';
    aud.dataset.audId = a.id;
    aud.dataset.aud = a.visibility || 'friends';
    aud.setAttribute('aria-label', `Visible par : ${audienceLabel(a.visibility)}. Changer`);
    head.append(aud);
  }
  const more = el('button', 'post-more');
  more.type = 'button';
  more.dataset.more = a.id;
  more.setAttribute('aria-label', 'Plus d\'options');
  more.setAttribute('aria-expanded', String(social.menuPost === a.id));
  more.append(icon('points'));
  head.append(more);
  const v = postView(a);
  const title = el('h3', 'post-title');
  if (v.badge) title.append(icon(v.badge, 'post-badge'));
  title.append(el('span', null, v.title));
  // Phrase complète pour les lecteurs d'écran (et la recherche dans la page).
  const sr = el('span', 'visually-hidden', `${who.pseudo} ${activityText(a)}`);
  li.append(head);
  if (social.menuPost === a.id) li.append(postMenu(a, myId));
  if (a.user_id === myId && social.confirmDel === a.id) li.append(delConfirmEl(a));
  if (v.title) li.append(title);
  li.append(sr);
  const photos = postPhotos(a.payload);
  if (photos.length) li.append(postPhotosEl(a, photos, a.user_id === myId));
  const caption = a.payload && typeof a.payload.caption === 'string' ? a.payload.caption.slice(0, CAPTION_MAX) : '';
  if (caption) li.append(el('p', 'post-caption', caption));
  if (v.stats.length) {
    const st = el('div', 'post-stats');
    for (const [label, value] of v.stats) {
      const c = el('div', 'post-stat');
      c.append(el('span', 'post-stat-label', label), el('span', 'post-stat-value', value));
      st.append(c);
    }
    li.append(st);
  }
  const foot = el('div', 'post-foot');
  const oss = a.reactions || [];
  const mine = oss.some((r) => r.user_id === myId);
  if (a.user_id === myId) {
    foot.append(el('span', 'oss-count', oss.length ? `Oss ${oss.length}` : 'Pas encore de Oss'));
    if (photos.length < POST_PHOTO_MAX) {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = true;
      input.id = `postPhoto-${a.id}`;
      input.className = 'visually-hidden';
      input.dataset.photoFor = a.id;
      const add = el('label', 'post-add-photo');
      add.htmlFor = input.id;
      add.append(icon('photo'), el('span', null, photos.length ? 'Ajouter' : 'Ajouter une photo'));
      foot.append(input, add);
    }
  } else {
    const b = el('button', 'oss-btn', oss.length ? `Oss ${oss.length}` : 'Oss');
    b.type = 'button';
    b.dataset.oss = a.id;
    b.setAttribute('aria-pressed', mine);
    const react = el('button', 'react-btn' + (social.reactPost === a.id ? ' is-open' : ''));
    react.type = 'button';
    react.dataset.react = a.id;
    react.setAttribute('aria-expanded', String(social.reactPost === a.id));
    react.append(icon('photo'), el('span', null, 'Réagir'));
    foot.append(b, react);
  }
  const rm = realmojiRow(a.realmojis, myId);
  if (rm.shown.length) li.append(realmojiEl(rm));
  li.append(foot);
  if (a.user_id !== myId && social.reactPost === a.id) li.append(reactPanel(a, rm.mine));
  li.append(commentsEl(a, myId));
  return li;
}

// Photos d'un post : on les fait défiler du doigt ; l'auteur peut en retirer une.
function postPhotosEl(a, photos, mine) {
  const wrap = el('div', 'post-photos');
  const strip = el('div', 'post-photo-strip');
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', photos.length > 1 ? `${photos.length} photos de la séance` : 'Photo de la séance');
  photos.forEach((p, i) => {
    const f = el('figure', 'post-photo');
    f.dataset.postPhoto = p;
    if (mine) {
      const del = el('button', 'post-photo-del');
      del.type = 'button';
      del.dataset.delPhoto = p;
      del.dataset.act = a.id;
      del.setAttribute('aria-label', `Retirer la photo ${i + 1}`);
      del.append(icon('fermer'));
      f.append(del);
    }
    strip.append(f);
  });
  wrap.append(strip);
  if (photos.length > 1) {
    const n = el('span', 'post-photo-count', `1/${photos.length}`);
    n.setAttribute('aria-hidden', 'true');
    wrap.append(n);
  }
  return wrap;
}

// Réactions selfie sous le post : petits ronds avec la tête de chacun et le badge de sa réaction.
function realmojiEl(rm) {
  const row = el('div', 'realmojis');
  row.setAttribute('role', 'list');
  row.setAttribute('aria-label', 'Réactions');
  for (const r of rm.shown) {
    const k = REALMOJI_KINDS.find(([x]) => x === r.kind);
    const b = el('span', 'realmoji' + (r === rm.mine ? ' is-mine' : ''));
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', `${r.pseudo || '?'} : ${k[1]}`);
    b.title = `${r.pseudo || '?'} : ${k[1]}`;
    const face = el('span', 'realmoji-face', String(r.pseudo || '?').charAt(0));
    face.dataset.postPhoto = r.photo;
    const badge = el('span', `realmoji-badge realmoji-${r.kind}`);
    badge.append(icon(k[2]));
    b.append(face, badge);
    row.append(b);
  }
  if (rm.more) row.append(el('span', 'realmoji-more', `+${rm.more}`));
  return row;
}

// Choix de la réaction : on touche une réaction, la caméra avant s'ouvre.
function reactPanel(a, mine) {
  const p = el('div', 'react-panel');
  p.append(el('p', 'react-title', mine ? 'Change ta réaction ou retire-la' : 'Réagis avec ta tête : choisis, puis prends un selfie'));
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.setAttribute('capture', 'user');
  input.id = `realmojiFile-${a.id}`;
  input.className = 'visually-hidden';
  input.dataset.realmojiFor = a.id;
  const kinds = el('div', 'react-kinds');
  for (const [k, label, ico] of REALMOJI_KINDS) {
    const l = el('label', `react-kind realmoji-${k}` + (mine && mine.kind === k ? ' is-on' : ''));
    l.htmlFor = input.id;
    l.dataset.reactKind = k;
    l.append(icon(ico), el('span', null, label));
    kinds.append(l);
  }
  p.append(input, kinds);
  if (mine) {
    const rm = el('button', 'btn btn-small btn-ghost', 'Retirer ma réaction');
    rm.type = 'button';
    rm.dataset.unreact = a.id;
    p.append(rm);
  }
  return p;
}

// Commentaires sous le post : les 2 derniers, « Voir les N commentaires », et un champ pour écrire.
function commentsEl(a, myId) {
  const box = el('div', 'post-comments');
  const hidden = new Set(readJson(HIDDEN_COMMENTS_KEY) || []);
  const list = (a.comments || []).filter((c) => !hidden.has(c.id) && typeof c.body === 'string');
  const v = commentsView(list, social.openComments === a.id);
  if (v.more) {
    const more = el('button', 'comments-more', v.more + 2 > 2 ? `Voir les ${list.length} commentaires` : 'Voir les commentaires');
    more.type = 'button';
    more.dataset.openComments = a.id;
    box.append(more);
  }
  if (v.shown.length) {
    const ul = el('ul', 'comment-list');
    for (const c of v.shown) {
      const li = el('li', 'comment');
      const txt = el('p', 'comment-text');
      txt.append(el('strong', null, c.user_id === myId ? `${c.pseudo} (toi)` : String(c.pseudo || '?')), ' ', String(c.body).slice(0, COMMENT_MAX));
      li.append(txt, el('span', 'comment-time', timeAgo(Date.parse(c.created_at), Date.now())));
      if (canDeleteComment(c, a, myId)) {
        const del = iconEl('button', 'comment-act', 'fermer', '');
        del.type = 'button';
        del.dataset.delComment = c.id;
        del.dataset.act = a.id;
        del.setAttribute('aria-label', 'Supprimer ce commentaire');
        li.append(del);
      } else {
        const rep = iconEl('button', 'comment-act', 'drapeau', '');
        rep.type = 'button';
        rep.dataset.reportComment = c.id;
        rep.setAttribute('aria-label', 'Signaler ce commentaire');
        li.append(rep);
      }
      ul.append(li);
    }
    box.append(ul);
  }
  const row = el('div', 'comment-new');
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'comment-input';
  input.placeholder = 'Ajouter un commentaire…';
  input.maxLength = COMMENT_MAX;
  input.enterKeyHint = 'send';
  input.dataset.commentFor = a.id;
  input.setAttribute('aria-label', 'Ajouter un commentaire');
  input.value = (social.drafts || {})[a.id] || '';
  const send = iconEl('button', 'comment-send', 'suivant', '');
  send.type = 'button';
  send.dataset.sendComment = a.id;
  send.setAttribute('aria-label', 'Envoyer le commentaire');
  row.append(input, send);
  box.append(row);
  return box;
}

// Menu « … » d'un post d'un autre : masquer, signaler.
function postMenu(a, mine) {
  const m = el('div', 'post-menu');
  m.setAttribute('role', 'menu');
  const item = (label, data, val) => {
    const b = el('button', 'post-menu-item', label);
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    b.dataset[data] = val;
    b.dataset.act = a.id;
    return b;
  };
  if (a.user_id === mine) {
    m.append(item('Supprimer ce post', 'delPost', a.id));
    const all = el('button', 'post-menu-item', 'Voir tous mes posts');
    all.type = 'button';
    all.setAttribute('role', 'menuitem');
    all.dataset.go = 'mesposts';
    m.append(all);
    return m;
  }
  m.append(item('Masquer ce post', 'hidePost', a.id));
  if (postPhotos(a.payload).length) m.append(item('Signaler une photo choquante', 'report', 'photo'));
  m.append(item('Signaler : spam ou faux', 'report', 'spam'));
  return m;
}

function audienceLabel(v) {
  const found = OPTIONS.feedAudience.find(([k]) => k === v);
  return found ? found[1] : 'Amis';
}

// Nouveau post, plein écran, comme une story : photos, légende, séance, qui voit, « Publier ».
const composer = { step: 'choose', files: [], urls: [], pick: '', caption: '', audience: 'friends', busy: false };

// Tout ce que je pourrais poster (7 derniers jours), et ce qui l'est déjà.
function postOptions() {
  sharePending(); // range la première fois les vieux exploits comme déjà traités
  return postChoices(feedItems(settings, loadHistory(), loadMats(), new Date()), readJson(PUBLISHED_KEY) || []);
}
function composerItem() {
  if (!composer.pick) return null;
  const c = postOptions();
  return [c.session, c.win].map((x) => x.item).find((i) => i && i.key === composer.pick) || null;
}

function composerDialog() {
  let dlg = document.getElementById('composer');
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.id = 'composer';
  dlg.className = 'composer';
  dlg.setAttribute('aria-labelledby', 'composerTitle');
  document.body.append(dlg);
  dlg.addEventListener('click', composerClick);
  dlg.addEventListener('change', (e) => {
    if (e.target.id !== 'composerFile') return;
    const files = [...(e.target.files || [])].filter((f) => /^image\//.test(f.type));
    const room = POST_PHOTO_MAX - composer.files.length;
    if (files.length > room) toast(`${POST_PHOTO_MAX} photos au plus`);
    for (const f of files.slice(0, Math.max(0, room))) {
      composer.files.push(f);
      composer.urls.push(URL.createObjectURL(f));
    }
    renderComposer();
  });
  dlg.addEventListener('input', (e) => {
    if (e.target.id !== 'composerCaption') return;
    composer.caption = e.target.value;
    const n = dlg.querySelector('#composerCount');
    if (n) n.textContent = `${composer.caption.length}/${CAPTION_MAX}`;
    const go = dlg.querySelector('#composerPublish');
    const ready = composerReady({ item: composerItem(), photos: composer.files.length, caption: composer.caption });
    if (go && !composer.busy) go.disabled = !ready;
    const hint = dlg.querySelector('.composer-hint');
    if (hint) hint.hidden = ready;
  });
  dlg.addEventListener('close', () => { composer.urls.forEach((u) => URL.revokeObjectURL(u)); composer.files = []; composer.urls = []; });
  return dlg;
}

function openComposer() {
  const dlg = composerDialog();
  composer.step = 'choose';
  composer.files = [];
  composer.urls = [];
  composer.caption = '';
  composer.pick = '';
  composer.audience = feedAudience(settings);
  composer.busy = false;
  renderComposer();
  if (!dlg.open) dlg.showModal();
}

// Écran 1 du bouton Poster : trois grosses cartes.
function composerChoices() {
  const c = postOptions();
  const body = el('div', 'composer-body composer-choose');
  const card = (id, ico, title, sub, opts = {}) => {
    const b = el('button', 'composer-choice' + (opts.hot ? ' is-hot' : ''));
    b.type = 'button';
    b.id = id;
    b.dataset.choose = opts.key || '';
    if (opts.off) b.disabled = true;
    const i = el('span', 'composer-choice-ico');
    i.append(icon(ico));
    const txt = el('span', 'composer-choice-text');
    txt.append(el('strong', null, title), el('span', null, sub));
    b.append(i, txt);
    if (opts.hot) b.append(el('span', 'composer-choice-new', 'Nouveau'));
    return b;
  };
  const sv = c.session.item ? postView(c.session.item) : null;
  const sessionSub = c.session.state === 'none' ? 'Aucune séance ces 7 derniers jours'
    : c.session.state === 'shared' ? `${sv.title} : déjà postée` : `${sv.title}, ${timeAgo(c.session.item.at, Date.now())}`;
  const wv = c.win.item ? postView(c.win.item) : null;
  const winSub = c.win.state === 'none' ? 'Gagne une barrette, une médaille ou tiens ta flamme'
    : c.win.state === 'shared' ? 'Rien de nouveau depuis ton dernier succès posté' : wv.title;
  body.append(
    card('chooseSession', c.session.item && c.session.item.kind === 'mat' ? 'kimono' : 'seance', 'Ma dernière séance', sessionSub, { key: c.session.item && c.session.item.key, off: c.session.state !== 'new', hot: c.session.state === 'new' }),
    card('chooseWin', c.win.item ? postView(c.win.item).badge || 'medaille' : 'medaille', 'Mon dernier succès', winSub, { key: c.win.item && c.win.item.key, off: c.win.state !== 'new', hot: c.win.state === 'new' }),
    card('chooseFree', 'photo', 'Post libre', 'Une photo, un texte, ce que tu veux'),
  );
  return body;
}

function renderComposer() {
  const dlg = composerDialog();
  const nodes = [];
  const head = el('div', 'composer-head');
  const close = iconEl('button', 'composer-close', composer.step === 'choose' ? 'fermer' : 'retour', '');
  close.type = 'button';
  close.id = composer.step === 'choose' ? 'composerClose' : 'composerBack';
  close.setAttribute('aria-label', composer.step === 'choose' ? 'Fermer' : 'Revenir aux choix');
  const h = el('h2', 'composer-title', composer.step === 'choose' ? 'Que veux-tu poster ?' : 'Nouveau post');
  h.id = 'composerTitle';
  head.append(close, h);
  if (composer.step !== 'choose') {
    const x = iconEl('button', 'composer-close composer-close-end', 'fermer', '');
    x.type = 'button';
    x.id = 'composerClose';
    x.setAttribute('aria-label', 'Fermer');
    head.append(x);
  }
  nodes.push(head);
  if (composer.step === 'choose') {
    nodes.push(composerChoices());
    dlg.replaceChildren(...nodes);
    return;
  }
  const body = el('div', 'composer-body');
  const item = composerItem();
  if (item) {
    const v = postView(item);
    const what = el('div', 'composer-what');
    what.append(icon(v.badge || (item.kind === 'mat' ? 'kimono' : 'seance')));
    const t = el('span', 'composer-what-text');
    t.append(el('strong', null, v.title || activityText(item)));
    if (v.stats.length) t.append(el('span', null, v.stats.map(([k, x]) => `${k} ${x}`).join(' · ')));
    what.append(t);
    body.append(what);
  }
  // Photos d'abord : c'est la partie la plus visible.
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = true;
  input.id = 'composerFile';
  input.className = 'visually-hidden';
  const zone = el('div', 'composer-photos' + (composer.files.length ? ' has-photos' : ''));
  if (!composer.files.length) {
    const big = el('label', 'composer-drop');
    big.htmlFor = 'composerFile';
    big.id = 'composerAddPhoto';
    big.append(icon('photo', 'composer-drop-ico'), el('strong', null, 'Ajouter des photos'), el('span', null, `Galerie ou appareil photo, ${POST_PHOTO_MAX} au plus`));
    zone.append(input, big);
  } else {
    zone.append(input);
    composer.urls.forEach((u, i) => {
      const f = el('figure', 'composer-thumb');
      const img = document.createElement('img');
      img.src = u;
      img.alt = `Photo ${i + 1}`;
      const rm = iconEl('button', 'post-photo-del', 'fermer', '');
      rm.type = 'button';
      rm.dataset.unpick = i;
      rm.setAttribute('aria-label', `Enlever la photo ${i + 1}`);
      f.append(img, rm);
      zone.append(f);
    });
    if (composer.files.length < POST_PHOTO_MAX) {
      const more = el('label', 'composer-thumb composer-more');
      more.htmlFor = 'composerFile';
      more.id = 'composerAddPhoto';
      more.setAttribute('aria-label', 'Ajouter une photo');
      more.append(icon('plus'));
      zone.append(more);
    }
  }
  body.append(zone);
  const cap = document.createElement('textarea');
  cap.id = 'composerCaption';
  cap.className = 'social-input composer-caption';
  cap.placeholder = 'Écris une légende (facultatif)';
  cap.setAttribute('aria-label', 'Légende');
  cap.maxLength = CAPTION_MAX;
  cap.rows = 2;
  cap.value = composer.caption;
  const count = el('span', 'composer-count', `${composer.caption.length}/${CAPTION_MAX}`);
  count.id = 'composerCount';
  body.append(cap, count);
  body.append(el('h3', 'composer-h', 'Qui peut voir ?'));
  const aud = el('div', 'chips composer-aud');
  for (const [k, label] of audienceOptions(settings)) {
    const c = el('button', 'chip', label);
    c.type = 'button';
    c.dataset.caud = k;
    c.setAttribute('aria-pressed', String(composer.audience === k));
    aud.append(c);
  }
  body.append(aud);
  nodes.push(body);
  const foot = el('div', 'composer-foot');
  const go = el('button', 'btn btn-primary composer-publish', 'Poster');
  go.type = 'button';
  go.id = 'composerPublish';
  const ready = composerReady({ item, photos: composer.files.length, caption: composer.caption });
  go.disabled = composer.busy || !ready;
  const hint = el('p', 'muted small composer-hint', 'Ajoute une photo ou écris quelque chose');
  hint.hidden = ready;
  foot.append(hint);
  foot.append(go);
  nodes.push(foot);
  dlg.replaceChildren(...nodes);
}

async function composerClick(e) {
  const t = e.target;
  const dlg = composerDialog();
  if (t === dlg || t.closest('#composerClose')) { dlg.close(); return; }
  if (t.closest('#composerBack')) { composer.step = 'choose'; renderComposer(); return; }
  if (t.closest('[data-choose]')) {
    composer.pick = t.closest('[data-choose]').dataset.choose;
    composer.step = 'edit';
    renderComposer();
    const cap = dlg.querySelector('#composerCaption');
    if (cap && !composer.pick) cap.focus();
    return;
  }
  if (t.closest('[data-unpick]')) {
    const i = Number(t.closest('[data-unpick]').dataset.unpick);
    URL.revokeObjectURL(composer.urls[i]);
    composer.files.splice(i, 1);
    composer.urls.splice(i, 1);
    renderComposer();
  } else if (t.closest('[data-caud]')) {
    composer.audience = t.closest('[data-caud]').dataset.caud;
    settings.feedAudience = composer.audience;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* gardé pour cette visite */ }
    renderComposer();
  } else if (t.closest('#composerPublish')) {
    const item = composerItem();
    const go = t.closest('#composerPublish');
    composer.busy = true;
    if (typeof setBusy === 'function') setBusy(go, true);
    try {
      await socialPost({ item, files: composer.files, caption: composer.caption, audience: composer.audience });
      const audience = composer.audience;
      dlg.close();
      toast(audience === 'private' ? 'Posté, rien que pour toi' : `Posté pour ${audience === 'public' ? 'tout le monde' : 'tes amis'} !`);
      if (typeof playSfx === 'function') playSfx('coin');
      social.screen = 'feed';
      social.feedTab = audience === 'public' ? 'public' : 'amis';
      try {
        await socialFetchFeed();
        if (audience === 'public') await socialFetchPublic();
      } catch { /* le fil se mettra à jour à la prochaine visite */ }
      updateDuelDot();
      renderSocial();
      window.scrollTo(0, 0);
    } catch (ex) {
      composer.busy = false;
      if (typeof setBusy === 'function') setBusy(go, false);
      go.disabled = false;
      toast(ex.info && ex.info.storage ? 'Envoi des photos impossible : le stockage n\'est pas prêt (SQL à coller dans Supabase ?)'
        : ex.info ? 'Le serveur refuse ce post (script social.sql à relancer ?)' : 'Pas de connexion : réessaie quand tu as du réseau');
    }
  }
}

// Story : en haut du fil, moi (« Publier », avec un +) puis les amis qui ont publié depuis 2 jours.
function storyBar(profile, rows, names, feed) {
  const bar = el('div', 'story-bar');
  bar.id = 'storyBar';
  const pending = sharePending().length;
  const me = el('button', 'story story-me' + (pending ? ' has-pending' : ''));
  me.type = 'button';
  me.id = 'composeBtn';
  me.dataset.compose = '1';
  me.setAttribute('aria-label', pending ? `Poster : ${pending} à partager` : 'Poster');
  const mine = rows.find((r) => r.user_id === profile.user_id) || {};
  const ring = el('span', 'story-ring');
  ring.append(avatarEl({ pseudo: profile.pseudo, stats: mine.stats, photo: profile.photo }, 'board-avatar story-avatar'));
  const plus = el('span', 'story-plus');
  plus.append(icon('plus'));
  ring.append(plus);
  me.append(ring, el('span', 'story-name', pending ? 'À partager' : 'Poster'));
  bar.append(me);
  for (const uid of storyPeople(feed, profile.user_id)) {
    const who = names.get(uid);
    if (!who) continue;
    const b = el('button', 'story');
    b.type = 'button';
    b.dataset.story = uid;
    b.setAttribute('aria-label', `Voir le dernier post de ${who.pseudo}`);
    const r = el('span', 'story-ring is-new');
    r.append(avatarEl(who, 'board-avatar story-avatar'));
    b.append(r, el('span', 'story-name', who.pseudo));
    bar.append(b);
  }
  return bar;
}

const SOCIAL_SCREENS = [['feed:amis', 'Amis', 'amis'], ['feed:public', 'Découverte', 'monde'], ['classement', 'Classements', 'medaille'], ['mesposts', 'Mes posts', 'photo']];

// En-tête du social : menu Amis / Découverte / Classements à gauche, bouton « mes amis » à droite.
function socialTopBar() {
  const bar = el('div', 'social-top');
  if (social.screen === 'amis' || social.screen === 'mesposts') {
    const back = iconEl('button', 'social-back', 'retour', 'Retour');
    back.type = 'button';
    back.id = 'socialBack';
    bar.append(back, el('h2', 'social-top-title', social.screen === 'amis' ? 'Mes amis' : 'Mes posts'));
    return bar;
  }
  const cur = social.screen === 'classement' ? 'classement' : `feed:${social.feedTab}`;
  const label = (SOCIAL_SCREENS.find(([k]) => k === cur) || SOCIAL_SCREENS[0])[1];
  const menu = el('button', 'social-menu-btn');
  menu.type = 'button';
  menu.id = 'socialMenuBtn';
  menu.setAttribute('aria-haspopup', 'menu');
  menu.setAttribute('aria-expanded', String(!!social.menuOpen));
  menu.append(el('span', null, label), el('span', 'social-chevron', '\u2304'));
  const drop = el('div', 'social-menu');
  drop.id = 'socialMenu';
  drop.setAttribute('role', 'menu');
  drop.hidden = !social.menuOpen;
  for (const [k, l, ic] of SOCIAL_SCREENS) {
    const it = iconEl('button', 'social-menu-item', ic, l);
    it.type = 'button';
    it.setAttribute('role', 'menuitem');
    it.dataset.go = k;
    if (k === cur) it.setAttribute('aria-current', 'true');
    drop.append(it);
  }
  const friends = el('button', 'social-friends-btn');
  friends.type = 'button';
  friends.id = 'friendsBtn';
  friends.dataset.go = 'amis';
  friends.setAttribute('aria-label', 'Mes amis');
  friends.append(icon('amis'));
  const incoming = (readJson(REQUESTS_KEY) || []).filter((r) => r.incoming).length;
  if (incoming) friends.append(el('span', 'social-badge', String(incoming)));
  bar.append(menu, drop, friends);
  return bar;
}

// Fil : à partager, puis une carte par publication.
function feedScreen(rows, profile) {
  const nodes = [storyBar(profile, rows, new Map(rows.map((r) => [r.user_id, r])), visibleFeed(readJson(FEED_KEY) || [], readJson(HIDDEN_KEY)))];
  const incoming = (readJson(REQUESTS_KEY) || []).filter((r) => r.incoming);
  if (incoming.length) {
    const b = el('button', 'social-banner');
    b.type = 'button';
    b.dataset.go = 'amis';
    b.append(icon('amis'), el('span', null, incoming.length > 1 ? `${incoming.length} demandes d'amis à voir` : `${incoming[0].pseudo} veut être ton ami`));
    nodes.push(b);
  }
  const week = weekKey(new Date());
  const invites = (readJson(DUELS_KEY) || []).filter((d) => duelStatus(d, profile.user_id, {}, week).state === 'invited');
  if (invites.length) {
    const from = rows.find((r) => r.user_id === invites[0].from_user);
    const b = el('button', 'social-banner');
    b.type = 'button';
    b.id = 'duelBanner';
    b.dataset.go = 'classement';
    b.append(icon('record'), el('span', null, invites.length > 1 ? `${invites.length} défis t'attendent` : `${from ? from.pseudo : 'Un ami'} te lance un défi`));
    nodes.push(b);
  }
  const now = Date.now();
  const names = new Map(rows.map((r) => [r.user_id, r]));
  const fab = el('button', 'compose-fab');
  fab.type = 'button';
  fab.id = 'composeFab';
  fab.dataset.compose = '1';
  fab.append(icon('plus'), el('span', null, 'Poster'));
  nodes.push(fab);
  const pendingN = sharePending().length;
  if (pendingN) {
    const nudge = el('button', 'social-banner share-nudge');
    nudge.type = 'button';
    nudge.id = 'shareNudge';
    nudge.dataset.compose = '1';
    nudge.append(icon('photo'), el('span', null, pendingN > 1 ? `${pendingN} choses à partager : appuie pour poster` : 'Ta dernière séance attend : appuie pour la poster'));
    nodes.push(nudge);
  }
  const friends = rows.filter((r) => r.user_id !== profile.user_id);
  let feed;
  if (social.feedTab === 'public') {
    const data = readJson(PUBLIC_FEED_KEY);
    if (!data) { nodes.push(el('p', 'muted small social-empty', 'Chargement…')); return nodes; }
    for (const n of data.names || []) if (!names.has(n.user_id)) names.set(n.user_id, { user_id: n.user_id, pseudo: n.pseudo, stats: { belt: { belt: n.belt } }, photo: n.photo || null, stranger: true });
    feed = data.rows || [];
    if (!feed.length) {
      const c = el('div', 'card social-feed social-empty');
      c.append(el('p', 'muted', 'Personne n\'a encore partagé pour tout le monde. Sois le premier : choisis « Tout le monde » avant de partager.'));
      nodes.push(c);
      return nodes;
    }
  } else {
    feed = readJson(FEED_KEY) || [];
  }
  if (!friends.length && social.feedTab !== 'public') nodes.push(inviteCard());
  if (!feed.length) {
    if (friends.length) {
      const c = el('div', 'card social-feed social-empty');
      c.append(el('p', 'muted', 'Tes séances partagées et celles de tes amis apparaîtront ici. Envoie-leur un « Oss » pour les encourager.'));
      nodes.push(c);
    }
    return nodes;
  }
  feed = visibleFeed(feed, readJson(HIDDEN_KEY));
  const ul = el('ul', 'feed social-feed');
  ul.id = 'feed';
  ul.append(...feed.slice(0, 30).map((a) => feedRow(a, names, profile.user_id, now)));
  nodes.push(ul);
  return nodes;
}

// Pas encore d'amis : on donne envie d'en ajouter.
function inviteCard() {
  const c = el('div', 'card social-invite-cta');
  c.append(el('h2', null, 'À plusieurs, on progresse plus vite'), el('p', 'muted', 'Ajoute tes partenaires du club : vous verrez vos séances, vous vous encouragerez et vous vous lancerez des défis.'));
  const b = iconEl('button', 'btn btn-primary btn-big', 'amis', 'Ajouter des amis');
  b.type = 'button';
  b.id = 'gotoFriends';
  b.dataset.go = 'amis';
  c.append(b);
  return c;
}

// Classements : podium, liste, ta place, puis les défis.
function classementScreen(rows, profile, week) {
  const board = el('div', 'card social-board');
  const chips = el('div', 'chips social-metrics');
  for (const [k, label] of SOCIAL_METRICS) {
    const c = el('button', 'chip', label);
    c.type = 'button';
    c.dataset.metric = k;
    c.setAttribute('aria-pressed', social.metric === k);
    chips.append(c);
  }
  board.append(chips);
  const list = leaderboard(rows, profile.user_id, social.metric, week);
  const ol = el('ol', 'board');
  ol.id = 'board';
  ol.append(...list.map(boardRow));
  if (list.length >= 2) {
    board.append(podiumEl(list));
    ol.classList.add('has-podium');
  }
  board.append(ol);
  if (list.length >= 2) board.append(myPlaceEl(list));
  if (list.length < 2) board.append(el('p', 'muted small', 'Tu es seul pour l\'instant : ajoute des amis pour vous comparer.'));
  if (social.error) board.append(el('p', 'onboard-error', social.error));
  return [board, duelCard(rows, profile)];
}

// Mes amis : recherche, demandes, liste (avec « Flemme ! »), inviter et ajouter par code.
// Confirmation avant de supprimer un post (dans « Mes posts » et dans le fil).
function delConfirmEl(a) {
  const box = el('div', 'my-post-confirm');
  box.setAttribute('role', 'alert');
  box.append(el('p', null, 'Supprimer ce post pour de bon ?'), el('p', 'muted small', 'Ses photos, réactions et commentaires partent avec.'));
  const no = el('button', 'btn btn-small btn-ghost', 'Annuler');
  no.type = 'button';
  no.dataset.cancelDel = a.id;
  const yes = el('button', 'btn btn-small btn-danger', 'Supprimer');
  yes.type = 'button';
  yes.dataset.confirmDel = a.id;
  box.append(no, yes);
  return box;
}

// « Mes posts » : tous mes posts, chacun avec ses compteurs et un bouton pour le supprimer.
function myPostsScreen(profile) {
  const cache = readJson(MY_POSTS_KEY);
  const posts = myPostsView(cache, profile.user_id);
  const card = el('div', 'card my-posts');
  if (!cache) { card.append(el('p', 'muted', 'Chargement de tes posts…')); return [card]; }
  if (!posts.length) {
    card.append(el('p', 'my-posts-empty', 'Tu n\'as encore rien posté.'));
    const go = iconEl('button', 'btn btn-primary', 'plus', 'Poster');
    go.type = 'button';
    go.dataset.compose = '1';
    card.append(go);
    return [card];
  }
  card.append(el('p', 'muted small', posts.length > 1 ? `${posts.length} posts. Supprimer un post retire aussi ses photos, ses réactions et ses commentaires.` : '1 post. Le supprimer retire aussi ses photos, ses réactions et ses commentaires.'));
  const ul = el('ul', 'my-post-list');
  ul.id = 'myPosts';
  const now = Date.now();
  for (const a of posts) {
    const li = el('li', 'my-post');
    li.dataset.mypost = a.id;
    const thumb = el('div', 'my-post-thumb');
    const photos = postPhotos(a.payload);
    if (photos.length) thumb.dataset.postPhoto = photos[0];
    else thumb.append(icon(postView(a).badge || 'kimono'));
    const v = postView(a);
    const caption = a.payload && typeof a.payload.caption === 'string' ? a.payload.caption : '';
    const body = el('div', 'my-post-body');
    body.append(el('p', 'my-post-title', v.title || caption || 'Photo'));
    if (v.title && caption) body.append(el('p', 'my-post-caption', caption));
    const c = a.counts;
    const bits = [timeAgo(Date.parse(a.created_at), now), audienceLabel(a.visibility)];
    if (c.oss) bits.push(`${c.oss} Oss`);
    if (c.reactions) bits.push(c.reactions > 1 ? `${c.reactions} réactions` : '1 réaction');
    if (c.comments) bits.push(c.comments > 1 ? `${c.comments} commentaires` : '1 commentaire');
    body.append(el('p', 'my-post-meta', bits.join(' · ')));
    li.append(thumb, body);
    if (social.confirmDel === a.id) {
      li.append(delConfirmEl(a));
      li.classList.add('is-confirming');
    } else {
      const del = el('button', 'my-post-del');
      del.type = 'button';
      del.dataset.delPost = a.id;
      del.setAttribute('aria-label', `Supprimer le post « ${v.title || caption || 'Photo'} »`);
      del.append(icon('poubelle'));
      li.append(del);
    }
    ul.append(li);
  }
  card.append(ul);
  return [card];
}

function friendsScreen(rows, profile) {
  const nodes = [];
  const friends = rows.filter((r) => r.user_id !== profile.user_id);
  nodes.push(myProfileCard(rows, profile));
  const req = requestsCard();
  if (req) nodes.push(req);
  const card = el('div', 'card social-friends');
  if (friends.length) {
    const search = document.createElement('input');
    search.type = 'search';
    search.id = 'friendSearch';
    search.className = 'social-input social-search';
    search.placeholder = 'Rechercher dans mes amis';
    search.setAttribute('aria-label', 'Rechercher dans mes amis');
    search.value = social.query || '';
    card.append(search);
  }
  const lazy = new Map(slackers(rows, profile.user_id).map((r) => [r.id, r]));
  const today = dateKey(toLocalDate(new Date()));
  const nudged = readJson(NUDGED_KEY) || {};
  const ul = el('ul', 'friend-list');
  ul.id = 'friendList';
  for (const f of friends) {
    const li = el('li', 'friend-item');
    li.dataset.friend = f.user_id;
    li.dataset.pseudo = f.pseudo;
    if (!friendMatches(f.pseudo, social.query || '')) li.hidden = true;
    const top = el('div', 'friend-top');
    const av = avatarEl(f, 'board-avatar');
    const who = el('button', 'friend-who');
    who.type = 'button';
    who.dataset.user = f.user_id;
    const b = f.stats && f.stats.belt;
    who.append(el('span', 'board-name', f.pseudo), el('span', 'board-sub', b ? `Ceinture ${String(b.beltLabel || '').toLowerCase()}${f.stats.flame ? `, flamme ${f.stats.flame} j` : ''}` : ''));
    const rm = el('button', 'btn btn-small btn-ghost hold', 'Retirer');
    rm.type = 'button';
    rm.dataset.remove = f.user_id;
    rm.dataset.pseudo = f.pseudo;
    top.append(av, who, rm);
    li.append(top);
    const z = lazy.get(f.user_id);
    if (z) {
      const done = nudged[z.id] === today;
      const btn = el('button', 'slacker-nudge');
      btn.type = 'button';
      btn.dataset.nudge = z.id;
      btn.dataset.pseudo = z.pseudo;
      btn.dataset.days = String(z.days);
      btn.disabled = done;
      btn.append(el('span', 'slacker-flemme', 'Flemme !'), el('span', 'slacker-cta', done ? 'Relancé aujourd\'hui' : `${z.days} j sans séance · Relance-le`));
      li.append(btn);
    }
    ul.append(li);
  }
  if (friends.length) card.append(ul);
  else card.append(el('p', 'muted', 'Pas encore d\'amis. Invite un partenaire avec ton lien, ou entre son code.'));
  const empty = el('p', 'muted small');
  empty.id = 'friendNoMatch';
  empty.textContent = 'Personne avec ce nom dans tes amis.';
  empty.hidden = !friends.length || friends.some((f) => friendMatches(f.pseudo, social.query || ''));
  card.append(empty);
  const btns = el('div', 'friend-actions');
  const share = iconEl('button', 'btn btn-primary', 'amis', 'Inviter un ami');
  share.type = 'button';
  share.id = 'shareFriendLink';
  btns.append(share);
  card.append(btns);
  nodes.push(card);

  const inv = el('div', 'card social-invite');
  inv.append(el('h2', null, 'Ajouter avec un code'));
  const codeRow = el('p', 'muted small friend-code-row');
  codeRow.append('Ton code : ');
  const code = el('strong', 'friend-code', profile.friend_code);
  code.id = 'myFriendCode';
  codeRow.append(code);
  inv.append(codeRow);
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
  const sent = (readJson(REQUESTS_KEY) || []).filter((r) => !r.incoming);
  if (sent.length) {
    inv.append(el('p', 'friend-h', 'Demandes envoyées'));
    const sl = el('ul', 'friend-list');
    sl.id = 'sentRequests';
    for (const r of sent) {
      const li = el('li', 'friend-sent');
      const cancel = el('button', 'btn btn-small btn-ghost', 'Annuler');
      cancel.type = 'button';
      cancel.dataset.cancelRequest = r.user_id;
      li.append(el('span', null, `${r.pseudo} (en attente)`), cancel);
      sl.append(li);
    }
    inv.append(sl);
  }
  nodes.push(inv);
  return nodes;
}

// Mon profil : ma photo (ou mon initiale), mon pseudo, changer la photo ou le pseudo.
function myProfileCard(rows, profile) {
  const card = el('div', 'card social-profile');
  card.id = 'myProfileCard';
  const mine = rows.find((r) => r.user_id === profile.user_id) || {};
  const has = photoPathOk(profile.photo);
  card.append(avatarEl({ pseudo: profile.pseudo, stats: mine.stats, photo: profile.photo }, 'board-avatar social-profile-avatar'));
  const info = el('div', 'social-profile-info');
  const name = el('p', 'social-profile-name');
  name.append(el('strong', null, profile.pseudo));
  const rn = el('button', 'onboard-link', 'Changer');
  rn.type = 'button';
  rn.id = 'renamePseudo';
  rn.setAttribute('aria-label', 'Changer de pseudo');
  name.append(rn);
  info.append(name, el('span', 'muted small', has ? 'Tes amis voient ta photo, et tout le monde si tu publies en public.' : 'Ajoute une photo : tes amis te reconnaîtront.'));
  const acts = el('div', 'social-profile-actions');
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.id = 'photoInput';
  input.className = 'visually-hidden';
  const pick = el('label', 'btn btn-small');
  pick.htmlFor = 'photoInput';
  pick.id = 'photoPick';
  pick.append(icon('photo'), el('span', null, has ? 'Changer la photo' : 'Ajouter une photo'));
  acts.append(input, pick);
  if (has) {
    const rm = el('button', 'btn btn-small btn-ghost', 'Retirer');
    rm.type = 'button';
    rm.id = 'removePhoto';
    acts.append(rm);
  }
  const mp = el('button', 'btn btn-small btn-ghost');
  mp.type = 'button';
  mp.id = 'myPostsBtn';
  mp.dataset.go = 'mesposts';
  mp.append(icon('photo'), el('span', null, 'Mes posts'));
  acts.append(mp);
  card.append(info, acts);
  return card;
}

// Pastille d'un joueur : sa photo si elle est chargée, sinon son initiale, entourée de la couleur de sa ceinture.
function avatarEl(r, cls) {
  const av = el('span', cls, String(r.pseudo || '?').charAt(0));
  av.setAttribute('aria-hidden', 'true');
  const st = r.stats || {};
  if (st.belt && typeof BELT_COLORS === 'object') av.style.setProperty('--belt', BELT_COLORS[st.belt.belt] || BELT_COLORS.blanche);
  if (photoPathOk(r.photo)) av.dataset.photo = r.photo;
  return av;
}

const DUEL_STATE_TEXT = {
  invited: (o) => `${o} te lance ce défi`,
  waiting: (o) => `En attente de la réponse de ${o}`,
  running: () => 'En cours jusqu\'à dimanche soir',
  won: () => 'Gagné ! Un coffre pour toi',
  lost: (o) => `${o} l'a emporté`,
  declined: () => 'Défi refusé',
  over: () => 'Personne n\'a atteint l\'objectif',
};

function duelBar(label, value, target) {
  const row = el('div', 'duel-bar');
  const pct = Math.min(100, Math.round((value / target) * 100));
  const bar = el('span', 'duel-track');
  const fill = el('i');
  fill.style.width = `${pct}%`;
  bar.append(fill);
  row.append(el('span', 'duel-who', label), bar, el('span', 'duel-val', `${value}/${target}`));
  return row;
}

function duelRow(d, myId, names, stats, week) {
  const st = duelStatus(d, myId, stats, week);
  const other = names.get(st.other) || 'ton ami';
  const li = el('li', `duel duel-${st.state}`);
  li.dataset.duel = d.id;
  li.append(el('p', 'duel-goal', `Toi contre ${other} : ${duelGoal(d.kind, d.target)}`));
  if (['running', 'won', 'lost', 'over'].includes(st.state)) {
    li.append(duelBar('Toi', st.mine, d.target), duelBar(other, st.theirs, d.target));
  }
  li.append(el('p', 'duel-state', DUEL_STATE_TEXT[st.state](other)));
  if (st.state === 'invited') {
    const row = el('div', 'duel-actions');
    const ok = el('button', 'btn btn-primary btn-small', 'Accepter');
    ok.type = 'button';
    ok.dataset.duelAnswer = 'yes';
    const no = el('button', 'btn btn-small btn-ghost', 'Refuser');
    no.type = 'button';
    no.dataset.duelAnswer = 'no';
    row.append(ok, no);
    li.append(row);
  }
  return li;
}

function duelCard(rows, profile) {
  const card = el('div', 'card social-duels');
  card.append(el('h2', null, 'Défis de la semaine'));
  const week = weekKey(new Date());
  const lastWeek = previousWeek(week);
  const duels = (readJson(DUELS_KEY) || []).filter((d) => d.week >= lastWeek).slice(0, 10);
  if (!duels.length) {
    card.append(el('p', 'muted small', 'Touche un ami dans le classement pour lui lancer un défi : le premier qui atteint l\'objectif gagne un coffre.'));
    return card;
  }
  const names = new Map(rows.map((r) => [r.user_id, r.pseudo]));
  const stats = duelStatsById();
  const ul = el('ul', 'duels');
  ul.id = 'duels';
  ul.append(...duels.map((d) => duelRow(d, profile.user_id, names, stats, week)));
  card.append(ul);
  return card;
}

// Sur la fiche d'un ami : lancer un défi pour la semaine (un seul en cours par ami).
const duelDraft = { kind: 'activities', target: 5 };
function duelLauncher(userId, pseudo) {
  const box = el('div', 'duel-launch');
  box.append(el('h3', 'friend-h', 'Lancer un défi'));
  const week = weekKey(new Date());
  const p = loadProfile();
  const open = (readJson(DUELS_KEY) || []).find((d) => [d.from_user, d.to_user].includes(userId) && ['invited', 'waiting', 'running'].includes(duelStatus(d, p.user_id, {}, week).state));
  if (open) {
    box.append(el('p', 'muted small', `Un défi est déjà en cours avec ${pseudo} : ${duelGoal(open.kind, open.target)}.`));
    return box;
  }
  const kinds = el('div', 'chips duel-kinds');
  for (const [k, v] of Object.entries(DUEL_KINDS)) {
    const c = el('button', 'chip', v.label);
    c.type = 'button';
    c.dataset.duelKind = k;
    c.setAttribute('aria-pressed', duelDraft.kind === k);
    kinds.append(c);
  }
  const targets = el('div', 'chips duel-targets');
  for (const n of DUEL_KINDS[duelDraft.kind].presets) {
    const c = el('button', 'chip', duelGoal(duelDraft.kind, n));
    c.type = 'button';
    c.dataset.duelTarget = n;
    c.setAttribute('aria-pressed', duelDraft.target === n);
    targets.append(c);
  }
  const go = el('button', 'btn btn-primary', `Défier ${pseudo}`);
  go.type = 'button';
  go.id = 'duelSend';
  go.dataset.user = userId;
  const err = el('p', 'onboard-error');
  err.id = 'duelError';
  err.setAttribute('role', 'alert');
  box.append(kinds, targets, el('p', 'muted small', 'Cette semaine, le premier qui y arrive gagne un coffre.'), go, err);
  return box;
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
  fig.innerHTML = mascotSvg(row.stats && row.stats.avatar, p.beltId, (row.stats && row.stats.outfit) || null, 'victoire', `Personnage de ${row.pseudo}`);
  const banner = row.stats && typeof row.stats.banner === 'string' && typeof bannerSvg === 'function' ? bannerSvg(row.stats.banner) : '';
  if (banner) { fig.classList.add('has-banner'); fig.insertAdjacentHTML('afterbegin', banner); }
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
  if (!isMe) nodes.push(duelLauncher(userId, row.pseudo));
  const close = el('button', 'btn btn-primary friend-close', 'Fermer');
  close.type = 'button';
  close.id = 'friendClose';
  nodes.push(close);
  dlg.replaceChildren(...nodes);
  dlg.dataset.user = userId;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

// Demandes d'amis reçues (en haut de l'écran) : accepter ou refuser.
function requestsCard() {
  const incoming = (readJson(REQUESTS_KEY) || []).filter((r) => r.incoming);
  if (!incoming.length) return null;
  const card = el('div', 'card social-requests');
  card.append(el('h2', null, incoming.length > 1 ? `${incoming.length} demandes d'amis` : 'Demande d\'ami'));
  const ul = el('ul', 'request-list');
  ul.id = 'requests';
  for (const r of incoming) {
    const li = el('li', 'request');
    li.dataset.request = r.user_id;
    const av = el('span', 'board-avatar', String(r.pseudo || '?').charAt(0));
    av.setAttribute('aria-hidden', 'true');
    const who = el('span', 'request-who');
    who.append(el('strong', null, r.pseudo), el('span', 'muted small', 'veut être ton ami'));
    const ok = el('button', 'btn btn-primary btn-small', 'Accepter');
    ok.type = 'button';
    ok.dataset.requestAnswer = 'yes';
    const no = el('button', 'btn btn-small btn-ghost', 'Refuser');
    no.type = 'button';
    no.dataset.requestAnswer = 'no';
    const actions = el('span', 'request-actions');
    actions.append(ok, no);
    li.append(av, who, actions);
    ul.append(li);
  }
  card.append(ul);
  return card;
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
    nodes.push(socialTopBar());
    if (social.screen === 'classement') nodes.push(...classementScreen(rows, profile, week));
    else if (social.screen === 'amis') nodes.push(...friendsScreen(rows, profile));
    else if (social.screen === 'mesposts') nodes.push(...myPostsScreen(profile));
    else nodes.push(...feedScreen(rows, profile));
  }
  box.dataset.screen = profile && session && session.user ? (social.screen || 'feed') : 'gate';
  box.replaceChildren(...nodes);
  hydrateAvatars(box);
  document.body.classList.toggle('has-fab', Boolean(box.querySelector('#composeFab')));
  document.body.classList.toggle('is-reacting', Boolean(box.querySelector('.react-panel')));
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
      try { await socialFetchFeed(); if (social.feedTab === 'public') await socialFetchPublic(); } catch (e) { if (!e.info) throw e; }
      try { await socialDuelsTick(); } catch (e) { if (!e.info) throw e; }
      try { await socialFetchRequests(); updateDuelDot(); } catch (e) { if (!e.info) throw e; }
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
    toast(r.text);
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
  updateDuelDot();
  box.addEventListener('click', async (e) => {
    const t = e.target;
    // Menu ouvert : un appui ailleurs le referme.
    if (social.menuOpen && !t.closest('#socialMenu, #socialMenuBtn')) { social.menuOpen = false; renderSocial(); if (!t.closest('[data-go]')) return; }
    if (t.closest('#socialMenuBtn')) { social.menuOpen = !social.menuOpen; renderSocial(); return; }
    if (t.closest('[data-go]') || t.closest('#socialBack')) {
      const go = t.closest('#socialBack') ? `feed:${social.feedTab}` : t.closest('[data-go]').dataset.go;
      social.menuOpen = false;
      social.menuPost = null;
      social.screen = go.startsWith('feed') ? 'feed' : go;
      if (go.startsWith('feed:')) social.feedTab = go.slice(5);
      renderSocial();
      window.scrollTo({ top: 0 });
      if (go === 'mesposts') {
        social.confirmDel = null;
        try { await socialFetchMyPosts(); } catch { if (!readJson(MY_POSTS_KEY)) writeJson(MY_POSTS_KEY, []); toast('Pas de connexion : posts de la dernière visite'); }
        renderSocial();
      }
      if (go === 'feed:public') {
        try { await socialFetchPublic(); } catch { if (!readJson(PUBLIC_FEED_KEY)) writeJson(PUBLIC_FEED_KEY, { rows: [], names: [] }); toast('Pas de connexion : fil de la dernière visite'); }
        renderSocial();
      }
      return;
    }
    if (t.closest('[data-del-post]')) {
      social.confirmDel = Number(t.closest('[data-del-post]').dataset.delPost);
      social.menuPost = null;
      renderSocial();
      const c = box.querySelector('.my-post-confirm');
      if (c) c.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    if (t.closest('[data-cancel-del]')) { social.confirmDel = null; renderSocial(); return; }
    if (t.closest('[data-confirm-del]')) {
      const b = t.closest('[data-confirm-del]');
      b.disabled = true;
      try {
        await socialDeletePost(Number(b.dataset.confirmDel));
        social.confirmDel = null;
        toast('Post supprimé');
      } catch { b.disabled = false; toast('Pas de connexion : réessaie plus tard'); return; }
      renderSocial();
      return;
    }
    if (t.closest('#socialSignup')) openAccountPage('signup');
    else if (t.closest('#socialLogin')) openAccountPage('login');
    else if (t.closest('[data-compose]')) {
      openComposer();
    } else if (t.closest('[data-story]')) {
      const row = box.querySelector(`#feed .feed-row[data-user="${t.closest('[data-story]').dataset.story}"]`);
      if (row) {
        row.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        row.classList.remove('is-flash');
        void row.offsetWidth;
        row.classList.add('is-flash');
      }
    } else if (t.closest('[data-ftab]')) {
      social.feedTab = t.closest('[data-ftab]').dataset.ftab;
      renderSocial();
      if (social.feedTab === 'public') {
        try { await socialFetchPublic(); } catch { if (!readJson(PUBLIC_FEED_KEY)) writeJson(PUBLIC_FEED_KEY, { rows: [], names: [] }); toast('Pas de connexion : fil de la dernière visite'); }
        renderSocial();
      }
    } else if (t.closest('[data-aud-id]')) {
      const b = t.closest('[data-aud-id]');
      const opts = audienceOptions(settings).map(([k]) => k);
      const next = opts[(opts.indexOf(b.dataset.aud) + 1) % opts.length];
      const id = Number(b.dataset.audId);
      const set = (v) => {
        writeJson(FEED_KEY, (readJson(FEED_KEY) || []).map((a) => (a.id === id ? { ...a, visibility: v } : a)));
        const pub = readJson(PUBLIC_FEED_KEY);
        if (pub) writeJson(PUBLIC_FEED_KEY, { ...pub, rows: pub.rows.filter((a) => a.id !== id || v === 'public').map((a) => (a.id === id ? { ...a, visibility: v } : a)) });
      };
      const before = b.dataset.aud;
      set(next);
      renderSocial();
      try {
        await socialSetVisibility(id, next);
        toast(`Visible par : ${audienceLabel(next).toLowerCase()}`);
      } catch { set(before); renderSocial(); toast('Pas de connexion : visibilité inchangée'); }
    } else if (t.closest('[data-metric]')) {
      social.metric = t.closest('[data-metric]').dataset.metric;
      renderSocial();
    } else if (t.closest('#pseudoSave')) {
      const pseudo = document.getElementById('pseudoInput').value.trim();
      const err = document.getElementById('pseudoError');
      if (!pseudoOk(pseudo)) { err.textContent = '3 à 20 caractères : lettres sans accent, chiffres, point, tiret ou souligné.'; return; }
      t.disabled = true;
      setBusy(t, true);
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
        setBusy(t, false);
      }
    } else if (t.closest('[data-nudge]')) {
      const btn = t.closest('[data-nudge]');
      const text = trad(nudgeText(btn.dataset.pseudo, Number(btn.dataset.days)));
      let sent = false;
      try {
        if (navigator.share) { await navigator.share({ title: 'BJJ Prep', text }); sent = true; }
      } catch (ex) { if (ex && ex.name === 'AbortError') return; }
      if (!sent) {
        try { await navigator.clipboard.writeText(text); toast(`Message copié : envoie-le à ${btn.dataset.pseudo}`); } catch { toast(text); }
      }
      writeJson(NUDGED_KEY, { ...(readJson(NUDGED_KEY) || {}), [btn.dataset.nudge]: dateKey(toLocalDate(new Date())) });
      renderSocial();
    } else if (t.closest('#shareFriendLink')) {
      const p = loadProfile();
      const url = friendLink(location.origin + location.pathname, p.friend_code);
      const text = trad(`Ajoute-moi sur BJJ Prep (code ${p.friend_code}) : ${url}`);
      try {
        if (navigator.share) { await navigator.share({ title: 'BJJ Prep', text, url }); return; }
      } catch (ex) { if (ex && ex.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); toast('Lien copié : colle-le dans un message'); } catch { toast(p.friend_code); }
    } else if (t.closest('#addFriendBtn')) {
      const err = document.getElementById('friendError');
      const code = friendCodeFrom(document.getElementById('friendCodeInput').value);
      if (!code) { err.textContent = 'Un code ressemble à OSS-K7P2QX.'; return; }
      t.disabled = true;
      setBusy(t, true);
      try {
        const r = await socialAddFriend(code);
        if (r.error) { err.textContent = r.error; return; }
        toast(r.text);
        document.getElementById('friendCodeInput').value = '';
        await socialFetchFriends();
        try { await socialFetchRequests(); } catch { /* affichées au prochain passage */ }
        renderSocial();
      } catch (ex) {
        err.textContent = ex.info ? 'Impossible d\'ajouter cet ami pour le moment.' : 'Pas de connexion : réessaie quand tu as du réseau.';
      } finally {
        t.disabled = false;
        setBusy(t, false);
      }
    } else if (t.closest('[data-remove]')) {
      const b = t.closest('[data-remove]');
      if (!holdOk(b, `Retirer ${b.dataset.pseudo} de tes amis ?`)) return;
      try {
        await socialRemoveFriend(b.dataset.remove);
        writeJson(FRIENDS_KEY, loadFriendsCache().filter((r) => r.user_id !== b.dataset.remove));
        renderSocial();
      } catch { toast('Impossible pour le moment'); }
    } else if (t.closest('[data-react]')) {
      const id = Number(t.closest('[data-react]').dataset.react);
      social.reactPost = social.reactPost === id ? null : id;
      renderSocial();
    } else if (t.closest('[data-react-kind]')) {
      social.reactKind = t.closest('[data-react-kind]').dataset.reactKind; // le label ouvre ensuite la caméra
    } else if (t.closest('[data-unreact]')) {
      const b = t.closest('[data-unreact]');
      b.disabled = true;
      try { await socialRemoveRealmoji(Number(b.dataset.unreact)); social.reactPost = null; toast('Réaction retirée'); } catch { b.disabled = false; toast('Pas de connexion : réessaie plus tard'); }
      renderSocial();
    } else if (t.closest('[data-open-comments]')) {
      social.openComments = Number(t.closest('[data-open-comments]').dataset.openComments);
      renderSocial();
    } else if (t.closest('[data-send-comment]')) {
      sendComment(Number(t.closest('[data-send-comment]').dataset.sendComment));
    } else if (t.closest('[data-del-comment]')) {
      const b = t.closest('[data-del-comment]');
      if (!confirm('Supprimer ce commentaire ?')) return;
      b.disabled = true;
      try { await socialDeleteComment(Number(b.dataset.act), Number(b.dataset.delComment)); toast('Commentaire supprimé'); } catch { b.disabled = false; toast('Pas de connexion : réessaie plus tard'); }
      renderSocial();
    } else if (t.closest('[data-report-comment]')) {
      const b = t.closest('[data-report-comment]');
      if (!confirm('Signaler ce commentaire ? Il sera masqué chez toi.')) return;
      b.disabled = true;
      try { await socialReportComment(Number(b.dataset.reportComment)); toast('Merci, c\'est signalé'); } catch { b.disabled = false; toast('Pas de connexion : réessaie plus tard'); }
      renderSocial();
    } else if (t.closest('[data-oss]')) {
      const b = t.closest('[data-oss]');
      const id = Number(b.dataset.oss);
      const on = b.getAttribute('aria-pressed') !== 'true';
      const me = loadSession().user.id;
      const patch = (list, add) => (list || []).map((a) => (a.id !== id ? a : {
        ...a, reactions: add ? [...(a.reactions || []).filter((r) => r.user_id !== me), { user_id: me }] : (a.reactions || []).filter((r) => r.user_id !== me),
      }));
      const update = (add) => {
        writeJson(FEED_KEY, patch(readJson(FEED_KEY), add));
        const pub = readJson(PUBLIC_FEED_KEY);
        if (pub) writeJson(PUBLIC_FEED_KEY, { ...pub, rows: patch(pub.rows, add) });
      };
      update(on);
      renderSocial();
      if (on) {
        if (typeof playSfx === 'function') playSfx('coin');
        const nb = document.querySelector(`[data-oss="${id}"]`);
        if (nb) nb.classList.add('oss-pop');
      }
      try { await socialOss(id, on); } catch { update(!on); renderSocial(); toast('Pas de connexion : « Oss » non envoyé'); }
    } else if (t.closest('.board-row, .podium-slot[data-user], .friend-who, .feed-row .board-avatar, .feed-text strong')) {
      const r = t.closest('[data-user]');
      if (r) openFriendSheet(r.dataset.user);
    } else if (t.closest('[data-duel-answer]')) {
      const b = t.closest('[data-duel-answer]');
      const id = b.closest('[data-duel]').dataset.duel;
      b.disabled = true;
      try {
        await socialAnswerDuel(id, b.dataset.duelAnswer === 'yes');
        toast(b.dataset.duelAnswer === 'yes' ? 'Défi accepté : à toi de jouer !' : 'Défi refusé');
        updateDuelDot();
        renderSocial();
      } catch { b.disabled = false; toast('Pas de connexion : réessaie plus tard'); }
    } else if (t.closest('[data-request-answer]')) {
      const b = t.closest('[data-request-answer]');
      const li = b.closest('[data-request]');
      const yes = b.dataset.requestAnswer === 'yes';
      const pseudo = li.querySelector('strong').textContent;
      li.querySelectorAll('button').forEach((x) => { x.disabled = true; });
      try {
        const r = await socialAnswerRequest(li.dataset.request, yes);
        if (r.error === 'too_many') toast(ADD_FRIEND_ERRORS.too_many);
        else toast(yes ? `Tu es maintenant ami avec ${pseudo}` : 'Demande refusée');
        if (yes) await socialFetchFriends();
        updateDuelDot();
        renderSocial();
      } catch { li.querySelectorAll('button').forEach((x) => { x.disabled = false; }); toast('Pas de connexion : réessaie plus tard'); }
    } else if (t.closest('[data-cancel-request]')) {
      const b = t.closest('[data-cancel-request]');
      b.disabled = true;
      try { await socialCancelRequest(b.dataset.cancelRequest); toast('Demande annulée'); renderSocial(); } catch { b.disabled = false; toast('Pas de connexion : réessaie plus tard'); }
    } else if (t.closest('[data-more]')) {
      const id = Number(t.closest('[data-more]').dataset.more);
      social.menuPost = social.menuPost === id ? null : id;
      renderSocial();
    } else if (t.closest('[data-hide-post]')) {
      hidePost(Number(t.closest('[data-hide-post]').dataset.act));
      social.menuPost = null;
      toast('Post masqué');
      renderSocial();
    } else if (t.closest('[data-report]')) {
      const b = t.closest('[data-report]');
      b.disabled = true;
      try {
        await socialReport(Number(b.dataset.act), b.dataset.report);
        social.menuPost = null;
        toast('Merci, c\'est signalé : le post est masqué');
      } catch { b.disabled = false; toast('Pas de connexion : réessaie plus tard'); }
      renderSocial();
    } else if (t.closest('[data-del-photo]')) {
      const b = t.closest('[data-del-photo]');
      if (!confirm('Retirer cette photo ?')) return;
      b.disabled = true;
      try { await socialRemovePostPhoto(Number(b.dataset.act), b.dataset.delPhoto); toast('Photo retirée'); } catch { b.disabled = false; toast('Pas de connexion : réessaie plus tard'); }
      renderSocial();
    } else if (t.closest('#removePhoto')) {
      t.closest('#removePhoto').disabled = true;
      try { await socialRemovePhoto(); toast('Photo retirée'); } catch { toast('Pas de connexion : réessaie plus tard'); }
      renderSocial();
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
  dlg.addEventListener('click', async (e) => {
    const t = e.target;
    // Bouton Fermer, ou clic sur le fond (hors de la feuille).
    if (t.closest('#friendClose') || t === dlg) { dlg.close(); return; }
    const kind = t.closest('[data-duel-kind]');
    const target = t.closest('[data-duel-target]');
    if (kind || target) {
      if (kind) {
        duelDraft.kind = kind.dataset.duelKind;
        duelDraft.target = DUEL_KINDS[duelDraft.kind].presets[1];
      } else duelDraft.target = Number(target.dataset.duelTarget);
      const scroll = dlg.scrollTop;
      openFriendSheet(dlg.dataset.user);
      dlg.scrollTop = scroll;
      const again = dlg.querySelector(kind ? `[data-duel-kind="${duelDraft.kind}"]` : `[data-duel-target="${duelDraft.target}"]`);
      if (again) again.focus();
      return;
    }
    if (t.closest('#duelSend')) {
      const b = t.closest('#duelSend');
      b.disabled = true;
      try {
        await socialCreateDuel(b.dataset.user, duelDraft.kind, duelDraft.target);
        dlg.close();
        toast('Défi lancé ✓');
        renderSocial();
      } catch (ex) {
        b.disabled = false;
        document.getElementById('duelError').textContent = ex.info ? 'Impossible de lancer ce défi (vous êtes toujours amis ?).' : 'Pas de connexion : réessaie quand tu as du réseau.';
      }
    }
  });
  // Photo de profil choisie : recadrée, réduite, envoyée.
  box.addEventListener('change', async (e) => {
    if (e.target.dataset && e.target.dataset.realmojiFor) {
      const id = Number(e.target.dataset.realmojiFor);
      const file = e.target.files && e.target.files[0];
      if (!file || !/^image\//.test(file.type)) return;
      const kind = REALMOJI_KINDS.some(([k]) => k === social.reactKind) ? social.reactKind : 'oss';
      try {
        await socialRealmoji(id, kind, file);
        social.reactPost = null;
        if (typeof playSfx === 'function') playSfx('coin');
        toast('Réaction envoyée !');
      } catch (ex) { toast(ex.info && ex.info.storage ? 'Envoi impossible : le stockage des photos n\'est pas prêt (SQL à coller dans Supabase ?)' : ex.info ? 'Le serveur refuse la réaction (SQL à recoller dans Supabase ?)' : 'Pas de connexion : réessaie plus tard'); }
      renderSocial();
      return;
    }
    if (e.target.dataset && e.target.dataset.photoFor) {
      const id = Number(e.target.dataset.photoFor);
      const files = [...(e.target.files || [])].filter((f) => /^image\//.test(f.type));
      if (!files.length) return;
      const lab = box.querySelector(`label[for="${e.target.id}"]`);
      if (lab && typeof setBusy === 'function') setBusy(lab, true);
      try {
        const n = await socialAddPostPhotos(id, files);
        toast(n > 1 ? `${n} photos ajoutées` : n ? 'Photo ajoutée' : '4 photos au plus par séance');
      } catch (ex) { toast(ex.info ? 'Envoi impossible : le stockage des photos n\'est pas prêt (SQL à coller dans Supabase ?)' : 'Pas de connexion : réessaie plus tard'); }
      renderSocial();
      return;
    }
    if (e.target.id !== 'photoInput') return;
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('Choisis une image'); return; }
    const pick = document.getElementById('photoPick');
    if (pick && typeof setBusy === 'function') setBusy(pick, true);
    try { await socialSetPhoto(file); toast('Photo enregistrée'); } catch (ex) { toast(ex.info ? 'Envoi impossible : le stockage des photos n\'est pas prêt (SQL à coller dans Supabase ?)' : 'Pas de connexion : réessaie plus tard'); }
    if (pick && typeof setBusy === 'function') setBusy(pick, false);
    renderSocial();
  });
  // En écrivant un commentaire, le bouton « Poster » s'efface pour ne rien cacher.
  box.addEventListener('focusin', (e) => { if (e.target.classList && e.target.classList.contains('comment-input')) document.body.classList.add('is-typing'); });
  box.addEventListener('focusout', (e) => { if (e.target.classList && e.target.classList.contains('comment-input')) document.body.classList.remove('is-typing'); });
  // Compteur 2/3 quand on fait défiler les photos d'un post.
  box.addEventListener('scroll', (e) => {
    const strip = e.target;
    if (!strip.classList || !strip.classList.contains('post-photo-strip')) return;
    const n = strip.parentElement.querySelector('.post-photo-count');
    if (n) n.textContent = `${Math.round(strip.scrollLeft / strip.clientWidth) + 1}/${strip.children.length}`;
  }, true);
  // Recherche d'amis : on filtre la liste sans tout redessiner (le clavier reste ouvert).
  box.addEventListener('input', (e) => {
    if (e.target.dataset && e.target.dataset.commentFor) {
      social.drafts = { ...(social.drafts || {}), [e.target.dataset.commentFor]: e.target.value };
      return;
    }
    if (e.target.id !== 'friendSearch') return;
    social.query = e.target.value;
    let any = false;
    for (const li of box.querySelectorAll('#friendList .friend-item')) {
      li.hidden = !friendMatches(li.dataset.pseudo, social.query);
      any = any || !li.hidden;
    }
    const none = document.getElementById('friendNoMatch');
    if (none) none.hidden = any;
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.closest('.board-row, .podium-slot[data-user]')) { e.preventDefault(); openFriendSheet(e.target.closest('.board-row, .podium-slot[data-user]').dataset.user); return; }
    if (e.key !== 'Enter') return;
    if (e.target.dataset && e.target.dataset.commentFor) { e.preventDefault(); sendComment(Number(e.target.dataset.commentFor)); return; }
    if (e.target.id === 'pseudoInput') document.getElementById('pseudoSave').click();
    if (e.target.id === 'friendCodeInput') document.getElementById('addFriendBtn').click();
  });
}

async function sendComment(id) {
  const text = commentOk((social.drafts || {})[id]);
  if (!text || social.sending) return;
  social.sending = true;
  try {
    await socialComment(id, text);
    social.drafts = { ...(social.drafts || {}), [id]: '' };
    social.openComments = id;
    renderSocial();
    const input = document.querySelector(`.comment-input[data-comment-for="${id}"]`);
    if (input) input.focus({ preventScroll: true });
  } catch (ex) { toast(ex.info ? 'Le serveur refuse le commentaire (SQL à recoller dans Supabase ?)' : 'Pas de connexion : réessaie plus tard'); }
  social.sending = false;
}

function showSocial() {
  updateDuelDot();
  renderSocial();
  refreshSocial();
}
