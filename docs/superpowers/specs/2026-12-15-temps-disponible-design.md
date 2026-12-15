# Étape 20 — Temps disponible

Décidé en autonomie (l'utilisateur a demandé de continuer sans validation).

- Écran Séance : choix « Normal / 30 min / 20 min » sous la séance du jour (caché les jours de séance légère). Le choix vaut pour la journée (`bjjprep.today`, avec le numéro de tirage d'« Autre séance ») et repart à « Normal » le lendemain.
- `fitSession(session, maxMinutes)` (generator.js) : retire d'abord le finisher cardio, la puissance, le grip, le gainage (un exercice à la fois, en partant de la fin), puis l'échauffement en trop (au moins une mobilité reste), puis des séries (pas en dessous de 2). La force (jambes, poussée, tirage) reste toujours. La séance d'origine n'est pas modifiée.
- La raison affichée commence par « Version 20 min : l'essentiel de la force, sans le superflu. »
- Points : une séance raccourcie terminée vaut les points de son type (elle reste « complète » ou « modérée »). Choix assumé : on récompense la régularité ; à revoir si l'utilisateur préfère des points au prorata de la durée.
