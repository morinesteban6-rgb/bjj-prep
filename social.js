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
  box.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'pseudoInput') document.getElementById('pseudoSave').click();
    if (e.target.id === 'friendCodeInput') document.getElementById('addFriendBtn').click();
  });
}

function showSocial() {
  renderSocial();
  refreshSocial();
}
