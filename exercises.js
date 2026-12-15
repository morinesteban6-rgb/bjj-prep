'use strict';

/*
  Bibliothèque d'exercices.

  Chaque exercice :
  - id      : identifiant fixe (ne jamais le changer : l'historique s'en servira)
  - name    : nom affiché
  - cat     : catégorie (voir CATEGORIES)
  - equip   : matériel nécessaire. Liste de groupes : il faut au moins un objet
              de CHAQUE groupe. [] = poids du corps seulement.
              Ex. [['halteres', 'kettlebell']] = haltère OU kettlebell.
  - zones   : zones sollicitées (évité si l'utilisateur doit les ménager)
  - level   : niveau minimum (debutant, intermediaire, avance)
  - mode    : 'reps' (répétitions) ou 'time' (durée)
  - loaded  : true si on note une charge (kg/lb)
  - reps    : (option) nombre de répétitions imposé, pour les exercices durs
              ou particuliers (sinon : selon le niveau)
  - perSide : (option) true si ça se fait d'un côté puis de l'autre
  - cues    : consignes courtes
  - bjj     : à quoi ça sert sur le tatami
*/

const CATEGORIES = [
  ['mobilite', 'Mobilité', 'mobilite'],
  ['jambes', 'Jambes', 'jambes'],
  ['poussee', 'Poussée', 'poussee'],
  ['tirage', 'Tirage', 'tirage'],
  ['gainage', 'Gainage', 'gainage'],
  ['grip', 'Grip', 'grip'],
  ['puissance', 'Puissance', 'puissance'],
  ['cardio', 'Cardio / BJJ', 'cardio'],
];

const LEVEL_ORDER = ['debutant', 'intermediaire', 'avance'];

