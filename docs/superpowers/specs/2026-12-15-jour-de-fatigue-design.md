# Jour de fatigue — design

**But :** quand on arrive cuit (mauvaise nuit, gros cours la veille), garder l'habitude sans se cramer.

- Sous le choix du temps, un bouton « Fatigué aujourd'hui » (marche / arrêt), gardé pour la journée comme le temps et le tirage (`bjjprep.today`).
- `easeSession(séance)` (generator.js) : retire la puissance et le cardio, une série de moins par exercice (minimum 1), la mobilité ne bouge pas, pas de bloc vide. La séance d'origine n'est pas modifiée.
- S'applique avant le temps disponible ; la raison commence par « Jour de fatigue : … ». Masqué pour la séance légère. Les points restent ceux du type de séance.
