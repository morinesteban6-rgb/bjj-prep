# Étape 109 : personnage des séances corrigé (v0.108.3)

## Problème
Le personnage animé de l'écran Séance se « désarticulait » : coudes et genoux qui changeaient de sens au milieu
d'un mouvement, mains et pieds qui glissaient au sol, membres qui passaient sous le tapis, cibles hors d'atteinte.

## Correctifs (figure.js)
- IK à deux segments réécrite (`figJointPair`, `figSide`, `figJoint` avec côté imposé, `figBendOf`).
- Entre deux poses : IK avec le côté commun quand les deux poses plient du même côté, quand l'une est presque
  tendue ou quand la main/le pied reste au même endroit (appui) ; sinon interpolation des angles (FK).
- Si l'interpolation fait passer un membre sous le tapis, il est posé dessus (`figOnGround`, projection continue).
- Tête gardée au-dessus du sol (cou plié).
- Poses retouchées : planches et pompes jambes tendues, burpees et sprawls avec une pose intermédiaire,
  posture de l'enfant, ouverture thoracique (pose intermédiaire), relevé technique, pigeon, etc.

## Tests
- `tests/figure.test.js` : aucun genou/coude/main/pied sous le sol sur toutes les images de toutes les animations ;
  la boucle de poses fonctionne quel que soit le nombre de poses.
- Audit hors dépôt : glissement des appuis, sauts d'articulation > 9 px, portée — 0 exercice signalé sur 53.
