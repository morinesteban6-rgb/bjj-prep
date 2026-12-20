# Étape 118 : bouton « Poster » avec trois choix

## Demande
« Un bouton pour poster. Quand on appuie, des choix : poster la dernière séance, le dernier succès, ou libre. »

## Ce qui change
- Le rond « + » devient une pilule « + Poster » (icône et texte) en bas à droite du fil. La bulle en haut s'appelle aussi « Poster ».
- Un appui ouvre « Que veux-tu poster ? » avec trois grosses cartes :
  - **Ma dernière séance** (prépa ou JJB des 7 derniers jours) : titre et « il y a 1 h », badge « Nouveau ». Grisée si elle est déjà postée ou s'il n'y a pas de séance.
  - **Mon dernier succès** : d'abord ceinture ou barrette, puis flamme (le palier le plus haut), puis médaille. Le premier pas encore posté est proposé. Sinon la carte est grisée avec une explication.
  - **Post libre** : photo et/ou texte.
- Ensuite vient l'écran de création. Il montre ce que tu postes (titre et chiffres), puis les photos, la légende, qui voit et « Poster ». La flèche ramène aux choix, la croix ferme.
- Un post libre peut être juste un texte.
- Le message bref du bas remonte au-dessus du bouton quand celui-ci est affiché.

## Tests
- Unitaires : `postChoices` (nouveau, déjà posté, rien ; ordre des succès), `composerReady` avec texte seul.
- Navigateur : t_story (cartes grisées sans séance, texte seul, retour, post libre photo), t_feed (carte séance « Nouveau » puis post), t_postphoto.
- e2e : `postChoices`.
