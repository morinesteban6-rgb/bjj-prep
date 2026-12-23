# BJJ Prep

Appli de préparation physique pour le jiu-jitsu brésilien, pensée pour le téléphone.

- Sans compte, sans serveur, sans IA : tout reste dans le téléphone.
- Installable sur l'écran d'accueil, marche sans connexion.

## Voir l'appli

Elle est publiée avec GitHub Pages (Réglages du dépôt → Pages → branche `main`, dossier `/ (root)`).

Pour la tester sur un ordinateur :

```sh
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Lancer les tests (depuis la racine du dépôt, Node 22) :

```sh
node --test                          # tests unitaires
node tests/e2e/gamification.e2e.js   # test de bout en bout (Playwright), affiche OK
```

## Appli Android / iOS (Capacitor)

Les dossiers `android/` et `ios/` emballent la même appli web pour les stores (identifiant `com.bjjprep.app`).
Il faut Node 24 pour la commande `cap`.

```sh
npm install
npm run cap:sync        # copie les fichiers web dans www/ puis dans android/ et ios/
npx cap open android    # Android Studio : lancer sur un téléphone, ou Build > Generate Signed Bundle
npx cap open ios        # Xcode (sur Mac) : lancer, puis Product > Archive pour l'App Store
```

À chaque changement du code web, relancer `npm run cap:sync`. Les icônes et l'écran de démarrage
viennent de `assets/` (`npx @capacitor/assets generate`).

## Avancement

- [x] Étape 1 : base de l'appli (onglets, design sombre, installable, hors connexion)
- [x] Étape 2 : réglages (jours de BJJ, matériel, niveau, zones à ménager, kg/lb)
- [x] Étape 3 : bibliothèque d'exercices
- [x] Étape 4 : générateur de séance
- [x] Étape 5 : pendant la séance (chrono, charges, répétitions)
- [x] Étape 6 : historique et progression
- [x] Étape 7 : sauvegarde (export / import)
- [x] Étape 8 : gamification (ceinture BJJ Prep, niveaux de force, série de semaines, défis, médailles, entraînements de JJB, onglet Profil)
- [x] Étape 9 : design « tatami » (palette noir chaud et rouge, polices Barlow embarquées, icônes dessinées pour l'appli, logo nœud de ceinture)
- [x] Étape 10 : carnet de JJB (rounds, soumissions placées / subies et techniques notées par entraînement, recherche dans l'historique, carte Tatami, 3 médailles et 2 défis)
- [x] Étape 11 : objectif compétition (date dans les Réglages, compte à rebours, prépa adaptée : cardio en plus 6 semaines avant, affûtage la dernière semaine, mobilité les 2 derniers jours)
- [x] Étape 12 : mes techniques (écran par technique avec historique des notes, « À revoir » proposé en raccourci quand tu notes un entraînement)
- [x] Étape 13 : chrono de rounds (rounds et repos réglables, bips, marche écran verrouillé, rounds faits reportés dans le carnet)
- [x] Étape 14 : suivi du poids (pesées gardées, courbe, poids visé pour la catégorie, inclus dans la sauvegarde)
- [x] Étape 15 : ma semaine (les 7 prochains jours sur l'écran Séance : JJB, prépa conseillée, compétition)
- [x] Étape 16 : bilan du mois (prépa, JJB, rounds, soumissions, technique du mois, poids, comparaison au mois précédent)
- [x] Étape 17 : échauffement avant le JJB (séance guidée de quelques minutes : mobilité et mouvements de base du tatami)
- [x] Étape 18 : 4 nouvelles médailles (Technicien, Sur la balance, Toujours chaud, Habitué des compétitions)
- [x] Étape 19 : partager ma semaine (image récap faite dans le téléphone, envoyée par le menu de partage)
- [x] Étape 20 : temps disponible (séance du jour raccourcie à 30 ou 20 min, la force reste)
- [x] Étape 21 : modifier un entraînement de JJB depuis l'Historique (durée, type, compteurs, notes ; la date reste)
- [x] Étape 22 : jour de fatigue (une série de moins, pas d'explosivité ni de cardio)
- [x] Étape 23 : ressenti après la séance (facile, correct, dur) et conseil pour la suivante
- [x] Étape 24 : changer d'exercice (un autre de la même famille, faisable avec ton matériel)
- [x] Étape 25 : calendrier du mois dans le bilan (jours de prépa et de JJB d'un coup d'œil)
- [x] Étape 26 : notes par exercice (réglage, prise, charge… visibles pendant la séance, gardées dans la sauvegarde)
- [x] Étape 27 : mes records (meilleure performance de chaque exercice, depuis le Profil)
- [x] Étape 28 : ne plus proposer un exercice (depuis la séance ou la bibliothèque, réversible)
- [x] Étape 29 : palmarès de compétition (combats gagnés / perdus, médaille, résumé dans le Profil)
- [x] Étape 30 : mes jours de prépa (facultatif : les autres jours sans JJB deviennent des jours de repos dans « Ma semaine »)
- [x] Étape 31 : bilan de l'année (jours d'entraînement, prépa, tatami, compétitions, technique et mois les plus forts, à partager)
- [x] Étape 32 : chrono de rounds « comme en compét » (durée d'un combat adulte par ceinture, 8 min ajouté)
- [x] Étape 33 : filtrer mes séances par type (Tout, Prépa, JJB, Compét), avec la recherche
- [x] Étape 34 : export en tableur (CSV : une ligne par série et par entraînement de JJB)
- [x] Étape 35 : ajouter un exercice à la séance du jour (bloc « Ajouts », retirable)
- [x] Étape 36 : récup après le JJB (étirements guidés après le tatami)
- [x] Étape 37 : temps de repos réglable (court, normal ou long)
- [x] Étape 38 : refaire une séance de l'historique (mêmes exercices, mêmes objectifs)
- [x] Étape 39 : disques à mettre de chaque côté de la barre pendant la séance
- [x] Relecture (v0.39.1) : une séance vide ne s'enregistre plus, « Passer » sur une ligne, charge par 5 lb
- [x] Étape 40 : mes séances perso (créer, modifier, relancer ses propres séances)
- [x] Étape 41 : garder une séance (du jour ou de l'historique) comme séance perso
- [x] Étape 42 : équilibre des familles d'exercices sur 4 semaines (Historique)
- [x] Étape 43 : note de séance à la fin d'une prépa (historique, recherche, tableur)
- [x] Étape 44 : séries d'échauffement avant une charge lourde à la barre
- [x] Étape 45 : chrono de séance (temps écoulé pendant la séance)
- [x] Étape 46 : fiche perso dans la bibliothèque (record, dernière fois, note)
- [x] Étape 47 : semaine légère proposée après 5 semaines bien remplies
- [x] Étape 48 : installer l'appli sur l'écran d'accueil (aide iPhone, bouton Android)
- [x] Étape 49 : les jours de JJB, les techniques « à revoir » s'affichent sur l'écran Séance
- [x] Étape 50 : max estimé (1RM) et charges à 90/80/70 % dans la fiche des exercices chargés
- [x] Étape 51 : corriger la dernière série validée par erreur (pendant le repos ou à la fin)
- [x] Étape 52 : nouveau design manga / BD (cases à l'encre, bulles, traits de vitesse, police Bangers, nouveau logo)
- [x] Étape 53 : personnage en kimono animé pour chaque exercice (séance, repos, bibliothèque)
- [x] Étape 54 : flamme du jour (série de jours, repos prévus protégés, gels de série)
- [x] Étape 55 : XP gagnés animés en fin de séance, confettis, onomatopée et vibration à chaque série
- [x] Étape 56 : défi du jour (sauf repos prévu), coffres gagnés à chaque défi réussi, kimonos et bandeaux à débloquer pour le personnage
- [x] Étape 57 : le personnage devient le coach de l'écran Séance (en garde, bras levés une fois la journée validée)
- [x] Étape 58 : jingles d'arcade pour chaque célébration (séance validée, coffre, barrette, médaille, niveau)
- [x] Étape 59 : nouvelle barrette ou ceinture fêtée avec le personnage bras levés ; célébrations compactes sur petits écrans
- [x] Étape 60 : 4 fonds de case manga à débloquer dans les coffres (soleil levant, éclairs, tatami, trame bleue)
- [x] Étape 61 : tournoi du mois (jours actifs selon ton objectif hebdo), trophées dans Profil, un coffre par tournoi gagné
- [x] Étape 62 : récap de la semaine passée façon planche de BD, montré une fois au premier passage de la semaine
- [x] Étape 63 : camp de compétition, des missions sur les 6 semaines avant la compétition, un coffre par mission réussie
- [x] Étape 64 : tenues no-gi (rashguard et short, sans ceinture) et kimono violet dans les coffres
- [x] Étape 65 : boutique, une fois la collection complète chaque coffre devient une pièce pour acheter des titres affichés sous la ceinture
- [x] Étape 66 : sons d'interface (onglets, choix, boutons), combo sonore qui monte à chaque série validée, tic du compteur d'XP, son de pièce, réglage pour couper les sons ; le son s'active dès le premier appui
- [x] Étape 67 : le coffre tremble de plus en plus fort sur un roulement de tambour avant de s'ouvrir, et la flamme du jour s'allume avec un petit souffle qui monte
- [x] Étape 68 : nouveau design « sport premium » : nuit bleutée, cartes ardoise sans trait, violet pour agir, or pour les récompenses, boutons qui s'enfoncent doucement, fêtes en feuille qui monte, nouveau logo à anneau
- [x] Étape 69 : anneaux de progression qui se remplissent : objectif de la semaine autour de la flamme, défi du jour, tournoi du mois, et l'anneau de ceinture (couleur de ta ceinture, barrettes au centre) dans Profil
- [x] Étape 70 : écrans désencombrés : flamme, défi du jour et tournoi dans une seule carte, exercices en lignes dans une carte, raccourcis en tuiles, résumé des réglages et boutique verrouillée retirés
- [x] Étape 71 : boutons de l'interface avec un seul clic sec ; fanfare, vibration et message en pleine séance quand tu bats un record ou réussis le défi du jour
- [x] Étape 72 : XP doublée surprise : certains jours tirés au hasard (environ un sur six), tout compte double ; révélée à l'ouverture, pastille dorée sur la carte Aujourd'hui, jamais annoncée un jour de repos
- [x] Étape 73 : cartes de techniques à collectionner (Commune, Rare, Épique, Légendaire selon le nombre d'entraînements où la technique est notée, familles devinées d'après le nom, fête quand une carte arrive ou monte)
- [x] Étape 74 : écran de chargement avec le logo, accueil « Commencer » / « J'ai un compte », questions de départ (ancienneté en JJB, sexe, âge, taille, poids, jours de JJB, matériel, zones à ménager), retrouvées dans Réglages
- [x] Étape 75 : comptes (Supabase) : création de compte à la fin des questions, connexion « J'ai un compte » qui récupère tout sans refaire les questions, synchro automatique des données entre téléphones, mot de passe oublié, carte « Mon compte » dans Réglages (table à créer avec supabase/schema.sql)
- [x] 0.75.1 : écran « Vérifie tes e-mails » : bouton « J'ai déjà un compte : me connecter » (e-mail déjà rempli), pour qui a déjà activé son compte
- [x] 0.75.2 : « Mot de passe oublié ? » : confirmation affichée sur l'écran de connexion (les messages passaient derrière), parcours du lien « nouveau mot de passe » testé
- [x] Étape 76 : social, partie 1 : onglet Amis, pseudo, code ami (OSS-XXXXXX) et lien d'invitation, classement de la semaine entre amis (XP, jours, activités), retirer un ami ; poids, taille et notes jamais partagés (tables dans supabase/social.sql)
- [x] Étape 77 : social, partie 2 : fil des amis (séances, JJB, compétitions, ceinture, médailles, flamme) et « Oss » pour encourager ; jamais les notes ni les zones ; première connexion : seules les 48 dernières heures partent
- [x] Étape 78 : social, partie 3 : fiche publique d'un ami (toucher sa ligne du classement ou son nom dans le fil) : personnage et tenue, ceinture et progression, flamme, sa semaine, médailles, nombre de cartes ; sa propre fiche montre ce que voient les amis
- [x] Étape 79 : social, partie 4 : défis entre amis depuis la fiche d'un ami (activités, jours actifs ou temps de tatami sur la semaine), accepter ou refuser, barres de progression, le premier qui atteint l'objectif gagne un coffre (une seule fois) et l'annonce dans le fil ; point sur l'onglet Amis quand un défi attend
- [x] Étape 80 : demandes d'amis : le code ou le lien envoie une demande, l'autre doit l'accepter (ou la refuser) ; demandes envoyées annulables ; point sur l'onglet Amis ; script SQL testé sur un vrai Postgres (supabase/test/run.sh)
- [x] Étape 81 : nouvelle mascotte cartoon (carrure athlétique, regard déterminé, 4 poses : normale, victoire, garde, effort ; clignement et respiration) ; création du perso à l'accueil (peau, couleur et coupe de cheveux, yeux, gratuits) et « Modifier mon perso » dans Profil ; visible par les amis sur leur fiche ; les démonstrations d'exercices gardent la silhouette
- [x] Étape 82 : boutique dans le Profil : pièces (1 pour 20 XP, plus les coffres en trop), kimonos, no-gi, accessoires (casquette, lunettes, protège-oreilles, chaîne, couronne), couleurs rares (cheveux, yeux, peau bleue), animations de victoire, titres ; aperçu de ton perso avec l'objet, achat en deux temps, porter ou retirer ; couleurs rares verrouillées dans l'éditeur tant qu'elles ne sont pas achetées
- [x] Étape 83 : refonte de « Mon profil » : le perso en héros (ceinture, bourse, victoire au toucher), onglets Progrès / Collection / Boutique, chiffres clés et XP des 8 dernières semaines, vitrine et garde-robe avec les objets de la boutique.
- [x] Étape 84 : raretés des cosmétiques (commun, rare, épique, légendaire) avec une lumière blanche, bleue, violette ou dorée derrière l'objet ; prix selon la rareté ; la boutique vend tout le catalogue (bandeaux et fonds compris).
- [x] Étape 85 : coffres au tirage aléatoire (commun 60 %, rare 28 %, épique 10 %, légendaire 2 %), jamais un objet déjà possédé (sinon des pièces), et un coffre gratuit chaque jour ; la lueur du coffre annonce la rareté.
- [x] Étape 86 : raretés derrière un petit « ! » sur la carte coffre (chances, collection par rareté, garantie) ; roulette d'ouverture qui ralentit avec des tics et s'arrête parfois juste à côté d'un légendaire ; garantie d'un épique tous les 10 coffres et d'un légendaire tous les 50.
- [x] Étape 87 : économie rééquilibrée : 1 pièce pour 2 XP, prix commun 500, rare 1 200, épique 3 000, légendaire 8 000 (environ 8 mois d'entraînement sans payer), titres de 400 à 2 500, montants affichés avec séparateur de milliers ; la bourse sait compter les pièces achetées.
- [x] Étape 88 : boutique payante : onglet « Pièces » avec 5 packs (0,99 € à 19,99 €, bonus jusqu'à +58 %), paiement Stripe Checkout par deux fonctions Supabase (création de la session et webhook signé), achats enregistrés côté serveur (table `coin_purchases`, remboursement = pièces retirées), consentement à la rétractation et accord parental pour les moins de 18 ans, jamais de coffre payant, conditions de vente (`cgv.html`). Désactivée tant que Stripe n'est pas configuré.
- [x] Étape 89 : nouvelle barre du bas (Accueil, Séance, Ceinture, Feed, Profil). Accueil : photo du perso en haut à gauche avec la barre d'XP, bourse avec un « + » en haut à droite (ouvre la boutique), flamme, défis et résumé de la séance du jour. L'historique passe dans Séance, les réglages derrière la roue du Profil. Onglet Ceinture : ceinture dessinée, estimation de la prochaine barrette, courbe de l'XP sur 3 mois / 6 mois / 1 an et dates de chaque passage.
- [x] Étape 90 : onglet Nutrition, façon journal alimentaire : petit-déjeuner, déjeuner, dîner et collation ; on cherche un aliment ou un plat (près de 200 aliments et plats courants reconnus, sans accents ni majuscules, plus les produits du commerce via Open Food Facts), on choisit la quantité, et l'appli compte calories, protéines, glucides et lipides. Objectifs du jour calculés avec le poids, la taille, l'âge, le sexe et les entraînements (sèche, maintien ou prise de masse), suivi de l'eau, jours précédents, synchronisé avec le compte.
- [x] Étape 91 : conseils nutrition (autour de l'entraînement, spécial compétition avec plan de poids sûr, idées de repas par objectif ajoutables au journal)
- [x] Étape 92 : Feed, rien ne part sans ton feu vert : avant de partager tu choisis qui voit (moi seul, amis, tout le monde ; pas « tout le monde » avant 18 ans), fil « Amis » et fil « Tout le monde », visibilité modifiable après coup (relancer supabase/social.sql)
- [x] Étape 93 : personnage plus lisible : silhouette plus fine, côté loin plus foncé, mains et pieds visibles, flèche rouge qui suit la partie du corps qui bouge (aller-retour) et pose d'arrivée en fantôme ; rien pour une position tenue
- [x] Étape 94 : prêt pour les stores : supprimer son compte depuis Réglages (fonction delete_my_account, relancer supabase/schema.sql), politique de confidentialité (confidentialite.html, champs [..] à remplir)
- [x] Étape 95 : nutrition façon Yazio : tous les produits du commerce (Open Food Facts, recherche Search-a-licious au fil de la frappe), scan du code-barres (détection du téléphone ou moteur zxing intégré dans vendor/), code-barres tapé, photo, Nutri-Score et étiquette complète (sucres, saturés, fibres, sel) pour 100 g et pour la quantité
- [x] 0.95.2 : scan fiable (caméra en HD + mise au point continue, analyse de la zone du cadre, double lecture, UPC-E, lampe, « Taper le code »)
- [x] Étape 96 : beaucoup plus de produits : produits les plus scannés d'abord, 50 par page et bouton « Plus de produits », nom et marque qui contiennent tous les mots en premier, doublons retirés, fiches à une valeur manquante gardées, « Créer ce produit » pour un code-barres inconnu (reconnu au scan suivant, même hors ligne) et « Mes produits » dans la recherche
- [x] Étape 97 : 3 300 aliments génériques de la table Ciqual 2025 de l'Anses (Licence Ouverte, source citée) dans la recherche, même hors ligne (data/ciqual.json, script tools/ciqual_build.py) ; produit scanné présent dans Open Food Facts sans valeurs : nom et marque repris dans « Créer ce produit »
- [x] Étape 98 : Premium (4,99 € par mois ou 29,99 € par an, 7 jours d'essai ; achat Apple/Google à brancher, STORE_BILLING=false ; interrupteur « Test Premium » à retirer avant la sortie) : page d'abonnement, carte dans Réglages ; nutrition : base gratuite, scan, conseils et nouveau détail des nutriments (graisses, cholestérol, sodium, 12 vitamines, 8 minéraux, % des apports de référence UE) réservés Premium
- [x] Étape 99 : avantages Premium : 2 000 pièces offertes chaque mois (versées à l'ouverture), 4 tenues exclusives (onglet Premium de la boutique, jamais dans les coffres, retirées si l'abonnement s'arrête), stats avancées dans Profil (12 semaines de séances et de volume, séries par groupe sur 30 jours, jour le plus actif, totaux), séances perso : 3 en gratuit, 30 avec Premium
- [x] Étape 100 : offres du jour dans la boutique (nouvel onglet « Offres », par défaut) : 2 objets à -20 à -40 % pour tous, 2 objets plus rares à -40 ou -50 % pour les membres Premium, mêmes toute la journée, d'autres contre 100 pièces, fiche « i », compte à rebours ; bourse de la boutique qui ne dépasse plus sur petit écran
- [x] Étape 101 : boosts dans les offres de la boutique : gourdes double XP (600 pièces) et triple XP (1 000), gardées puis bues avant une activité (la prochaine séance ou le prochain JJB compte double ou triple, pas cumulé avec l'XP doublée surprise) ; « Rallumer la flamme » quand une flamme d'au moins 3 jours vient de s'éteindre (jusqu'à 3 jours ratés de la semaine, prix selon la flamme, bouton sur l'Accueil)
- [x] Étape 102 : bannières de profil : 9 décors dessinés (tatami à l'aube, dojo de nuit, vagues, cerisiers, nuit d'hiver, sommet, ville néon, orage, podium doré), du commun au légendaire, dans les coffres, la boutique (onglet « Bannières ») et les offres ; derrière le perso dans le Profil et sur la fiche vue par les amis
- [x] Étape 103 : cadres d'avatar autour de la photo du perso sur l'Accueil : cadre de ceinture (suit ta ceinture et tes barrettes), feuilles, glace, eau, foudre, feu, étoilé, aurore (légendaire), dans les coffres, la boutique (onglet « Cadres ») et les offres
- [x] Étape 104 : thèmes de l'appli qui changent les couleurs de tout l'écran (fond, cartes, boutons, anneaux) : Cerise, Menthe, Océan, Ardoise, saisonniers (Automne, Hiver, Printemps) et spéciaux (Minuit total, Néon, Or noir), tous sombres et vérifiés pour rester lisibles ; dans les coffres, la boutique (onglet « Thèmes »), les offres et la garde-robe
- [x] Étape 105 : « maintenir pour confirmer » sur les boutons qui effacent (séance, entraînement de JJB, séance perso, séance en cours, ami, chrono) : le bouton se remplit de rouge tant que le doigt reste dessus, se vide si on lâche trop tôt ; un simple tap affiche l'astuce, le clavier garde la question classique
- [x] Étape 106 : onglets qui s'étirent (Profil, Nutrition, Feed) : la pastille glisse vers l'onglet choisi, le bord avant part en premier et l'arrière rattrape ; les puces et onglets s'écrasent un peu sous le doigt puis rebondissent
- [x] Étape 107 : « Oss » liquide dans le Feed : quand tu envoies un « Oss », l'or monte dans le bouton comme dans un verre, la surface ondule, puis ça se pose avec un petit rebond
- [x] Étape 108 : les fenêtres (recherche d'aliment, Premium, fiche d'un ami) sortent de l'endroit où tu as touché ; les boutons qui attendent le réseau (connexion, synchro, pseudo, ajout d'ami) se changent en barre de chargement puis reprennent leur forme
- [x] Étape 109 : le personnage des séances ne se désarticule plus : coudes et genoux gardent le même sens pendant le mouvement, mains et pieds restent posés sans glisser, plus rien ne passe sous le tapis, jambes tendues en planche et pompes, burpees et sprawls décomposés en une étape de plus
- [x] Étape 110 : fin de séance en tuiles : ton personnage, puis trois tuiles colorées Durée, Records et XP qui apparaissent l'une après l'autre ; le titre devient « Nouveau record ! » ou « Batteur de record ! » quand tu bats des records
- [x] Étape 111 : la page Premium devient un tableau Gratuit / Premium : l'essentiel gratuit en premier (séances, ceinture, coffres, amis), puis chaque avantage avec un tiret ou une coche, les quantités (3 → 30 séances perso, 2 000 pièces, 4 tenues) et la colonne Premium encadrée ; l'avantage qui t'a amené là est surligné et expliqué
- [x] Étape 112 : classement en podium : le 1er au centre dans des lauriers d'or, le 2e en argent à gauche, le 3e en bronze à droite, et en bas une barre « #2 · top 50 % » avec ta place ; nouveaux classements Série (flamme) et Ceinture qui comptent même d'une semaine sur l'autre
- [x] Étape 113 : « Flemme ! » : un ami sans séance depuis 3 jours apparaît dans « Ils ont la flemme » avec une bande jaune ; un appui ouvre un message de relance à lui envoyer (une fois par jour)
- [x] Étape 114 : social repensé en 3 écrans (Amis, Découverte, Classements) avec un menu en haut ; les posts deviennent des cartes (photo de profil, titre, chiffres clés, Oss) ; écran « Mes amis » à part avec recherche, relance, invitation et code
- [x] Étape 115 : vraie photo de profil : choisie dans « Mes amis », recadrée en carré et réduite (256 px) sur le téléphone, rangée dans un stockage privé ; seuls tes amis la voient (et tout le monde si tu publies en public) ; elle remplace l'initiale dans le fil, le classement et le podium
- [x] Étape 116 : photos de séance : jusqu'à 4 par post (réduites à 1280 px), qu'on fait défiler du doigt ; elles se voient comme le post (moi seul, amis, tout le monde) ; menu « … » sur les posts des autres pour masquer ou signaler (3 signalements cachent le post pour tous)
- [x] Étape 117 : publier comme une story : bulle « Publier » avec un + en haut du fil (elle s'anime quand une séance attend), gros bouton +, écran « Nouveau post » plein écran (photos d'abord, légende, séance ou « juste la photo », qui peut voir, Publier) ; les bulles des amis qui ont publié depuis 2 jours mènent à leur post
- [x] Étape 118 : bouton « + Poster » bien visible ; il ouvre « Que veux-tu poster ? » avec 3 grosses cartes : ma dernière séance, mon dernier succès (ceinture, flamme, médaille) ou post libre (photo et/ou texte), puis l'écran de création déjà rempli
- [x] Étape 119 : réactions selfie façon « réaction photo » : bouton Réagir sur les posts des amis, on choisit une émotion (Oss, Ça chauffe, Costaud, Bravo, Record) et on prend un selfie ; les bulles s'affichent sous le post. Commentaires en dessous (2 visibles, « Voir les N commentaires »), suppression par l'auteur ou le propriétaire du post, signalement (masqué à 3)
- [x] Étape 120 : emballage Android et iOS avec Capacitor (dossiers android/ et ios/, icônes et écran de démarrage, accès caméra déclaré pour le scan et les photos) ; dans l'appli native, pas de service worker et les liens des e-mails ne pointent plus vers l'adresse interne
- [x] Étape 121 : finitions natives : le bouton retour d'Android ferme d'abord la fenêtre ouverte (création de post, fête, Premium, aliment), puis l'écran secondaire, revient à l'accueil et met l'appli en arrière-plan depuis l'accueil (jamais pendant une séance) ; barres système claires sur fond sombre
- [x] Étape 122 : écran « Mes posts » (menu du social, carte profil ou « … » sur un de ses posts) : tous ses posts avec date, qui voit, Oss, réactions et commentaires, et une poubelle pour supprimer (confirmation, photos, réactions et commentaires partent avec)
- [x] Étape 123 : la photo de profil se règle aussi en haut de l'onglet Profil (« Ajouter ma photo » / « Changer ma photo ») ; sans compte, le bouton mène au Feed pour en créer un ; correctif 0.123.1 : un appui n'importe où dans le Profil faisait redessiner le haut de l'écran (la boutique confondait le titre de l'écran avec un titre à acheter), ce qui empêchait le bouton photo d'ouvrir les photos
- [x] Étape 124 : onglet Séance rangé (séance du jour, « Au programme » avec Ajouter / Autre séance / Garder, puis Séance perso, Ma semaine, Autour du JJB) ; séance perso « À la salle » ou « Poids du corps » ; 73 exercices en plus (machines, poulies, cardio de salle, poids du corps), chacun animé ; choix des exercices en plein écran avec recherche et familles ; nouveau matériel « Salle de sport » dans les réglages ; correctif : les filtres de la bibliothèque affichaient le nom technique de leur icône (« jambes Jambes ») ; 0.124.1 (retours de test) : onglet Pièces sans prix tant que l'achat n'est pas branché, bouton « Ajouter ma compète » au lieu d'un champ de date vide, onglets de la boutique sur plusieurs lignes (plus rien de coupé), chiffres du profil plus parlants (objectif de la semaine, « pas encore de JJB noté »), ingrédients des idées de repas avec la quantité devant, phrase du gel plus claire, Réglages rangés en 3 parties (Mon planning, Mes séances, Mon profil), place sous le bouton Poster du Feed
- [x] Étape 125 : vrais dessins des exercices à la place du personnage pour 53 exercices de salle et classiques (squat, soulevé de terre, tractions, développés, machines, poulies, pompes…) : départ et effort côte à côte, mis en avant à tour de rôle ; le personnage reste pour les mouvements de JJB, la mobilité et le cardio, et revient si un dessin ne charge pas ; dessins Everkinetic sous licence CC BY-SA 4.0, crédités sous la bibliothèque et dans la page de confidentialité
- [x] Étape 126 : bouton « Quitter la séance » en pleine séance (exercice, repos, chrono) avec une fenêtre « Quitter la séance ? » : finir ici et enregistrer les séries faites, quitter sans enregistrer, ou continuer
- [x] Étape 127 : nouveau personnage, refait de zéro : un athlète en volumes (épaules, pectoraux, biceps, cuisses, mollets dessinés en formes pleines avec ombre), peau colorée, tête de profil avec cheveux, oreille et œil, mains et pieds nus ; par défaut débardeur violet, short et ceinture du grade ; les kimonos et no-gi débloqués s'y portent toujours
- [x] Étape 128 : économie revue à la demande : 1 pièce pour 50 XP au lieu de 2 ; prix un peu plus bas (commun 400, rare 1 000, épique 2 500, légendaire 6 500 ; titres, gourdes et nouvelles offres environ -20 %) ; les doublons des coffres (moitié du prix) deviennent la grosse source de pièces
- [x] Étape 129 : économie calée pour que les packs vaillent le coup : toujours 1 pièce pour 50 XP ; commun 50, rare 120, épique 300, légendaire 800 (sans payer : un commun en ~5 semaines, un rare en ~3 mois, un légendaire en ~1 an et demi) ; packs 60 pièces 0,99 €, 130 pour 1,99 €, 350 pour 4,99 €, 800 pour 9,99 €, 1 800 pour 19,99 € (+49 %) ; Premium 150 pièces par mois ; titres 40 à 250, gourdes 60 et 100, nouvelles offres 10, rallumer la flamme 20 à 200
- [x] Étape 130 : chaque exercice a son objectif, et les exercices de muscu, gainage, puissance et cardio disent quels muscles ils travaillent (fiche de la bibliothèque et « Objectif et consignes » pendant la séance)
- [x] Étape 131 : en haut de l'accueil, ta photo de profil (entourée de la couleur de ta ceinture) à la place de la tête de ton perso ; sans photo, le perso reste
- [x] Étape 132 : interface allégée sans rien retirer : réglages en lignes repliées qui montrent la valeur choisie, raccourcis JJB regroupés dans une seule carte-liste, groupes de force pas encore évalués repliés, version déplacée en bas des réglages (les titres ne sont plus coupés), vrais exemples dans les champs vides
- [x] Étape 133 : design en verre : fond d'écran gris flou, cartes en verre teinté (lisibilité vérifiée par test), barre du bas qui flotte comme une pilule
- [x] Étape 134 : fonds d'écran dans la boutique : les 10 thèmes deviennent des fonds sous le verre, plus 8 fonds premium (Aurore boréale, Lave, Glacier, Améthyste, Émeraude, et en légendaire Holographique, Champagne, Cosmos)
- [x] Étape 135 : bouton « Aperçu » sous chaque cosmétique de la boutique : fiche avec le perso en grand qui porte l'objet (la victoire tourne en boucle), et pour les fonds d'écran un essai en vrai sur toute l'appli avec une barre Acheter / Fermer ; achat possible depuis l'aperçu (confirmation en deux temps)
- [x] Étape 136 : « Aperçu » aussi dans les offres du jour, au prix réduit (achat depuis l'aperçu au prix de l'offre ; offres Premium verrouillées sans abonnement)
- [x] Étape 137 : nouveau perso 3D (création originale, scripts dans tools/blender) qui montre le squat au poids du corps, animé en boucle, avec le kimono et la ceinture du joueur ; tenues no-gi et images absentes : retour au perso dessiné
- [x] Étape 138 : les 125 exercices animés par le perso 3D, matériel compris (barres, haltères, banc, machines, corde), aux couleurs du kimono et de la ceinture du joueur ; vignettes 3D dans les listes
- [x] Étape 139 : nouvelle mascotte 3D adulte qui porte tous les cosmétiques (kimonos, no-gi, bandeaux, accessoires, coiffures, animations de victoire), barbe au choix, visage de près pour l'avatar
- [x] Étape 140 : tour complet de l'onglet Séance : programme stable sur 4 semaines (séances A et B), progression automatique, remplacer / plus tard / modifier le programme en pleine séance, décompte de mise en place, bips de fin, barre fixe « Série faite » ; semaine de force avec récup entre deux séances (au lieu d'une grosse séance chaque jour), séries identiques regroupées dans le résumé
- [x] Étape 141 : tour complet de l'appli : même écart et même style de carte partout, bibliothèque avec vignettes 3D et recherche, historique par pages, prix Premium visible d'entrée, vrais cadenas, virgules, « JJB » partout, messages courts lisibles ; les images 3D ratées sont redemandées toutes seules
- [x] Étape 142 : l'abonnement s'appelle « BJJ Prep Pro » (l'appli reste BJJ Prep) ; boutons « Passer à Pro »
