# Étape 110 : fin de séance en tuiles (v0.110.0)

Inspiré de captures d'une app de muscu (mécanique seulement, notre look).

- `doneSummary({minutes, records, xp})` (workout.js) : titre « Bravo ! », « Nouveau record ! » (1) ou
  « Batteur de record ! » (2+) ; tuiles Durée (« 42 min », « 1 h 07 »), Records, XP.
- Écran de fin : personnage du joueur (pose victoire si record), trois tuiles violette / jaune / bleue qui
  apparaissent l'une après l'autre (désactivé si mouvement réduit), puis séries et volume sur une ligne.
- XP affiché = XP de la séance × bonus du jour (le même calcul que la ceinture).
- Tests : unitaire (workout.test.js), navigateur t_done (iPhone 13 et SE), e2e (3 tuiles).
