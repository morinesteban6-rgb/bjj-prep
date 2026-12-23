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
  ['bras', 'Bras', 'force'],
  ['cardio', 'Cardio / JJB', 'cardio'],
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
    bjj: 'Des hanches mobiles rendent ta garde plus dure à passer.',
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
    bjj: 'Force des hanches pour le upa et les sorties de montée.',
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
    bjj: 'Protège les épaules, très sollicitées au JJB.',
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
    bjj: 'Tirage lourd, pour prendre le dos et le garder.',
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
  /* ---------- Catalogue « séance perso » ----------
     catalog: true = proposé dans les séances perso et la bibliothèque,
     jamais tiré au sort par le générateur (qui garde ses exercices pensés pour le JJB). */

  /* Salle de sport : jambes */
  {
    id: 'presse_cuisses', name: 'Presse à cuisses', cat: 'jambes', catalog: true,
    equip: [['salle']], zones: ['genoux'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Dos et bassin collés au dossier', 'Descends jusqu\'à 90° aux genoux', 'Ne verrouille pas les genoux en haut'],
    bjj: 'Des jambes solides pour pousser en garde et tenir debout.',
  },
  {
    id: 'hack_squat', name: 'Hack squat', cat: 'jambes', catalog: true,
    equip: [['salle']], zones: ['genoux'], level: 'intermediaire', mode: 'reps', loaded: true,
    cues: ['Dos plaqué contre le dossier', 'Genoux dans l\'axe des pieds', 'Remonte en poussant dans les talons'],
    bjj: 'Force des cuisses pour les passages debout.',
  },
  {
    id: 'smith_squat', name: 'Squat à la Smith machine', cat: 'jambes', catalog: true,
    equip: [['salle']], zones: ['genoux', 'dos'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Barre sur le haut du dos, pas sur la nuque', 'Pieds un peu devant la barre', 'Descends cuisses parallèles au sol'],
    bjj: 'Un squat guidé pour charger sans craindre l\'équilibre.',
  },
  {
    id: 'leg_extension', name: 'Leg extension', cat: 'jambes', catalog: true,
    equip: [['salle']], zones: ['genoux'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Genou aligné avec l\'axe de la machine', 'Tends les jambes sans à-coup', 'Redescends lentement'],
    bjj: 'Renforce l\'avant de la cuisse, utile pour protéger le genou.',
  },
  {
    id: 'leg_curl_assis', name: 'Leg curl assis', cat: 'jambes', catalog: true,
    equip: [['salle']], zones: ['genoux'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Cuisses bien calées sous le boudin', 'Plie les jambes jusqu\'au bout', 'Remonte en contrôlant'],
    bjj: 'Des ischios forts pour serrer une garde fermée.',
  },
  {
    id: 'leg_curl_allonge', name: 'Leg curl allongé', cat: 'jambes', catalog: true,
    equip: [['salle']], zones: ['genoux'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Bassin collé au banc', 'Ramène les talons vers les fesses', 'Pas d\'élan avec le dos'],
    bjj: 'Ischios et arrière des genoux plus résistants.',
  },
  {
    id: 'adducteurs_machine', name: 'Machine à adducteurs', cat: 'jambes', catalog: true,
    equip: [['salle']], zones: ['hanches'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Dos contre le dossier', 'Serre les cuisses l\'une vers l\'autre', 'Rouvre lentement sans tout lâcher'],
    bjj: 'L\'intérieur des cuisses : la base d\'une garde fermée qui serre.',
  },
  {
    id: 'abducteurs_machine', name: 'Machine à abducteurs', cat: 'jambes', catalog: true,
    equip: [['salle']], zones: ['hanches'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Assis droit, mains sur les poignées', 'Écarte les genoux vers l\'extérieur', 'Reviens sans claquer les plaques'],
    bjj: 'Hanches stables pour les bases et les sorties de hanche.',
  },
  {
    id: 'mollets_machine', name: 'Mollets à la machine', cat: 'jambes', catalog: true,
    equip: [['salle']], zones: ['chevilles'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Avant des pieds sur la marche', 'Monte le plus haut possible', 'Descends talons sous la marche'],
    bjj: 'Chevilles et mollets solides pour les déplacements debout.',
  },
  {
    id: 'hip_thrust', name: 'Hip thrust à la barre', cat: 'jambes', catalog: true,
    equip: [['salle']], zones: ['dos'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Haut du dos sur le banc, barre sur les hanches', 'Pousse le bassin vers le plafond', 'Serre les fessiers 1 s en haut'],
    bjj: 'Un pont (upa) plus puissant.',
  },
  {
    id: 'fentes_halteres', name: 'Fentes marchées aux haltères', cat: 'jambes', catalog: true,
    equip: [['halteres', 'kettlebell']], zones: ['genoux'], level: 'debutant', mode: 'reps', loaded: true, perSide: true,
    cues: ['Un grand pas, genou arrière vers le sol', 'Buste droit, haltères le long du corps', 'Avance en alternant les jambes'],
    bjj: 'Équilibre et force d\'une jambe pour les entrées de projection.',
  },
  {
    id: 'montees_banc', name: 'Montées sur banc', cat: 'jambes', catalog: true,
    equip: [['banc']], zones: ['genoux'], level: 'debutant', mode: 'reps', perSide: true,
    cues: ['Tout le pied sur le banc', 'Pousse avec la jambe du haut, pas celle du bas', 'Redescends doucement'],
    bjj: 'Force d\'une jambe et équilibre, comme pour se relever.',
  },

  /* Salle de sport : poussée */
  {
    id: 'chest_press', name: 'Développé à la machine (chest press)', cat: 'poussee', catalog: true,
    equip: [['salle']], zones: ['epaules'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Poignées à hauteur de poitrine', 'Pousse sans décoller le dos', 'Reviens lentement, coudes un peu serrés'],
    bjj: 'Pousser fort pour faire de la distance (frames).',
  },
  {
    id: 'developpe_incline', name: 'Développé incliné aux haltères', cat: 'poussee', catalog: true,
    equip: [['halteres'], ['banc']], zones: ['epaules'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Banc incliné à environ 30°', 'Descends les haltères au niveau du haut des pecs', 'Pousse vers le haut en rapprochant les mains'],
    bjj: 'Haut des pecs et épaules pour repousser en dessous.',
  },
  {
    id: 'pec_deck', name: 'Pec deck (butterfly)', cat: 'poussee', catalog: true,
    equip: [['salle']], zones: ['epaules'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Coudes légèrement pliés', 'Ramène les bras devant toi', 'Ouvre lentement sans aller trop loin'],
    bjj: 'Serrer les bras : contrôle d\'un bras ou d\'une tête.',
  },
  {
    id: 'ecarte_poulie', name: 'Écarté à la poulie vis-à-vis', cat: 'poussee', catalog: true,
    equip: [['salle']], zones: ['epaules'], level: 'intermediaire', mode: 'reps', loaded: true,
    cues: ['Un pas en avant, buste un peu penché', 'Ramène les mains l\'une vers l\'autre', 'Contrôle le retour'],
    bjj: 'Force pour serrer en écrasement (cross-face, contrôle).',
  },
  {
    id: 'dips', name: 'Dips aux barres parallèles', cat: 'poussee', catalog: true,
    equip: [['salle']], zones: ['epaules', 'coudes'], level: 'intermediaire', mode: 'reps',
    cues: ['Bras tendus au départ, épaules basses', 'Descends coudes à 90°', 'Remonte sans balancer les jambes'],
    bjj: 'Pousser pour se dégager d\'une position du dessous.',
  },
  {
    id: 'shoulder_press_machine', name: 'Développé épaules à la machine', cat: 'poussee', catalog: true,
    equip: [['salle']], zones: ['epaules'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Dos collé au dossier', 'Pousse au-dessus de la tête', 'Redescends jusqu\'aux oreilles'],
    bjj: 'Épaules solides et protégées pour les cadres.',
  },
  {
    id: 'elevations_laterales', name: 'Élévations latérales', cat: 'poussee', catalog: true,
    equip: [['halteres']], zones: ['epaules'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Haltères légers', 'Monte les bras sur les côtés jusqu\'aux épaules', 'Redescends lentement'],
    bjj: 'Épaules plus résistantes aux kimuras et aux chocs.',
  },

  /* Salle de sport : tirage */
  {
    id: 'tirage_vertical', name: 'Tirage vertical (poulie haute)', cat: 'tirage', catalog: true,
    equip: [['salle']], zones: ['epaules'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Cuisses calées sous les boudins', 'Tire la barre vers le haut de la poitrine', 'Remonte en tendant bien les bras'],
    bjj: 'Le dos qui tire : casser la posture depuis la garde.',
  },
  {
    id: 'tirage_horizontal', name: 'Tirage horizontal assis', cat: 'tirage', catalog: true,
    equip: [['salle']], zones: ['dos'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Dos droit, genoux un peu pliés', 'Tire la poignée vers le nombril', 'Serre les omoplates, puis relâche lentement'],
    bjj: 'Tirer le kimono et garder l\'adversaire collé.',
  },
  {
    id: 'tractions_assistees', name: 'Tractions assistées (machine)', cat: 'tirage', catalog: true,
    equip: [['salle']], zones: ['epaules', 'coudes'], level: 'debutant', mode: 'reps',
    cues: ['Genoux sur le support', 'Monte le menton au-dessus des poignées', 'Redescends bras tendus'],
    bjj: 'Le chemin vers les vraies tractions.',
  },
  {
    id: 'pullover_poulie', name: 'Pull-over à la poulie haute', cat: 'tirage', catalog: true,
    equip: [['salle']], zones: ['epaules'], level: 'intermediaire', mode: 'reps', loaded: true,
    cues: ['Bras presque tendus', 'Ramène la barre jusqu\'aux cuisses', 'Remonte lentement'],
    bjj: 'Grands dorsaux pour coller un bras ou une tête.',
  },
  {
    id: 'face_pull_poulie', name: 'Face pull à la poulie', cat: 'tirage', catalog: true,
    equip: [['salle']], zones: [], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Corde à hauteur du visage', 'Tire vers les yeux, coudes hauts', 'Pause 1 s, puis relâche'],
    bjj: 'L\'arrière des épaules qui les protège.',
  },
  {
    id: 'oiseau', name: 'Oiseau aux haltères', cat: 'tirage', catalog: true,
    equip: [['halteres']], zones: ['dos'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Buste penché, dos plat', 'Écarte les bras sur les côtés', 'Haltères légers, mouvement lent'],
    bjj: 'Posture plus droite, moins de dos rond sous la pression.',
  },
  {
    id: 'shrugs', name: 'Haussements d\'épaules', cat: 'tirage', catalog: true,
    equip: [['halteres', 'barre']], zones: ['cou'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Bras tendus, charge lourde', 'Monte les épaules vers les oreilles', 'Tiens 1 s en haut'],
    bjj: 'Un cou mieux protégé contre les étranglements et les pressions.',
  },

  /* Salle de sport : bras */
  {
    id: 'curl_biceps', name: 'Curl biceps aux haltères', cat: 'bras', catalog: true,
    equip: [['halteres']], zones: ['coudes'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Coudes collés au corps', 'Monte sans balancer le buste', 'Redescends jusqu\'en bas'],
    bjj: 'Des biceps solides contre les clés de bras.',
  },
  {
    id: 'curl_marteau', name: 'Curl marteau', cat: 'bras', catalog: true,
    equip: [['halteres']], zones: ['coudes'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Pouces vers le haut', 'Coudes fixes', 'Contrôle la descente'],
    bjj: 'Avant-bras et biceps : un grip qui tient.',
  },
  {
    id: 'curl_poulie', name: 'Curl à la poulie basse', cat: 'bras', catalog: true,
    equip: [['salle']], zones: ['coudes'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Debout face à la poulie', 'Monte la barre sans bouger les coudes', 'Tension jusqu\'en bas'],
    bjj: 'Tirer sur les manches plus longtemps.',
  },
  {
    id: 'triceps_poulie', name: 'Extension triceps à la poulie', cat: 'bras', catalog: true,
    equip: [['salle']], zones: ['coudes'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Coudes collés au corps', 'Pousse la corde vers le bas', 'Remonte jusqu\'à 90°'],
    bjj: 'Triceps pour tenir la distance bras tendus.',
  },
  {
    id: 'barre_front', name: 'Barre au front', cat: 'bras', catalog: true,
    equip: [['barre', 'halteres'], ['banc']], zones: ['coudes'], level: 'intermediaire', mode: 'reps', loaded: true,
    cues: ['Allongé, bras tendus au-dessus de toi', 'Plie les coudes, barre vers le front', 'Tends les bras sans écarter les coudes'],
    bjj: 'Des coudes mieux protégés par des triceps forts.',
  },

  /* Salle de sport : gainage */
  {
    id: 'crunch_poulie', name: 'Crunch à la poulie haute', cat: 'gainage', catalog: true,
    equip: [['salle']], zones: ['dos'], level: 'intermediaire', mode: 'reps', loaded: true,
    cues: ['À genoux, corde derrière la tête', 'Enroule le buste vers le sol', 'Les hanches ne bougent pas'],
    bjj: 'Abdos puissants pour s\'asseoir et revenir en garde.',
  },
  {
    id: 'woodchop', name: 'Rotation à la poulie (woodchop)', cat: 'gainage', catalog: true,
    equip: [['salle']], zones: ['dos'], level: 'debutant', mode: 'reps', loaded: true, perSide: true,
    cues: ['De profil à la poulie, bras tendus', 'Tourne le buste en diagonale', 'Pieds et hanches stables'],
    bjj: 'Rotation du tronc pour renverser et projeter.',
  },
  {
    id: 'roue_abdos', name: 'Roulette à abdos', cat: 'gainage', catalog: true,
    equip: [['salle']], zones: ['dos', 'epaules'], level: 'intermediaire', mode: 'reps', reps: 8,
    cues: ['À genoux, bras tendus', 'Roule vers l\'avant, dos plat', 'Reviens en serrant les abdos'],
    bjj: 'Un gainage profond pour les bases solides.',
  },
  {
    id: 'chaise_romaine', name: 'Relevés de genoux à la chaise romaine', cat: 'gainage', catalog: true,
    equip: [['salle']], zones: [], level: 'debutant', mode: 'reps',
    cues: ['Avant-bras sur les appuis, dos collé', 'Monte les genoux vers la poitrine', 'Redescends sans balancer'],
    bjj: 'Ramener les jambes pour revenir en garde.',
  },
  {
    id: 'extensions_lombaires', name: 'Extensions lombaires au banc', cat: 'gainage', catalog: true,
    equip: [['salle']], zones: ['dos'], level: 'debutant', mode: 'reps',
    cues: ['Hanches calées sur le boudin', 'Descends le buste, dos plat', 'Remonte jusqu\'à l\'alignement, pas plus'],
    bjj: 'Bas du dos solide pour garder la posture dans la garde.',
  },

  /* Salle de sport : grip */
  {
    id: 'curl_poignets', name: 'Curl des poignets', cat: 'grip', catalog: true,
    equip: [['halteres', 'barre']], zones: ['poignets'], level: 'debutant', mode: 'reps', loaded: true,
    cues: ['Avant-bras posés sur les cuisses', 'Monte la charge avec les poignets seulement', 'Amplitude complète'],
    bjj: 'Des poignets qui ne lâchent pas les manches.',
  },
  {
    id: 'pince_disques', name: 'Pince de disques', cat: 'grip', catalog: true,
    equip: [['barre']], zones: ['poignets'], level: 'debutant', mode: 'time',
    cues: ['Deux disques serrés entre les doigts et le pouce', 'Bras le long du corps', 'Tiens sans les laisser glisser'],
    bjj: 'Pince solide pour les revers et les cols.',
  },

  /* Salle de sport : cardio et puissance */
  {
    id: 'rameur', name: 'Rameur', cat: 'cardio', catalog: true,
    equip: [['salle']], zones: ['dos'], level: 'debutant', mode: 'time',
    cues: ['Jambes d\'abord, puis le dos, puis les bras', 'Retour dans l\'ordre inverse', 'Rythme régulier'],
    bjj: 'Cardio complet qui fait aussi travailler le tirage.',
  },
  {
    id: 'velo_assault', name: 'Vélo à air (assault bike)', cat: 'cardio', catalog: true,
    equip: [['salle']], zones: [], level: 'debutant', mode: 'time',
    cues: ['Pousse et tire avec les bras', 'Garde la cadence', 'Fractionné : fort, puis récupère'],
    bjj: 'Le souffle d\'un round intense.',
  },
  {
    id: 'tapis_fractionne', name: 'Tapis de course en fractionné', cat: 'cardio', catalog: true,
    equip: [['salle']], zones: ['genoux', 'chevilles'], level: 'debutant', mode: 'time',
    cues: ['30 s vite, 30 s en marchant', 'Regarde devant toi', 'Augmente la vitesse peu à peu'],
    bjj: 'Récupérer vite entre deux efforts, comme entre deux rounds.',
  },
  {
    id: 'battle_ropes', name: 'Battle ropes', cat: 'cardio', catalog: true,
    equip: [['salle']], zones: ['epaules'], level: 'debutant', mode: 'time',
    cues: ['Genoux fléchis, dos droit', 'Fais des vagues rapides avec les bras', 'Respire, ne bloque pas'],
    bjj: 'Endurance des bras et des épaules pour les grips.',
  },
  {
    id: 'traineau', name: 'Poussée de traîneau', cat: 'puissance', catalog: true,
    equip: [['salle']], zones: ['genoux'], level: 'intermediaire', mode: 'time',
    cues: ['Bras tendus sur les poignées, buste penché', 'Petits pas puissants', 'Pousse avec tout le corps'],
    bjj: 'Pousser pour enchaîner une projection jusqu\'au sol.',
  },
  {
    id: 'box_jump', name: 'Sauts sur box', cat: 'puissance', catalog: true,
    equip: [['salle']], zones: ['genoux', 'chevilles'], level: 'intermediaire', mode: 'reps', reps: 6,
    cues: ['Box à une hauteur facile au début', 'Saute à deux pieds, atterris en douceur', 'Redescends en marchant'],
    bjj: 'Explosivité des jambes pour les entrées de jambes.',
  },
  {
    id: 'medball_slam', name: 'Slam au médecine-ball', cat: 'puissance', catalog: true,
    equip: [['salle']], zones: ['dos'], level: 'debutant', mode: 'reps', reps: 10,
    cues: ['Ballon au-dessus de la tête', 'Écrase-le au sol de toutes tes forces', 'Plie les jambes pour le ramasser'],
    bjj: 'Toute la chaîne du corps d\'un coup, comme un sprawl.',
  },

  /* Poids du corps */
  {
    id: 'pompes_genoux', name: 'Pompes sur les genoux', cat: 'poussee', catalog: true,
    equip: [], zones: ['poignets'], level: 'debutant', mode: 'reps',
    cues: ['Genoux au sol, corps droit des genoux à la tête', 'Poitrine près du sol', 'Pousse fort'],
    bjj: 'Pour démarrer les pompes en douceur.',
  },
  {
    id: 'pompes_larges', name: 'Pompes mains larges', cat: 'poussee', catalog: true,
    equip: [], zones: ['epaules', 'poignets'], level: 'debutant', mode: 'reps',
    cues: ['Mains plus larges que les épaules', 'Corps gainé', 'Descends poitrine entre les mains'],
    bjj: 'Pectoraux pour repousser un adversaire au-dessus.',
  },
  {
    id: 'pompes_diamant', name: 'Pompes diamant', cat: 'poussee', catalog: true,
    equip: [], zones: ['poignets', 'coudes'], level: 'intermediaire', mode: 'reps',
    cues: ['Mains en losange sous la poitrine', 'Coudes le long du corps', 'Descends lentement'],
    bjj: 'Triceps forts pour garder les bras tendus en cadre.',
  },
  {
    id: 'pompes_declinees', name: 'Pompes pieds surélevés', cat: 'poussee', catalog: true,
    equip: [], zones: ['epaules', 'poignets'], level: 'intermediaire', mode: 'reps',
    cues: ['Pieds sur une chaise ou un canapé', 'Corps droit', 'Descends le front vers le sol'],
    bjj: 'Le haut des pecs et les épaules en plus.',
  },
  {
    id: 'pompes_piquees', name: 'Pompes piquées (épaules)', cat: 'poussee', catalog: true,
    equip: [], zones: ['epaules', 'poignets'], level: 'intermediaire', mode: 'reps',
    cues: ['Fesses en l\'air, corps en V inversé', 'Plie les bras, tête vers le sol', 'Repousse en tendant'],
    bjj: 'Épaules fortes sans matériel.',
  },
  {
    id: 'dips_chaise', name: 'Dips sur chaise', cat: 'poussee', catalog: true,
    equip: [], zones: ['epaules', 'coudes'], level: 'debutant', mode: 'reps',
    cues: ['Mains sur le bord d\'une chaise stable', 'Descends coudes à 90°, dos près de la chaise', 'Remonte en poussant'],
    bjj: 'Triceps pour pousser et faire de la distance.',
  },
  {
    id: 'rowing_porte', name: 'Rowing à la porte (serviette)', cat: 'tirage', catalog: true,
    equip: [], zones: ['coudes'], level: 'debutant', mode: 'reps',
    cues: ['Serviette autour des poignées d\'une porte bien fermée', 'Penche-toi en arrière, bras tendus', 'Tire la poitrine vers la porte'],
    bjj: 'Tirer comme sur un kimono, sans matériel.',
  },
  {
    id: 'ytw_sol', name: 'Y-T-W au sol', cat: 'tirage', catalog: true,
    equip: [], zones: [], level: 'debutant', mode: 'reps',
    cues: ['Allongé sur le ventre', 'Lève les bras en Y, puis en T, puis en W', 'Pouces vers le ciel'],
    bjj: 'Haut du dos et épaules qui tiennent la posture.',
  },
  {
    id: 'fentes_avant', name: 'Fentes avant', cat: 'jambes', catalog: true,
    equip: [], zones: ['genoux'], level: 'debutant', mode: 'reps', perSide: true,
    cues: ['Grand pas en avant', 'Genou arrière près du sol', 'Repousse pour revenir debout'],
    bjj: 'Des jambes pour se relever et avancer en projection.',
  },
  {
    id: 'squat_sumo', name: 'Squat sumo', cat: 'jambes', catalog: true,
    equip: [], zones: ['genoux', 'hanches'], level: 'debutant', mode: 'reps',
    cues: ['Pieds très écartés, pointes vers l\'extérieur', 'Descends en ouvrant les genoux', 'Buste droit'],
    bjj: 'Hanches ouvertes et adducteurs pour une base large.',
  },
  {
    id: 'chaise_murale', name: 'Chaise contre le mur', cat: 'jambes', catalog: true,
    equip: [], zones: ['genoux'], level: 'debutant', mode: 'time',
    cues: ['Dos contre le mur, cuisses parallèles au sol', 'Genoux au-dessus des chevilles', 'Respire et tiens'],
    bjj: 'Cuisses qui tiennent quand tu restes en base basse.',
  },
  {
    id: 'mollets_pdc', name: 'Montées sur la pointe des pieds', cat: 'jambes', catalog: true,
    equip: [], zones: ['chevilles'], level: 'debutant', mode: 'reps',
    cues: ['Debout, une main au mur pour l\'équilibre', 'Monte sur la pointe des pieds', 'Redescends lentement'],
    bjj: 'Chevilles plus solides debout.',
  },
  {
    id: 'pont_une_jambe', name: 'Pont fessier sur une jambe', cat: 'jambes', catalog: true,
    equip: [], zones: ['dos'], level: 'intermediaire', mode: 'reps', perSide: true,
    cues: ['Une jambe tendue en l\'air', 'Pousse dans le talon au sol', 'Bassin bien horizontal'],
    bjj: 'Un upa puissant d\'un seul côté.',
  },
  {
    id: 'pistol_assiste', name: 'Pistol squat assisté', cat: 'jambes', catalog: true,
    equip: [], zones: ['genoux'], level: 'avance', mode: 'reps', reps: 5, perSide: true,
    cues: ['Tiens un montant de porte', 'Descends sur une jambe, l\'autre tendue devant', 'Remonte en poussant dans le talon'],
    bjj: 'Force et équilibre d\'une jambe pour les relevés.',
  },
  {
    id: 'superman', name: 'Superman', cat: 'gainage', catalog: true,
    equip: [], zones: ['dos'], level: 'debutant', mode: 'time',
    cues: ['Allongé sur le ventre, bras devant', 'Décolle bras et jambes', 'Regarde le sol, respire'],
    bjj: 'Bas du dos pour garder la posture.',
  },
  {
    id: 'crunchs', name: 'Crunchs', cat: 'gainage', catalog: true,
    equip: [], zones: ['cou'], level: 'debutant', mode: 'reps',
    cues: ['Genoux pliés, pieds au sol', 'Enroule le haut du dos', 'Ne tire pas sur la nuque'],
    bjj: 'Abdos pour s\'asseoir en garde.',
  },
  {
    id: 'v_ups', name: 'V-ups', cat: 'gainage', catalog: true,
    equip: [], zones: ['dos'], level: 'intermediaire', mode: 'reps',
    cues: ['Allongé, bras au-dessus de la tête', 'Monte bras et jambes en même temps', 'Touche tes pieds, redescends lentement'],
    bjj: 'Ramener les jambes vite pour reprendre la garde.',
  },
  {
    id: 'russian_twist', name: 'Russian twist', cat: 'gainage', catalog: true,
    equip: [], zones: ['dos'], level: 'debutant', mode: 'reps', perSide: true,
    cues: ['Assis, pieds décollés si tu peux', 'Tourne le buste d\'un côté à l\'autre', 'Dos droit'],
    bjj: 'Rotation du tronc pour les renversements.',
  },
  {
    id: 'ciseaux', name: 'Battements de jambes (ciseaux)', cat: 'gainage', catalog: true,
    equip: [], zones: ['dos'], level: 'debutant', mode: 'time',
    cues: ['Allongé, bas du dos collé au sol', 'Jambes tendues, petits battements', 'Mains sous les fesses si besoin'],
    bjj: 'Bas des abdos pour les jambes actives en garde.',
  },
  {
    id: 'touches_epaules', name: 'Planche avec touches d\'épaules', cat: 'gainage', catalog: true,
    equip: [], zones: ['poignets'], level: 'debutant', mode: 'reps', perSide: true,
    cues: ['En haut de pompe, pieds écartés', 'Touche l\'épaule opposée', 'Le bassin ne bouge pas'],
    bjj: 'Base stable quand une main est occupée.',
  },
  {
    id: 'bear_hold', name: 'Position de l\'ours tenue', cat: 'gainage', catalog: true,
    equip: [], zones: ['poignets'], level: 'debutant', mode: 'time',
    cues: ['À quatre pattes, genoux à 2 cm du sol', 'Dos plat', 'Respire sans bouger'],
    bjj: 'La base du dessus, solide et basse.',
  },
  {
    id: 'mountain_climbers', name: 'Mountain climbers', cat: 'cardio', catalog: true,
    equip: [], zones: ['poignets'], level: 'debutant', mode: 'time',
    cues: ['En planche, bras tendus', 'Ramène les genoux vers la poitrine en alternant', 'Bassin bas'],
    bjj: 'Cardio et genoux rapides, comme pour reprendre la garde.',
  },
  {
    id: 'jumping_jacks', name: 'Jumping jacks', cat: 'cardio', catalog: true,
    equip: [], zones: ['chevilles'], level: 'debutant', mode: 'time',
    cues: ['Saute en écartant bras et jambes', 'Reviens pieds joints', 'Reste léger sur les pieds'],
    bjj: 'Échauffement cardio simple.',
  },
  {
    id: 'montees_genoux', name: 'Montées de genoux', cat: 'cardio', catalog: true,
    equip: [], zones: ['genoux'], level: 'debutant', mode: 'time',
    cues: ['Sur place, genoux à hauteur des hanches', 'Bras qui accompagnent', 'Rythme rapide'],
    bjj: 'Cardio et jeu de jambes.',
  },
  {
    id: 'inchworm', name: 'Chenille (inchworm)', cat: 'mobilite', catalog: true,
    equip: [], zones: ['poignets'], level: 'debutant', mode: 'reps', reps: 6,
    cues: ['Debout, mains au sol devant les pieds', 'Avance les mains jusqu\'en planche', 'Ramène les pieds vers les mains'],
    bjj: 'Ischios et épaules réveillés d\'un coup.',
  },
  {
    id: 'fentes_sautees', name: 'Fentes sautées', cat: 'puissance', catalog: true,
    equip: [], zones: ['genoux', 'chevilles'], level: 'intermediaire', mode: 'reps', perSide: true,
    cues: ['Depuis une fente, saute et change de jambe', 'Atterris en douceur', 'Buste droit'],
    bjj: 'Explosivité des jambes pour les entrées.',
  },
  {
    id: 'sauts_patineur', name: 'Sauts du patineur', cat: 'puissance', catalog: true,
    equip: [], zones: ['genoux', 'chevilles'], level: 'debutant', mode: 'reps', perSide: true,
    cues: ['Saute sur le côté d\'une jambe à l\'autre', 'Atterris genou souple', 'Tiens 1 s à chaque appui'],
    bjj: 'Déplacements latéraux et équilibre.',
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

/* ---------- Catalogue des séances perso ---------- */

// Où se fait la séance perso : à la salle (tout le matériel) ou au poids du corps (rien).
const PLACES = [
  ['salle', 'À la salle', 'Machines, poulies, haltères, barres'],
  ['pdc', 'Poids du corps', 'Sans matériel, à la maison ou dehors'],
];

// Exercices proposés pour un lieu, rangés par famille. Les exercices retirés (« Ne plus me le proposer ») n'y sont pas.
function catalogFor(place, settings) {
  const excluded = new Set((settings && settings.excluded) || []);
  const order = CATEGORIES.map((c) => c[0]);
  return EXERCISES
    .filter((ex) => !excluded.has(ex.id) && (place !== 'pdc' || ex.equip.length === 0))
    .sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat));
}
