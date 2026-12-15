# Disques sur la barre — design

## But
Pendant un exercice à la barre, dire quels disques mettre de chaque côté pour
la charge saisie (plus besoin de calculer de tête).

## Comportement
- `plates.js` : `platesFor(total, unit)` → `{ bar, plates, exact }` ou `null`
  sous la barre. Barre 20 kg (disques 25, 20, 15, 10, 5, 2,5, 1,25) ou
  45 lb (45, 35, 25, 10, 5, 2,5). Du plus lourd au plus léger.
- `platesText` : « Par côté : 25 + 15 (barre de 20 kg) », « Barre seule (20 kg) »,
  « ≈ » devant quand la charge n'est pas faisable pile, rien sous la barre.
- `isBarbell(id)` : seulement les exercices chargés dont le matériel est la barre
  seule (pas ceux qui acceptent haltères ou kettlebell).
- En séance, la ligne s'affiche sous les compteurs et suit la charge (boutons
  + / − et saisie au clavier).

## Tests
- Unitaire : `tests/plates.test.js`.
- Navigateur : charge reprise de la dernière fois, mises à jour, rien pour les tractions.
- e2e : texte pour 100 kg.
