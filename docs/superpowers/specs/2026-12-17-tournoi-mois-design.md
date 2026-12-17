# Étape 61 — Tournoi du mois

Une « saison » courte : chaque mois, un objectif de jours actifs (prépa ou JJB, un jour compte une fois)
égal à 4 semaines à l'objectif hebdo (borné entre 4 et 24). Calé sur ce que l'utilisateur s'est fixé,
il ne pousse pas à s'entraîner tous les jours.
- Carte « Tournoi de décembre » sur l'écran Séance : progression et jours restants.
- Mois gagné : trophée dans Profil (carte « Trophées ») et un coffre de plus (`chestsEarned`).
- Fin de séance : « Tournoi de … gagné ! » dans la célébration quand la séance fait gagner le mois.
- Recalculé à partir des données (`monthlyQuest`, `monthsWon`), rien de plus n'est stocké.

Tests : chests.test.js (jours distincts, objectif, mois gagnés, coffre), t_month.js, étape e2e.