const EXERCISES = [
  /* ---------- Mobilité ---------- */
  {
    id: 'rotations', name: 'Rotations articulaires', cat: 'mobilite',
    equip: [], zones: [], level: 'debutant', mode: 'time',
    cues: ['Cou, épaules, poignets, hanches, genoux, chevilles', 'Mouvements lents et amples', 'Jamais dans la douleur'],
    bjj: 'Réveille les articulations avant de forcer.',
  },
  {
    id: 'hanches_90_90', name: 'Hanches 90/90', cat: 'mobilite',
    equip: [], zones: ['hanches'], level: 'debutant', mode: 'time',
    cues: ['Assis, les deux genoux pliés à 90°', 'Bascule les genoux d\'un côté à l\'autre', 'Garde le buste droit'],
    bjj: 'Hanches mobiles = garde plus difficile à passer.',
  },
  {
    id: 'ouverture_thoracique', name: 'Ouverture thoracique au sol', cat: 'mobilite',
    equip: [], zones: [], level: 'debutant', mode: 'reps', perSide: true,
    cues: ['Couché sur le côté, genoux pliés', 'Ouvre le bras du dessus vers l\'arrière', 'Suis ta main des yeux, expire'],
    bjj: 'Dos plus mobile, moins raide après les roulades.',
  },
  {
    id: 'dislocations_elastique', name: 'Passages d\'épaules à l\'élastique', cat: 'mobilite',
    equip: [['elastiques']], zones: ['epaules'], level: 'debutant', mode: 'reps',
    cues: ['Bras tendus, prise large', 'Passe l\'élastique au-dessus de la tête jusque derrière', 'Élargis la prise si ça force'],
    bjj: 'Épaules plus souples face aux kimuras et aux americanas.',
  },
  {
    id: 'cossack', name: 'Squat cosaque', cat: 'mobilite',
    equip: [], zones: ['hanches', 'genoux'], level: 'intermediaire', mode: 'reps', perSide: true,
    cues: ['Pieds très écartés', 'Descends sur une jambe, l\'autre reste tendue', 'Talon au sol'],
    bjj: 'Adducteurs souples et forts pour les gardes ouvertes.',
  },

  /* Étirements de récupération (après le tatami, jamais dans la prépa) */
  {
    id: 'pigeon', name: 'Posture du pigeon', cat: 'mobilite', stretch: true,
    equip: [], zones: ['hanches', 'genoux'], level: 'debutant', mode: 'time', perSide: true,
    cues: ['Une jambe pliée devant, l\'autre tendue derrière', 'Bassin bien face au sol', 'Respire lentement, relâche à chaque expiration'],
    bjj: 'Détend les fessiers et les rotateurs de hanche, très sollicités en garde.',
  },
  {
    id: 'etirement_ischios', name: 'Étirement des ischios', cat: 'mobilite', stretch: true,
    equip: [], zones: ['dos'], level: 'debutant', mode: 'time', perSide: true,
    cues: ['Assis, une jambe tendue, l\'autre pliée', 'Penche-toi depuis les hanches, dos long', 'Pas de rebond'],
    bjj: 'Arrière des cuisses plus souple pour les gardes hautes et les triangles.',
  },
  {
    id: 'etirement_pectoraux', name: 'Étirement des pectoraux au mur', cat: 'mobilite', stretch: true,
    equip: [], zones: ['epaules'], level: 'debutant', mode: 'time', perSide: true,
    cues: ['Avant-bras contre le mur, coude à hauteur d\'épaule', 'Tourne doucement le buste à l\'opposé', 'Épaule basse, loin de l\'oreille'],
    bjj: 'Ouvre la poitrine après des heures penché en avant à tirer le kimono.',
  },
  {
    id: 'posture_enfant', name: 'Posture de l\'enfant', cat: 'mobilite', stretch: true,
    equip: [], zones: [], level: 'debutant', mode: 'time',
    cues: ['À genoux, fesses sur les talons', 'Bras allongés devant, front au sol', 'Respire dans le bas du dos'],
    bjj: 'Relâche le dos et les épaules après les rounds.',
  },
  {
    id: 'etirement_avant_bras', name: 'Étirement des avant-bras', cat: 'mobilite', stretch: true,
    equip: [], zones: ['poignets'], level: 'debutant', mode: 'time',
    cues: ['À genoux, mains au sol doigts vers toi', 'Recule doucement les fesses', 'Puis paumes retournées, même chose'],
    bjj: 'Soulage les avant-bras après les grips.',
  },

  /* ---------- Jambes ---------- */
  {
    id: 'squat_pdc', name: 'Squat au poids du corps', cat: 'jambes',
    equip: [], zones: ['genoux', 'hanches'], level: 'debutant', mode: 'reps',
    cues: ['Pieds largeur d\'épaules', 'Genoux dans l\'axe des pieds', 'Descends au moins à l\'horizontale'],
    bjj: 'Base des relevés et des passages de garde debout.',
  },
  {
    id: 'squat_goblet', name: 'Squat goblet', cat: 'jambes',
    equip: [['halteres', 'kettlebell']], zones: ['genoux', 'hanches'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Charge tenue contre la poitrine', 'Coudes entre les genoux en bas', 'Dos droit, poitrine haute'],
    bjj: 'Jambes solides pour soulever et poser la pression.',
  },
  {
    id: 'fentes_arriere', name: 'Fentes arrière', cat: 'jambes',
    equip: [], zones: ['genoux'], level: 'debutant', mode: 'reps', perSide: true,
    cues: ['Grand pas en arrière', 'Le genou arrière frôle le sol', 'Pousse sur le talon avant pour remonter'],
    bjj: 'Équilibre sur une jambe, comme sur un takedown.',
  },
  {
    id: 'pont_fessier', name: 'Pont fessier', cat: 'jambes',
    equip: [], zones: [], level: 'debutant', mode: 'reps',
    cues: ['Couché sur le dos, pieds à plat', 'Monte les hanches en serrant les fessiers', 'Ne cambre pas le bas du dos'],
    bjj: 'Le moteur du upa et des sorties de montée.',
  },
  {
    id: 'squat_bulgare', name: 'Squat bulgare', cat: 'jambes',
    equip: [], zones: ['genoux', 'hanches'], level: 'intermediaire', mode: 'reps', perSide: true, loaded: true,
    cues: ['Pied arrière posé sur une chaise ou un banc', 'Descends droit, buste légèrement penché', 'Charge en option (haltères)'],
    bjj: 'Force d\'une jambe à la fois, utile pour les projections.',
  },
  {
    id: 'sdt_roumain', name: 'Soulevé de terre roumain', cat: 'jambes',
    equip: [['halteres', 'kettlebell', 'barre']], zones: ['dos'], level: 'intermediaire', mode: 'reps', loaded: true,
    cues: ['Genoux légèrement fléchis', 'Recule les hanches, dos bien plat', 'Remonte en poussant les hanches vers l\'avant'],
    bjj: 'Chaîne arrière solide pour casser la posture et se relever.',
  },
  {
    id: 'souleve_terre', name: 'Soulevé de terre à la barre', cat: 'jambes',
    equip: [['barre']], zones: ['dos', 'hanches'], level: 'intermediaire', mode: 'reps', loaded: true,
    cues: ['Barre contre les tibias', 'Dos plat, poitrine haute', 'Pousse le sol avec les jambes'],
    bjj: 'Force générale du corps entier.',
  },
  {
    id: 'squat_barre', name: 'Squat à la barre', cat: 'jambes',
    equip: [['barre']], zones: ['genoux', 'dos', 'epaules'], level: 'avance', mode: 'reps', loaded: true,
    cues: ['Barre sur le haut du dos', 'Gainage avant de descendre', 'Genoux qui suivent les pieds'],
    bjj: 'Force maximale des jambes.',
  },
  {
    id: 'copenhague', name: 'Planche Copenhague', cat: 'jambes',
    equip: [], zones: ['hanches', 'genoux'], level: 'intermediaire', mode: 'time', perSide: true,
    cues: ['Sur le côté, jambe du dessus posée sur une chaise', 'Monte les hanches et tiens', 'Version facile : genou sur la chaise'],
    bjj: 'Adducteurs forts pour serrer la garde fermée.',
  },
  {
    id: 'nordic', name: 'Leg curl nordique', cat: 'jambes',
    equip: [], zones: ['genoux'], level: 'avance', mode: 'reps', reps: 5,
    cues: ['À genoux, chevilles bloquées', 'Descends le plus lentement possible', 'Rattrape-toi avec les mains'],
    bjj: 'Ischios solides, moins de blessures en sprint et en lutte.',
  },

  /* ---------- Poussée ---------- */
  {
    id: 'pompes_inclinees', name: 'Pompes inclinées', cat: 'poussee',
    equip: [], zones: ['poignets'], level: 'debutant', mode: 'reps',
    cues: ['Mains sur une table ou un banc', 'Corps gainé et aligné', 'Poitrine jusqu\'au support'],
    bjj: 'Pour cadrer et garder la distance.',
  },
  {
    id: 'pompes', name: 'Pompes', cat: 'poussee',
    equip: [], zones: ['poignets', 'epaules'], level: 'debutant', mode: 'reps',
    cues: ['Mains sous les épaules', 'Coudes à 45° du corps', 'Gainage du début à la fin'],
    bjj: 'Pousser pour créer de l\'espace en dessous.',
  },
  {
    id: 'developpe_halteres', name: 'Développé couché aux haltères', cat: 'poussee',
    equip: [['halteres']], zones: ['epaules'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Sur un banc ou au sol', 'Omoplates serrées', 'Descente contrôlée'],
    bjj: 'Force de cadrage en dessous.',
  },
  {
    id: 'developpe_militaire', name: 'Développé militaire', cat: 'poussee',
    equip: [['halteres', 'kettlebell']], zones: ['epaules'], level: 'intermediaire', mode: 'reps', loaded: true,
    cues: ['Debout, fessiers et abdos serrés', 'Pousse au-dessus de la tête', 'Ne cambre pas'],
    bjj: 'Épaules solides et stables.',
  },
  {
    id: 'developpe_couche', name: 'Développé couché à la barre', cat: 'poussee',
    equip: [['barre'], ['banc']], zones: ['epaules', 'coudes'], level: 'intermediaire', mode: 'reps', loaded: true,
    cues: ['Pieds ancrés au sol', 'Barre au niveau du bas des pectoraux', 'Avec un partenaire si c\'est lourd'],
    bjj: 'Force de poussée maximale.',
  },

  /* ---------- Tirage ---------- */
  {
    id: 'rowing_haltere', name: 'Rowing à un bras', cat: 'tirage',
    equip: [['halteres', 'kettlebell']], zones: [], level: 'debutant', mode: 'reps', perSide: true, loaded: true,
    cues: ['Une main en appui, dos plat', 'Tire le coude vers la hanche', 'Pas de rotation du buste'],
    bjj: 'Tirer l\'adversaire dans ta garde.',
  },
  {
    id: 'face_pull', name: 'Tirage élastique au visage', cat: 'tirage',
    equip: [['elastiques']], zones: [], level: 'debutant', mode: 'reps',
    cues: ['Élastique accroché à hauteur des yeux', 'Tire vers le front, coudes hauts', 'Serre les omoplates'],
    bjj: 'Protège les épaules, très sollicitées au BJJ.',
  },
  {
    id: 'rowing_inverse', name: 'Rowing inversé', cat: 'tirage',
    equip: [['anneaux']], zones: [], level: 'debutant', mode: 'reps',
    cues: ['Corps droit sous les anneaux', 'Tire la poitrine vers les mains', 'Plus tu es à l\'horizontale, plus c\'est dur'],
    bjj: 'Tirer sur les manches et le col.',
  },
  {
    id: 'tractions_negatives', name: 'Tractions négatives', cat: 'tirage',
    equip: [['traction']], zones: ['epaules', 'coudes'], level: 'debutant', mode: 'reps', reps: 5,
    cues: ['Saute pour avoir le menton au-dessus de la barre', 'Descends en 3 à 5 secondes', 'Vers les vraies tractions'],
    bjj: 'Construit la force de tirage.',
  },
  {
    id: 'tractions', name: 'Tractions', cat: 'tirage',
    equip: [['traction']], zones: ['epaules', 'coudes'], level: 'intermediaire', mode: 'reps', reps: 6,
    cues: ['Part bras tendus', 'Menton au-dessus de la barre', 'Pas d\'élan'],
    bjj: 'Le roi du tirage : back control, prises de dos.',
  },
  {
    id: 'rowing_barre', name: 'Rowing à la barre', cat: 'tirage',
    equip: [['barre']], zones: ['dos'], level: 'intermediaire', mode: 'reps', loaded: true,
    cues: ['Buste penché, dos plat', 'Tire la barre vers le nombril', 'Contrôle la descente'],
    bjj: 'Dos épais et solide.',
  },

  /* ---------- Gainage ---------- */
  {
    id: 'planche', name: 'Planche', cat: 'gainage',
    equip: [], zones: [], level: 'debutant', mode: 'time',
    cues: ['Sur les avant-bras', 'Corps droit des épaules aux talons', 'Serre fessiers et abdos'],
    bjj: 'Tronc solide pour transmettre la force.',
  },
  {
    id: 'planche_laterale', name: 'Planche latérale', cat: 'gainage',
    equip: [], zones: ['epaules'], level: 'debutant', mode: 'time', perSide: true,
    cues: ['Sur un avant-bras, coude sous l\'épaule', 'Hanches hautes', 'Fais les deux côtés'],
    bjj: 'Stabilité latérale pour les déplacements de hanche.',
  },
  {
    id: 'dead_bug', name: 'Dead bug', cat: 'gainage',
    equip: [], zones: [], level: 'debutant', mode: 'reps',
    cues: ['Sur le dos, bras et jambes en l\'air', 'Allonge bras et jambe opposés', 'Bas du dos collé au sol'],
    bjj: 'Contrôle des abdos, comme en garde.',
  },
  {
    id: 'bird_dog', name: 'Bird dog', cat: 'gainage',
    equip: [], zones: [], level: 'debutant', mode: 'reps', perSide: true,
    cues: ['À quatre pattes', 'Tends bras et jambe opposés', 'Bassin bien stable'],
    bjj: 'Protège le bas du dos.',
  },
  {
    id: 'pallof', name: 'Pallof press', cat: 'gainage',
    equip: [['elastiques']], zones: [], level: 'debutant', mode: 'reps', perSide: true,
    cues: ['Élastique accroché sur le côté', 'Pousse les mains devant toi', 'Résiste à la rotation'],
    bjj: 'Résister quand on te tire sur le côté.',
  },
  {
    id: 'hollow', name: 'Hollow hold', cat: 'gainage',
    equip: [], zones: [], level: 'intermediaire', mode: 'time',
    cues: ['Sur le dos, épaules et jambes décollées', 'Bas du dos collé au sol', 'Plie les genoux si c\'est trop dur'],
    bjj: 'Le gainage de la garde fermée.',
  },
  {
    id: 'releves_jambes', name: 'Relevés de jambes suspendu', cat: 'gainage',
    equip: [['traction']], zones: ['epaules', 'poignets'], level: 'intermediaire', mode: 'reps', reps: 10,
    cues: ['Suspendu à la barre', 'Monte les genoux ou les jambes', 'Sans balancer'],
    bjj: 'Pour remonter la garde et attaquer en triangle.',
  },
  {
    id: 'turkish_getup', name: 'Turkish get-up', cat: 'gainage',
    equip: [['kettlebell', 'halteres']], zones: ['epaules'], level: 'intermediaire', mode: 'reps', perSide: true, reps: 3, loaded: true,
    cues: ['Charge au-dessus de toi, bras tendu', 'Passe du sol à debout, étape par étape', 'Commence léger, les yeux sur la charge'],
    bjj: 'C\'est le relevé technique, avec une charge.',
  },

  /* ---------- Grip ---------- */
  {
    id: 'suspension', name: 'Suspension à la barre', cat: 'grip',
    equip: [['traction']], zones: ['epaules', 'poignets'], level: 'debutant', mode: 'time',
    cues: ['Bras tendus, épaules actives', 'Tiens le plus longtemps possible', 'Ne laisse pas les épaules s\'affaisser'],
    bjj: 'Tenir les prises plus longtemps.',
  },
  {
    id: 'farmer_walk', name: 'Marche du fermier', cat: 'grip',
    equip: [['halteres', 'kettlebell']], zones: ['poignets'], level: 'debutant', mode: 'time', loaded: true,
    cues: ['Une charge lourde dans chaque main', 'Marche droit, épaules basses', 'Petits pas rapides'],
    bjj: 'Grip et gainage en même temps.',
  },
  {
    id: 'suspension_serviette', name: 'Suspension avec serviettes', cat: 'grip',
    equip: [['traction']], zones: ['poignets', 'epaules'], level: 'intermediaire', mode: 'time',
    cues: ['Deux serviettes passées sur la barre', 'Tiens-les comme un col de kimono', 'Commence par des séries courtes'],
    bjj: 'Le grip spécifique du gi.',
  },
  {
    id: 'tractions_serviette', name: 'Tractions avec serviettes', cat: 'grip',
    equip: [['traction']], zones: ['poignets', 'coudes', 'epaules'], level: 'avance', mode: 'reps', reps: 4,
    cues: ['Une serviette dans chaque main', 'Tractions complètes', 'Arrête dès que le grip lâche'],
    bjj: 'Grip et tirage au maximum, comme sur un col.',
  },

  /* ---------- Puissance ---------- */
  {
    id: 'kb_swing', name: 'Swing kettlebell', cat: 'puissance',
    equip: [['kettlebell']], zones: ['dos'], level: 'intermediaire', mode: 'reps', reps: 15, loaded: true,
    cues: ['Recul de hanches, pas un squat', 'Claque les hanches vers l\'avant', 'Les bras ne font que guider'],
    bjj: 'Explosion des hanches pour les projections et les sorties.',
  },
  {
    id: 'squat_saute', name: 'Squats sautés', cat: 'puissance',
    equip: [], zones: ['genoux', 'chevilles'], level: 'intermediaire', mode: 'reps',
    cues: ['Descends à mi-hauteur', 'Saute le plus haut possible', 'Réception douce, genoux souples'],
    bjj: 'Explosivité pour les entrées de jambes.',
  },
  {
    id: 'pompes_explosives', name: 'Pompes explosives', cat: 'puissance',
    equip: [], zones: ['poignets', 'epaules'], level: 'avance', mode: 'reps', reps: 6,
    cues: ['Pousse assez fort pour décoller les mains', 'Réception bras souples', 'Arrête dès que ça ralentit'],
    bjj: 'Explosivité pour cadrer et se dégager.',
  },
  {
    id: 'sprawls', name: 'Sprawls', cat: 'puissance',
    equip: [], zones: ['hanches', 'poignets'], level: 'intermediaire', mode: 'reps', reps: 10,
    cues: ['Lance les jambes en arrière, hanches au sol', 'Remonte vite en garde', 'Enchaîne sans pause'],
    bjj: 'Défense contre les entrées de jambes.',
  },

  /* ---------- Cardio / mouvements BJJ ---------- */
  {
    id: 'shrimps', name: 'Shrimps (déplacements de hanche)', cat: 'cardio',
    equip: [], zones: ['hanches'], level: 'debutant', mode: 'time',
    cues: ['Sur le côté, pousse avec le pied', 'Recule les hanches', 'Alterne les côtés sur toute la longueur'],
    bjj: 'Le mouvement de base pour récupérer la garde.',
  },
  {
    id: 'releve_technique', name: 'Relevé technique', cat: 'cardio',
    equip: [], zones: ['poignets'], level: 'debutant', mode: 'reps', perSide: true, reps: 6,
    cues: ['Assis, une main au sol derrière', 'Passe la jambe en arrière sous toi', 'Reste en garde en te relevant'],
    bjj: 'Se relever sans s\'exposer.',
  },
  {
    id: 'marche_ours', name: 'Marche de l\'ours', cat: 'cardio',
    equip: [], zones: ['poignets', 'epaules'], level: 'debutant', mode: 'time',
    cues: ['À quatre pattes, genoux décollés', 'Avance main et pied opposés', 'Dos plat'],
    bjj: 'Coordination et épaules, comme sur les passages.',
  },
  {
    id: 'pont_rotation', name: 'Pont et rotation (upa)', cat: 'cardio',
    equip: [], zones: ['cou', 'epaules'], level: 'debutant', mode: 'reps', perSide: true, reps: 10,
    cues: ['Sur le dos, pieds près des fesses', 'Monte les hanches et tourne sur une épaule', 'Ne pousse pas sur la tête'],
    bjj: 'La sortie de montée de base.',
  },
  {
    id: 'corde', name: 'Corde à sauter', cat: 'cardio',
    equip: [['corde']], zones: ['chevilles', 'genoux'], level: 'debutant', mode: 'time',
    cues: ['Petits sauts sur l\'avant des pieds', 'Poignets qui tournent, pas les bras', 'Respire régulièrement'],
    bjj: 'Endurance et jeu de jambes.',
  },
  {
    id: 'burpees', name: 'Burpees', cat: 'cardio',
    equip: [], zones: ['poignets', 'genoux'], level: 'intermediaire', mode: 'reps', reps: 10,
    cues: ['Poitrine au sol, puis saut', 'Rythme régulier plutôt que rapide puis épuisé', 'Gainé quand tu es au sol'],
    bjj: 'Le cardio d\'un round difficile.',
  },
];

/* ---------- Filtrage selon les réglages ---------- */

// Renvoie la liste des raisons pour lesquelles un exercice ne convient pas
// (vide = il convient). Sert à l'écran Bibliothèque et au futur générateur.
function exerciseIssues(ex, settings) {
  const issues = [];
  const missing = ex.equip.filter((group) => !group.some((item) => settings.equipment.includes(item)));
  if (missing.length) issues.push({ type: 'equip', items: missing });
  const zones = ex.zones.filter((z) => settings.sensitiveZones.includes(z));
  if (zones.length) issues.push({ type: 'zones', items: zones });
  if (LEVEL_ORDER.indexOf(ex.level) > LEVEL_ORDER.indexOf(settings.level)) {
    issues.push({ type: 'level', items: [ex.level] });
  }
  if ((settings.excluded || []).includes(ex.id)) issues.push({ type: 'excluded', items: [] });
  return issues;
}

function availableExercises(settings) {
  return EXERCISES.filter((ex) => exerciseIssues(ex, settings).length === 0);
}
