'use strict';

/*
  Défi du jour, coffres et tenue du personnage.
  Un coffre se gagne à chaque défi réussi (défis de la semaine et défi du jour). Le nombre de coffres
  gagnés est recalculé à partir des données ; seuls le nombre de coffres ouverts et la tenue choisie
  sont mémorisés (CHESTS_KEY). Les objets sortent toujours dans le même ordre (UNLOCKS).
  Pas de défi les jours de repos prévus : se reposer fait partie de l'entraînement.
*/

const CHESTS_KEY = 'bjjprep.chests';

const daySets = (d) => d.history.reduce((n, h) => n + (h.exercises || []).reduce((k, e) => k + e.log.length, 0), 0);

const DAILY_PREP = [
  { id: 'jour_seance', text: 'Termine ta séance de prépa', target: 1, count: (d) => d.history.length },
  { id: 'jour_series', text: 'Valide 12 séries', target: 12, count: daySets },
  {
    id: 'jour_mobilite', text: 'Fais 2 exercices de mobilité', target: 2,
    count: (d) => d.history.reduce((n, h) => n + (h.exercises || []).filter((e) => e.cat === 'mobilite' && e.log.length).length, 0),
  },
];
const DAILY_BJJ = [
  { id: 'jour_jjb', text: 'Note ton entraînement de JJB', target: 1, count: (d) => d.mats.length },
  { id: 'jour_rounds', text: 'Note au moins 4 rounds', target: 4, count: (d) => d.mats.reduce((n, m) => n + (m.rounds || 0), 0) },
  {
    id: 'jour_echauffement', text: 'Fais l\'échauffement JJB avant le tatami', target: 1,
    count: (d) => d.history.filter((h) => h.label === 'Échauffement JJB').length,
  },
];

// Défi du jour (ou null un jour de repos prévu). Même jour, même défi.
function dailyChallenge(settings, date) {
  if (isRestDay(settings, date)) return null;
  const bjj = (settings.bjjDays || []).includes(DAY_KEYS[date.getDay()]);
  const pool = bjj ? DAILY_BJJ : DAILY_PREP;
  const c = pool[Math.floor(seededRandom('jour#' + dateKey(date))() * pool.length)];
  return { ...c, bjj };
}

function dailyStatus(settings, history, mats, date) {
  const c = dailyChallenge(settings, date);
  if (!c) return null;
  const key = dateKey(date);
  const n = c.count({ history: history.filter((h) => h.date === key), mats: mats.filter((m) => m.date === key) });
  return { id: c.id, text: c.text, bjj: c.bjj, count: Math.min(n, c.target), target: c.target, done: n >= c.target };
}

// Exploits à fêter tout de suite pendant la séance, avec la séance en cours (entry) comme si elle était enregistrée :
// un record battu, ou le défi du jour réussi s'il se joue sur les séries (pas « termine ta séance » : ça, c'est la fin).
// seen : ce qui a déjà été annoncé dans cette séance, pour ne l'annoncer qu'une fois.
const LIVE_DAILY = ['jour_series', 'jour_mobilite'];
function liveExploits(settings, history, mats, date, entry, seen = { daily: false, records: [] }) {
  const c = dailyChallenge(settings, date);
  let daily = false;
  if (c && LIVE_DAILY.includes(c.id) && !seen.daily) {
    daily = !dailyStatus(settings, history, mats, date).done && dailyStatus(settings, [...history, entry], mats, date).done;
  }
  const already = new Set(recordsIn(history).filter((r) => r.date === entry.date).map((r) => r.exId));
  const records = [...new Set(recordsIn([...history, entry]).filter((r) => r.date === entry.date).map((r) => r.exId))]
    .filter((id) => !already.has(id) && !(seen.records || []).includes(id));
  return { daily, records };
}

// Défis du jour réussis, jusqu'à aujourd'hui compris.
function dailyDoneCount(settings, history, mats, today) {
  const limit = dateKey(today);
  const days = new Set([...history, ...mats].map((a) => a.date).filter((d) => d <= limit));
  let n = 0;
  for (const d of days) {
    const s = dailyStatus(settings, history, mats, new Date(d + 'T12:00:00'));
    if (s && s.done) n++;
  }
  return n;
}

/* ---------- Tournoi du mois ---------- */


const monthOf = (key) => key.slice(0, 7);
// Objectif : autant de jours actifs que 4 semaines à l'objectif hebdo.
const monthTarget = (settings) => Math.min(24, Math.max(4, (settings.weeklyGoal || 2) * 4));
const activeDays = (history, mats) => new Set([...history, ...mats].map((a) => a.date));

function monthlyQuest(settings, history, mats, today) {
  const key = dateKey(today);
  const month = monthOf(key);
  const count = [...activeDays(history, mats)].filter((d) => monthOf(d) === month && d <= key).length;
  const target = monthTarget(settings);
  const last = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const vowel = /^[aeiou]/.test(MONTH_NAMES[today.getMonth()]);
  return {
    month,
    label: `Tournoi ${vowel ? 'd\'' : 'de '}${MONTH_NAMES[today.getMonth()]}`,
    count: Math.min(count, target),
    target,
    done: count >= target,
    daysLeft: last - today.getDate() + 1,
  };
}

