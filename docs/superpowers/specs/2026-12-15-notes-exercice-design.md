# Notes par exercice — design

**But :** retrouver ses réglages personnels (cran du banc, prise, charge de départ) au moment de faire l'exercice.

- exnotes.js : `bjjprep.exnotes` = `{ idExercice: texte }` (120 caractères max, texte vide = note supprimée), `cleanExNotes` pour l'import.
- Pendant la séance : « Ta note : … » sous l'objectif, bouton « Ajouter / Modifier la note » (fenêtre de saisie du téléphone).
- Aperçu de la séance du jour : la note est visible dans la ligne de l'exercice.
- Sauvegarde : `exNotes` exporté ; à l'import, ajouté aux notes du téléphone (celles du téléphone gagnent en cas de doublon) ; « Tout effacer » les supprime.
