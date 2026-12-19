# Onglet Nutrition (étape 90)

## But
Un journal alimentaire simple, façon appli de suivi de repas : on note ce qu'on mange, l'appli
compte calories et macros et les compare à un objectif calculé pour la personne.

## Écran
- Jour affiché (Aujourd'hui, Hier, …) avec flèches ; pas de jour futur.
- Carte objectif : anneau des calories (mangé / objectif), « Reste N kcal » ou « N kcal au-dessus »,
  choix Sèche / Maintien / Prise de masse, et trois barres Protéines, Glucides, Lipides (g mangés
  / g visés). Couleurs des macros validées pour le daltonisme, toujours avec leur nom écrit.
- Quatre repas : Petit-déjeuner, Déjeuner, Dîner, Collation. Chaque repas montre son total et ses
  aliments (quantité, kcal, bouton pour retirer) et un « + ».
- Eau : des verres de 250 ml à toucher, objectif en litres.

## Ajouter un aliment
1. « + » sur un repas ouvre une fenêtre plein écran avec une recherche.
2. Sans texte : les aliments récents.
3. En tapant : la base de l'appli (≈ 200 aliments et plats courants : féculents, viandes, poissons,
   laitiers, fruits, légumes, boissons, plats comme kebab, pizza, pâtes bolognaise, sushis…),
   reconnue sans accents ni majuscules, au pluriel, par début de mot.
4. À partir de 3 lettres, après une courte pause : les produits du commerce via Open Food Facts
   (seuls les mots cherchés sont envoyés). Hors ligne, un message, et la base marche quand même.
5. On choisit un aliment, puis la quantité : portion habituelle, 100 g, double portion ou grammes
   tapés. Aperçu des calories et macros, puis « Ajouter ».

## Objectifs
- Métabolisme de base Mifflin-St Jeor (poids de la dernière pesée, sinon celui des réglages ;
  taille ; âge selon la tranche ; sexe du barème de force).
- × activité : 1,375 + 0,06 par jour actif par semaine (objectif hebdo ou jours de JJB).
- Sèche −15 %, prise de masse +10 %.
- Protéines 2 g/kg (2,2 en sèche), lipides 27 % des calories, glucides le reste.
- Eau : 35 ml/kg, en verres de 250 ml.
- S'il manque la taille ou le poids, valeurs par défaut et un lien vers les réglages.

## Données
`bjjprep.food` : repas par jour (180 jours gardés), eau par jour, récents, produits du commerce
déjà choisis. Nettoyé à la lecture, synchronisé avec le compte, effacé avec « Tout effacer ».
