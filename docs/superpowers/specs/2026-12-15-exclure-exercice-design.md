# Ne plus proposer un exercice — design

**But :** un exercice qu'on déteste ou qu'on ne peut pas faire (pas la place, douleur précise) ne revient plus dans les séances.

- Réglage `excluded` (ids, sans doublon, 200 max), gardé avec les réglages (donc dans la sauvegarde).
- `exerciseIssues` ajoute `{type:'excluded'}` : l'exercice sort de `availableExercises`, donc du générateur, du « Changer d'exercice » et des niveaux proposés.
- Séance du jour : « Ne plus me le proposer » dans le détail de l'exercice ; la séance est refaite tout de suite (autre exercice de la même famille si possible).
- Bibliothèque : mention « Tu ne veux plus le voir proposé », bouton « Le reproposer » / « Ne plus me le proposer » ; masqué par le filtre « Seulement ceux qui me conviennent ».