// Mois gagnés (passés, et le mois en cours s'il est déjà gagné), du plus ancien au plus récent.
function monthsWon(settings, history, mats, today) {
  const limit = dateKey(today);
  const per = new Map();
  for (const d of activeDays(history, mats)) if (d <= limit) per.set(monthOf(d), (per.get(monthOf(d)) || 0) + 1);
  const target = monthTarget(settings);
  return [...per].filter(([, n]) => n >= target).map(([m]) => m).sort();
}

/* ---------- Camp de compétition ---------- */

// Les 42 jours avant une compétition : des missions sur toute la période (pas de pression jour par jour),
// un coffre par mission réussie. Le camp finit le jour de la compétition ; ses coffres restent.
const CAMP_MISSIONS = [
  { id: 'camp_prepa', text: '8 séances de prépa', target: 8, count: (c) => c.history.length },
  { id: 'camp_tatami', text: '10 h de tatami', target: 600, unit: 'min', count: (c) => c.mats.reduce((n, m) => n + (m.minutes || 0), 0) },
  { id: 'camp_rounds', text: '30 rounds notés', target: 30, count: (c) => c.mats.reduce((n, m) => n + (m.rounds || 0), 0) },
  { id: 'camp_pesee', text: 'Pèse-toi 4 fois', target: 4, weigh: true, count: (c) => c.weights.length },
];

function campStatus(settings, history, mats, weights, today) {
  if (!isDateKey(settings.compDate)) return null;
  const startD = toLocalDate(settings.compDate);
  startD.setDate(startD.getDate() - COMP_PREPA_DAYS);
  const start = dateKey(startD);
  const end = settings.compDate;
  const key = dateKey(today);
  const limit = key < end ? key : end;
  const inCamp = (d) => d >= start && d <= limit;
  const c = { history: history.filter((h) => inCamp(h.date)), mats: mats.filter((m) => inCamp(m.date)), weights: (weights || []).filter((w) => inCamp(w.date)) };
  const missions = CAMP_MISSIONS.filter((m) => !m.weigh || settings.targetWeight).map((m) => {
    const n = m.count(c);
    return { id: m.id, text: m.text, unit: m.unit || null, count: Math.min(n, m.target), target: m.target, done: n >= m.target };
  });
  return {
    start,
    end,
    active: key >= start && key <= end,
    daysLeft: daysUntil(end, today),
    missions,
    done: key >= start ? missions.filter((m) => m.done).length : 0,
  };
}

function chestsEarned(settings, history, mats, today, weights = []) {
  const camp = campStatus(settings, history, mats, weights, today);
  return challengesDoneCount(history, mats, today) + dailyDoneCount(settings, history, mats, today)
    + monthsWon(settings, history, mats, today).length + (camp ? camp.done : 0) + loadChests().duels.length;
}

/* ---------- Objets ---------- */

