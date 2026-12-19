# Étape 87 : l'économie des pièces

Demande : le kimono légendaire à 200 pièces, c'est trop peu, surtout avec une boutique payante à venir. Gérer tout l'écosystème de la monnaie.

## Repères
Une semaine type compte 2 séances de prépa complètes (100 XP chacune) et 3 entraînements de JJB de 90 min (90 XP chacun), soit environ 470 XP.

| | Avant | Maintenant |
|---|---|---|
| Gain | 1 pièce / 20 XP (≈ 23 / semaine) | 1 pièce / 2 XP (≈ 235 / semaine) |
| Commun | 20 | 500 (≈ 2 semaines) |
| Rare | 40 | 1 200 (≈ 5 semaines) |
| Épique | 80 | 3 000 (≈ 13 semaines) |
| Légendaire | 200 | 8 000 (≈ 34 semaines) |
| Titres | 2 à 8 | 400 à 2 500 |

- Un doublon de coffre rapporte la moitié du prix de sa rareté (4 000 pour un légendaire).
- Sans payer, les coffres restent la voie principale vers les légendaires : un coffre gratuit par jour, la garantie tous les 50 coffres et 2 % à chaque coffre.
- `coinsOf(s, earned, xp, bought)` : `bought` = pièces achetées en vrai argent, gardées sur le serveur (étape 88).
- Les dépenses sont recalculées avec les nouveaux prix ; la bourse ne passe jamais sous zéro.
- Affichage : « 8 000 pièces » (`fmtCoins`).
