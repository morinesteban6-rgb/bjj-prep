# Étape 83 : refonte de « Mon profil »

Demande : « Perso en héros, Stats plus claires, Collection mise en valeur ».

## Héros (toujours en haut)
- Le perso en grand sur son fond de tenue. Le toucher lui fait faire sa victoire pendant 2,4 s.
- Le pseudo du compte (« Mon perso » sans compte) et le titre porté.
- Les boutons « Modifier » (`#editAvatar`, ouvre l'éditeur de perso) et la bourse (`#heroCoins`, ouvre la boutique).
- Sous le héros : l'anneau de ceinture (celui de l'étape 69), le nom de la ceinture et l'XP restante avant la suite.
- Après un achat, le héros est redessiné (`refreshShop`).

## Onglets (`profileTab`, gardé pendant la session)
- **Progrès**
  - « Mes chiffres » : 4 tuiles (jours de flamme, semaines d'affilée, XP de la semaine, tatami du mois).
  - L'XP des 8 dernières semaines en barres (`xpByWeek`, rewards.js). La semaine en cours est en violet, la meilleure en or.
  - Le record de série et le partage de la semaine.
  - Puis les cartes Tatami, poids, force et défis de la semaine.
- **Collection**
  - « Ma vitrine » : médailles x/y, trophées, cartes de techniques et objets possédés (coffres + boutique). Toucher une tuile mène à la section (ou à « Mes cartes »).
  - Puis les coffres, la garde-robe (kimonos, bandeaux, fonds, plus les accessoires et victoires achetés), les trophées et les médailles.
- **Boutique** : la boutique de l'étape 82.

## Tests
- tests/profile-stats.test.js (`xpByWeek`).
- e2e : héros, graphique à 8 colonnes, vitrine à 4 tuiles.
