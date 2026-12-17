# Semaine légère (décharge) — design

## But
Après plusieurs semaines chargées, proposer une semaine plus légère pour récupérer,
comme le font les programmes de force.

## Comportement
- `needsDeload(history, today, lastDeload)` (summary.js) : vrai si chacune des 5 dernières
  semaines complètes (lundi → dimanche, avant la semaine en cours) compte au moins
  2 séances de prépa, et qu'aucune semaine légère n'a été prise pendant ces 5 semaines.
- Carte sur l'écran Séance : « 5 semaines d'affilée bien remplies ! … » + bouton
  « Faire une semaine légère ». Cachée pendant une séance en cours.
- Choisie : `bjjprep.deload` = lundi de la semaine. Toute la semaine, la séance du jour
  passe par `deloadSession` (mêmes exercices, une série de moins, jamais sous 2, la
  mobilité ne bouge pas), raison « Semaine légère : une série de moins pour récupérer. ».
  La carte dit « Semaine légère en cours » avec « Annuler la semaine légère ».
- Ne change ni les points ni la série. Effacée avec « Tout effacer ».

## Tests
- Unitaires : `tests/summary.test.js`, `tests/generator.test.js` (semaine légère).
- Navigateur : proposition, activation, séries en moins, toute la semaine, pas reproposée
  la semaine suivante, annulation.
- e2e : pas proposée sur le parcours.
