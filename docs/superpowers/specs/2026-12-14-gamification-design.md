# Gamification de BJJ Prep : ceinture de régularité et niveaux de force

Date : 2026-12-14 · Statut : approuvé par l'utilisateur (« oui go »)

## Intention

Donner envie de revenir chaque semaine, comme le fait Liftoff pour la muscu, mais pour des pratiquants de JJB :
des rangs qu'on fait monter, des séries, des défis et des médailles. On s'inspire des **mécaniques** de Liftoff,
jamais de son apparence, de ses noms ou de sa mascotte.

## Objectifs

- Une **ceinture de régularité** (blanche → noire, avec barrettes) alimentée par les séances de prépa **et** les heures de tatami.
- Des **niveaux de force** (1 à 10) pour 5 qualités du lutteur : tirage, poussée, jambes, gainage, grip.
- Une **série de semaines**, **3 défis par semaine**, des **médailles**, une **animation** quand on monte.
- Un moyen rapide d'enregistrer un **entraînement de JJB**.

## Non-objectifs (pour l'instant)

- Pas de social : pas de comptes, d'amis, de fil, de classements, de saisons. Tout reste dans le téléphone.
- Pas de monnaie ni de boutique.
- Pas de suivi détaillé des rounds ou des soumissions (peut venir plus tard pour les stats, sans compter pour le rang).

## Anti-objectifs (échec même si ça « marche »)

- Punir : la ceinture ne redescend **jamais**. Une semaine ratée casse la série, rien d'autre.
- Exiger du matériel : chaque qualité doit pouvoir être évaluée au poids du corps.
- Fausse précision : les barèmes de force sont des approximations, présentés comme tels.
- Confusion avec la vraie ceinture : l'appli parle de « ta ceinture BJJ Prep ».

## Contraintes

- PWA existante en JavaScript sans dépendance, fichiers séparés par fonction, données en `localStorage`, hors connexion.
- Les données doivent rester cohérentes après un import, une suppression de séance ou un « tout effacer ».
- Gros boutons, utilisable mains moites, en français.

## Approches envisagées

1. **Deux parcours séparés (choisie par l'utilisateur)** : la ceinture = régularité, les niveaux = force.
   Clair, et la régularité est récompensée même sans gains de force.
2. Un seul rang global mélangeant les deux : plus simple à afficher, mais flou, et une stagnation en force freine tout.
3. Rangs basés sur les rounds déclarés au tatami : très « JJB », mais déclaratif et facile à gonfler. Écarté pour le rang.

## Ce qui est décidé

### Enregistrer un entraînement de JJB
Bouton « 🥋 J'ai fait du JJB » sur l'écran Séance : durée (choix rapides 1 h, 1 h 30, 2 h, ou autre) et type
(cours, open mat, compétition), en deux touches. Stocké à part de l'historique de prépa (clé `bjjprep.mat`),
supprimable, inclus dans l'export/import.

### Points et ceinture de régularité
- Tout est **recalculé à partir des données** (historique de prépa + tatami), jamais stocké : import, suppression et
  effacement restent cohérents d'office.
- Points *(barème proposé, mon choix)* : séance de prépa complète 100, modérée 70, légère 40, au prorata des séries
  faites (minimum 20) ; tatami 60 par heure ; compétition +100 ; défi réussi +50.
- 25 paliers : blanche, bleue, violette, marron, noire, chacune avec 0 à 4 barrettes.
  Seuil cumulé du palier n = 95 × n² *(mon choix)* : bleue ≈ 6 semaines, violette ≈ 6 mois, marron ≈ 1 an,
  noire ≈ 2 ans pour quelqu'un qui fait 2 séances de prépa et 3 h de tatami par semaine.

### Série de semaines
Une semaine (lundi → dimanche) compte si le nombre d'activités (prépa + tatami) atteint l'objectif hebdo
(réglage, 2 par défaut, de 1 à 7). La semaine en cours ne casse pas la série tant qu'elle n'est pas finie.

### Niveaux de force
- 5 qualités : tirage, poussée, jambes, gainage, grip. Chacune a des exercices de référence pris dans la bibliothèque,
  dont au moins un au poids du corps.
- Mesure : charge → 1RM estimé (formule d'Epley) rapporté au poids de corps ; poids du corps → répétitions ou durée.
- Barème par exercice : valeur au niveau 1 et au niveau 10, interpolation entre les deux ; niveau 0 = « pas encore évalué ».
  Le niveau d'une qualité = le meilleur niveau obtenu parmi ses exercices, sur toute l'histoire.
- Nouveaux réglages : **poids de corps** (dans l'unité choisie) et **barème hommes / femmes** *(mon choix : les écarts
  de force sont trop grands pour un barème unique)*. Sans poids de corps, les exercices avec charge ne comptent pas ;
  ceux au poids du corps comptent quand même.

### Défis et médailles
- 3 défis par semaine, tirés de façon stable (même semaine = mêmes défis) dans une liste, adaptés au matériel et aux
  jours de JJB (ex. « 2 séances de grip », « 4 h de tatami », « bats un record »).
- Médailles calculées à partir des données (première séance, 10 h de tatami, 4 semaines d'affilée, premier record,
  ceinture bleue…). Seul « déjà fêté » est mémorisé, pour ne montrer chaque animation qu'une fois.

### Écrans
- Nouvel onglet **Profil** : ceinture et barrettes, barre de points jusqu'au prochain palier, série, 5 niveaux de force,
  défis de la semaine, médailles.
- La **Sauvegarde** passe dans Réglages. Barre d'onglets : Séance, Historique, Profil, Réglages.
- **Animation** plein écran à la montée de palier, de niveau ou à une nouvelle médaille, après l'enregistrement
  d'une séance ou d'un entraînement de JJB.

## Laissé au réalisateur

- Valeurs exactes des barèmes de force par exercice (à documenter dans le code comme approximations).
- Liste exacte des défis et des médailles, textes, ordre d'affichage.
- Forme de l'animation (sobre, en attendant le passage design).
