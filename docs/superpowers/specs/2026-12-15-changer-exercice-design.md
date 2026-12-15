# Changer d'exercice — design

**But :** la barre est prise, l'exercice ne plaît pas : le remplacer sans retirer toute la séance.

- Dans le détail de chaque exercice de la séance du jour : bouton « Changer d'exercice » (absent pendant une séance en cours).
- `swapItem(séance, réglages, idOrigine, n)` (generator.js) : n-ième autre exercice de la même famille, faisable avec le matériel et les zones sensibles, pas déjà dans la séance, trié par id ; un tour complet ramène à l'original. Dosage recalculé pour le type de séance et le niveau. L'élément garde `orig`.
- Les changements sont gardés pour la journée (`bjjprep.today.swaps`), appliqués avant fatigue et temps disponible ; « Autre séance » les remet à zéro.
- Pas d'alternative : toast « Pas d'autre exercice de ce type avec ton matériel ».
