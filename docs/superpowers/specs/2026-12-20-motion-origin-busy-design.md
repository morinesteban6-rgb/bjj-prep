# Étape 108 : fenêtres qui sortent du bouton, bouton qui devient une barre

## Origine
Vidéo partagée par l'utilisateur : « le menu qui sait d'où il vient » et « le bouton qui devient une barre ».

## Fenêtres
- `motion.js` retient le dernier toucher (pointerdown). Quand une fenêtre `.grows` apparaît (`hidden` retiré, ou `open` ajouté sur un `<dialog>`), elle s'agrandit depuis ce point (`transform-origin`), de 12 % à 100 % en 0,42 s.
- `growOrigin(toucher, rect, maintenant)` : point relatif à la fenêtre, ramené sur ses bords ; null si le toucher a plus de 700 ms (ouverture par le code) : pas d'animation spéciale.
- Fenêtres concernées : recherche d'aliment, Premium, fiche d'un ami.

## Bouton → barre
- `setBusy(btn, on)` pose ou retire `aria-busy="true"` (lu aussi par les lecteurs d'écran).
- En CSS, le bouton occupé se resserre (`clip-path`) en une barre de 10 px aux bouts ronds, avec un reflet qui la parcourt ; le texte est masqué. Il reprend sa forme à la fin.
- Boutons concernés : connexion / création de compte / nouveau mot de passe, « Synchroniser », enregistrement du pseudo, ajout d'un ami.
- `.btn` garde au repos un `clip-path` large (-40 px) pour ne pas couper les ombres et pouvoir s'animer.
- Mouvement réduit : pas d'agrandissement ; barre fixe sans reflet.

## Tests
`tests/motion.test.js`, e2e étape 108, test navigateur t_motion (origine de la recherche d'aliment, barre pendant une connexion lente).
