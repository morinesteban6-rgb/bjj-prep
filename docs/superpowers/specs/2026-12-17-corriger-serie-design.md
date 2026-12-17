# Corriger la dernière série (étape 51)

## But
Un appui de trop sur « Série faite » (ou de mauvais chiffres) ne pouvait pas être rattrapé.

## Comportement
- `logSet` retient l'exercice de la dernière série validée (`wo.last`).
- `undoSet(w)` retire cette série, replace la séance dessus (phase travail, plus de minuteur,
  fin de séance annulée) et oublie `last` : une seule correction d'affilée.
- `undoLastSet()` remet les répétitions et la charge retirées dans les champs, pour corriger.
- Bouton « Corriger la dernière série » pendant le repos et sur l'écran de fin. Passer un
  exercice efface `last`.

## Tests
- tests/workout.test.js : retour sur la série, une seule fois, depuis la fin, rien à corriger.
- Navigateur (iPhone 13 et SE) : bouton après une série, retour, gardé après rechargement.
- e2e : `undoSet` dans la page.
