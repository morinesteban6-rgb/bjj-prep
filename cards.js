'use strict';

/*
  Cartes de techniques : chaque technique notée dans le carnet de JJB devient une carte à collectionner.
  Sa rareté monte avec le nombre d'entraînements où elle est notée. Tout est recalculé à partir des notes :
  rien à enregistrer, et corriger une note corrige la carte.
*/

const CARD_RARITIES = [
  { id: 'commune', label: 'Commune', min: 1 },
  { id: 'rare', label: 'Rare', min: 3 },
  { id: 'epique', label: 'Épique', min: 6 },
  { id: 'legendaire', label: 'Légendaire', min: 10 },
];

function cardRarity(count) {
  let r = CARD_RARITIES[0];
  for (const x of CARD_RARITIES) if (count >= x.min) r = x;
  return r;
}

// Familles, dans l'ordre où on les teste (« sortie de montée » est une sortie, pas un contrôle).
const CARD_FAMILIES = [
  { id: 'sortie', label: 'Sortie', icon: 'retour', words: ['sortie', 'escape', 'defense', 'frame', 'upa', 'shrimp', 'crevette'] },
  {
    id: 'soumission', label: 'Soumission', icon: 'grip',
    words: ['etranglement', 'kimura', 'armbar', 'cle de', 'clef', 'triangle', 'guillotine', 'omoplata', 'americana', 'ezekiel',
      'darce', 'anaconda', 'heel hook', 'rnc', 'mata leao', 'kneebar', 'toe hold', 'bow and arrow', 'loop choke', 'baseball', 'soumission', 'choke'],
  },
  { id: 'passage', label: 'Passage', icon: 'suivant', words: ['passage', 'pass', 'toreando', 'knee cut', 'knee slice', 'smash', 'over under', 'leg drag', 'stack'] },
  { id: 'balayage', label: 'Balayage', icon: 'alterner', words: ['balayage', 'sweep', 'renversement', 'ciseaux', 'hip bump'] },
  { id: 'projection', label: 'Projection', icon: 'puissance', words: ['single leg', 'double leg', 'takedown', 'projection', 'o soto', 'osoto', 'uchi mata', 'seoi', 'ippon', 'sumi gaeshi', 'tomoe nage', 'amenee'] },
  { id: 'garde', label: 'Garde', icon: 'kimono', words: ['garde', 'guard', 'de la riva', 'dlr', 'spider', 'lasso', 'butterfly', 'x guard', 'worm', 'berimbolo', 'k guard'] },
  { id: 'controle', label: 'Contrôle', icon: 'force', words: ['dos', 'back', 'montee', 'mount', 'cent kilos', '100 kg', 'side control', 'knee on belly', 'genou ventre', 'north south', 'nord sud', 'crucifix'] },
];
const CARD_OTHER = { id: 'technique', label: 'Technique', icon: 'bibliotheque' };

function cardFamily(name) {
  const k = techniqueKey(String(name)).replace(/[-'’]/g, ' ');
  const has = (w) => new RegExp(`(^|[^a-z0-9])${w.replace(/ /g, '\\s+')}([^a-z0-9]|$)`).test(k);
  return CARD_FAMILIES.find((f) => f.words.some(has)) || CARD_OTHER;
}

// Les cartes, dans l'ordre du carnet (plus notées d'abord).
function techniqueCards(mats) {
  return matStats(mats).techniques.map((t) => {
    const rarity = cardRarity(t.count);
    const nextR = CARD_RARITIES[CARD_RARITIES.indexOf(rarity) + 1];
    return {
      ...t,
      rarity,
      family: cardFamily(t.name),
      next: nextR ? { id: nextR.id, label: nextR.label, remaining: nextR.min - t.count } : null,
    };
  });
}

// Ce qu'un entraînement vient de faire gagner : nouvelles cartes et cartes qui montent de rareté.
function cardEvents(before, after) {
  const old = new Map(before.map((c) => [c.key, c]));
  const out = [];
  for (const c of after) {
    const o = old.get(c.key);
    if (!o) out.push({ type: 'new', card: c });
    else if (CARD_RARITIES.indexOf(c.rarity) > CARD_RARITIES.indexOf(o.rarity)) out.push({ type: 'up', card: c });
  }
  return out;
}

// Les fenêtres de fête : une par carte qui monte, une seule pour toutes les nouvelles cartes.
function cardCelebrations(events) {
  const nb = '\u00a0';
  const items = events.filter((e) => e.type === 'up').map(({ card }) => ({
    kind: 'card',
    title: `Carte ${card.rarity.label}${nb}!`,
    text: `${card.name} passe ${card.rarity.label.toLowerCase()} : notée ${card.count} fois.`,
    card,
  }));
  const fresh = events.filter((e) => e.type === 'new').map((e) => e.card);
  if (fresh.length === 1) {
    const c = fresh[0];
    items.push({ kind: 'card', title: `Nouvelle carte${nb}!`, text: `${c.name} rejoint ta collection (${c.family.label}).`, card: c });
  } else if (fresh.length > 1) {
    items.push({ kind: 'card', title: `${fresh.length} nouvelles cartes${nb}!`, text: `${fresh.map((c) => c.name).join(', ')} rejoignent ta collection.`, card: fresh[0] });
  }
  return items;
}

// Après l'enregistrement d'un entraînement : met les fêtes de cartes dans la file, derrière les autres.
function announceCards(before) {
  const items = cardCelebrations(cardEvents(before, techniqueCards(loadMats())));
  if (!items.length) return;
  celebrateQueue.push(...items);
  if (document.getElementById('celebrate').hidden) showNextCelebration();
}
