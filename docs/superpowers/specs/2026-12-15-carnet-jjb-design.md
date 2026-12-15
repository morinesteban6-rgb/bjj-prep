# Carnet de JJB — conception

Date : 2026-12-15. Approuvé par l'utilisateur (« oui go carnet jjb »).

## Intention

Un entraînement de JJB ne note aujourd'hui que la date, la durée et le type. Le carnet ajoute ce qui fait le JJB : rounds, soumissions placées et subies, techniques travaillées. C'est ce qui distingue l'appli d'une appli de muscu, et ça nourrit le jeu (médailles, défis) et plus tard le bilan du mois.

## Objectifs

- Écran « J'ai fait du JJB » : sous la durée, une section « Détails » repliée et facultative : rounds, soumissions placées, soumissions subies (boutons − / + comme pendant la séance), et « Travaillé aujourd'hui » (texte, techniques séparées par des virgules).
- Historique : les détails s'affichent dans l'entraînement ; un champ de recherche filtre la liste (notes comprises).
- Profil : carte « Tatami » : heures totales, rounds, soumissions placées / subies, 3 techniques les plus travaillées.
- Jeu : 3 médailles (« 100 rounds », « Première soumission », « Finisseur » = 25 soumissions placées) et 2 défis de la semaine (« 10 rounds », « 3 soumissions »).
- Les détails passent dans la sauvegarde (export / import).

## Non-objectifs

- Pas de points en plus pour les rounds ou les soumissions (les points restent : durée + compétition).
- Pas de liste de techniques imposée ni de catalogue de techniques.
- Pas de modification d'un entraînement déjà enregistré (on supprime et on refait, comme aujourd'hui).

## Anti-objectifs

- Noter « 1 h 30 » doit rester possible en 3 touches : rien d'obligatoire, détails repliés.
- Les points déjà gagnés ne doivent pas changer : ajouter des défis ne doit pas re-tirer les défis des semaines passées.
- Zéro emoji, style tatami respecté.

## Approches

1. **Champs facultatifs dans l'entraînement existant (retenue)** : `rounds`, `subsFor`, `subsAgainst`, `notes` ajoutés à l'objet mat, nettoyés par `cleanMat`. Ancien format toujours valide, sauvegarde inchangée dans sa structure.
2. Un journal séparé (clé de stockage à part) relié par id : double source de vérité, sauvegarde et suppression plus compliquées.
3. Catalogue de techniques à choisir : plus structuré, mais long à faire et lourd à la saisie.

## Choix laissés au réalisateur (mes appels)

- Valeurs : rounds, soumissions : entiers 1 à 99 ; 0 ou vide = non noté (le champ n'est pas stocké). Notes : texte nettoyé, 300 caractères maximum, vide = non stocké.
- Techniques = morceaux de la note séparés par virgule, point-virgule ou retour à la ligne, comparés sans majuscules ni espaces en trop ; affichées avec la casse de leur première apparition.
- Défis : nouvelle liste à partir de la semaine du lundi 2026-12-21 ; les semaines d'avant gardent exactement l'ancien tirage. Groupes : `rounds` et `soumissions` à part.
- Carte « Tatami » affichée seulement s'il y a au moins un entraînement de JJB.
- Recherche : filtre sur le texte de chaque élément de la liste (date, type, exercices, notes), sans tenir compte des accents ni des majuscules.
