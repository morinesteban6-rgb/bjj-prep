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
// Avantages montrés sur la page d'abonnement.
const PREMIUM_PERKS = [
  { id: 'scan', title: 'Scan des codes-barres', text: 'Vise un produit, ses valeurs s\'ajoutent.' },
  { id: 'nutrients', title: 'Vitamines et minéraux', text: 'Le détail de ta journée : fer, magnésium, vitamine D… et le % de tes besoins.' },
  { id: 'tips', title: 'Conseils et plan compétition', text: 'Quoi manger avant et après l\'entraînement, et pour faire le poids.' },
  { id: 'coins', title: 'Pièces chaque mois', text: '150 pièces offertes chaque mois pour la boutique.', premium: '150' },
  { id: 'outfits', title: 'Tenues exclusives', text: '4 tenues réservées aux membres, introuvables dans les coffres.', premium: '4' },
  { id: 'stats', title: 'Stats avancées', text: '12 semaines de séances et de volume, tes séries par groupe, ton jour fort.' },
  { id: 'programs', title: 'Séances perso', text: 'Jusqu\'à 30 séances perso au lieu de 3.', free: '3', premium: '30' },
  { id: 'offers', title: 'Offres Premium', text: 'Chaque jour dans la boutique, 2 objets rares à -40 ou -50 %.' },
];
const PREMIUM_MONTHLY_COINS = 150;

// Tableau de la page Premium : ce qui est gratuit d'abord, puis chaque avantage (false = pas inclus).
function paywallRows() {
  return [
    { id: 'base', title: 'Séances, ceinture, coffres et amis', free: true, premium: true },
    ...PREMIUM_PERKS.map((p) => ({ id: p.id, title: p.title, free: p.free || false, premium: p.premium || true })),
  ];
}

