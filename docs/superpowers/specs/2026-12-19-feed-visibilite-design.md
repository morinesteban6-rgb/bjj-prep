# Étape 92 : Feed, choisir qui voit chaque publication

## Ce qui change
- Avant : les nouvelles séances, le JJB, la ceinture, les médailles et la flamme partaient tout seuls
  dans le fil des amis.
- Maintenant : rien ne part sans un choix. Une carte « À partager » (en haut du Feed) liste ce qui est
  nouveau (5 au plus), avec le public :
  - **Moi seul** : reste dans mon fil, invisible pour les autres ;
  - **Amis** (par défaut) ;
  - **Tout le monde** : visible par tous les comptes, dans le fil « Tout le monde ».
  Le dernier choix est retenu (`settings.feedAudience`). Avant 18 ans (`ageGroup = lt18`),
  « Tout le monde » n'est pas proposé et ne peut pas être le choix retenu.
- Boutons : Partager, Ignorer (rangé sans être publié), Tout partager.
- La première fois, seuls les entraînements des dernières 48 h sont proposés ; le reste est rangé.
- Le point sur l'onglet Feed s'allume aussi quand quelque chose attend d'être partagé.
- Le fil a deux onglets : **Amis** (mes posts et ceux de mes amis) et **Tout le monde** (posts publics,
  avec le pseudo et la ceinture de l'auteur, même inconnu). On peut mettre « Oss » à un post public.
- Sur mes propres posts, une pastille montre qui les voit ; un appui fait tourner Moi seul → Amis → Tout le monde.
- Les victoires de défis restent publiées automatiquement, pour les amis.
- Les notes d'entraînement ne sont jamais publiées (inchangé), les publications ne contiennent pas de texte libre.

## Serveur (supabase/social.sql, à relancer)
- `activities.visibility` : `private | friends | public`, `friends` par défaut (les anciens posts restent entre amis).
- Lecture : soi, ou `public`, ou `friends` et ami.
- Mise à jour : seulement ses posts, et seulement la colonne `visibility` (droit par colonne).
- `public_names(ids)` : pseudo + ceinture des auteurs qui ont au moins un post public ; les profils
  restent sinon réservés aux amis.

## Tests
- `tests/social.test.js` : `sharesPending`, `audienceOptions`, `feedAudience`.
- `supabase/test/visibilite.sql` (Postgres local) : qui voit quoi, Oss sur un post public, pas de
  modification du post d'un autre ni du contenu, valeur inconnue refusée.
- Navigateur (iPhone 13 et SE) : partage public, inconnu qui voit et met Oss, ami qui voit, passage en « Moi seul ».