const GI_WHITE = { front: '#ffffff', back: '#d6d6d6' };
const UNLOCKS = [
  { id: 'bandeau_rouge', kind: 'band', name: 'Bandeau rouge', color: '#e4002b' },
  { id: 'gi_bleu', kind: 'gi', name: 'Kimono bleu', front: '#1d3bff', back: '#1229b8' },
  { id: 'bandeau_jaune', kind: 'band', name: 'Bandeau jaune', color: '#ffe14d' },
  { id: 'gi_noir', kind: 'gi', name: 'Kimono noir', front: '#3a3a3a', back: '#1c1c1c' },
  { id: 'bandeau_bleu', kind: 'band', name: 'Bandeau bleu', color: '#1d3bff' },
  { id: 'gi_rouge', kind: 'gi', name: 'Kimono rouge', front: '#e4002b', back: '#a3001f' },
  { id: 'bandeau_noir', kind: 'band', name: 'Bandeau noir', color: '#000000' },
  { id: 'gi_jaune', kind: 'gi', name: 'Kimono jaune', front: '#ffe14d', back: '#d9b500' },
  // Fonds de case derrière le personnage (dessinés en CSS : [data-bg=…])
  { id: 'fond_soleil', kind: 'bg', name: 'Fond soleil levant' },
  { id: 'fond_eclairs', kind: 'bg', name: 'Fond éclairs' },
  { id: 'fond_tatami', kind: 'bg', name: 'Fond tatami' },
  { id: 'fond_trame', kind: 'bg', name: 'Fond trame bleue' },
  // No-gi : rashguard et short (pas de ceinture)
  { id: 'nogi_noir', kind: 'gi', name: 'No-gi noir', nogi: true, front: '#3a3a3a', back: '#1c1c1c', shorts: '#e4002b' },
  { id: 'nogi_rouge', kind: 'gi', name: 'No-gi rouge', nogi: true, front: '#e4002b', back: '#a3001f', shorts: '#111111' },
  { id: 'nogi_bleu', kind: 'gi', name: 'No-gi bleu', nogi: true, front: '#1d3bff', back: '#1229b8', shorts: '#ffe14d' },
  { id: 'gi_violet', kind: 'gi', name: 'Kimono violet', front: '#6b2fbf', back: '#4a1f88' },
];
// Boutique : achetés avec les pièces (voir coinsOf).
const SHOP_ITEMS = [
  // Kimonos
  { id: 'gi_marine', kind: 'gi', name: 'Kimono marine', front: '#1f2f5c', back: '#121d3d' },
  { id: 'gi_olive', kind: 'gi', name: 'Kimono olive', front: '#5c6b3a', back: '#3d4826' },
  { id: 'gi_rose', kind: 'gi', name: 'Kimono rose', front: '#ff8fb8', back: '#d9638f' },
  { id: 'gi_ultra', kind: 'gi', name: 'Kimono ultraviolet', front: '#7a4bff', back: '#5530c7' },
  { id: 'gi_glace', kind: 'gi', name: 'Kimono glace', front: '#bfefff', back: '#7fcde8' },
  { id: 'gi_or', kind: 'gi', name: 'Kimono or', front: '#f0c46c', back: '#c79a3c' },
  // No-gi (rashguard + short)
  { id: 'rash_noir', kind: 'gi', name: 'Rashguard noir et rouge', nogi: true, front: '#26262e', back: '#e4002b', shorts: '#14141a' },
  { id: 'rash_bleu', kind: 'gi', name: 'Rashguard bleu', nogi: true, front: '#2f6fd6', back: '#ffffff', shorts: '#1b2b4f' },
  { id: 'rash_blanc', kind: 'gi', name: 'Rashguard blanc', nogi: true, front: '#f4f4fa', back: '#6a48f5', shorts: '#2b2b33' },
  { id: 'rash_neon', kind: 'gi', name: 'Rashguard néon', nogi: true, front: '#7dff6f', back: '#17132e', shorts: '#17132e' },
  // Accessoires (un à la fois)
  { id: 'casquette', kind: 'acc', name: 'Casquette', price: 25 },
  { id: 'lunettes', kind: 'acc', name: 'Lunettes de soleil', price: 30 },
  { id: 'oreilles', kind: 'acc', name: 'Protège-oreilles', price: 35 },
  { id: 'chaine', kind: 'acc', name: 'Chaîne en or', price: 50 },
  { id: 'couronne', kind: 'acc', name: 'Couronne de champion', price: 120 },
  // Couleurs rares (cheveux, yeux, peau)
  { id: 'cheveux_rose', kind: 'hair', name: 'Cheveux rose néon', color: '#ff4fa3' },
  { id: 'cheveux_glace', kind: 'hair', name: 'Cheveux bleu glace', color: '#6fd3ff' },
  { id: 'cheveux_violet', kind: 'hair', name: 'Cheveux violets', color: '#9d86ff' },
  { id: 'cheveux_vert', kind: 'hair', name: 'Cheveux vert toxique', color: '#7dff6f' },
  { id: 'yeux_or', kind: 'eyes', name: 'Yeux dorés', color: '#f0c46c' },
  { id: 'yeux_rouge', kind: 'eyes', name: 'Yeux rouges', color: '#ff3355' },
  { id: 'yeux_violet', kind: 'eyes', name: 'Yeux violets', color: '#b08cff' },
  { id: 'peau_bleue', kind: 'skin', name: 'Peau bleue', color: '#6fa8ff' },
  // Animations de victoire
  { id: 'vic_tour', kind: 'victory', name: 'Tour sur soi', price: 40 },
  { id: 'vic_danse', kind: 'victory', name: 'Petite danse', price: 45 },
  { id: 'vic_oss', kind: 'victory', name: 'Salut « Oss »', price: 50 },
  { id: 'vic_flex', kind: 'victory', name: 'Biceps', price: 60 },
  // Bannières de profil (dessins dans banners.js)
  { id: 'ban_aube', kind: 'banner', name: 'Tatami à l\'aube' },
  { id: 'ban_nuit', kind: 'banner', name: 'Dojo de nuit' },
  { id: 'ban_vagues', kind: 'banner', name: 'Grandes vagues' },
  { id: 'ban_cerisiers', kind: 'banner', name: 'Cerisiers' },
  { id: 'ban_hiver', kind: 'banner', name: 'Nuit d\'hiver' },
  { id: 'ban_montagne', kind: 'banner', name: 'Sommet au couchant' },
  { id: 'ban_neon', kind: 'banner', name: 'Ville néon' },
  { id: 'ban_orage', kind: 'banner', name: 'Orage' },
  { id: 'ban_podium', kind: 'banner', name: 'Podium doré' },
  // Cadres d'avatar (dessins dans frames.js)
  { id: 'cadre_ceinture', kind: 'frame', name: 'Cadre de ceinture' },
  { id: 'cadre_eau', kind: 'frame', name: 'Cadre d\'eau' },
  { id: 'cadre_feuilles', kind: 'frame', name: 'Cadre de feuilles' },
  { id: 'cadre_glace', kind: 'frame', name: 'Cadre de glace' },
  { id: 'cadre_feu', kind: 'frame', name: 'Cadre de feu' },
  { id: 'cadre_foudre', kind: 'frame', name: 'Cadre de foudre' },
  { id: 'cadre_etoiles', kind: 'frame', name: 'Cadre étoilé' },
  { id: 'cadre_aurore', kind: 'frame', name: 'Cadre aurore' },
  { id: 'theme_cerise', kind: 'theme', name: 'Fond Cerise' },
  { id: 'theme_menthe', kind: 'theme', name: 'Fond Menthe' },
  { id: 'theme_ocean', kind: 'theme', name: 'Fond Océan' },
  { id: 'theme_ardoise', kind: 'theme', name: 'Fond Ardoise' },
  { id: 'theme_automne', kind: 'theme', name: 'Fond Automne' },
  { id: 'theme_hiver', kind: 'theme', name: 'Fond Hiver' },
  { id: 'theme_printemps', kind: 'theme', name: 'Fond Printemps' },
  { id: 'theme_minuit', kind: 'theme', name: 'Fond Minuit total' },
  { id: 'theme_neon', kind: 'theme', name: 'Fond Néon' },
  { id: 'theme_or', kind: 'theme', name: 'Fond Or noir' },
  { id: 'theme_aurore', kind: 'theme', name: 'Fond Aurore boréale' },
  { id: 'theme_lave', kind: 'theme', name: 'Fond Lave' },
  { id: 'theme_glacier', kind: 'theme', name: 'Fond Glacier' },
  { id: 'theme_amethyste', kind: 'theme', name: 'Fond Améthyste' },
  { id: 'theme_emeraude', kind: 'theme', name: 'Fond Émeraude' },
  { id: 'theme_holo', kind: 'theme', name: 'Fond Holographique' },
  { id: 'theme_champagne', kind: 'theme', name: 'Fond Champagne' },
  { id: 'theme_cosmos', kind: 'theme', name: 'Fond Cosmos' },
];
// Raretés : la lumière derrière l'objet (blanche, bleue, violette, dorée) et son prix en pièces.
// Plus c'est rare, moins il y en a. Tout se trouve dans les coffres et s'achète dans la boutique.
const RARITIES = [
  { id: 'commun', name: 'Commun', price: 50, color: '#f4f4fa' },
  { id: 'rare', name: 'Rare', price: 120, color: '#4d8dff' },
  { id: 'epique', name: 'Épique', price: 300, color: '#a46bff' },
  { id: 'legendaire', name: 'Légendaire', price: 800, color: '#f0c46c' },
];
const RARITY_GROUPS = {
  commun: ['bandeau_rouge', 'bandeau_jaune', 'bandeau_bleu', 'bandeau_noir', 'gi_bleu', 'gi_noir', 'gi_rouge', 'gi_jaune',
    'fond_tatami', 'nogi_noir', 'gi_marine', 'gi_olive', 'rash_noir', 'casquette', 'yeux_rouge', 'ban_aube', 'ban_nuit', 'cadre_ceinture', 'cadre_feuilles', 'cadre_glace',
    'theme_cerise', 'theme_menthe', 'theme_ocean', 'theme_ardoise'],
  rare: ['gi_violet', 'nogi_rouge', 'nogi_bleu', 'fond_soleil', 'fond_trame', 'gi_rose', 'rash_bleu', 'rash_blanc',
    'lunettes', 'oreilles', 'cheveux_rose', 'cheveux_glace', 'vic_tour', 'ban_vagues', 'ban_cerisiers', 'ban_hiver', 'cadre_eau', 'cadre_foudre',
    'theme_automne', 'theme_hiver', 'theme_printemps', 'theme_lave', 'theme_emeraude'],
  epique: ['gi_ultra', 'gi_glace', 'rash_neon', 'chaine', 'fond_eclairs', 'cheveux_violet', 'cheveux_vert', 'yeux_or',
    'yeux_violet', 'vic_danse', 'vic_oss', 'ban_montagne', 'ban_neon', 'ban_orage', 'cadre_feu', 'cadre_etoiles',
    'theme_minuit', 'theme_neon', 'theme_or', 'theme_aurore', 'theme_amethyste', 'theme_glacier'],
  legendaire: ['gi_or', 'couronne', 'peau_bleue', 'vic_flex', 'ban_podium', 'cadre_aurore', 'theme_holo', 'theme_champagne', 'theme_cosmos'],
};
const COSMETICS = [...UNLOCKS, ...SHOP_ITEMS];
for (const item of COSMETICS) {
  item.rarity = Object.keys(RARITY_GROUPS).find((r) => RARITY_GROUPS[r].includes(item.id)) || 'commun';
  item.price = RARITIES.find((r) => r.id === item.rarity).price;
}
// Tenues exclusives Pro : portées tant que l'abonnement dure, jamais dans les coffres ni à vendre.
const PREMIUM_ITEMS = [
  { id: 'gi_etoile', kind: 'gi', name: 'Kimono nuit étoilée', front: '#1b1f4d', back: '#6a48f5' },
  { id: 'gi_blanc_or', kind: 'gi', name: 'Kimono blanc et or', front: '#f7f3e8', back: '#f0c46c' },
  { id: 'rash_galaxie', kind: 'gi', name: 'Rashguard galaxie', nogi: true, front: '#2a1a5e', back: '#ff4fa3', shorts: '#0f1022' },
  { id: 'rash_or', kind: 'gi', name: 'Rashguard noir et or', nogi: true, front: '#17132e', back: '#f0c46c', shorts: '#f0c46c' },
];
for (const item of PREMIUM_ITEMS) Object.assign(item, { premium: true, rarity: 'legendaire', price: 0 });
const shopItem = (id) => COSMETICS.find((i) => i.id === id) || PREMIUM_ITEMS.find((i) => i.id === id);
const rarityOf = (id) => (shopItem(id) || { rarity: 'commun' }).rarity;
const rarityInfo = (id) => RARITIES.find((r) => r.id === id) || RARITIES[0];
const WEARABLE = ['gi', 'band', 'bg', 'acc', 'victory', 'banner', 'frame', 'theme'];

