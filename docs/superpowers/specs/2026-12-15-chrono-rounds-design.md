# Étape 13 — Chrono de rounds

Décidé en autonomie (l'utilisateur a demandé de continuer sans validation).

- Écran `#view-rounds` (depuis Séance, bouton « Chrono de rounds »). Réglages : durée d'un round (3, 4, 5, 6, 7, 10 min), repos (aucun, 30 s, 1 min, 1 min 30, 2 min), nombre de rounds (1 à 20) ; 10 s de préparation. Derniers réglages gardés (`bjjprep.rounds`).
- Calcul pur `roundState(cfg, elapsedMs)` → phase (prep / round / rest / done), round, temps restant, rounds terminés. Pas de repos après le dernier round.
- Le chrono tourne à l'heure réelle (`startAt`, `pausedAt`), enregistré dans `bjjprep.roundsRun` : il reste juste écran verrouillé ou appli rechargée, et continue de biper si on change d'écran.
- Bips : début de round (2), 10 s avant la fin (1), fin de round (3). Écran gardé allumé.
- Fin (ou arrêt avec au moins un round fini) : « N rounds terminés » → « Noter dans mon carnet » ouvre l'entraînement JJB avec les détails ouverts et les rounds préremplis.
- « Tout effacer » efface aussi les clés du chrono.
