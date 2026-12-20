# Étape 99 : les avantages Premium

Choisis par l'utilisateur à l'étape 98 : pièces chaque mois, tenues exclusives, stats avancées,
programmes illimités. Ils étaient affichés « bientôt » ; ils sont maintenant dans l'appli.

## Pièces du mois
- 2 000 pièces par mois civil (≈ le pack à 1,99 €), versées toutes seules à l'ouverture de l'appli
  ou quand Premium s'active, avec la fête « +2 000 pièces ! ».
- `premium.coinsMonth` (AAAA-MM) retient le dernier mois versé : une seule fois par mois.
- Les pièces vont dans `chests.coins`, comme les doublons des coffres : elles restent si Premium s'arrête.

## Tenues exclusives
- `PREMIUM_ITEMS` (chests.js) : kimono nuit étoilée, kimono blanc et or, rashguard galaxie,
  rashguard noir et or. Lueur dorée, étiquette « Premium ».
- Hors de `COSMETICS` : jamais dans les coffres, pas comptées dans la collection ni dans les chances.
- `ownedItems(s, premium)` les ajoute tant que Premium est actif ; `buyItem` les refuse.
  Si l'abonnement s'arrête, `sanitizeChests` retire la tenue portée.
- Boutique : onglet « Premium » ; sans abonnement, le bouton « Premium » ouvre la page d'abonnement.

## Stats avancées (Profil, onglet Progrès)
- `advancedStats(history, mats, now)` : 12 semaines (séances prépa + JJB, volume soulevé = charge × reps),
  séries des 30 derniers jours par groupe d'exercices, jour de la semaine le plus actif, totaux.
- Barres d'une seule couleur, semaine en cours en violet, une date toutes les 3 semaines.
- Sans Premium : carte cadenas « Stats avancées » qui ouvre la page d'abonnement.

## Séances perso
- 3 en gratuit, 30 avec Premium (`templateLimit`). Celles déjà créées restent toutes utilisables ;
  on ne peut juste plus en ajouter. « Créer une séance (Premium) » et « Garder comme séance perso »
  ouvrent la page d'abonnement à la limite. Compteur « x / 3 » sous la liste.

## Tests
`tests/premium-perks.test.js` ; navigateur `t_perks` (iPhone 13 et SE) ; étape e2e 99.
