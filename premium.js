'use strict';

/*
  BJJ Prep Premium : abonnement (4,99 € par mois ou 29,99 € par an, 7 jours d'essai).
  Les achats passeront par Apple (App Store) et Google (Play) une fois l'appli emballée :
  tant que STORE_BILLING est false, on ne peut pas s'abonner (bouton « bientôt »).
  PREMIUM_TEST_SWITCH : interrupteur « Test Premium » dans le profil, pour essayer les fonctions
  réservées pendant le développement. À passer à false avant la sortie sur les stores.
*/
const PREMIUM_KEY = 'bjjprep.premium';
const STORE_BILLING = false;
const PREMIUM_TEST_SWITCH = true;
const PREMIUM_TRIAL_DAYS = 7;
const PREMIUM_PLANS = [
  { id: 'year', label: 'Annuel', cents: 2999, per: 'an', note: 'soit 2,50 € par mois' },
  { id: 'month', label: 'Mensuel', cents: 499, per: 'mois' },
];
// Avantages montrés sur la page d'abonnement ; soon = pas encore dans l'appli.
const PREMIUM_PERKS = [
  { id: 'scan', title: 'Scan des codes-barres', text: 'Vise un produit, ses valeurs s\'ajoutent.' },
  { id: 'nutrients', title: 'Vitamines et minéraux', text: 'Le détail de ta journée : fer, magnésium, vitamine D… et le % de tes besoins.' },
  { id: 'tips', title: 'Conseils et plan compétition', text: 'Quoi manger avant et après l\'entraînement, et pour faire le poids.' },
  { id: 'coins', title: 'Pièces chaque mois', text: 'Une bourse offerte chaque mois pour la boutique.', soon: true },
  { id: 'outfits', title: 'Tenues exclusives', text: 'Kimonos et ceintures réservés aux membres Premium.', soon: true },
  { id: 'stats', title: 'Stats avancées', text: 'Toutes tes courbes de progression, sans limite.', soon: true },
  { id: 'programs', title: 'Programmes illimités', text: 'Autant de séances perso que tu veux.', soon: true },
];

function sanitizePremium(o) {
  const s = o && typeof o === 'object' ? o : {};
  return {
    until: Number.isFinite(s.until) && s.until > 0 ? s.until : 0,
    plan: ['month', 'year', 'trial'].includes(s.plan) ? s.plan : null,
    trialUsed: s.trialUsed === true,
    test: s.test === true,
  };
}

function loadPremium() {
  try { return sanitizePremium(JSON.parse(localStorage.getItem(PREMIUM_KEY))); } catch { return sanitizePremium(null); }
}

function savePremium(st) {
  try { localStorage.setItem(PREMIUM_KEY, JSON.stringify(sanitizePremium(st))); return true; } catch { return false; }
}

function isPremium(st = loadPremium(), now = new Date()) {
  return st.test || st.until > now.getTime();
}

// Un seul essai par personne (vérifié aussi par Apple et Google).
function startTrial(st, now = new Date()) {
  if (st.trialUsed) return st;
  return { ...st, until: now.getTime() + PREMIUM_TRIAL_DAYS * 86400000, plan: 'trial', trialUsed: true };
}

function premiumPrice(plan) {
  return `${Math.floor(plan.cents / 100)},${String(plan.cents % 100).padStart(2, '0')} € par ${plan.per}`;
}

/* ---------- Page d'abonnement ---------- */

const paywall = { plan: 'year', perk: null };

// Vrai si Premium ; sinon ouvre la page d'abonnement (mise en avant de l'avantage demandé).
function premiumGate(perk) {
  if (isPremium()) return true;
  openPaywall(perk);
  return false;
}

function openPaywall(perk = null) {
  paywall.perk = perk;
  const sheet = document.getElementById('premiumSheet');
  renderPaywall();
  sheet.hidden = false;
  document.body.classList.add('sheet-open');
  sheet.scrollTop = 0;
  const close = document.getElementById('premiumClose');
  if (close) close.focus();
}

function closePaywall() {
  document.getElementById('premiumSheet').hidden = true;
  const food = document.getElementById('foodSheet');
  if (!food || food.hidden) document.body.classList.remove('sheet-open');
}

