# Étape 102 : bannières de profil

Suite de la boutique « à notre façon ». Une bannière est un décor large derrière le personnage.

- 9 bannières dessinées en SVG (banners.js, 320 × 120, sans image externe) : Tatami à l'aube et Dojo de nuit
  (communes), Grandes vagues, Cerisiers, Nuit d'hiver (rares), Sommet au couchant, Ville néon, Orage
  (épiques), Podium doré (légendaire). Points « au hasard » toujours au même endroit (seededRandom).
- Nouveau type d'objet `banner` dans le catalogue : il sort des coffres, se vend dans la boutique
  (onglet « Bannières »), apparaît dans les offres du jour, et se porte depuis « Ma tenue ».
- Profil : la bannière couvre le haut de la carte du héros, assombrie vers le bas pour garder le texte lisible ;
  les boutons restent au-dessus.
- Amis : la bannière part avec les chiffres publics (`banner`) et s'affiche derrière le perso sur sa fiche.
  Un identifiant inconnu n'affiche rien.

Tests : `tests/banners.test.js` ; navigateur `t_banners` (iPhone 13 et SE) ; étape e2e 102.
