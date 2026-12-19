# Étape 91 : conseils nutrition

Sous-onglet « Conseils » dans Nutrition, à côté de « Mon journal ».

## Autour de l'entraînement (`#tipsFuel`)
Frise : 2-3 h avant, 30-60 min avant, pendant, après. Les quantités viennent de
`trainingFuel(kg)` : glucides avant ≈ 1 g/kg, après 0,4 g/kg de protéines et
1 g/kg de glucides, eau ≈ 7,5 ml/kg par heure (arrondi à 50 ml).

## Spécial compétition (`#tipsComp`)
`compWeightPlan` compare le poids actuel à la catégorie visée avant la date de
compétition des réglages :
- `jour` : c'est le jour J ;
- `atteint` : déjà dans la catégorie, au plus 1,5 kg sous la limite ;
- `prise` : plus de 1,5 kg sous la limite (catégorie en dessous possible, ou marge pour prendre) ;
- `mineur` : moins de 18 ans → jamais de régime, voir un adulte / médecin ;
- `rapide` : il faudrait perdre > 1 % du poids par semaine → conseiller une catégorie au-dessus ;
- `ok` : perte progressive possible (kg/semaine affiché).
Rappels fixes : jamais de sudation forcée ni de déshydratation, pas d'aliment nouveau le jour J.
Sans date de compétition : bouton vers les réglages.

## Idées de repas (`#tipsIdeas`)
25 idées (`MEAL_IDEAS`) faites d'aliments de la base, filtrées par repas et par
objectif (sèche / maintien / masse). Chaque idée affiche ses macros calculées et
un bouton qui ajoute tous ses aliments au journal du jour dans le bon repas.

## Tests
`tests/nutrition-tips.test.js` (5 tests), étape 91 de l'e2e, test navigateur iPhone 13 / SE.
