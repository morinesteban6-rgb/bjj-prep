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
