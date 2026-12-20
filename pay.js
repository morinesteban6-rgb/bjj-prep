'use strict';

/*
  Boutique payante : acheter des pièces avec du vrai argent (paiement Stripe, voir supabase/functions).
  Les pièces achetées sont gardées sur le serveur (table coin_purchases, écrite seulement par le serveur
  de paiement) ; l'appli en garde une copie (BOUGHT_KEY) pour marcher hors ligne.
  Les pièces achetées servent seulement dans la boutique : jamais pour des coffres (pas de hasard payant).
  PAY_ENABLED reste à false tant que Stripe et les mentions légales (cgv.html) ne sont pas prêts.
*/

const PAY_ENABLED = false;
const BOUGHT_KEY = 'bjjprep.bought';
// Même liste que supabase/functions/_shared/coins.mjs (un test le vérifie).
const COIN_PACKS = [
  { id: 'p1000', coins: 1000, cents: 99 },
  { id: 'p2500', coins: 2500, cents: 199 },
  { id: 'p7000', coins: 7000, cents: 499 },
  { id: 'p15000', coins: 15000, cents: 999 },
  { id: 'p32000', coins: 32000, cents: 1999 },
];

function loadBought() {
  const n = Number(localStorage.getItem(BOUGHT_KEY));
  return Number.isInteger(n) && n > 0 ? n : 0;
}
function saveBought(n) {
  try { localStorage.setItem(BOUGHT_KEY, String(Math.max(0, Math.floor(n) || 0))); } catch { /* stockage bloqué */ }
}

const fmtEuros = (cents) => `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')} €`;
// Pièces en plus par euro, comparé au plus petit pack (« +24 % »).
function packBonus(pack) {
  const base = COIN_PACKS[0].coins / COIN_PACKS[0].cents;
  return Math.round((pack.coins / pack.cents / base - 1) * 100);
}

// Ce qui empêche d'acheter : boutique pas ouverte, pas de compte, case de livraison immédiate pas cochée,
// accord d'un parent pour les moins de 18 ans.
function payBlockers({ enabled, logged, ageGroup, consent, parent }) {
  if (!enabled) return ['disabled'];
  const out = [];
  if (!logged) out.push('login');
  if (!consent) out.push('consent');
  if (ageGroup === 'lt18' && !parent) out.push('parent');
  return out;
}

// Relit le total des pièces achetées sur le serveur (garde la copie locale si le serveur ne répond pas).
async function refreshBought() {
  const t = typeof socialToken === 'function' ? await socialToken().catch(() => null) : null;
  if (!t) return loadBought();
  try {
    const n = await supaFetch('/rest/v1/rpc/my_coins', { method: 'POST', token: t.token, body: {} });
    if (Number.isInteger(n)) saveBought(n);
  } catch { /* table pas encore créée ou réseau coupé */ }
  return loadBought();
}

const payForm = { consent: false, parent: false, busy: false };

async function buyPack(id) {
  const t = await socialToken().catch(() => null);
  if (!t) { toast('Connecte-toi pour acheter des pièces'); return; }
  payForm.busy = true;
  refreshShop();
  try {
    const res = await supaFetch('/functions/v1/create-checkout', { method: 'POST', token: t.token, body: { pack: id } });
    if (res && res.url) { location.assign(res.url); return; }
    throw new Error('url');
  } catch {
    toast('Paiement indisponible pour le moment, réessaie plus tard');
  }
  payForm.busy = false;
  refreshShop();
}

