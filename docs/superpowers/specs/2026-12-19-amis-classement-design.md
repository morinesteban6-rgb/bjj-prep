# Étape 76 : amis et classement de la semaine

## Choix de l'utilisateur
Tout le social (amis + classement, fil d'activité, profil public, défis), étape par étape. Ajout d'amis par lien ou code uniquement (personne ne peut te trouver sans ton code). Toujours privés : poids, taille (et âge), notes de technique. Les zones sensibles ne sont pas partagées non plus.

## Base (supabase/social.sql, un seul script pour tout le social)
- profiles : pseudo (unique sans tenir compte des majuscules), code ami OSS-XXXXXX unique, stats publiques (JSON). Visible par soi et ses amis.
- friendships : une ligne par paire ; création seulement par la fonction add_friend(code) (donner son code = accepter), suppression par remove_friend.
- activities, reactions, challenges : prêtes pour les étapes suivantes (fil, « Oss », défis).

## Appli
- Onglet « Amis » (5e onglet). Sans compte : créer un compte / se connecter. Sans pseudo : choisir son pseudo (proposé d'après l'e-mail).
- Classement de la semaine : XP, jours actifs ou activités de la semaine en cours ; égalités par pseudo ; toi encadré ; podium en or, argent, bronze ; pastille avec l'initiale entourée de la couleur de la ceinture.
- Ajouter un ami : ton code en gros, « Partager mon lien » (menu de partage ou copie), champ « Code d'un ami ». Le lien #ami=… ouvert avant d'avoir un compte ou un pseudo est gardé et utilisé dès que possible.
- Mes amis : retirer un ami. Changer de pseudo.
- Stats publiques envoyées après chaque synchro si elles ont changé : semaine, XP de la semaine et total, jours, activités, minutes de JJB, ceinture, flamme, médailles, nombre de cartes par rareté, tenue du perso. Jamais : poids, taille, âge, zones, notes, noms des techniques.

## Fichiers
social.js (nouveau), supabase/social.sql (nouveau), account.js, app.js, backup.js, icons.js, index.html, styles.css, sw.js, tests/social.test.js.