// Objets possédés : sortis des coffres ou achetés, plus les tenues exclusives pour les membres Pro.
function ownedItems(s, premium = typeof premiumActive === 'function' && premiumActive()) {
  return [...new Set([...(s.items || []), ...(s.shop || []), ...(premium ? PREMIUM_ITEMS.map((i) => i.id) : [])])];
}

/* ---------- Tirage des coffres ---------- */

// Un coffre donne surtout des pièces, et parfois un objet (chances en %, coffre du jour ou coffre gagné).
// Les 5 premiers objets sont garantis : un nouveau joueur a vite de quoi habiller son perso.
const CHEST_ITEM_ODDS = { daily: 5, won: 15 };
const CHEST_COINS = { daily: 2, won: 4 };
const FIRST_ITEMS = 5;
// Rareté complète : le coffre rend cette part du prix en pièces (équilibre vérifié dans economy.test.js).
const DUPLICATE_SHARE = 0.1;
// Quand un objet sort : chances de chaque rareté, en %. Un objet déjà possédé ne ressort jamais.
const CHEST_ODDS = { commun: 60, rare: 28, epique: 10, legendaire: 2 };
// Garantie : au plus tard au 10e objet sorti un épique (ou mieux), au 50e un légendaire.
const PITY = { epique: 10, legendaire: 50 };
const pityLeft = (s) => ({ epique: PITY.epique - (s.sinceEpic || 0), legendaire: PITY.legendaire - (s.sinceLegend || 0) });
const rollRarity = (rng) => { let x = rng() * 100; return RARITIES.map((r) => r.id).find((id) => (x -= CHEST_ODDS[id]) < 0) || 'legendaire'; };

