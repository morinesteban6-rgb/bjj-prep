# Mes jours de prépa — design

**But :** respecter un planning (« prépa mardi et vendredi ») au lieu de proposer une séance chaque jour sans JJB.

- Réglage `prepDays` (jours, facultatif ; vide = comportement d'avant). Carte « Mes jours de prépa » dans les Réglages, résumé « Prépa : … » sur l'écran Séance.
- `isRestDay(réglages, date)` : des jours de prépa sont choisis et ce jour n'est ni l'un d'eux ni un jour de JJB.
- « Ma semaine » : ces jours affichent « Repos » ; la séance du jour reste disponible, la raison commence par « Jour de repos prévu : récupère, ou fais la séance si tu en as envie. »
- Le type de séance (complète / modérée / légère) ne change pas.