function sanitizePremium(o) {
  const s = o && typeof o === 'object' ? o : {};
  return {
    until: Number.isFinite(s.until) && s.until > 0 ? s.until : 0,
    plan: ['month', 'year', 'trial'].includes(s.plan) ? s.plan : null,
    trialUsed: s.trialUsed === true,
    test: s.test === true,
    coinsMonth: typeof s.coinsMonth === 'string' && /^\d{4}-\d{2}$/.test(s.coinsMonth) ? s.coinsMonth : null,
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

// Premium en ce moment (pour les autres fichiers : boutique, séances perso).
function premiumActive() {
  return isPremium(loadPremium());
}

/* ---------- Pièces du mois ---------- */

const premiumMonth = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// La bourse du mois : { premium, chests, coins } à enregistrer, ou null (pas Premium, ou déjà prise ce mois-ci).
function claimMonthlyCoins(st, chests, now = new Date()) {
  if (!isPremium(st, now) || st.coinsMonth === premiumMonth(now)) return null;
  return {
    premium: { ...st, coinsMonth: premiumMonth(now) },
    chests: { ...chests, coins: Math.min((chests.coins || 0) + PREMIUM_MONTHLY_COINS, 1000000) },
    coins: PREMIUM_MONTHLY_COINS,
  };
}

// À l'ouverture de l'appli (et quand Premium s'active) : la bourse arrive toute seule, avec une fête.
function giveMonthlyCoins(now = new Date()) {
  if (typeof loadChests !== 'function') return false;
  const r = claimMonthlyCoins(loadPremium(), loadChests(), now);
  if (!r) return false;
  saveChests(r.chests);
  savePremium(r.premium);
  if (typeof renderHomeTop === 'function') renderHomeTop();
  if (typeof celebrateQueue !== 'undefined') {
    celebrateQueue.push({ kind: 'coins', title: `+${fmtCoins(r.coins)} !`, text: 'Tes pièces Premium du mois sont dans ta bourse.' });
    const box = document.getElementById('celebrate');
    if (box && box.hidden) showNextCelebration();
  }
  return true;
}

/* ---------- Stats avancées ---------- */

// 12 semaines (séances prépa + JJB, volume soulevé), séries des 30 derniers jours par groupe,
// jour de la semaine le plus actif, totaux depuis le début. Rien de ce qui est daté après aujourd'hui.
function advancedStats(history, mats, now = new Date()) {
  const today = dateKey(toLocalDate(now));
  const h = history.filter((x) => x.date <= today);
  const m = mats.filter((x) => x.date <= today);
  const weeks = [weekKey(now)];
  while (weeks.length < 12) weeks.unshift(previousWeek(weeks[0]));
  const byWeek = Object.fromEntries(weeks.map((w) => [w, { week: w, sessions: 0, volume: 0 }]));
  const setsOf = (x) => (x.exercises || []).reduce((n, e) => n + (e.log || []).length, 0);
  for (const x of h) {
    const w = byWeek[weekKey(x.date)];
    if (!w) continue;
    w.sessions += 1;
    for (const e of x.exercises || []) for (const l of e.log || []) if (l.weight > 0 && l.reps > 0) w.volume += l.weight * l.reps;
  }
  for (const x of m) if (byWeek[weekKey(x.date)]) byWeek[weekKey(x.date)].sessions += 1;
  const from = new Date(toLocalDate(now));
  from.setDate(from.getDate() - 29);
  const since = dateKey(from);
  const cats = new Map();
  for (const x of h) if (x.date >= since) for (const e of x.exercises || []) if ((e.log || []).length) cats.set(e.cat, (cats.get(e.cat) || 0) + e.log.length);
  const days = [0, 0, 0, 0, 0, 0, 0];
  for (const x of [...h, ...m]) days[new Date(x.date + 'T12:00:00').getDay()] += 1;
  const top = Math.max(...days);
  return {
    weeks: weeks.map((w) => ({ ...byWeek[w], volume: Math.round(byWeek[w].volume) })),
    cats: [...cats].map(([cat, sets]) => ({ cat, label: (CATEGORIES.find((c) => c[0] === cat) || [cat, cat])[1], sets })).sort((a, b) => b.sets - a.sets),
    bestDay: top ? DAY_NAMES[days.indexOf(top)] : null,
    totals: {
      sessions: h.length, mats: m.length, sets: h.reduce((n, x) => n + setsOf(x), 0),
      matMinutes: m.reduce((n, x) => n + (x.minutes || 0), 0), rounds: m.reduce((n, x) => n + (x.rounds || 0), 0),
    },
  };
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
  // Tableau Gratuit / Premium : la colonne Premium est encadrée, l'avantage demandé est surligné et expliqué.
  const list = el('div', 'premium-table');
  list.setAttribute('role', 'table');
  list.setAttribute('aria-label', 'Gratuit ou Premium');
  const headRow = el('div', 'premium-row premium-row-head');
  headRow.setAttribute('role', 'row');
  for (const [cls, txt] of [['premium-cell-title', ''], ['premium-cell-free', 'Gratuit'], ['premium-cell-prem', 'Premium']]) {
    const c = el('span', `premium-cell ${cls}`, txt);
    c.setAttribute('role', 'columnheader');
    headRow.append(c);
  }
  list.append(headRow);
  const mark = (v, cls) => {
    const c = el('span', `premium-cell ${cls}`);
    c.setAttribute('role', 'cell');
    if (v === true) { c.append(icon('check', 'premium-check')); c.setAttribute('aria-label', 'inclus'); }
    else if (v === false) { c.append(el('span', 'premium-dash', '—')); c.setAttribute('aria-label', 'non inclus'); }
    else c.textContent = v;
    return c;
  };
  for (const r of paywallRows()) {
    const row = el('div', 'premium-row premium-perk');
    row.setAttribute('role', 'row');
    if (r.id === paywall.perk) row.classList.add('is-asked');
    const t = el('span', 'premium-cell premium-cell-title');
    t.setAttribute('role', 'rowheader');
    t.append(el('span', 'premium-perk-title', r.title));
    const perk = PREMIUM_PERKS.find((p) => p.id === r.id);
    if (perk && r.id === paywall.perk) t.append(el('span', 'muted small premium-perk-text', perk.text));
    row.append(t, mark(r.free, 'premium-cell-free'), mark(r.premium, 'premium-cell-prem'));
    list.append(row);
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
  // Le prix se voit tout de suite, avant le tableau : rien ne le cache.
  const nodes = isPremium() ? [head, intro, list] : [head, intro, plans, list, cta, terms, restore];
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
  if (typeof renderProfile === 'function' && document.getElementById('profile')) renderProfile();
  if (typeof renderTemplates === 'function' && document.getElementById('tplList')) renderTemplates();
  giveMonthlyCoins();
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
  // la bourse du mois attend que l'appli soit prête (app.js)
  const premiumStart = () => { renderPremiumCard(); setTimeout(() => giveMonthlyCoins(), 800); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', premiumStart);
  else premiumStart();
}
