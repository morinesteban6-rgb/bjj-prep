# Étape 116 : photos de séance et signalement

## Ce que voit l'utilisateur
- Sur ses propres posts : « Ajouter une photo » (plusieurs d'un coup, 4 au plus par post). Une croix sur chaque photo permet de la retirer.
- Les photos s'affichent sous le titre. On les fait défiler du doigt, avec un compteur « 1/3 ».
- Sur les posts des autres : bouton « … » avec « Masquer ce post », « Signaler une photo choquante » (si le post a des photos) et « Signaler : spam ou faux ». Signaler masque aussi le post chez soi.
- Pour garder une photo privée, on passe le post en « Moi seul » : la photo suit la visibilité du post.

## Comment
- Côté le plus long réduit à 1280 px (`fitBox`), JPEG 85 %. Envoi dans le stockage privé `posts`, sous `<id du compte>/<nom>.jpg`.
- La liste est rangée dans `payload.photos` par la fonction serveur `set_post_photos`. Elle vérifie l'auteur, que chaque chemin est dans son dossier et qu'il y a 4 photos au plus.
- Lecture : `post_photo_visible`, qui applique la même règle que la publication.
- Masqués : `bjjprep.hiddenPosts` (300 au plus), filtrés par `visibleFeed`.
- Signalements : table `reports`, une ligne par personne et par post. On ne peut signaler qu'un post que l'on voit et qui n'est pas le sien. À 3 signalements, un déclencheur passe le post en « Moi seul ».

## Limites connues
- L'auteur peut remettre son post en public après un masquage automatique. Une vraie file de modération (tableau de bord admin) viendra plus tard.

## Tests
- Unitaires : `fitBox`, `postPhotos`, `withPostPhoto`, `withoutPostPhoto`, `visibleFeed`.
- Navigateur (t_postphoto, iPhone 13 et SE) : 2 photos envoyées (1280x960 et 720x1280), compteur ; un ami les voit sans pouvoir les retirer ; signalement enregistré et post masqué ; un inconnu masque un post public ; retrait d'une photo (supprimée du stockage) ; limite de 4.
- e2e : tailles, limite et posts masqués.
