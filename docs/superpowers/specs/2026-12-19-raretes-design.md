# Étape 84 : raretés des cosmétiques

Demande : une lumière derrière chaque cosmétique selon sa rareté (blanche pour les communs, bleue pour les rares, violette pour les épiques, dorée pour les légendaires). Tout s'obtient dans les coffres ou s'achète avec la monnaie, et plus c'est rare, plus c'est dur à avoir.

## Modèle (chests.js)
- `RARITIES` : commun 20 pièces, rare 40, épique 80, légendaire 200. Chaque rareté a sa couleur.
- `RARITY_GROUPS` donne la rareté de chaque objet : 15 communs, 13 rares, 11 épiques, 4 légendaires (kimono or, couronne, peau bleue, biceps).
- `COSMETICS` = objets des coffres + objets de la boutique. Le prix d'un objet découle de sa rareté.
- `ownedItems(s)` : objets sortis des coffres ou achetés. `bestRarity(s, avatar)` : la rareté la plus haute portée.
- L'ancien « Kimono violet » de la boutique devient « Kimono ultraviolet » (`gi_ultra`), avec migration ; le violet est celui des coffres.
- Les dépenses sont recalculées avec les nouveaux prix ; la bourse ne passe jamais sous zéro.

## Interface
- Boutique : tout le catalogue, rangé du commun au légendaire. Onglets Kimonos, No-gi, Accessoires (avec les bandeaux), Couleurs, Fonds, Victoires, Titres.
- Chaque tuile montre la lumière de sa rareté et son nom. Les légendaires ont un cadre doré et un léger scintillement (coupé si l'utilisateur réduit les animations).
- Le héros et « Ma tenue » brillent de la rareté la plus haute portée. Les puces de la garde-robe ont un point de couleur.
- Coffre ouvert : le titre annonce la rareté (« Rare ! »), avec la lumière qui va avec.

## Suite (étape 85)
Coffres au tirage aléatoire pondéré par la rareté, et un coffre gratuit chaque jour.
