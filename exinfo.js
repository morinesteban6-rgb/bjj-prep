/* Fiche de chaque exercice : son objectif, et les muscles qu'il fait travailler
   (seulement pour les exercices de musculation, gainage, puissance et cardio ;
   la mobilité n'a qu'un objectif). Format : id: [objectif, 'muscle principal, muscles secondaires…']. */

const EX_INFO = {
  rotations: ['Préparer les articulations à l\'effort'],
  hanches_90_90: ['Gagner en rotation de hanche'],
  ouverture_thoracique: ['Rendre le haut du dos plus mobile'],
  dislocations_elastique: ['Assouplir les épaules en rotation'],
  cossack: ['Assouplir et renforcer l\'intérieur des cuisses'],
  pigeon: ['Détendre les fessiers et les hanches'],
  etirement_ischios: ['Assouplir l\'arrière des cuisses'],
  etirement_pectoraux: ['Ouvrir la poitrine et l\'avant des épaules'],
  posture_enfant: ['Relâcher le dos après l\'effort'],
  etirement_avant_bras: ['Détendre les avant-bras après les grips'],
  inchworm: ['Réveiller ischios, épaules et gainage d\'un coup'],

  squat_pdc: ['Force et endurance des jambes', 'Quadriceps, fessiers, adducteurs'],
  squat_goblet: ['Force des jambes avec une bonne posture', 'Quadriceps, fessiers, gainage'],
  fentes_arriere: ['Force et équilibre d\'une jambe', 'Quadriceps, fessiers, ischios'],
  pont_fessier: ['Puissance des hanches', 'Fessiers, ischios, lombaires'],
  squat_bulgare: ['Force d\'une jambe à la fois', 'Quadriceps, fessiers, adducteurs'],
  sdt_roumain: ['Force de la chaîne arrière', 'Ischios, fessiers, lombaires'],
  souleve_terre: ['Force générale de tout le corps', 'Fessiers, ischios, dos, trapèzes, avant-bras'],
  squat_barre: ['Force maximale des jambes', 'Quadriceps, fessiers, adducteurs, lombaires'],
  copenhague: ['Renforcer l\'intérieur des cuisses', 'Adducteurs, obliques'],
  nordic: ['Ischios solides et protégés', 'Ischios, mollets'],
  presse_cuisses: ['Force des cuisses sans charger le dos', 'Quadriceps, fessiers'],
  hack_squat: ['Force des cuisses, dos guidé', 'Quadriceps, fessiers'],
  smith_squat: ['Squat lourd et guidé', 'Quadriceps, fessiers, adducteurs'],
  leg_extension: ['Isoler l\'avant de la cuisse', 'Quadriceps'],
  leg_curl_assis: ['Isoler l\'arrière de la cuisse', 'Ischios'],
  leg_curl_allonge: ['Isoler l\'arrière de la cuisse', 'Ischios, mollets'],
  adducteurs_machine: ['Renforcer l\'intérieur des cuisses', 'Adducteurs'],
  abducteurs_machine: ['Stabiliser les hanches', 'Moyen fessier, petit fessier'],
  mollets_machine: ['Renforcer mollets et chevilles', 'Mollets'],
  hip_thrust: ['Puissance maximale des hanches', 'Fessiers, ischios'],
  fentes_halteres: ['Force et équilibre en mouvement', 'Quadriceps, fessiers, ischios'],
  montees_banc: ['Force d\'une jambe et équilibre', 'Quadriceps, fessiers'],
  fentes_avant: ['Force et équilibre d\'une jambe', 'Quadriceps, fessiers'],
  squat_sumo: ['Force des jambes en base large', 'Adducteurs, fessiers, quadriceps'],
  chaise_murale: ['Endurance des cuisses', 'Quadriceps'],
  mollets_pdc: ['Renforcer mollets et chevilles', 'Mollets'],
  pont_une_jambe: ['Puissance des hanches, un côté à la fois', 'Fessiers, ischios'],
  pistol_assiste: ['Force et contrôle d\'une jambe', 'Quadriceps, fessiers'],

  pompes_inclinees: ['Apprendre à pousser avec le bon gainage', 'Pectoraux, triceps, épaules'],
  pompes: ['Force de poussée au poids du corps', 'Pectoraux, triceps, épaules, gainage'],
  developpe_halteres: ['Force de poussée, chaque bras travaille seul', 'Pectoraux, triceps, épaules'],
  developpe_militaire: ['Force des épaules au-dessus de la tête', 'Épaules, triceps, trapèzes'],
  developpe_couche: ['Force de poussée maximale', 'Pectoraux, triceps, épaules'],
  chest_press: ['Pousser lourd en sécurité', 'Pectoraux, triceps, épaules'],
  developpe_incline: ['Force du haut de la poitrine', 'Haut des pectoraux, épaules, triceps'],
  pec_deck: ['Isoler la poitrine', 'Pectoraux'],
  ecarte_poulie: ['Serrer les bras avec force', 'Pectoraux, avant des épaules'],
  dips: ['Force de poussée vers le bas', 'Triceps, pectoraux, épaules'],
  shoulder_press_machine: ['Force des épaules en sécurité', 'Épaules, triceps'],
  elevations_laterales: ['Élargir et protéger les épaules', 'Épaules (milieu)'],
  pompes_genoux: ['Démarrer les pompes en douceur', 'Pectoraux, triceps, épaules'],
  pompes_larges: ['Insister sur la poitrine', 'Pectoraux, épaules'],
  pompes_diamant: ['Insister sur les triceps', 'Triceps, pectoraux'],
  pompes_declinees: ['Pompes plus dures, haut de la poitrine', 'Haut des pectoraux, épaules, triceps'],
  pompes_piquees: ['Force des épaules sans matériel', 'Épaules, triceps'],
  dips_chaise: ['Renforcer les triceps sans matériel', 'Triceps, épaules'],

  rowing_haltere: ['Force de tirage d\'un bras', 'Grand dorsal, biceps, arrière des épaules'],
  face_pull: ['Protéger et redresser les épaules', 'Arrière des épaules, coiffe des rotateurs, trapèzes'],
  rowing_inverse: ['Tirer avec son poids du corps', 'Dos, biceps, arrière des épaules'],
  tractions_negatives: ['Construire la force pour les tractions', 'Grand dorsal, biceps, avant-bras'],
  tractions: ['Force de tirage au poids du corps', 'Grand dorsal, biceps, avant-bras'],
  rowing_barre: ['Dos épais et solide', 'Dos, grand dorsal, biceps, lombaires'],
  tirage_vertical: ['Force de tirage vers le bas', 'Grand dorsal, biceps'],
  tirage_horizontal: ['Force de tirage vers soi', 'Dos, grand dorsal, biceps'],
  tractions_assistees: ['Progresser vers les vraies tractions', 'Grand dorsal, biceps'],
  pullover_poulie: ['Isoler les grands dorsaux', 'Grand dorsal'],
  face_pull_poulie: ['Protéger et redresser les épaules', 'Arrière des épaules, coiffe des rotateurs'],
  oiseau: ['Renforcer l\'arrière des épaules', 'Arrière des épaules, haut du dos'],
  shrugs: ['Renforcer le haut des trapèzes et le cou', 'Trapèzes'],
  rowing_porte: ['Tirer sans matériel', 'Dos, biceps, avant-bras'],
  ytw_sol: ['Tenir une posture droite', 'Haut du dos, arrière des épaules'],

  curl_biceps: ['Renforcer les biceps', 'Biceps, avant-bras'],
  curl_marteau: ['Biceps et avant-bras ensemble', 'Biceps, avant-bras'],
  curl_poulie: ['Biceps sous tension continue', 'Biceps'],
  triceps_poulie: ['Renforcer les triceps', 'Triceps'],
  barre_front: ['Renforcer les triceps', 'Triceps'],

  planche: ['Gainage de tout le tronc', 'Abdominaux, transverse, épaules'],
  planche_laterale: ['Gainage sur le côté', 'Obliques, moyen fessier'],
  dead_bug: ['Contrôler le tronc pendant que les membres bougent', 'Abdominaux, transverse'],
  bird_dog: ['Stabiliser le bas du dos', 'Lombaires, fessiers, abdominaux'],
  pallof: ['Résister à la rotation', 'Obliques, transverse'],
  hollow: ['Gainage du devant du corps', 'Abdominaux, fléchisseurs de hanche'],
  releves_jambes: ['Abdos et grip en suspension', 'Bas des abdominaux, fléchisseurs de hanche, avant-bras'],
  turkish_getup: ['Se relever avec une charge, épaule stable', 'Épaules, gainage, fessiers'],
  crunch_poulie: ['Abdos chargés', 'Abdominaux'],
  woodchop: ['Puissance en rotation', 'Obliques, abdominaux, épaules'],
  roue_abdos: ['Gainage profond et long', 'Abdominaux, grand dorsal, épaules'],
  chaise_romaine: ['Ramener les jambes avec force', 'Bas des abdominaux, fléchisseurs de hanche'],
  extensions_lombaires: ['Renforcer le bas du dos', 'Lombaires, fessiers, ischios'],
  superman: ['Renforcer le bas du dos sans matériel', 'Lombaires, fessiers'],
  crunchs: ['Renforcer les abdos', 'Abdominaux'],
  v_ups: ['Abdos dynamiques', 'Abdominaux, fléchisseurs de hanche'],
  russian_twist: ['Rotation du tronc', 'Obliques, abdominaux'],
  ciseaux: ['Bas des abdos et jambes actives', 'Bas des abdominaux, fléchisseurs de hanche'],
  touches_epaules: ['Gainage avec une main en moins', 'Abdominaux, obliques, épaules'],
  bear_hold: ['Base basse et solide', 'Abdominaux, épaules, quadriceps'],

  suspension: ['Tenir les prises plus longtemps', 'Avant-bras, mains, épaules'],
  farmer_walk: ['Grip et gainage en marchant', 'Avant-bras, trapèzes, gainage'],
  suspension_serviette: ['Grip spécifique du kimono', 'Avant-bras, mains'],
  tractions_serviette: ['Grip et tirage au maximum', 'Avant-bras, grand dorsal, biceps'],
  curl_poignets: ['Renforcer les poignets', 'Avant-bras (fléchisseurs)'],
  pince_disques: ['Renforcer la pince des doigts', 'Mains, avant-bras'],

  kb_swing: ['Explosivité des hanches', 'Fessiers, ischios, lombaires, gainage'],
  squat_saute: ['Explosivité des jambes', 'Quadriceps, fessiers, mollets'],
  pompes_explosives: ['Explosivité du haut du corps', 'Pectoraux, triceps, épaules'],
  sprawls: ['Réflexe de défense et cardio', 'Hanches, gainage, épaules'],
  traineau: ['Puissance des jambes en poussée', 'Quadriceps, fessiers, mollets'],
  box_jump: ['Explosivité des jambes', 'Quadriceps, fessiers, mollets'],
  medball_slam: ['Puissance de tout le corps', 'Abdominaux, grand dorsal, épaules'],
  fentes_sautees: ['Explosivité d\'une jambe', 'Quadriceps, fessiers, mollets'],
  sauts_patineur: ['Explosivité sur le côté et équilibre', 'Fessiers, quadriceps, adducteurs'],

  shrimps: ['Bouger les hanches au sol', 'Obliques, fessiers, gainage'],
  releve_technique: ['Se relever vite et en sécurité', 'Gainage, épaules, jambes'],
  marche_ours: ['Coordination et cardio à quatre pattes', 'Épaules, gainage, quadriceps'],
  pont_rotation: ['Pont puissant pour sortir de dessous', 'Fessiers, lombaires, cou'],
  corde: ['Endurance et jeu de jambes', 'Mollets, épaules'],
  burpees: ['Cardio intense de tout le corps', 'Jambes, pectoraux, gainage'],
  rameur: ['Cardio qui fait aussi tirer', 'Jambes, dos, biceps'],
  velo_assault: ['Souffle et récupération', 'Quadriceps, épaules'],
  tapis_fractionne: ['Récupérer vite entre deux efforts', 'Jambes, mollets'],
  battle_ropes: ['Endurance des bras et des épaules', 'Épaules, avant-bras, gainage'],
  mountain_climbers: ['Cardio et gainage', 'Abdominaux, épaules, fléchisseurs de hanche'],
  jumping_jacks: ['S\'échauffer, monter le cardio', 'Mollets, épaules'],
  montees_genoux: ['Cardio et jeu de jambes', 'Fléchisseurs de hanche, mollets'],
};

const exGoal = (id) => (EX_INFO[id] ? EX_INFO[id][0] : '');
const exMuscles = (id) => (EX_INFO[id] && EX_INFO[id][1] ? EX_INFO[id][1] : '');

// Bloc « Objectif » et « Muscles » d'une fiche (bibliothèque et séance).
function exInfoBlock(id) {
  const box = document.createElement('dl');
  box.className = 'ex-info';
  const row = (k, v) => {
    if (!v) return;
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    box.append(dt, dd);
  };
  row('Objectif', exGoal(id));
  row('Muscles', exMuscles(id));
  return box;
}
