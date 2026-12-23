'use strict';

/*
  Compte BJJ Prep (Supabase) : connexion par e-mail et mot de passe, et synchro de toutes les données
  du téléphone dans une seule ligne de la table user_data (voir supabase/schema.sql).
  Sans compte, l'appli marche comme avant : tout reste dans le téléphone.
  La clé ci-dessous est la clé publique du projet : elle est faite pour être dans l'appli ;
  la sécurité vient des règles de la base (chacun ne voit que sa ligne).
*/

const SUPA_URL = 'https://itedcprusrumkzujexpt.supabase.co';
const SUPA_KEY = 'sb_publishable_h2EPfdboEmbWo1N-GgAehA_1Cg9eyOD';
const SESSION_KEY = 'bjjprep.session';
const SYNC_KEY = 'bjjprep.sync';
const SETTINGS_AT_KEY = 'bjjprep.settingsAt';
const SYNC_EXTRA_KEYS = { chests: 'bjjprep.chests', seen: 'bjjprep.seen', food: 'bjjprep.food' };

function emailOk(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());
}

// Empreinte stable des données (l'ordre des clés ne compte pas).
function stableJson(v) {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stableJson(v[k])}`).join(',')}}`;
  return JSON.stringify(v === undefined ? null : v);
}
function payloadHash(p) {
  const s = stableJson(p);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return `${h.toString(36)}-${s.length}`;
}

// Que faire, selon ce qui a changé ici et sur le serveur depuis la dernière synchro.
function syncPlan({ remote, localHash, state, localEmpty }) {
  if (!remote) return 'push';
  if (!state || !state.remoteAt) return localEmpty ? 'pull' : 'merge';
  const remoteChanged = remote.updated_at !== state.remoteAt;
  const localChanged = localHash !== state.hash;
  if (remoteChanged && localChanged) return 'merge';
  if (remoteChanged) return 'pull';
  return localChanged ? 'push' : 'none';
}

// Fusion sans rien perdre : le téléphone gagne sur les doublons, les réglages les plus récents gagnent.
function mergePayloads(local, remote) {
  const byKey = (a, b, key) => {
    const seen = new Set((a || []).map((x) => x[key]));
    return [...(a || []), ...(b || []).filter((x) => !seen.has(x[key]))];
  };
  const byTime = (l) => l.sort((x, y) => (x.startedAt || 0) - (y.startedAt || 0));
  const newerSettings = (local.settingsAt || 0) >= (remote.settingsAt || 0) || !remote.settings;
  return {
    settings: newerSettings ? local.settings : remote.settings,
    settingsAt: newerSettings ? local.settingsAt : remote.settingsAt,
    history: byTime(byKey(local.history, remote.history, 'id')),
    mats: byTime(byKey(local.mats, remote.mats, 'id')),
    weights: byKey(local.weights, remote.weights, 'date').sort((x, y) => (x.date < y.date ? -1 : 1)),
    exNotes: { ...(remote.exNotes || {}), ...(local.exNotes || {}) },
    templates: byKey(local.templates, remote.templates, 'id'),
    chests: local.chests ?? remote.chests ?? null,
    seen: local.seen ?? remote.seen ?? null,
  };
}

const AUTH_ERRORS = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  user_already_exists: 'Un compte existe déjà avec cet e-mail : connecte-toi.',
  email_exists: 'Un compte existe déjà avec cet e-mail : connecte-toi.',
  email_not_confirmed: 'Confirme ton e-mail d\'abord : ouvre le lien qu\'on t\'a envoyé.',
  weak_password: 'Mot de passe trop court : au moins 6 caractères.',
  over_email_send_rate_limit: 'Trop d\'essais : attends quelques minutes.',
  over_request_rate_limit: 'Trop d\'essais : attends quelques minutes.',
  email_address_invalid: 'Cette adresse e-mail n\'est pas acceptée.',
  signup_disabled: 'Les inscriptions sont fermées pour le moment.',
  same_password: 'C\'est déjà ton mot de passe actuel.',
};
function authErrorText(err) {
  if (!err) return 'Pas de connexion : réessaie quand tu as du réseau.';
  const code = err.error_code || err.code;
  if (AUTH_ERRORS[code]) return AUTH_ERRORS[code];
  const msg = String(err.msg || err.message || err.error_description || '');
  if (/invalid login credentials/i.test(msg)) return AUTH_ERRORS.invalid_credentials;
  if (/already registered/i.test(msg)) return AUTH_ERRORS.user_already_exists;
  if (/at least 6 characters/i.test(msg)) return AUTH_ERRORS.weak_password;
  return 'Le serveur n\'a pas répondu comme prévu : réessaie dans un moment.';
}

