# Étape 103 : cadres d'avatar

Suite de la boutique « à notre façon ». Un cadre est un anneau dessiné autour de la photo ronde du perso
(en haut à gauche de l'Accueil).

- 8 cadres en SVG (frames.js) : Cadre de ceinture, Cadre de feuilles, Cadre de glace (communs), Cadre d'eau,
  Cadre de foudre (rares), Cadre de feu, Cadre étoilé (épiques), Cadre aurore (légendaire). Répartis pour
  garder la règle « plus c'est rare, moins il y en a ».
- Cadre de ceinture : il évolue tout seul, couleur de ta ceinture et une encoche blanche par barrette.
- Nouveau type d'objet `frame` : coffres, boutique (onglet « Cadres »), offres du jour, « Ma tenue ».
- Le cadre déborde de la photo (le trou fait 68 % du cadre) ; marges ajoutées pour qu'il ne touche pas
  la barre d'XP.

Tests : `tests/frames.test.js` ; navigateur `t_frames` (iPhone 13 et SE) ; étape e2e 103.
