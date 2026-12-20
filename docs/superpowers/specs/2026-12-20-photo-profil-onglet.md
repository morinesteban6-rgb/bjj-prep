# Étape 123 : photo de profil depuis l'onglet Profil

## Problème
« On ne peut toujours pas mettre de photo de profil » : le bouton existait (étape 115) mais seulement dans Feed > Mes amis, sur la carte du haut. Introuvable pour quelqu'un qui cherche dans l'onglet Profil.

## Solution
- Dans le héros de l'onglet Profil, sous le pseudo : pastille (photo ou initiale) + « Ajouter ma photo » / « Changer ma photo ».
- `myPhotoAction(session, profil)` : `signup` (pas de compte), `pseudo` (compte sans pseudo), `add`, `change`.
- `add` / `change` : sélecteur de photo, même envoi que le Feed (`socialSetPhoto`), puis le Profil se redessine avec la photo.
- `signup` / `pseudo` : le bouton ouvre le Feed avec un message (« Crée ton compte (gratuit)… » / « Choisis d'abord ton pseudo… »).
- Corrigé au passage : l'aperçu local après l'envoi utilisait la mauvaise clé de cache (`path` au lieu de `avatars:path`), donc la photo était retéléchargée.

## Tests
- Unitaire : `myPhotoAction`.
- t_heropic (iPhone 13 et SE) : sans compte → Feed + message ; avec compte → envoi, « Changer ma photo », photo affichée, profil mis à jour sur le serveur.

## Correctif 0.123.1 : le bouton n'ouvrait pas les photos
- Cause : tout appui non géré dans le Profil finissait dans `shopClick`, qui cherchait `[data-item], [data-title]`. La section de l'écran porte `data-title="Profil"` : la boutique la prenait pour un titre à acheter et appelait `refreshShop()`, qui remplace le héros. Le bouton photo (un label) était retiré de la page avant d'ouvrir le sélecteur.
- Correctif : `shopClick` ne réagit qu'aux vrais boutons (`button[data-item], button[data-title]`).
- Test : t_heropic appuie sur le bouton et attend l'ouverture du sélecteur de photos (échouait avant le correctif).