function renderPaywall() {
  const sheet = document.getElementById('premiumSheet');
  const head = el('div', 'food-head');
  const title = el('h2', null, 'BJJ Prep Premium');
  title.id = 'premiumTitle';
  const close = el('button', 'food-close', '×');
  close.type = 'button';
  close.id = 'premiumClose';
  close.setAttribute('aria-label', 'Fermer');
  head.append(title, close);
  const intro = el('p', 'premium-intro', isPremium() ? 'Tu es membre Premium. Merci !' : 'Va plus loin dans ta prépa : nutrition complète et plein d\'avantages.');
  const list = el('ul', 'premium-perks');
  // Les avantages pas encore prêts tiennent sur une ligne (les prix restent visibles sur petit écran).
  const soon = PREMIUM_PERKS.filter((p) => p.soon);
  for (const p of PREMIUM_PERKS.filter((x) => !x.soon || x.id === paywall.perk)) {
    const li = el('li', 'premium-perk');
    if (p.id === paywall.perk) li.classList.add('is-asked');
    const txt = el('div');
    const t = el('p', 'premium-perk-title', p.title);
    if (p.soon) t.append(el('span', 'premium-soon', 'bientôt'));
    txt.append(t, el('p', 'muted small', p.text));
    li.append(icon('check', 'premium-check'), txt);
    list.append(li);
  }
  const later = soon.filter((p) => p.id !== paywall.perk);
  if (later.length) {
    const li = el('li', 'premium-perk premium-later');
    const txt = el('div');
    const t = el('p', 'premium-perk-title', 'Et bientôt');
    txt.append(t, el('p', 'muted small', later.map((p) => p.title.toLowerCase()).join(', ').replace(/^./, (c) => c.toUpperCase()) + '.'));
    li.append(icon('fete', 'premium-check'), txt);
    list.append(li);
  }
  const plans = el('div', 'premium-plans');
  plans.setAttribute('role', 'radiogroup');
  plans.setAttribute('aria-label', 'Formule');
  for (const p of PREMIUM_PLANS) {
    const b = el('button', 'premium-plan');
    b.type = 'button';
    b.dataset.plan = p.id;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(paywall.plan === p.id));
    b.append(el('span', 'premium-plan-label', p.label), el('span', 'premium-plan-price', premiumPrice(p)));
    if (p.note) b.append(el('span', 'premium-plan-note', p.note));
    plans.append(b);
  }
  const plan = PREMIUM_PLANS.find((p) => p.id === paywall.plan);
  const cta = el('button', 'btn btn-primary btn-big', `Essayer ${PREMIUM_TRIAL_DAYS} jours gratuits`);
  cta.type = 'button';
  cta.id = 'premiumBuy';
  const terms = el('p', 'muted small premium-terms', `Puis ${premiumPrice(plan)}, renouvelé automatiquement. Sans engagement : tu peux arrêter quand tu veux depuis les réglages de ton téléphone, au moins 24 h avant le renouvellement.`);
  const restore = el('button', 'onboard-link', 'Restaurer mes achats');
  restore.type = 'button';
  restore.id = 'premiumRestore';
  const legal = el('p', 'muted small legal-links');
  legal.innerHTML = '<a href="cgv.html">Conditions de vente</a> · <a href="confidentialite.html">Politique de confidentialité</a>';
  const nodes = [head, intro, list];
  if (!isPremium()) nodes.push(plans, cta, terms, restore);
  nodes.push(legal);
  sheet.replaceChildren(...nodes);
}

function buyPremium() {
  // Sera branché sur l'achat Apple / Google (avec l'essai géré par le store).
  if (!STORE_BILLING) { toast('L\'abonnement arrive avec l\'appli sur l\'App Store et Google Play'); return; }
}

function restorePremium() {
  if (!STORE_BILLING) { toast('Rien à restaurer pour l\'instant'); return; }
}

/* ---------- Carte Premium dans les réglages ---------- */

function premiumStatusText(st = loadPremium(), now = new Date()) {
  if (st.test) return 'Mode test : toutes les fonctions Premium sont ouvertes.';
  if (st.until > now.getTime()) {
    const end = new Date(st.until).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
    return st.plan === 'trial' ? `Essai gratuit jusqu'au ${end}.` : `Premium actif jusqu'au ${end}.`;
  }
  return 'Scan des codes-barres, vitamines et minéraux, conseils nutrition et bien plus.';
}

function renderPremiumCard() {
  const card = document.getElementById('premiumCard');
  if (!card) return;
  const st = loadPremium();
  const h = el('h2', null, isPremium(st) ? 'Premium ✓' : 'Premium');
  const open = el('button', 'btn btn-primary', isPremium(st) ? 'Voir mes avantages' : 'Découvrir Premium');
  open.type = 'button';
  open.id = 'premiumOpen';
  const nodes = [h, el('p', 'muted small', premiumStatusText(st)), open];
  if (PREMIUM_TEST_SWITCH) {
    const lab = el('label', 'premium-test');
    const box = el('input');
    box.type = 'checkbox';
    box.id = 'premiumTest';
    box.checked = st.test;
    lab.append(box, el('span', 'small', 'Test Premium (développement, retiré avant la sortie)'));
    nodes.push(lab);
  }
  card.replaceChildren(...nodes);
}

// Après un changement : carte, nutrition et vues ouvertes.
function premiumChanged() {
  renderPremiumCard();
  if (typeof renderNutrition === 'function' && document.getElementById('nutri')) renderNutrition();
}

if (typeof document !== 'undefined' && document.getElementById('premiumSheet')) {
  const sheet = document.getElementById('premiumSheet');
  sheet.addEventListener('click', (e) => {
    const t = e.target;
    const plan = t.closest('[data-plan]');
    if (plan) { paywall.plan = plan.dataset.plan; renderPaywall(); document.querySelector(`[data-plan="${paywall.plan}"]`).focus(); return; }
    if (t.closest('#premiumClose')) closePaywall();
    if (t.closest('#premiumBuy')) buyPremium();
    if (t.closest('#premiumRestore')) restorePremium();
  });
  sheet.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePaywall(); });
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-premium]');
    if (o) openPaywall(o.dataset.premium || null);
    if (e.target.closest('#premiumOpen')) openPaywall();
  });
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'premiumTest') return;
    savePremium({ ...loadPremium(), test: e.target.checked });
    premiumChanged();
    toast(e.target.checked ? 'Mode test Premium activé' : 'Mode test Premium désactivé');
  });
  // el() vient d'app.js, chargé après : on dessine une fois tous les scripts lus.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderPremiumCard);
  else renderPremiumCard();
}