function rollChest(s, rng = Math.random) {
  let rarity = rollRarity(rng);
  if ((s.sinceLegend || 0) >= PITY.legendaire - 1) rarity = 'legendaire';
  else if ((s.sinceEpic || 0) >= PITY.epique - 1 && (rarity === 'commun' || rarity === 'rare')) rarity = 'epique';
  const owned = ownedItems(s);
  const pool = COSMETICS.filter((i) => i.rarity === rarity && !owned.includes(i.id));
  if (!pool.length) return { rarity, item: null, coins: Math.round(rarityInfo(rarity).price * DUPLICATE_SHARE) };
  return { rarity, item: pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))].id, coins: 0 };
}

// Roulette d'ouverture : une bande de cases de rareté qui défile et s'arrête sur le résultat déjà tiré.
// Elle ne change rien au tirage. Pour un résultat pas légendaire, une fois sur trois elle s'arrête au bord,
// juste à côté d'une case dorée (nearMiss : -1 à gauche, 1 à droite) ; jamais quand le coffre donne des pièces. offset : position dans la case (-0.5 à 0.5).
function wheelStrip(result, rng = Math.random, { length = 36, stop = 31 } = {}) {
  const tiles = Array.from({ length }, () => (rng() * 100 < CHEST_ITEM_ODDS.won ? rollRarity(rng) : 'pieces'));
  // quelques légendaires défilent avant l'arrêt
  const seg = Math.floor((stop - 9) / 3);
  for (let k = 0; k < 3; k++) tiles[6 + k * seg + Math.floor(rng() * seg)] = 'legendaire';
  tiles[stop] = result;
  let nearMiss = 0;
  let offset = (rng() - 0.5) * 0.5;
  if (result !== 'legendaire' && result !== 'pieces' && rng() < 1 / 3) {
    nearMiss = rng() < 0.5 ? -1 : 1;
    tiles[stop + nearMiss] = 'legendaire';
    offset = nearMiss * (0.36 + rng() * 0.08);
  }
  return { tiles, stop, offset, nearMiss };
}

// Le coffre gratuit du jour : un par jour, repos compris, sans rien à faire pour l'avoir.
const dailyChestReady = (s, today = new Date()) => s.daily !== dateKey(today);

