# Ressenti après la séance — design

**But :** noter en un geste si la séance de prépa était facile, correcte ou dure, et s'en servir pour la suivante.

- Écran « Bravo ! » : choix « Ressenti ? » Facile / Correct / Dur (facultatif ; retoucher le même choix l'enlève). Gardé dans la séance en cours, puis dans l'historique (`feel`).
- Historique : « · ressenti dur » dans la ligne de la séance. Sauvegarde : le ressenti valide est gardé à l'import.
- `feelAdvice(historique)` (summary.js) : les 2 dernières séances « dur » → conseil d'utiliser « Fatigué aujourd'hui » ; les 3 dernières « facile » → monter la charge. Affiché en tête de la raison de la séance du jour, sauf séance légère ou fatigue déjà cochée.
