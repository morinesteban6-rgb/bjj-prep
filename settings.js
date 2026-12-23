'use strict';

/* Réglages : choix possibles, valeurs par défaut, lecture sûre. Sans affichage. */

// Les choix possibles. La clé (à gauche) est ce qui est enregistré :
// ne pas la changer, sinon les réglages déjà enregistrés seraient perdus.
const OPTIONS = {
  bjjDays: [
    ['lun', 'Lun'], ['mar', 'Mar'], ['mer', 'Mer'], ['jeu', 'Jeu'],
    ['ven', 'Ven'], ['sam', 'Sam'], ['dim', 'Dim'],
  ],
  prepDays: [
    ['lun', 'Lun'], ['mar', 'Mar'], ['mer', 'Mer'], ['jeu', 'Jeu'],
    ['ven', 'Ven'], ['sam', 'Sam'], ['dim', 'Dim'],
  ],
  equipment: [
    ['halteres', 'Haltères'],
    ['kettlebell', 'Kettlebell'],
    ['barre', 'Barre et disques'],
    ['banc', 'Banc'],
    ['traction', 'Barre de traction'],
    ['elastiques', 'Élastiques'],
    ['anneaux', 'Anneaux / TRX'],
    ['corde', 'Corde à sauter'],
    ['salle', 'Salle de sport (machines, poulies)'],
  ],
  level: [
    ['debutant', 'Débutant (moins de 6 mois)'],
    ['intermediaire', 'Intermédiaire (6 mois à 2 ans)'],
    ['avance', 'Avancé (plus de 2 ans)'],
  ],
  sensitiveZones: [
    ['cou', 'Cou'],
    ['epaules', 'Épaules'],
    ['coudes', 'Coudes'],
    ['poignets', 'Poignets / doigts'],
    ['dos', 'Bas du dos'],
    ['hanches', 'Hanches'],
    ['genoux', 'Genoux'],
    ['chevilles', 'Chevilles'],
  ],
  unit: [['kg', 'kg'], ['lb', 'lb']],
  lang: [['fr', 'Français'], ['en', 'English']],
  standard: [['h', 'Hommes'], ['f', 'Femmes']],
  restPace: [['court', 'Court'], ['normal', 'Normal'], ['long', 'Long']],
  sound: [['on', 'Activés'], ['off', 'Coupés']],
  bjjSince: [['lt6m', 'Moins de 6 mois'], ['6m2a', '6 mois à 2 ans'], ['2a5a', '2 à 5 ans'], ['gt5a', 'Plus de 5 ans']],
  ageGroup: [['lt18', 'Moins de 18 ans'], ['18_29', '18 à 29 ans'], ['30_39', '30 à 39 ans'], ['40p', '40 ans et plus']],
  nutriGoal: [['seche', 'Sèche'], ['maintien', 'Maintien'], ['masse', 'Prise de masse']],
  feedAudience: [['private', 'Moi seul'], ['friends', 'Amis'], ['public', 'Tout le monde']],
  weeklyGoal: [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7']],
};

const MULTI = ['bjjDays', 'prepDays', 'equipment', 'sensitiveZones'];
// Choix uniques enregistrés comme nombres (les boutons, eux, portent du texte).
const NUMERIC = ['weeklyGoal'];

const DEFAULT_SETTINGS = {
  bjjDays: [],
  prepDays: [],        // jours de prépa choisis (vide : l'appli répartit la force sur la semaine)
  equipment: [],
  level: 'debutant',
  sensitiveZones: [],
  unit: 'kg',
  lang: null,          // langue de l'appli (null : celle du téléphone, voir i18n.js)
  bodyweight: null,    // poids de corps, dans l'unité choisie (sert aux niveaux de force)
  targetWeight: null,  // poids visé (catégorie de compétition), dans l'unité choisie
  standard: 'h',       // barème de force : hommes ou femmes
  restPace: 'normal',  // temps de repos entre les séries : court, normal ou long
  sound: 'on',         // petits sons des boutons et des récompenses
  weeklyGoal: 2,       // activités par semaine (prépa + JJB) pour la série
  compDate: null,      // prochaine compétition, 'YYYY-MM-DD'
  excluded: [],        // exercices que tu ne veux plus voir proposés (ids)
  flameRepairs: [],    // jours rattrapés avec « Rallumer la flamme » ('YYYY-MM-DD')
  toReview: [],        // techniques à revoir (clés sans accents ni majuscules, voir techniqueKey)
  bjjSince: null,      // depuis combien de temps tu fais du JJB (questions de départ)
  ageGroup: null,      // tranche d'âge (questions de départ)
  height: null,        // taille en cm
  avatar: null,        // apparence du personnage (mascot.js)
  nutriGoal: 'maintien', // objectif nutrition : sèche, maintien ou prise de masse
  feedAudience: 'friends', // qui voit ce que je partage dans le Feed
  configured: false,   // passe à true dès le premier réglage touché
};

const SETTINGS_KEY = 'bjjprep.settings';
// Ressenti après une séance de prépa.
const FEELS = [['facile', 'Facile'], ['correct', 'Correct'], ['dur', 'Dur']];
const isFeel = (v) => FEELS.some(([k]) => k === v);
// Note libre sur une séance de prépa (écrite à la fin de la séance).
const SESSION_NOTE_MAX = 200;
const TO_REVIEW_MAX = 30;

// Lit les réglages enregistrés en ignorant tout ce qui serait abîmé ou inconnu.
function loadSettings() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)); } catch { /* abîmé : on repart des valeurs par défaut */ }
  return sanitizeSettings(saved);
}

