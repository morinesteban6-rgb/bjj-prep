# Étape 107 : « Oss » liquide

## Origine
Vidéo partagée par l'utilisateur : « le cœur liquide, il se remplit comme un verre, ça bouge, puis ça se pose ». Chez nous, c'est le bouton « Oss » du Feed (notre « j'aime »).

## Comportement
- Quand on active « Oss », le bouton redessiné reçoit `.oss-pop` : son fond reste sombre et un `::before` doré (carré arrondi à 42 %, deux fois plus large que le bouton) monte du bas en tournant. La surface ondule, l'or dépasse un peu puis se pose (1,1 s).
- Le texte passe du clair au foncé quand l'or arrive au milieu, puis le bouton fait un petit rebond.
- Mouvement réduit : le bouton devient doré tout de suite, sans liquide.
- Retirer son « Oss » : pas d'animation.

## Tests
e2e étape 107 (animation `oss-liquid` présente) ; t_feed vérifie que l'or monte puis remplit le bouton, avec des captures.
