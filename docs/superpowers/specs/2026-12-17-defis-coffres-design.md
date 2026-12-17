# Étape 56 — Défi du jour, coffres et tenue du personnage

## But
Donner une raison de revenir chaque jour d'entraînement, avec une récompense visible (le personnage),
sans pousser à s'entraîner les jours de repos.

## Règles
- Défi du jour (chests.js `dailyChallenge`) : tiré au sort par date. Jour de JJB : défi de tatami ;
  autre jour d'entraînement : défi de prépa ; jour de repos prévu : pas de défi.
- Un coffre par défi réussi : défis de la semaine (déjà existants) + défis du jour. Le nombre gagné est
  recalculé à partir des données ; seuls les coffres ouverts et la tenue sont mémorisés (`bjjprep.chests`).
- 8 objets dans un ordre fixe (4 kimonos de couleur, 4 bandeaux). Le nouvel objet est porté tout de suite ;
  « Ma tenue » dans Profil permet de changer ou de revenir au kimono blanc / sans bandeau.
- Le personnage animé des séances et de la bibliothèque porte la tenue choisie.
- Point rouge sur l'onglet Profil tant qu'un coffre reste à ouvrir.
- Les XP ne changent pas (les défis du jour ne rapportent que des coffres).

## Tests
- Unitaires : tests/chests.test.js (défi du jour, coffres gagnés, objets, tenue dans le dessin).
- Navigateur : t_chest.js (iPhone 13 et SE), étape e2e.
