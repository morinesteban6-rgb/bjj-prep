# Étape 125 : vrais dessins des exercices

## Pourquoi
Retour de test : le personnage animé ne montre pas assez bien les mouvements de salle.

## Source
Everkinetic (github.com/everkinetic/data) : dessins anatomiques à l'encre, deux temps par exercice
(relâché, contraction), licence CC BY-SA 4.0 (usage commercial permis avec crédit ; les versions
modifiées restent sous la même licence). Écartés : free-exercise-db (images sans droit commercial clair),
wger et Wikimedia (non joignables d'ici).

## Ce qui change
- 53 exercices ont un vrai dessin (`exdemo.js`, liste `EX_DEMO`). Images recadrées à la même échelle,
  480×320, fond transparent, webp (~1,6 Mo au total) dans `assets/exdemo/`, avec la licence.
- Fiche de la bibliothèque et écran de séance : « 1. Départ » et « 2. Effort » côte à côte,
  celui en cours mis en avant toutes les 1,3 s (fixe si l'utilisateur réduit les animations).
- Les mouvements de JJB, la mobilité, le cardio et les exercices sans dessin juste gardent le personnage.
- Si une image ne charge pas (hors connexion avant tout affichage), le personnage revient.
- Pas de mise en cache d'avance (le service worker garde chaque dessin au premier affichage) ;
  l'appli native embarque tout le dossier (`tools/build-www.js`).
- Crédit sous la liste de la bibliothèque et section « Crédits » de la page de confidentialité.

## Tests
`tests/exdemo.test.js` (ids connus, deux fichiers par exercice, JJB sans dessin, crédit, fichiers natifs),
e2e, test navigateur (alternance, repli sur le personnage, crédit) sur iPhone 13 et SE.
