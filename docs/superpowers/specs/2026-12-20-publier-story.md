# Étape 117 : publier comme une story

## Pourquoi
L'utilisateur trouvait le partage encore pas assez évident. Il voulait que ce soit aussi simple que poster une story sur Instagram. On reprend la mécanique (bulles en haut, gros +, écran de création plein écran), pas le look.

## Ce qui change
- En haut du fil, une rangée de bulles. D'abord ma bulle « Publier », avec un +. Quand une séance attend, elle devient « À partager », s'entoure d'un anneau coloré et le + pulse. Ensuite viennent les amis qui ont publié depuis 48 h (anneau coloré) ; un appui fait défiler jusqu'à leur post et le met en surbrillance.
- Un gros bouton + flottant au-dessus de la barre du bas, sur les écrans du fil.
- Un bandeau « Ta dernière séance attend : ajoute une photo et publie » quand il y a quelque chose à partager. Il remplace l'ancienne carte « À partager ».
- L'écran « Nouveau post », plein écran :
  1. une grande zone « Ajouter des photos » (galerie ou appareil photo, 4 au plus, chacune avec une croix) ;
  2. une légende facultative (140 caractères, avec compteur) ;
  3. « Avec ta séance » : la dernière séance est cochée par défaut, ou « Rien, juste la photo » ;
  4. « Qui peut voir ? » (choix retenu) ;
  5. un bouton « Publier » collé en bas, grisé tant qu'il n'y a ni photo ni séance.
- Nouveau type de post « photo » (juste une photo avec sa légende). La légende s'affiche aussi sous les posts de séance.
- Si le stockage n'est pas prêt, les messages d'erreur photo disent maintenant de coller le SQL dans Supabase.

## Sécurité
- Le SQL ajoute `photo` aux types de post.
- `post_photo_visible` vérifie maintenant que la photo est dans le dossier de l'auteur du post. Sans ça, quelqu'un pourrait citer la photo « amis » d'un autre dans son post public pour l'exposer. Testé.
- Le faux Supabase des tests SQL simule maintenant le stockage. `supabase/test/photos.sql` teste : les dossiers, la photo de profil, qui voit quoi, la limite de 4 photos, la photo d'un autre citée, les signalements.

## Tests
- Unitaires : `buildPost`, `composerReady`, `storyPeople`, `postView` d'une photo.
- Navigateur : t_story (nouveau), t_feed et t_postphoto passent par l'écran Nouveau post.
- SQL : `bash supabase/test/run.sh`.
- e2e : post photo seule.
