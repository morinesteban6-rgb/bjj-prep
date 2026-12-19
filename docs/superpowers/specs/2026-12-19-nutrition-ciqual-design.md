# Étape 97 : les aliments de base (table Ciqual de l'Anses)

Retour après l'étape 96 : « toujours pas assez ».

## Constat
- Aliments simples mal servis : « pomme » renvoyait des chips et des compotes, « oeuf » des madeleines
  (Open Food Facts ne contient que des produits emballés, et cherche aussi dans les ingrédients).
- Liste interne : 186 aliments seulement (Yazio en a des milliers).

## Source
Table Ciqual 2025 de l'Anses : 3 484 aliments génériques français, pour 100 g, téléchargée sur
ciqual.anses.fr (format XML). Licence Ouverte (Etalab) : usage commercial permis, données non modifiées
dans leur sens, source et date citées : « Anses. 2025. Table de composition nutritionnelle des aliments Ciqual ».
(L'entrepôt recherche.data.gouv.fr était en maintenance jusqu'au 4 janvier 2027.)

## Conversion (tools/ciqual_build.py -> data/ciqual.json)
- Énergie kcal « règlement UE 1169/2011 » (sinon facteur de Jones), protéines (Jones, sinon N x 6,25),
  glucides, lipides, sucres, AG saturés, fibres, sel. « traces » et « < x » comptent 0, « - » = manquant.
- Gardé si kcal (au plus 950) et au moins 2 des 3 macros ; aliments infantiles retirés : 3 303 aliments,
  290 Ko (85 Ko compressés).

## Dans l'appli
- Fichier chargé à la première ouverture de la recherche d'aliments, mis en cache par le service worker
  (marche hors ligne).
- Ordre : « Aliments et plats » (liste de l'appli, avec portions), puis « Tous les aliments » (Ciqual :
  8 affichés, « Plus d'aliments » pour 30 de plus), puis les produits du commerce. Source affichée.
- Un aliment Ciqual choisi est gardé avec les produits de l'utilisateur (récents, synchro, hors ligne).
- Code-barres présent dans Open Food Facts sans valeurs : message clair, nom et marque déjà remplis dans
  « Créer ce produit », curseur sur les calories.

## Tests
`tests/ciqual.test.js` (fichier, conversion, recherche, garde) ; `food-scan.test.js` (offPartial) ;
navigateur `t_ciqual` (Open Food Facts coupé) et `t_more` (produit sans valeurs) ; étape e2e 97.
