# Modifier un entraînement de JJB — design

**But :** corriger un entraînement déjà noté (durée, type, rounds, soumissions, notes) sans le supprimer et le ressaisir.

- `updateMat(id, champs)` (mat.js) remplace durée, type, compteurs et notes ; garde l'id, la date et l'heure. Refuse un id inconnu ou des valeurs invalides (rien n'est écrit).
- Historique : chaque entraînement ouvert montre « Modifier » et « Supprimer ».
- « Modifier » ouvre le formulaire JJB prérempli ; titre « Modifier l'entraînement », la carte « Quand ? » est remplacée par la date d'origine, le bouton devient « Mettre à jour ». Une durée hors des choix passe par « Autre ».
- Après mise à jour : toast « Entraînement modifié », retour à l'Historique, vérification des médailles.
- Le retour (flèche) ramène à l'Historique. « J'ai fait du JJB » et le chrono de rounds repartent d'un formulaire vide en mode ajout.
