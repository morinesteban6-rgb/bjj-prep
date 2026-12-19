# Étape 81 : mascotte cartoon et création du perso

## But
Le personnage était « pas ouf » : il doit donner envie d'acheter des tenues dans la future boutique. Style validé par l'utilisateur sur deux prototypes : cartoon, mais pas enfantin.

## Mascotte (mascot.js)
- Tête plus petite que dans le premier prototype, carrure athlétique (épaules larges, bras épais), yeux en amande, sourcils marqués, pas de joues roses. Contours encre `#17132e` épais, aplats et ombre d'un côté.
- `mascotSvg(avatar, ceinture, tenue, pose, libellé)` : poses `idle`, `victoire`, `garde`, `effort` (inconnue → `idle`). La tenue des coffres s'applique (kimono, no-gi sans ceinture, bandeau).
- Animations CSS : respiration de la tête, clignement, petits sauts en victoire ; coupées si l'utilisateur réduit les animations.
- Remplace l'ancien personnage pour : le coach de Séance (garde, puis victoire quand la journée est validée), la carte tenue du Profil, les fêtes (coffre, ceinture, récap), la fiche d'un ami.
- Les démonstrations d'exercices gardent la silhouette articulée de figure.js (il faut des poses par exercice).

## Apparence
- `settings.avatar = {skin, hair, style, eyes}`, validée par `sanitizeAvatar` (valeurs inconnues → par défaut). Synchronisée avec le compte comme les autres réglages, et publiée dans les chiffres publics (`stats.avatar`) pour la fiche ami.
- Gratuit : 6 teintes de peau, 7 couleurs de cheveux, 6 coupes (dont sans cheveux), 6 couleurs d'yeux. Les couleurs chromatiques rares viendront avec la boutique (étape 82).

## Création
- Accueil : nouvelle page « Crée ton perso » après la dernière question, avant la création de compte. Aperçu en direct (pose victoire à chaque choix), pastilles de couleur et puces de coupe. Le choix part avec les réponses (`finishOnboarding`).
- Profil : « Modifier mon perso » ouvre la même page ; « Enregistrer » sauvegarde, le retour annule.

## Tests
tests/mascot.test.js (valeurs sûres, réglages, couleurs, ceinture, no-gi, poses, accueil), test navigateur (accueil complet, retour, coach, modification et annulation depuis le Profil), étape e2e.
