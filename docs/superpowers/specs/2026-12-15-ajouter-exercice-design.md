# Ajouter un exercice à la séance — design

**But :** compléter la séance proposée avec un exercice précis (un point faible, une envie).

- `addItems(séance, réglages, ids)` (generator.js) : bloc « Ajouts » en fin de séance, dosage du type de séance ; un exercice déjà présent ou non faisable (matériel, zones, niveau, exclu) est ignoré.
- Écran Séance : liste « + Ajouter un exercice… » sous les blocs (exercices qui conviennent et absents de la séance, groupés par famille). Les ajouts sont gardés pour la journée (`bjjprep.today.added`), appliqués après la fatigue et le temps disponible (on garde ce qu'on a choisi), et restent après « Autre séance ».
- Un exercice ajouté se retire par « Retirer de la séance » ; la liste est cachée pendant une séance en cours.
