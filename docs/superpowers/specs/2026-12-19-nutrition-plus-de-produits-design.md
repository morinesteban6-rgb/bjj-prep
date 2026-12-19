# Étape 96 : plus de produits dans la nutrition

Retour : « ça scanne, mais il n'y a pas beaucoup de produits ».

## Constat (mesuré sur la vraie base Open Food Facts)
- La recherche ne prenait que 20 produits (15 affichés) alors qu'il y en a des milliers (« skyr » : 2 964).
- Classement par pertinence brute : produits obscurs ou étrangers devant (Netto, Western Family), doublons
  (5 fois « Kinder Bueno »).
- Fiches écartées dès qu'une valeur manquait (« blanc de poulet » : 9 sur 20, glucides non remplis).
- Code-barres absent de la base : impasse.

## Changements
- Search-a-licious trié par `-unique_scans_n` (produits les plus scannés : marques connues), 50 par page.
- Classement local : nom + marque contenant tous les mots tapés d'abord (accents ignorés), puis le reste ;
  doublons (même nom, même marque) retirés.
- 20 affichés, bouton « Plus de produits » : 20 de plus, page suivante chargée quand il faut, jusqu'à la dernière.
- Fiche gardée si calories + au moins 2 des 3 macros ; la valeur manquante compte 0.
- Code-barres inconnu : « Créer ce produit » (nom, marque, kcal, protéines, glucides, lipides pour 100 g,
  valeurs contrôlées). Gardé avec les produits de l'utilisateur, reconnu au scan suivant sans réseau,
  et proposé dans la recherche (« Mes produits »).

## Tests
`tests/food-scan.test.js` (valeur manquante, URL, classement, produits créés) ; navigateur `t_more`
(pages 1 à 3, bouton qui disparaît, création, scan suivant, recherche) sur iPhone 13 et SE.
