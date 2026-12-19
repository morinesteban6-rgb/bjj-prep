# Étape 82 : boutique

## But
Donner envie de s'entraîner pour personnaliser son perso (choix de l'utilisateur : kimonos et no-gi, accessoires, couleurs rares, animations de victoire).

## Pièces
`coinsOf(état, coffresGagnés, xp)` = `floor(xp / 20)` + coffres gagnés au-delà de la collection − dépenses. Tout est recalculé à partir de l'historique (rien à tricher dans le stockage) ; les dépenses sont recalculées depuis les achats (`sanitizeChests`). Les coffres restent gratuits et aléatoires. Un entraînement de 90 min rapporte environ 90 XP, soit 4 à 5 pièces : une tenue (30 à 90 pièces) se paie en une à deux semaines d'entraînement régulier.

## Catalogue (`SHOP_ITEMS`, chests.js)
- Kimonos (6) et no-gi (4) : se portent comme les kimonos des coffres (`chests.gi`).
- Accessoires (5) : un à la fois (`chests.acc`), dessinés sur la mascotte (casquette, lunettes, protège-oreilles, chaîne en or, couronne à 120).
- Couleurs rares : 4 cheveux, 3 yeux, peau bleue (150). Achetées, elles s'ajoutent aux choix de l'éditeur et sont appliquées tout de suite. `sanitizeAvatar(v, achats)` refuse une couleur rare non achetée ; sans liste d'achats (fiche d'un ami), on affiche ce qu'il porte.
- Victoires (4) : animation de la pose victoire (`chests.victory`) : tour sur soi, petite danse, salut « Oss », biceps (bras pliés). Par défaut : petits sauts.
- Titres : l'ancienne boutique, désormais payée avec les mêmes pièces.

## Écran
Carte « Boutique » dans le Profil : bourse, onglets (Kimonos, No-gi, Accessoires, Couleurs, Victoires, Titres), grille de vignettes avec ton perso qui porte l'objet (animé pour les victoires). Achat en deux temps (« Confirmer ? »), puis « Porter »/« Porté » (ou « Appliquer » pour une couleur) ; toucher « Porté » retire l'objet. L'éditeur de perso montre les couleurs rares avec un cadenas tant qu'elles ne sont pas achetées.

## Tests
tests/shop.test.js (pièces, catalogue, achat, état sûr, dessin, couleurs rares, titres), test navigateur (achat en deux temps, porter et retirer, couleur rare, onglets, éditeur), étape e2e.
