# Étape 79 : défis entre amis

## But
Se lancer des petits défis à la semaine entre partenaires de club, avec une vraie récompense (un coffre), sans jamais pousser à s'entraîner les jours de repos prévus : l'objectif porte sur la semaine entière.

## Règles
- Depuis la fiche d'un ami : type (`activities` activités, `days` jours actifs, `mat` minutes de tatami) et objectif parmi 3 valeurs proposées (`DUEL_KINDS`). Un seul défi ouvert à la fois avec un même ami.
- Le défi vaut pour la semaine en cours (`week` = lundi, `weekKey`).
- L'ami accepte ou refuse (`PATCH ?id=eq.X&status=eq.pending`). Un point sur l'onglet Amis signale un défi en attente.
- Progression : les chiffres publics de chacun (`profiles.stats`), comptés seulement s'ils sont de la semaine du défi.
- Le premier qui atteint l'objectif réclame la victoire : `PATCH ?id=eq.X&winner=is.null&status=eq.accepted` ; la condition `winner=is.null` fait qu'un seul des deux l'emporte.
- Victoire : l'identifiant du défi va dans `chests.duels` (synchronisé avec les coffres), `chestsEarned` compte un coffre par défi gagné, une fête « Défi gagné ! » s'affiche, et une ligne part dans le fil (`kind: 'challenge'`, clé `duel:<id>`).
- Semaine finie sans vainqueur : « Personne n'a atteint l'objectif ».

## Fonctions pures (testées)
`duelGoal(kind, target)`, `duelStatus(défi, moi, statsParId, semaine)` → `{other, mine, theirs, state, claim}` avec les états invited, waiting, running, won, lost, declined, over ; `sanitizeChests` garde `duels` (chaînes uniques).

## Écran
Carte « Défis de la semaine » sous le classement (défis de cette semaine et de la précédente) : « Toi contre X : objectif », deux barres (toi en or), état, boutons Accepter et Refuser. Sur la fiche : puces de type et d'objectif, bouton « Défier X ».
