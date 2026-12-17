# Personnage animé (étape 53)

Demande : « dans les séances, des animations de personnage en train de faire le mouvement ».
Style choisi : silhouette en kimono, traits épais, ceinture à la couleur du grade.

## Moteur (figure.js)
- Squelette 2D vu de profil : buste, tête, bras (2 segments), jambes (2 segments).
- Une pose donne la hanche, l'angle du buste et les cibles des mains et des pieds ; coudes et
  genoux sont calculés (cinématique inverse à deux segments, sens de pliure réglable :
  avant, arrière, haut, bas). Une cible hors de portée donne un membre tendu vers elle.
- `FIGURE_POSES` : 2 ou 3 poses clés pour chacun des 53 exercices (test : aucun oubli).
- `figurePoseAt` enchaîne les poses en aller-retour (1,1 s par pose, départ et arrivée en
  douceur). `animateFigure` dessine à ~30 images/s et renvoie de quoi arrêter.
- Accessoires dessinés : barre de traction, barre basse, banc, mur, haltères, barre à disques,
  kettlebell, élastique, serviettes, corde.
- Mouvement réduit demandé par le système : pose fixe.

## Où
- Séance : en haut de la case de l'exercice ; pendant un exercice chronométré ; pendant le
  repos, en petit, l'exercice suivant. Une seule animation tourne à la fois.
- Bibliothèque : l'animation démarre à l'ouverture de la fiche et s'arrête à la fermeture.

## Tests
- tests/figure.test.js : longueurs des membres, cible atteinte, pliure, tous les exercices,
  boucle, couleur de ceinture.
- Navigateur (iPhone 13 et SE) : présence, mouvement, repos, une seule animation, bibliothèque.
