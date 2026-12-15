# Étape 14 — Suivi du poids

Décidé en autonomie (l'utilisateur a demandé de continuer sans validation).

- Chaque poids de corps saisi dans Réglages est gardé comme pesée du jour (`bjjprep.weights` : `{ date, kg }`, toujours en kg, une par jour, la dernière saisie du jour compte).
- Réglage facultatif `targetWeight` (poids visé, catégorie de compétition), dans l'unité choisie ; converti avec le poids de corps quand on change d'unité.
- Profil, carte « Poids » (dès la première pesée) : dernière pesée et sa date ; évolution depuis la pesée d'il y a 30 jours ou plus (sinon depuis la première, si elle a au moins 7 jours) ; courbe des 90 derniers jours ; écart avec le poids visé (« Encore 1,5 kg à perdre pour atteindre 77 kg ») et compte à rebours de la compétition si une date est notée.
- Sauvegarde : champ `weights` (facultatif, les anciennes sauvegardes restent lisibles) ; l'import ajoute les pesées des jours absents. « Tout effacer » efface les pesées.
- Garde-fou ajouté : un test refuse deux déclarations globales du même nom dans deux scripts (les scripts partagent une seule portée).
