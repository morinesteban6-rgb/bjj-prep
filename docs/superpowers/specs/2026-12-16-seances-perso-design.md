# Mes séances perso — design

## But
Comme les séances perso des applis de muscu : construire sa propre séance
(exercices, ordre, séries, répétitions ou secondes), l'enregistrer et la relancer en un clic.

## Données
- `bjjprep.templates` : `[{ id: 'tpl-<horodatage>', name, items: [{ id, sets, amount }] }]`.
- Nom 1 à 40 caractères ; 1 à 20 exercices connus ; séries 1 à 10 ;
  répétitions 1 à 100 ou secondes 5 à 600 ; 30 séances au plus. Tout ce qui est
  abîmé est ignoré (`cleanTemplates`).
- Sauvegarde : exportée, importée (celles du téléphone gagnent sur un même id),
  effacée avec « Tout effacer ».

## Écrans
- Accueil : bouton « Mes séances perso » (si l'app est configurée).
- « Mes séances » : une carte par séance (nom, nombre d'exercices, durée estimée,
  liste des exercices), « Lancer », « Modifier », « Supprimer » ; « Créer une séance ».
- « Ma séance » (éditeur) : nom, une carte par exercice avec deux petits compteurs
  (séries, répétitions ou secondes, pas de 5 s), monter / descendre / retirer, liste
  d'ajout groupée par famille (exercices faisables avec ton matériel, pas déjà dans la
  séance), durée estimée. Le retour ramène à la liste.
- Un chiffre tapé est corrigé sur place sans redessiner la liste (le toucher suivant
  n'est pas perdu).

## Séance lancée
- `templateSession` → `customSession` (partagé avec « Refaire ») : type `complete`
  pour le repos (selon le réglage « Repos entre les séries »), libellé = nom de la
  séance, charges reprises de la dernière fois. Compte comme une séance de prépa.

## Tests
- Unitaires : `tests/templates.test.js`, `tests/backup.test.js`.
- Navigateur : création, refus sans nom ou sans exercice, compteurs, ordre, modification,
  retour, lancement, refus si séance en cours, suppression (iPhone 13 et SE).
- e2e : créer puis supprimer une séance.
