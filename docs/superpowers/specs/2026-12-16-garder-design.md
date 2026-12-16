# Garder comme séance perso — design

## But
Transformer une séance qui t'a plu en séance perso, sans la recréer à la main.

## Comportement
- Séance du jour : bouton « Garder comme séance perso » sous « Ajouter un exercice »
  (caché pendant une séance en cours). Garde la séance telle qu'affichée (changements,
  ajouts, fatigue, temps dispo compris).
- Historique : troisième bouton « Garder » (aria-label « Garder comme séance perso »)
  à côté de « Refaire » et « Supprimer », sur 3 colonnes qui ne débordent pas sur SE.
  Séries prévues (sinon faites), objectif de la séance (sinon la 1re série faite).
- Un nom est demandé, prérempli : « Prépa complète du 10 déc. ». Annuler : rien.
  Nom vide ou plus d'exercice connu : message d'erreur. Toast « Ajoutée à tes séances perso ».

## Tests
- Unitaire : `tests/templates.test.js` (garder une séance).
- Navigateur : depuis le jour et l'historique, nom prérempli, annulation, pas de débordement.
- e2e : un bouton par séance de prépa.
