# Étape 12 — Mes techniques

Décidé en autonomie (l'utilisateur a demandé d'avancer sans validation à chaque étape).

## But
Suivre chaque technique notée dans le carnet de JJB et marquer celles à retravailler.

## Données
- `matStats().techniques[i]` gagne `key` (clé sans accents ni majuscules), `first` et `last` (dates).
- `techniqueLog(mats, key)` : entraînements où la technique est notée, du plus récent au plus ancien (correspondance exacte de clé : « kimura du dos » n'est pas « kimura »).
- « À revoir » : `settings.toReview`, liste de clés (texte, ≤ 80 caractères, sans doublon, 30 au plus). Rangé dans les réglages pour suivre la sauvegarde, l'import et l'effacement sans nouveau format. Conséquence : un import remplace la liste, comme les autres réglages.

## Écrans
- Profil, carte Tatami : bouton « Toutes mes techniques (N) » → écran `#view-techniques` (retour vers Profil).
- Écran Techniques : une ligne dépliable par technique (« N fois · dernière fois le 8 déc. », pastille « À revoir »), avec le bouton « À revoir » et l'historique des notes. Les techniques à revoir passent en tête. L'état déplié est gardé.
- Entraînement JJB : les techniques à revoir apparaissent en raccourcis dans « Détails » (le résumé indique « N à revoir ») ; un tap ajoute la technique à la note, sans doublon.