// Ouvre un coffre (celui du jour ou un coffre gagné). L'objet est porté tout de suite.
function openChestState(s, { daily = false, today = new Date(), rng = Math.random } = {}) {
  const type = daily ? 'daily' : 'won';
  const withItem = s.items.length < FIRST_ITEMS || rng() * 100 < CHEST_ITEM_ODDS[type];
  const result = withItem ? rollChest(s, rng) : { rarity: 'pieces', item: null, coins: CHEST_COINS[type] };
  const state = { ...s, items: [...s.items], coins: s.coins + result.coins };
  if (daily) state.daily = dateKey(today);
  else state.opened = s.opened + 1;
  if (!withItem) return { state, result }; // la garantie compte les objets sortis
  const top = result.rarity === 'legendaire';
  state.sinceLegend = top ? 0 : (s.sinceLegend || 0) + 1;
  state.sinceEpic = top || result.rarity === 'epique' ? 0 : (s.sinceEpic || 0) + 1;
  if (result.item) {
    state.items.push(result.item);
    const item = shopItem(result.item);
    if (WEARABLE.includes(item.kind)) state[item.kind] = item.id;
  }
  return { state, result };
}

// La rareté la plus haute de ce qui est porté (tenue, accessoire, victoire, couleurs du perso).
function bestRarity(s, avatar = null) {
  const worn = [...WEARABLE.map((k) => s[k]), ...(avatar ? [avatar.hair, avatar.eyes, avatar.skin] : [])].filter((id) => id && shopItem(id));
  const rank = (id) => RARITIES.findIndex((r) => r.id === rarityOf(id));
  return worn.reduce((best, id) => (rank(id) > RARITIES.findIndex((r) => r.id === best) ? rarityOf(id) : best), 'commun');
}



function sanitizeChests(v) {
  const s = { opened: 0, gi: null, band: null, bg: null, banner: null, frame: null, theme: null, spent: 0, titles: [], title: null, duels: [], shop: [], acc: null, victory: null, items: [], coins: 0, daily: null, sinceEpic: 0, sinceLegend: 0, offers: null, deals: {}, rerollSpent: 0, boosts: { x2: 0, x3: 0 }, boostOn: null, boostSpent: 0 };
  if (!v || typeof v !== 'object') return s;
  if (Number.isInteger(v.opened) && v.opened > 0) s.opened = Math.min(v.opened, 100000);
  // Objets sortis des coffres. Avant les tirages, ils sortaient dans l'ordre de UNLOCKS.
  if (Array.isArray(v.items)) s.items = [...new Set(v.items.filter((id) => typeof id === 'string' && shopItem(id)))];
  else s.items = UNLOCKS.slice(0, s.opened).map((u) => u.id);
  if (Number.isInteger(v.coins) && v.coins > 0) s.coins = Math.min(v.coins, 1000000);
  if (isDateKey(v.daily)) s.daily = v.daily;
  if (Number.isInteger(v.sinceEpic) && v.sinceEpic > 0) s.sinceEpic = Math.min(v.sinceEpic, PITY.epique - 1);
  if (Number.isInteger(v.sinceLegend) && v.sinceLegend > 0) s.sinceLegend = Math.min(v.sinceLegend, PITY.legendaire - 1);
  // Défis entre amis gagnés (identifiants) : un coffre chacun.
  if (Array.isArray(v.duels)) s.duels = [...new Set(v.duels.filter((d) => typeof d === 'string' && d))].slice(-1000);
  if (Array.isArray(v.shop)) {
    // l'ancien « Kimono violet » de la boutique est devenu le kimono ultraviolet (le violet est celui des coffres)
    const shop = v.shop.map((id) => (id === 'gi_violet' ? 'gi_ultra' : id));
    s.shop = COSMETICS.map((i) => i.id).filter((id) => shop.includes(id));
  }
  const owned = ownedItems(s);
  const wanted = (k) => (k === 'gi' && v.gi === 'gi_violet' && !owned.includes('gi_violet') && s.shop.includes('gi_ultra') ? 'gi_ultra' : v[k]);
  for (const k of WEARABLE) if (owned.includes(wanted(k)) && shopItem(wanted(k)).kind === k) s[k] = wanted(k);
  if (Array.isArray(v.titles)) s.titles = TITLES.map((t) => t.id).filter((id) => v.titles.includes(id));
  // Offres du jour : prix payés (réduits), tirages en cours, pièces dépensées pour en tirer d'autres.
  if (v.deals && typeof v.deals === 'object') {
    for (const id of s.shop) if (Number.isInteger(v.deals[id]) && v.deals[id] >= 0 && v.deals[id] < shopItem(id).price) s.deals[id] = v.deals[id];
  }
  if (Number.isInteger(v.rerollSpent) && v.rerollSpent > 0) s.rerollSpent = Math.min(v.rerollSpent, 10000000);
  s.offers = sanitizeOffers(v.offers);
  if (v.boosts && typeof v.boosts === 'object') for (const k of Object.keys(BOOSTS)) if (Number.isInteger(v.boosts[k]) && v.boosts[k] > 0) s.boosts[k] = Math.min(v.boosts[k], 999);
  if ([2, 3].includes(v.boostOn)) s.boostOn = v.boostOn;
  if (Number.isInteger(v.boostSpent) && v.boostSpent > 0) s.boostSpent = Math.min(v.boostSpent, 100000000);
  s.spent = TITLES.filter((t) => s.titles.includes(t.id)).reduce((n, t) => n + t.price, 0)
    + COSMETICS.filter((i) => s.shop.includes(i.id)).reduce((n, i) => n + (i.id in s.deals ? s.deals[i.id] : i.price), 0)
    + s.rerollSpent + s.boostSpent;
  if (s.titles.includes(v.title)) s.title = v.title;
  return s;
}