// Ne garde que des valeurs connues (sert aussi pour l'import d'une sauvegarde).
function sanitizeSettings(saved) {
  const s = structuredClone(DEFAULT_SETTINGS);
  if (!saved || typeof saved !== 'object') return s;
  for (const key of Object.keys(OPTIONS)) {
    const allowed = OPTIONS[key].map(([k]) => k);
    if (MULTI.includes(key)) {
      if (Array.isArray(saved[key])) s[key] = allowed.filter((k) => saved[key].includes(k));
    } else if (allowed.includes(String(saved[key]))) {
      s[key] = NUMERIC.includes(key) ? Number(saved[key]) : saved[key];
    }
  }
  const bw = saved.bodyweight;
  const okWeight = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 20 && v <= 400;
  if (okWeight(bw)) s.bodyweight = bw;
  if (okWeight(saved.targetWeight)) s.targetWeight = saved.targetWeight;
  if (isDateKey(saved.compDate)) s.compDate = saved.compDate;
  if (Array.isArray(saved.flameRepairs)) s.flameRepairs = [...new Set(saved.flameRepairs.filter(isDateKey))].sort().slice(-200);
  if (saved.avatar && typeof saved.avatar === 'object' && typeof sanitizeAvatar === 'function') s.avatar = sanitizeAvatar(saved.avatar);
  if (typeof saved.height === 'number' && Number.isFinite(saved.height) && saved.height >= 100 && saved.height <= 250) s.height = Math.round(saved.height);
  if (Array.isArray(saved.toReview)) {
    const keys = saved.toReview.filter((k) => typeof k === 'string').map((k) => k.trim()).filter((k) => k && k.length <= 80);
    s.toReview = [...new Set(keys)].slice(0, TO_REVIEW_MAX);
  }
  if (Array.isArray(saved.excluded)) {
    s.excluded = [...new Set(saved.excluded.filter((k) => typeof k === 'string' && k && k.length <= 60))].slice(0, 200);
  }
  s.configured = saved.configured === true;
  return s;
}

// Vraie date du calendrier au format 'YYYY-MM-DD' (refuse le 30 février).
function isDateKey(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}
