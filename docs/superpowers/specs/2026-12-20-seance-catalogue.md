# Étape 124 : onglet Séance rangé et catalogue salle / poids du corps

## Demande
« C'est le bordel dans l'onglet Séance » ; ajouter le maximum d'exercices ; en séance perso, choisir
« salle de sport (machines…) » ou « poids du corps », avec vraiment tous les exercices de chaque.

## Ce qui change
- **Disposition** : carte du jour (temps, fatigue) → Démarrer → carte « Au programme » (liste + barre
  Ajouter / Autre séance / Garder) → carte « Séance perso » (deux tuiles de lieu, lien « Mes séances perso (n) »)
  → Ma semaine → « Autour du JJB » (JJB fait, chrono, échauffement, récup) → Tous les exercices / Historique.
- **Catalogue** : 73 exercices `catalog: true` (≈45 de salle : presses, leg extension/curl, adducteurs, poulies,
  chest press, tirages, rameur, vélo, traîneau… ; ≈28 au poids du corps). Nouvelle famille « Bras ».
  Le générateur, l'échauffement et « Changer d'exercice » les ignorent : la séance du jour reste pensée pour le JJB.
- **Matériel** : « Salle de sport (machines, poulies) » (`salle`) ; les machines le demandent.
- **Séance perso** : champ `place` (`salle` | `pdc`), deviné pour les anciennes (aucun matériel → poids du corps).
  `catalogFor(place)` : salle = tout, poids du corps = sans matériel ; exercices retirés exclus.
- **Choix plein écran** (`expicker.js`) : recherche sans accents, familles en puces, « Ajouter / Ajouté »,
  « Terminé · n ajoutés ». Remplace les deux menus déroulants (séance du jour et séance perso).
- Chaque nouvel exercice a son personnage animé ; accessoires de salle dessinés (siège, dossier, poulie et câble,
  rameur, vélo, tapis, box, traîneau, médecine-ball, roulette).

## Tests
- `tests/catalog.test.js` : catalogue, matériel salle, générateur sans catalogue, `catalogFor`, recherche.
- `tests/templates.test.js` : lieu gardé / deviné.
- `tests/figure.test.js` : une animation par exercice, rien sous le sol.
- Navigateur `t_seance124` (iPhone 13 et SE) ; `t_addex`, `t_templates`, e2e adaptés au choix plein écran.
