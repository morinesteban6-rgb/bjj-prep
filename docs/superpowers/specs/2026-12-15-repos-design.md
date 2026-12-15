# Temps de repos réglable — design

## But
Comme dans les applis de muscu, laisser choisir son temps de repos entre les
séries : court (séance plus rapide, plus cardio) ou long (récup pour pousser lourd).

## Comportement
- Réglage `restPace` : `court`, `normal` (par défaut) ou `long`, carte
  « Repos entre les séries » dans les Réglages (3 puces, sans coche).
- Le repos de base (60 s ou 90 s) est multiplié par 2/3 (court) ou 1,5 (long),
  arrondi au quart de minute, jamais sous 30 s : 60 → 45 / 90, 90 → 60 / 135.
- Les exercices sans repos (mobilité, échauffement, récup) restent à 0.
- S'applique à la séance du jour, aux « Changer d'exercice » et aux ajouts ;
  la durée estimée suit. Le chrono de repos en séance utilise la nouvelle valeur.
- Un choix inconnu (sauvegarde abîmée) revient à `normal`.

## Tests
- Unitaire : `generator.test.js` (temps de repos : court, normal ou long).
- Navigateur : choix dans les Réglages, enregistré, la séance affiche les repos changés.
- e2e : choix enregistré.
