# Récup après le JJB — design

## But
Après un entraînement de JJB, proposer une courte séance d'étirements guidés,
sur le modèle de l'échauffement.

## Comportement
- Bouton « Récup après le JJB (≈ N min) » sur l'accueil, sous l'échauffement.
  Caché si l'app n'est pas configurée ou si une séance est en cours.
- `generateCooldown(settings, date)` : un bloc « Étirements », chaque exercice
  tenu 45 s (par côté si besoin), une seule série, sans repos ; type `legere`,
  libellé « Récup après le JJB », 12 min au plus.
- Les zones sensibles sont respectées (même filtre que les séances).
- Cinq étirements ajoutés (`stretch: true`, catégorie mobilité, au temps) :
  pigeon, ischios, pectoraux, posture de l'enfant, avant-bras.
- Les étirements ne sortent jamais dans les séances de prépa, l'échauffement
  ni les « Changer d'exercice ». On peut quand même les ajouter à la main
  (« Ajouter un exercice ») et ils sont dans la bibliothèque.

## Tests
- Unitaire : `generator.test.js` (récup : étirements seulement, jamais en prépa).
- Navigateur : bouton, lancement, 45 s par exercice, caché pendant une séance.
- e2e : le bouton est présent sur l'accueil.
