# Étape 132 : interface allégée

Demande : rendre l'affichage plus aéré et plus pro sans retirer aucune fonction.

## Audit (iPhone SE, données remplies)
- Réglages : 17 cartes et 63 boutons à la suite, 5 300 px de haut.
- Version « v0.x » dans chaque en-tête : elle coupait les titres longs sur deux lignes (« Entraînement JJB », « Chrono de rounds »).
- Séance : « Autour du JJB » en 4 grosses tuiles et 2 boutons.
- Profil : cinq niveaux de force affichés même quand rien n'est évalué.
- Champs taille / poids avec un simple « — » en placeholder.

## Changements
- Réglages : chaque carte devient une ligne `details.set-item` repliée. La ligne montre le titre et, en dessous, la valeur choisie (`renderSetValues`, appelée par `renderSettings`). « Installer l'appli » suit le même modèle. Premium et compte restent visibles.
- Version déplacée en bas des réglages (`#version.app-version`).
- Séance : `.jjb-links`, une carte-liste avec chevrons. Les ids (#matBtn, #roundsBtn, #warmupBtn, #cooldownBtn, #histBtn) ne changent pas.
- Profil : les groupes non évalués vont dans `details.level-more` (« N groupes pas encore évalués »).
- Placeholders : « ex. 178 », « ex. 75 », « ex. 73 ».

## Tests
- Navigateur : t_light (lignes repliées, valeur mise à jour au clic, version, carte-liste, groupes repliés).
- Les tests qui remplissent les réglages ouvrent les lignes d'abord.
- e2e : assertion Étape 132.
