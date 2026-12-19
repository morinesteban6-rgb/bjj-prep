# Étape 93 : un personnage qui montre mieux le mouvement

Demande : « que le personnage soit mieux fait, pour qu'on voie mieux le mouvement à faire ».

## Silhouette (figureMarkup)
- Membres plus fins (bras 10, jambes 12, contour 5) : la forme des articulations se lit mieux.
- Côté loin plus foncé (`#b9bfcc`, peau `#c9cdd8`) pour séparer bras et jambes droits et gauches.
- Mains (`.fig-hand`) et pieds (`.fig-foot`, orteils vers l'avant du tibia) : on voit les appuis
  (mains au sol pour la planche, pieds à plat pour le squat…).

## Guides (figureGuides, seulement pour un exercice)
- `figureTrail(poses)` suit la partie du corps qui voyage le plus sur l'aller (première → dernière
  pose), 17 points. Le corps (tête, hanche) passe avant les membres à mouvement proche (×1,4), le côté
  proche avant le côté loin (×0,85 pour le loin). Moins de 12 unités : position tenue → pas de guide.
- Flèche rouge pointillée (`#d63a12`, halo blanc) à 16 unités du trajet, du côté opposé au centre du
  corps pour ne pas cacher le membre ; une pointe à chaque bout (aller et retour). Dessinée devant le personnage.
- La pose d'arrivée (la plus éloignée du départ pour la partie suivie) en fantôme à 20 %, derrière.
- Le coach, la mascotte, la fiche ami et les célébrations n'ont pas de guides (seuls les exercices).

## Tests
- `tests/figure.test.js` : partie suivie et sens (squat descend, développé monte), positions tenues
  sans flèche, mains et pieds dessinés, fantôme derrière, deux pointes devant.
- Navigateur : flèche, fantôme et mains dans l'écran de séance (iPhone 13 et SE), bibliothèque.
