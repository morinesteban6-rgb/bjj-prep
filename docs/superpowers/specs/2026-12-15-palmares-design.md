# Palmarès de compétition — design

**But :** garder une trace de ses compétitions : combats gagnés, perdus, médaille.

- Entraînement de type « Compétition » : `wins`, `losses` (1 à 20) et `medal` (or, argent, bronze), gardés par `cleanMat` seulement pour ce type (donc aussi à l'import).
- Formulaire JJB : carte « Résultat » visible quand « Compétition » est choisi (compteurs Combats gagnés / perdus, médaille Aucune / Or / Argent / Bronze), préremplie quand on modifie.
- Historique : « 2 V – 1 D · médaille d'argent » dans la ligne de l'entraînement.
- Profil, carte Tatami : « Palmarès : 3 compétitions · 5 victoires, 3 défaites · 1 or, 1 bronze » (`palmares(mats)`).
