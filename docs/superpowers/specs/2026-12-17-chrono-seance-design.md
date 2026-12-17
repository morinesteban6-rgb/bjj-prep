# Chrono de séance — design

## But
Voir depuis combien de temps la séance a commencé, comme dans les applis de muscu.

## Comportement
- En-tête de la séance : « Exercice 2 sur 6 · Force » à gauche, le temps écoulé à droite
  (« 12:34 », « 1:02:03 » au-delà d'une heure), chiffres tabulaires, sur une ligne.
- Calculé depuis `wo.startedAt` (l'heure de début) : juste après un rechargement ou un
  passage en arrière-plan. Mis à jour chaque seconde tant que l'écran de séance est affiché.
- `elapsedText(ms)` dans workout.js.

## Tests
- Unitaire : `tests/workout.test.js`.
- Navigateur : 0:00 au départ, 1:05 après 65 s, juste après rechargement, une ligne sur SE.
- e2e : format au-delà d'une heure.
