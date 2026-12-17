# Étape 58 — Jingles de célébration

Chaque célébration joue un petit arpège montant en son carré (style arcade), différent selon le type :
séance validée (xp), coffre, ceinture/barrette, médaille, niveau de force. Notes définies dans
`jingleNotes(kind)` (rewards.js), jouées par `playJingle` (workout.js) via le même AudioContext que les bips.
Le son n'existe qu'une fois autorisé par un appui (démarrage de séance, ou bouton « Ouvrir un coffre »).
Volume bas (0,12), durée totale < 0,8 s.

Tests : rewards.test.js (notes montantes, un jingle par type), t_jingle.js (AudioContext simulé), étape e2e.