// Lien reçu par e-mail (activation, mot de passe oublié) : la session arrive dans l'adresse.
function parseAuthHash(hash, nowSec) {
  const q = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  if (q.get('error') || q.get('error_code')) return { error: q.get('error_code') || q.get('error') };
  if (!q.get('access_token')) return null;
  return {
    access_token: q.get('access_token'),
    refresh_token: q.get('refresh_token'),
    expires_at: nowSec + Number(q.get('expires_in') || 3600),
    type: q.get('type') || '',
  };
}

function syncStatusText(state, now) {
  if (state && state.error === 'offline') return 'Pas de connexion : la synchro reprendra toute seule.';
  if (state && state.error === 'server') return 'La synchro n\'a pas marché : nouvel essai bientôt.';
  if (!state || !state.at) return 'Pas encore synchronisé.';
  const d = new Date(state.at);
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === now.toDateString()) return `Synchronisé aujourd'hui à ${hm}`;
  return `Synchronisé le ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} à ${hm}`;
}

/* ---------- Session et appels au serveur ---------- */

function readJson(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function writeJson(key, v) {
  try {
    if (v == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch { /* pas grave */ }
}
const loadSession = () => readJson(SESSION_KEY);
const loadSyncState = () => readJson(SYNC_KEY) || {};

function sessionFrom(res) {
  return {
    access_token: res.access_token,
    refresh_token: res.refresh_token,
    expires_at: res.expires_at || Math.floor(Date.now() / 1000) + (res.expires_in || 3600),
    user: res.user ? { id: res.user.id, email: res.user.email } : null,
  };
}

async function supaFetch(path, { method = 'GET', body, token, headers = {} } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(SUPA_URL + path, {
      method,
      signal: ctrl.signal,
      headers: {
        apikey: SUPA_KEY,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }
    if (!res.ok) {
      const e = new Error('supabase');
      e.status = res.status;
      e.info = data || {};
      throw e;
    }
    return data;
  } catch (err) {
    if (!err.info) err.info = null; // pas de réponse : réseau coupé ou trop lent
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// Dans l'appli Android/iOS (Capacitor), la page tourne sur une adresse interne.
function isNativeApp() {
  const cap = typeof window !== 'undefined' && window.Capacitor;
  return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
}
// Lien de retour des e-mails (confirmation, mot de passe) : la page web seulement ;
// dans l'appli native, rien (Supabase utilise alors l'adresse du site réglée chez lui).
function authRedirect(loc, native) {
  if (native || !/^https?:\/\//.test(loc.origin)) return '';
  return '?redirect_to=' + encodeURIComponent(loc.origin + loc.pathname);
}

async function accountSignUp(email, password) {
  const res = await supaFetch(`/auth/v1/signup${authRedirect(location, isNativeApp())}`, { method: 'POST', body: { email: email.trim(), password } });
  if (res && res.access_token) {
    writeJson(SESSION_KEY, sessionFrom(res));
    return { session: true };
  }
  return { session: false };
}

async function accountSignIn(email, password) {
  const res = await supaFetch('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email.trim(), password } });
  writeJson(SESSION_KEY, sessionFrom(res));
}

async function accountRecover(email) {
  await supaFetch(`/auth/v1/recover${authRedirect(location, isNativeApp())}`, { method: 'POST', body: { email: email.trim() } });
}

// Jeton valable, renouvelé si besoin ; null si la session n'est plus bonne (il faut se reconnecter).
async function accessToken() {
  const s = loadSession();
  if (!s) return null;
  if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
  try {
    const res = await supaFetch('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } });
    const next = sessionFrom(res);
    if (!next.user) next.user = s.user;
    writeJson(SESSION_KEY, next);
    return next.access_token;
  } catch (err) {
    if (err.info) writeJson(SESSION_KEY, null); // refusé par le serveur : déconnecté
    throw err;
  }
}

async function accountSetPassword(password) {
  const token = await accessToken();
  await supaFetch('/auth/v1/user', { method: 'PUT', token, body: { password } });
}

// Supprime le compte sur le serveur (données, profil, amis, publications, achats).
async function accountDelete() {
  const token = await accessToken();
  const r = await supaFetch('/rest/v1/rpc/delete_my_account', { method: 'POST', token, body: {} });
  if (!r || r.status !== 'deleted') throw Object.assign(new Error('supabase'), { info: r || {} });
}

async function accountSignOut() {
  const s = loadSession();
  writeJson(SESSION_KEY, null);
  writeJson(SYNC_KEY, null);
  for (const k of ['bjjprep.profile', 'bjjprep.friends', 'bjjprep.statsHash', 'bjjprep.published', 'bjjprep.feed', 'bjjprep.feedPublic', 'bjjprep.duels', 'bjjprep.friendRequests', 'bjjprep.bought']) writeJson(k, null);
  if (s) supaFetch('/auth/v1/logout', { method: 'POST', token: s.access_token }).catch(() => {});
}

/* ---------- Synchro ---------- */

function localPayload() {
  const extra = {};
  for (const [k, key] of Object.entries(SYNC_EXTRA_KEYS)) {
    try { extra[k] = localStorage.getItem(key); } catch { extra[k] = null; }
  }
  return {
    settings,
    settingsAt: Number(localStorage.getItem(SETTINGS_AT_KEY)) || 0,
    history: loadHistory(),
    mats: loadMats(),
    weights: loadWeights(),
    exNotes: loadExNotes(),
    templates: loadTemplates(),
    ...extra,
  };
}

function localIsEmpty() {
  return !settings.configured && !loadHistory().length && !loadMats().length;
}

// Écrit les données reçues dans le téléphone, nettoyées comme une sauvegarde importée.
function applyPayload(p) {
  const clean = parseBackup(JSON.stringify({ ...p, app: 'bjj-prep', format: BACKUP_FORMAT }));
  localStorage.setItem(HISTORY_KEY, JSON.stringify(clean.history));
  saveMats(clean.mats);
  saveWeights(clean.weights);
  saveExNotes(clean.exNotes);
  saveTemplates(clean.templates);
  if (clean.settings) {
    settings = clean.settings;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    localStorage.setItem(SETTINGS_AT_KEY, String(Number(p.settingsAt) || Date.now()));
  }
  for (const [k, key] of Object.entries(SYNC_EXTRA_KEYS)) {
    const v = p[k];
    if (typeof v === 'string' && v.length < 600000) {
      try { JSON.parse(v); localStorage.setItem(key, v); } catch { /* abîmé : ignoré */ }
    }
  }
}

function refreshAfterPull() {
  renderSettings();
  if (typeof renderBackup === 'function') renderBackup();
  checkAchievements({ silent: true });
  showView(location.hash.slice(1));
}

let syncing = null;
function syncNow() {
  if (!syncing) syncing = runSync().finally(() => { syncing = null; renderAccount(); });
  return syncing;
}

async function runSync() {
  const s = loadSession();
  if (!s || !s.user) return 'none';
  const state = loadSyncState();
  try {
    const token = await accessToken();
    if (!token) return 'none';
    const rows = await supaFetch(`/rest/v1/user_data?select=data,updated_at&user_id=eq.${s.user.id}`, { token });
    const remote = rows && rows[0] ? rows[0] : null;
    const plan = syncPlan({ remote, localHash: payloadHash(localPayload()), state, localEmpty: localIsEmpty() });
    if (plan === 'pull' || plan === 'merge') {
      applyPayload(plan === 'pull' ? remote.data : mergePayloads(localPayload(), remote.data));
      refreshAfterPull();
    }
    let remoteAt = remote ? remote.updated_at : null;
    if (plan === 'push' || plan === 'merge') {
      const saved = await supaFetch('/rest/v1/user_data?on_conflict=user_id', {
        method: 'POST',
        token,
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: { user_id: s.user.id, data: localPayload() },
      });
      remoteAt = saved && saved[0] ? saved[0].updated_at : remoteAt;
    }
    writeJson(SYNC_KEY, { hash: payloadHash(localPayload()), remoteAt, at: Date.now() });
    if (typeof socialPushStats === 'function') {
      try { await socialPushStats(); await socialDuelsTick(); } catch { /* le social attendra la prochaine fois */ }
      if (typeof refreshBought === 'function') await refreshBought();
    }
    return plan;
  } catch (err) {
    writeJson(SYNC_KEY, { ...state, error: err.info ? 'server' : 'offline' });
    return 'error';
  }
}

/* ---------- Réglages : carte « Mon compte » ---------- */

function renderAccount() {
  const card = document.getElementById('accountCard');
  if (!card) return;
  const s = loadSession();
  const text = document.getElementById('accountText');
  const status = document.getElementById('syncStatus');
  const actions = document.getElementById('accountActions');
  const btn = (id, label, cls = 'btn') => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.id = id;
    return b;
  };
  if (s && s.user) {
    text.textContent = `Connecté : ${s.user.email}`;
    status.hidden = false;
    status.textContent = syncing ? 'Synchro en cours…' : syncStatusText(loadSyncState(), new Date());
    actions.replaceChildren(btn('syncBtn', 'Synchroniser maintenant'), btn('logoutBtn', 'Se déconnecter', 'btn btn-ghost'), btn('deleteAccountBtn', 'Supprimer mon compte', 'onboard-link account-delete'));
  } else {
    text.textContent = 'Crée un compte pour sauvegarder ta progression et la retrouver sur n\'importe quel téléphone.';
    status.hidden = true;
    actions.replaceChildren(btn('signupBtn', 'Créer un compte', 'btn btn-primary'), btn('loginBtn', 'Se connecter'));
  }
}

function initAccountUI() {
  document.getElementById('accountActions').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'signupBtn') openAccountPage('signup');
    else if (b.id === 'loginBtn') openAccountPage('login');
    else if (b.id === 'syncBtn') {
      setBusy(b, true);
      const r = await syncNow().finally(() => setBusy(b, false));
      toast(r === 'error' ? 'Synchro impossible pour le moment' : 'Synchronisé ✓');
    } else if (b.id === 'deleteAccountBtn') {
      const typed = prompt('Supprimer ton compte efface pour de bon ta sauvegarde, ton profil, tes amis, tes publications et tes pièces, sur le serveur et sur ce téléphone.\n\nTape SUPPRIMER pour confirmer.');
      if (!typed || typed.trim().toUpperCase() !== trad('SUPPRIMER')) return;
      b.disabled = true;
      try {
        await accountDelete();
      } catch (err) {
        b.disabled = false;
        toast(err.info ? 'Le serveur n\'a pas pu supprimer le compte (script schema.sql à relancer ?)' : 'Pas de connexion : réessaie quand tu as du réseau');
        return;
      }
      await accountSignOut();
      if (typeof wipeLocalData === 'function') wipeLocalData();
      renderAccount();
      toast('Compte supprimé');
    } else if (b.id === 'logoutBtn') {
      if (!confirm('Te déconnecter ? Tes données restent sur ce téléphone.')) return;
      await accountSignOut();
      renderAccount();
      toast('Déconnecté');
    }
  });
  renderAccount();
  if (loadSession()) syncNow();
  // Envoie les changements de temps en temps, et quand on quitte l'appli.
  setInterval(() => {
    if (loadSession() && payloadHash(localPayload()) !== loadSyncState().hash) syncNow();
  }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && loadSession()) syncNow();
  });
  window.addEventListener('online', () => { if (loadSession()) syncNow(); });
}

// Au lancement : lien d'activation ou de nouveau mot de passe ouvert depuis un e-mail.
// Renvoie 'recovery' quand il faut demander un nouveau mot de passe.
function handleAuthRedirect() {
  const got = parseAuthHash(location.hash, Math.floor(Date.now() / 1000));
  if (!got) return null;
  history.replaceState(null, '', location.pathname + location.search);
  if (got.error) {
    toast('Ce lien a expiré : redemande-en un.');
    return null;
  }
  writeJson(SESSION_KEY, { access_token: got.access_token, refresh_token: got.refresh_token, expires_at: got.expires_at, user: null });
  supaFetch('/auth/v1/user', { token: got.access_token }).then((u) => {
    writeJson(SESSION_KEY, { ...loadSession(), user: { id: u.id, email: u.email } });
    if (got.type !== 'recovery') toast('Compte activé ✓');
    return syncNow();
  }).catch(() => renderAccount());
  return got.type === 'recovery' ? 'recovery' : 'signup';
}