/* ---------- Boutique ---------- */

// Les pièces achètent aussi des titres affichés sous la ceinture.
// Les pièces achètent des titres affichés sous la ceinture.
const TITLES = [
  { id: 'machine_rounds', name: 'Machine à rounds', price: 40 },
  { id: 'roi_garde', name: 'Roi de la garde', price: 40 },
  { id: 'bulldozer', name: 'Bulldozer du tatami', price: 60 },
  { id: 'chasseur_dos', name: 'Chasseur de dos', price: 60 },
  { id: 'grip_acier', name: 'Grip d\'acier', price: 80 },
  { id: 'cardio_infini', name: 'Cardio infini', price: 80 },
  { id: 'samourai', name: 'Samouraï du dimanche', price: 100 },
  { id: 'legende', name: 'Légende du club', price: 250 },
];

// Économie : 1 pièce pour 50 XP plus les pièces des coffres (une semaine type ≈ 40 pièces en tout : un commun en ~1 semaine, un légendaire en ~5 mois ; les packs font gagner du temps),
// plus les pièces achetées en vrai argent (bought, gardées sur le serveur), moins les achats.
const XP_PER_COIN = 50;
// « 8 000 pièces » : espace fine insécable entre les milliers.
const fmtCoins = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f')} pièce${n > 1 ? 's' : ''}`;
function coinsOf(s, earned, xp = 0, bought = 0) {
  return Math.max(0, Math.floor(xp / XP_PER_COIN) + (s.coins || 0) + (bought || 0) - s.spent);
}

// Nouvel état après achat (titre porté tout de suite), ou null si impossible.
function buyTitle(s, earned, id, xp = 0, bought = 0) {
  const t = TITLES.find((x) => x.id === id);
  if (!t || s.titles.includes(id) || coinsOf(s, earned, xp, bought) < t.price) return null;
  const titles = TITLES.map((x) => x.id).filter((x) => x === id || s.titles.includes(x));
  return { ...s, titles, spent: s.spent + t.price, title: id };
}

// Achat dans la boutique : l'objet est porté tout de suite (tenue, accessoire, victoire).
function buyItem(s, earned, xp, id, bought = 0) {
  const item = shopItem(id);
  if (!item || item.premium || ownedItems(s).includes(id) || coinsOf(s, earned, xp, bought) < item.price) return null;
  const next = { ...s, shop: [...s.shop, id], spent: s.spent + item.price };
  if (WEARABLE.includes(item.kind)) next[item.kind] = id;
  return next;
}

/* ---------- Offres du jour ---------- */

// Chaque jour : 2 objets en promo pour tous, 2 objets plus rares en grosse promo pour les membres Pro.
// Tirées au hasard (mêmes pour la journée), gardées dans l'état ; on peut en tirer d'autres contre des pièces.
const OFFER_DISCOUNTS = [20, 25, 30, 40];
const PRO_DISCOUNTS = [40, 50];
const OFFER_REROLL = 10;
const OFFER_RARITIES = { reg: ['commun', 'rare', 'epique'], pro: ['rare', 'epique', 'legendaire'] };
const offerPrice = (id, off) => Math.max(5, Math.round((shopItem(id).price * (100 - off)) / 500) * 5);

function sanitizeOffers(o) {
  if (!o || typeof o !== 'object' || !isDateKey(o.date)) return null;
  const list = (a, offs) => (Array.isArray(a) ? a : [])
    .filter((x) => x && COSMETICS.some((i) => i.id === x.id) && offs.includes(x.off)).slice(0, 2).map((x) => ({ id: x.id, off: x.off }));
  const n = (k) => (Number.isInteger(o.n && o.n[k]) && o.n[k] > 0 ? Math.min(o.n[k], 100000) : 0);
  return { date: o.date, reg: list(o.reg, OFFER_DISCOUNTS), pro: list(o.pro, PRO_DISCOUNTS), n: { reg: n('reg'), pro: n('pro') } };
}

function drawOffers(s, which, key, count, avoid) {
  const owned = ownedItems(s, false);
  const pool = COSMETICS.filter((i) => OFFER_RARITIES[which].includes(i.rarity) && !owned.includes(i.id) && !avoid.includes(i.id));
  const rng = seededRandom(`offre#${which}#${key}#${count}`);
  const offs = which === 'pro' ? PRO_DISCOUNTS : OFFER_DISCOUNTS;
  const out = [];
  while (out.length < 2 && pool.length) {
    const item = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    out.push({ id: item.id, off: offs[Math.floor(rng() * offs.length)] });
  }
  return out;
}