// Retour de la page de paiement (?achat=ok ou ?achat=annule) : on nettoie l'adresse, puis on attend
// que le serveur ait enregistré l'achat (quelques secondes) pour fêter les pièces.
async function handlePayReturn(wait = 2500, tries = 8) {
  const params = new URLSearchParams(location.search);
  const status = params.get('achat');
  if (!status) return null;
  params.delete('achat');
  const q = params.toString();
  history.replaceState(null, '', location.pathname + (q ? `?${q}` : '') + location.hash);
  if (status !== 'ok') { toast('Paiement annulé : rien n\'a été débité'); return 'annule'; }
  toast('Paiement reçu ! Tes pièces arrivent…');
  const before = loadBought();
  for (let i = 0; i < tries; i++) {
    const now = await refreshBought();
    if (now > before) {
      celebrateQueue.push({ kind: 'coins', title: `+${fmtCoins(now - before)} !`, text: 'Merci ! Elles sont dans ta bourse.' });
      if (document.getElementById('celebrate').hidden) showNextCelebration();
      playSfx('coin');
      if (typeof refreshShop === 'function') refreshShop();
      return 'ok';
    }
    await new Promise((r) => setTimeout(r, wait));
  }
  toast('Tes pièces arrivent dans un instant : rouvre la boutique un peu plus tard');
  return 'attente';
}

// Onglet « Pièces » de la boutique.
function coinsShop(grid) {
  const logged = typeof loadSession === 'function' ? !!loadSession() : false;
  const blockers = payBlockers({ enabled: PAY_ENABLED, logged, ageGroup: settings.ageGroup, consent: payForm.consent, parent: payForm.parent });
  const box = el('li', 'pay-box');
  box.append(el('p', 'pay-title', 'Recharger ta bourse'));
  if (!PAY_ENABLED) {
    // Pas encore d'achat possible : on n'affiche pas de prix, pour ne rien promettre de contradictoire.
    box.append(el('p', 'muted small', 'Les packs de pièces arriveront avec l\'appli sur l\'App Store et Google Play. En attendant, chaque entraînement remplit ta bourse : 1 pièce pour 50 XP, et les coffres en donnent aussi.'));
  } else if (!logged) {
    box.append(el('p', 'muted small', 'Crée un compte pour acheter des pièces : elles restent à toi, même si tu changes de téléphone.'));
    const go = el('button', 'btn btn-small', 'Créer mon compte');
    go.type = 'button';
    go.dataset.view = 'amis';
    box.append(go);
  }
  grid.append(box);
  for (const p of PAY_ENABLED ? COIN_PACKS : []) {
    const li = el('li', p === COIN_PACKS[COIN_PACKS.length - 1] ? 'pay-pack pay-best' : 'pay-pack');
    const bonus = packBonus(p);
    li.append(iconEl('p', 'pay-coins', 'coffre', fmtCoins(p.coins)));
    if (bonus > 0) li.append(el('p', 'pay-bonus', `+${bonus} % de pièces`));
    if (li.classList.contains('pay-best')) li.append(el('p', 'pay-tag', 'Le plus rentable'));
    const btn = el('button', 'btn btn-small btn-primary pay-buy', payForm.busy ? '…' : fmtEuros(p.cents));
    btn.type = 'button';
    btn.dataset.pack = p.id;
    btn.disabled = blockers.length > 0 || payForm.busy;
    li.append(btn);
    grid.append(li);
  }
  if (PAY_ENABLED && logged) {
    const legal = el('li', 'pay-legal');
    const check = (id, text, on) => {
      const lab = el('label', 'pay-check');
      const c = el('input');
      c.type = 'checkbox';
      c.id = id;
      c.checked = on;
      lab.append(c, el('span', null, text));
      return lab;
    };
    legal.append(check('payConsent', 'Je veux recevoir mes pièces tout de suite et je renonce à mon droit de rétractation de 14 jours.', payForm.consent));
    if (settings.ageGroup === 'lt18') legal.append(check('payParent', 'J\'ai moins de 18 ans : un parent est d\'accord pour cet achat.', payForm.parent));
    grid.append(legal);
  }
  const note = el('li', 'pay-note muted small');
  note.append('Les pièces achetées servent seulement dans la boutique : jamais de coffre payant. ');
  const link = el('a', null, 'Conditions de vente');
  link.href = 'cgv.html';
  link.target = '_blank';
  link.rel = 'noopener';
  note.append(link);
  grid.append(note);
}
