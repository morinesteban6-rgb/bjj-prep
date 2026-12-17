# Max estimé dans la fiche exercice (étape 50)

## But
Savoir quelle charge prendre pour 3, 5 ou 8 répétitions sans jamais tester de vrai maximum
(risqué en pleine saison de JJB). La fiche d'un exercice chargé donne un max estimé et
trois charges de travail.

## Calcul
- `maxEstimate(exId, history)` (history.js) : meilleur 1RM d'Epley (`e1rm`, strength.js) sur
  toutes les séries avec charge de 1 à 10 répétitions, dans l'unité de la dernière séance de
  l'exercice. Au-delà de 10 reps l'estimation est trop imprécise : la série est ignorée.
- Max affiché à 0,5 kg ou 1 lb près ; charges à 90, 80 et 70 % arrondies au palier de
  disques le plus proche (2,5 kg ou 5 lb).
- `null` pour un exercice sans charge ou sans série utilisable : rien ne s'affiche.
- `exerciseFacts` ajoute `max` à chaque fiche.

## Affichage
Dans l'encadré « ce que tu as déjà fait » de la Bibliothèque, après « Dernière fois » :
« Max estimé : ≈ 140 kg » puis « 90 % : 125 · 80 % : 112,5 · 70 % : 97,5 kg ».

## Tests
- tests/history.test.js : kg (série de 15 ignorée), exercice au poids du corps → null, lb.
- Navigateur (iPhone 13 et SE) : texte, un seul exercice concerné, pas de débordement.
- e2e : `exerciseFacts(...).get(id).max.value`.
