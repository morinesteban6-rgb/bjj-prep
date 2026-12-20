# Étape 115 : vraie photo de profil

## Ce que voit l'utilisateur
- Dans « Mes amis », une carte « Mon profil » : la photo (ou l'initiale), le pseudo (« Changer »), puis « Ajouter / Changer la photo » et « Retirer ».
- La photo remplace l'initiale partout : posts, classement, podium, liste d'amis. Le liseré garde la couleur de la ceinture.

## Comment
- Sur le téléphone : carré centré (`cropSquare`), réduit à 256 px, JPEG 85 %, environ 15 à 30 Ko.
- Envoi dans le stockage Supabase privé `avatars`, sous `<id du compte>/<nom>.jpg` (`newPhotoPath`, un nouveau nom à chaque fois). L'ancienne photo est supprimée.
- `profiles.photo` garde le chemin. `public_names` le renvoie pour les auteurs de posts publics.
- Lecture avec son compte (`/storage/v1/object/authenticated/...`), puis gardée en mémoire le temps de la visite.
- Un chemin venu du serveur n'est utilisé que s'il passe `photoPathOk`.

## Sécurité (supabase/social.sql)
- Bucket privé, 512 Ko au plus, JPEG seulement.
- Lecture : soi, ses amis, ou tout le monde si le compte a publié en public (`avatar_visible`).
- Envoi et suppression : seulement dans son propre dossier.
- `profiles.photo` est forcé dans son propre dossier par une contrainte.

## Modération
Pour l'instant : photos visibles seulement par les amis tant qu'on ne publie pas en public. Le signalement arrive avec les photos de séance (étape 116).

## Tests
- Unitaires : `photoPathOk`, `cropSquare`, `newPhotoPath`, `leaderboard` qui écarte un chemin douteux.
- Navigateur (t_photo, iPhone 13 et SE) : envoi d'une image 800x600, résultat 256x256 qui garde le centre ; un ami la voit sur le podium ; changer supprime l'ancienne ; retirer revient à l'initiale.
- e2e : chemins et recadrage.
