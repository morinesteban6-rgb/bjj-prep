# Techniques à revoir les jours de JJB (étape 49)

## But
Les techniques marquées « À revoir » dans le carnet n'étaient visibles qu'en notant un
entraînement. Les jours de JJB, l'écran Séance les rappelle avant d'aller au tatami.

## Comportement
- `reviewForDay(settings, mats, date)` (mat.js) : si le jour est un jour de BJJ, renvoie les
  noms des techniques à revoir (tels qu'écrits dans le carnet), dans l'ordre où elles ont été
  marquées ; sinon une liste vide. Une clé qui n'est plus dans le carnet est ignorée.
- Carte `#reviewCard` sous la carte de semaine légère : « À revoir au tatami aujourd'hui »
  puis les noms séparés par « · ». Touchée, elle ouvre « J'ai fait du JJB » (où les
  techniques à revoir sont proposées en raccourcis).
- Cachée sans technique à revoir, hors jour de BJJ, et pendant une séance en cours.

## Tests
- tests/mat.test.js : jour de BJJ, autre jour, liste vide, clé inconnue ignorée.
- Navigateur (iPhone 13 et SE) : carte visible jeudi, texte exact, pas de débordement,
  ouverture du carnet, cachée le vendredi et pendant une séance.
- e2e : `reviewForDay` dans la page.