// L'état avec les offres du jour (tirées si c'est un nouveau jour).
function ensureOffers(s, today = new Date()) {
  const key = dateKey(today);
  if (s.offers && s.offers.date === key) return s;
  const reg = drawOffers(s, 'reg', key, 0, []);
  const pro = drawOffers(s, 'pro', key, 0, reg.map((o) => o.id));
  return { ...s, offers: { date: key, reg, pro, n: { reg: 0, pro: 0 } } };
}

// Achat d'une offre du jour au prix réduit (porté tout de suite), ou null.
function buyOffer(s, earned, xp, id, bought = 0, premium = false) {
  if (!s.offers) return null;
  const pro = s.offers.pro.find((o) => o.id === id);
  const o = s.offers.reg.find((x) => x.id === id) || pro;
  if (!o || (pro && !premium) || ownedItems(s, false).includes(id)) return null;
  const price = offerPrice(id, o.off);
  if (coinsOf(s, earned, xp, bought) < price) return null;
  const item = shopItem(id);
  const next = { ...s, shop: [...s.shop, id], deals: { ...s.deals, [id]: price }, spent: s.spent + price };
  if (WEARABLE.includes(item.kind)) next[item.kind] = id;
  return next;
}

// D'autres offres pour une section ('reg' ou 'pro') contre OFFER_REROLL pièces, ou null.
function rerollOffers(s, which, earned, xp, bought = 0, today = new Date()) {
  const base = ensureOffers(s, today);
  if (coinsOf(base, earned, xp, bought) < OFFER_REROLL) return null;
  const n = { ...base.offers.n, [which]: base.offers.n[which] + 1 };
  const other = which === 'reg' ? 'pro' : 'reg';
  const fresh = drawOffers(base, which, base.offers.date, n[which], base.offers[other].map((o) => o.id));
  return { ...base, offers: { ...base.offers, [which]: fresh, n }, rerollSpent: base.rerollSpent + OFFER_REROLL, spent: base.spent + OFFER_REROLL };
}

/* ---------- Boosts ---------- */

// Gourdes d'XP : achetées, gardées, puis bues avant une activité : la prochaine séance de prépa ou de JJB
// enregistrée compte double ou triple (pas cumulé avec un jour d'XP doublée surprise).
const BOOSTS = {
  x2: { mult: 2, name: 'Gourde double XP', price: 60 },
  x3: { mult: 3, name: 'Gourde triple XP', price: 100 },
};

function buyBoost(s, earned, xp, id, bought = 0) {
  const b = BOOSTS[id];
  if (!b || coinsOf(s, earned, xp, bought) < b.price) return null;
  return { ...s, boosts: { ...s.boosts, [id]: s.boosts[id] + 1 }, boostSpent: s.boostSpent + b.price, spent: s.spent + b.price };
}

// Boire une gourde : active pour la prochaine activité (une seule à la fois).
function activateBoost(s, id) {
  if (!BOOSTS[id] || !s.boosts[id] || s.boostOn) return null;
  return { ...s, boosts: { ...s.boosts, [id]: s.boosts[id] - 1 }, boostOn: BOOSTS[id].mult };
}

// À l'enregistrement d'une activité : { state, mult } (la gourde active est bue).
function takeBoost(s) {
  return { state: { ...s, boostOn: null }, mult: s.boostOn || 1 };
}

// « Rallumer la flamme » se paie en pièces (les jours rattrapés vont dans les réglages).
function buyRestore(s, earned, xp, price, bought = 0) {
  if (coinsOf(s, earned, xp, bought) < price) return null;
  return { ...s, boostSpent: s.boostSpent + price, spent: s.spent + price };
}

function loadChests() {
  try { return sanitizeChests(JSON.parse(localStorage.getItem(CHESTS_KEY))); } catch { return sanitizeChests(null); }
}
function saveChests(s) {
  try { localStorage.setItem(CHESTS_KEY, JSON.stringify(s)); } catch { /* stockage bloqué */ }
  if (typeof applyTheme === 'function') applyTheme(s && s.theme);
}

// Couleurs à passer au dessin du personnage.
function chestOutfit(s) {
  const gi = shopItem(s.gi);
  const band = shopItem(s.band);
  return {
    gi: gi ? { front: gi.front, back: gi.back, nogi: !!gi.nogi, shorts: gi.shorts || null } : GI_WHITE,
    band: band ? band.color : null, bg: s.bg || null, acc: s.acc || null, victory: s.victory || null,
  };
}

// Coffres à ouvrir : ceux gagnés pas encore ouverts, plus le coffre gratuit du jour.
function chestsToOpen(now = new Date()) {
  const s = loadChests();
  const earned = Math.max(0, chestsEarned(settings, loadHistory(), loadMats(), now, loadWeights()) - s.opened);
  return earned + (dailyChestReady(s, now) ? 1 : 0);
}
