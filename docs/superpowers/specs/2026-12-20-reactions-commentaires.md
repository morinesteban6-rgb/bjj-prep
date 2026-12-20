# Étape 119 : réactions selfie et commentaires

## But
Finir le social : réagir au post d'un ami avec un selfie (mécanique de « réaction photo », sans reprendre le look d'une autre app) et commenter sous les posts.

## Réactions selfie
- Bouton « Réagir » (icône photo) seulement sur les posts des autres.
- Panneau : 5 émotions (Oss, Ça chauffe, Costaud, Bravo, Record) ; chaque tuile est un label d'un input fichier `capture="user"` (caméra avant).
- Photo : carré 256 px (`imageToJpeg` mode square), bucket `avatars`, dans son propre dossier.
- Une réaction par personne et par post (upsert sur `(activity_id, user_id)`) ; changer remplace et supprime l'ancien selfie ; « Retirer ma réaction ».
- Affichage : bulles rondes sous le post avec la pastille de l'émotion, la mienne d'abord, 5 au plus puis « +N ».
- Le bouton « + Poster » est masqué tant que le panneau est ouvert ou qu'on écrit.

## Commentaires
- 1 à 280 caractères, espaces resserrés (`commentOk`).
- 2 derniers visibles, « Voir les N commentaires » ouvre tout ; champ + bouton envoyer, Entrée envoie, brouillon gardé entre deux rendus.
- Suppression : l'auteur du commentaire ou le propriétaire du post. Signalement : un autre utilisateur ; masqué serveur à 3 signalements, masqué chez moi tout de suite.

## Serveur (supabase/social.sql)
- Tables `realmojis`, `comments`, `comment_reports` avec RLS : lecture et écriture seulement sur une activité visible ; pseudo et user_id posés par trigger (`copy_my_pseudo`).
- `post_photo_visible` autorise aussi les selfies de réaction des posts visibles.
- Sans le SQL recollé, le feed retombe sur la requête simple (pas d'erreur), et l'envoi affiche « SQL à recoller ».

## Tests
- Unitaires : `tests/social.test.js` « réactions selfie et commentaires ».
- SQL : `supabase/test/reactions-commentaires.sql`.
- Navigateur : t_react (iPhone 13 et SE), e2e gamification.
