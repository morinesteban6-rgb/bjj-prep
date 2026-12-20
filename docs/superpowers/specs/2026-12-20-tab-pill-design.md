# Étape 106 : onglets qui s'étirent, boutons qui s'écrasent

## Origine
Vidéo partagée par l'utilisateur : « l'onglet glissant (l'avant part en premier, l'arrière rattrape) » et « l'interrupteur écrasé ».

## Onglets
- `tabpill.js` ajoute une pastille `.tab-pill` (position absolue) à chaque barre `.profile-tabs` / `.feed-tabs` (Profil, Nutrition, Feed), sans toucher au code qui dessine les écrans : un MutationObserver regarde les barres ajoutées et les changements d'`aria-selected` / `hidden`.
- Une mémoire par barre (`pillKey(classes, clé data du 1er onglet)`) garde la dernière position, même quand l'écran est redessiné : la pastille part de l'ancien onglet.
- `pillTiming(from, to)` : bord avant 0,24 s sans délai, bord arrière 0,42 s après 0,06 s, avec une courbe qui dépasse un peu. La pastille s'allonge en route puis se resserre.
- Mouvement réduit : la pastille se place sans animation. Redimensionnement : la mémoire est vidée.

## Écrasement
Puces et onglets : `:active` → `scale(1.07, .9)` en 80 ms, puis retour avec un rebond (courbe qui dépasse). Rien si mouvement réduit.

## Tests
`tests/tabpill.test.js`, e2e étape 106, test navigateur t_tabpill (pastille étirée à mi-chemin, arrivée sous le bon onglet, barre Nutrition).
