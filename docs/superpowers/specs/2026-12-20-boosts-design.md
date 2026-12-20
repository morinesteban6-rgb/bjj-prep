# Étape 101 : boosts

Suite de la boutique « à notre façon » (étape 100). Les consommables : gourdes d'XP et « Rallumer la flamme ».

## Gourdes d'XP
- Gourde double XP 600 pièces, triple XP 1 000 pièces, dans la section « Boosts » de l'onglet Offres.
- On les achète (en deux temps), elles restent en réserve, puis « Boire » : la prochaine activité enregistrée
  (séance de prépa ou entraînement de JJB) garde `boost: 2|3` et compte double ou triple.
  Une seule gourde bue à la fois. Pas cumulée avec l'XP doublée surprise : le plus fort des deux (`activityMult`).
- Le multiplicateur est écrit sur l'activité (gardé à l'import et à la modification), donc l'XP reste juste
  quand tout est recalculé. Accueil : pastille « Gourde XP ×2 bue ».

## Rallumer la flamme
- Proposé quand une flamme d'au moins 3 jours vient de s'éteindre : on rattrape au plus 3 jours ratés de
  la dernière semaine (le moins possible pour la reconnecter). Les jours rattrapés vont dans
  `settings.flameRepairs` et comptent comme des jours de repos pour la flamme.
- Prix : 20 pièces par jour de flamme récupéré, entre 200 et 2 000 (arrondi à la dizaine).
- Bouton « Rallumer ma flamme de N jours » sur l'Accueil, qui mène à la carte dans la boutique.

## Comptes
Les pièces dépensées (gourdes, flamme) sont gardées dans `chests.boostSpent`.

## Tests
`tests/boosts.test.js` ; navigateur `t_boosts` (iPhone 13 et SE) ; étape e2e 101.
