# Étape 77 : fil des amis et « Oss »

## But
Voir ce que font ses partenaires de club et les encourager d'un geste, comme les « likes » d'une appli de muscu, mais à la façon JJB : un « Oss ».

## Ce qui est publié
`feedItems(settings, history, mats, today)` (social.js) liste ce qui peut partir, sur les 7 derniers jours :
- séances de prépa : `h:<id>`, libellé, minutes, nombre de séries et d'exercices ;
- JJB (cours, open mat, compétition) : `m:<id>`, minutes, type, rounds, soumissions placées, victoires, défaites, médaille ; **jamais les notes** ;
- ceinture (`belt:<étape>`), médailles (`medal:<id>`), flamme à 7, 30, 100 et 365 jours (`flame:<n>:<début>`).

`activitiesToPublish(items, publiés, maintenant)` : à la première connexion, seuls les séances et le JJB des 48 dernières heures partent, le reste est marqué comme publié (pas de déluge chez les amis). Ensuite, tout ce qui est nouveau part. La liste des clés publiées vit dans `bjjprep.published` (600 dernières).

## Serveur
- `POST /rest/v1/activities?on_conflict=user_id,key` avec `Prefer: resolution=ignore-duplicates` : republier ne crée pas de doublon.
- `GET /rest/v1/activities?select=id,user_id,kind,payload,created_at,reactions(user_id)&order=created_at.desc&limit=50` : la base (RLS de social.sql) ne renvoie que mes activités et celles de mes amis.
- « Oss » : `POST /rest/v1/reactions`, retrait par `DELETE ?activity_id=eq.X&user_id=eq.moi`.

## Écran
Carte « Fil des amis » sous le classement : pastille ceinture, « pseudo + texte » (`activityText`), « il y a 3 h » (`timeAgo`), bouton « Oss » avec compteur, doré quand on l'a donné. Le clic met à jour tout de suite (optimiste) et revient en arrière sans réseau. Pas de bouton sur ses propres activités : juste le compteur reçu.

## Tests
tests/social.test.js (textes, temps, sélection à publier), test navigateur à deux téléphones (Léa publie, Tom envoie puis retire un « Oss »), étape e2e.
