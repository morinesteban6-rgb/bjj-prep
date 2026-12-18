# Étape 75 : comptes avec Supabase

## But
Créer un compte pour ne jamais perdre sa progression et la retrouver sur un autre téléphone ; se connecter évite de refaire les questions de départ. Base pour le social plus tard.

## Choix
- Supabase (choisi par l'utilisateur), appelé directement en fetch (pas de bibliothèque à embarquer) : Auth (e-mail + mot de passe) et une table `user_data` (une ligne par compte, toutes les données en JSON).
- Clé publique (publishable) dans account.js : faite pour être dans l'appli ; la sécurité vient des règles RLS (chacun ne lit et n'écrit que sa ligne), voir supabase/schema.sql.
- Sans compte, rien ne change : tout reste dans le téléphone.

## Parcours
- Accueil → « J'ai un compte » → Connexion (e-mail, mot de passe, mot de passe oublié, recharger un fichier). Compte avec données : l'appli se remplit, pas de questions. Compte vide : les questions.
- Après les questions : « Sauvegarde ta progression » (créer mon compte) ou « Plus tard ». Si Supabase demande la confirmation de l'e-mail : écran « Vérifie tes e-mails », l'appli est quand même prête.
- Liens des e-mails (activation, nouveau mot de passe) : la session est lue dans l'adresse au lancement, puis retirée de l'adresse.
- Réglages → « Mon compte » : connecté (e-mail, état de la synchro, synchroniser, se déconnecter) ou pas (créer un compte, se connecter). La déconnexion garde les données du téléphone. « Tout effacer » déconnecte aussi.

## Synchro
- Données : réglages (+ date de modif), séances, entraînements de JJB, pesées, notes d'exercice, séances perso, coffres et médailles vues.
- Empreinte des données locales et date serveur de la dernière synchro : rien n'a changé → rien ; seul le téléphone → envoi ; seul le serveur → récupération ; les deux → fusion sans perte (téléphone prioritaire sur les doublons, réglages les plus récents), puis envoi.
- Quand : au lancement, après connexion, toutes les 30 s si quelque chose a changé, en quittant l'appli, au retour du réseau.
- Le service worker ne met jamais en cache les appels à Supabase.

## Ce que l'utilisateur doit faire une fois
Coller supabase/schema.sql dans SQL Editor de Supabase, et régler Authentication → URL Configuration → Site URL sur l'adresse de l'appli (GitHub Pages).

## Fichiers
account.js (nouveau), supabase/schema.sql (nouveau), onboard.js, app.js, backup.js, index.html, styles.css, sw.js, tests/account.test.js.
