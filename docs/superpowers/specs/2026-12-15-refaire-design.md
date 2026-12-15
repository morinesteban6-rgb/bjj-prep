# Refaire une séance — design

## But
Comme le « repeat » des applis de muscu : relancer une séance passée pour
essayer de battre sa perf.

## Comportement
- Dans l'Historique, chaque séance de prépa ouverte montre deux boutons :
  « Refaire » et « Supprimer » (aria-label complets).
- `repeatSession(entry, settings, date)` : un bloc « Même séance » avec les
  exercices de la séance, dans le même ordre. Séries prévues de la séance
  (sinon autant que de séries faites), objectif (répétitions ou secondes) de la
  séance, repos selon le réglage « Repos entre les séries ». Même type et même
  libellé ; datée du jour. Les exercices qui n'existent plus sont sautés ; s'il
  n'en reste aucun, `null` (toast « Exercices introuvables »).
- Les charges sont proposées en séance comme d'habitude (dernière fois, progression).
- Si une séance est déjà en cours : toast « Termine d'abord ta séance en cours ».

## Tests
- Unitaire : `generator.test.js` (refaire une séance passée).
- Navigateur : bouton sur une ligne (SE), lance la séance, refus si séance en cours.
- e2e : un bouton par séance de prépa.
