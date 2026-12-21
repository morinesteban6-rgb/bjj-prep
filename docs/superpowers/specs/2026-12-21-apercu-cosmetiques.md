# Étape 135 : aperçu des cosmétiques

Demande : des boutons « Aperçu » pour les cosmétiques de la boutique.

- `preview.js` : `previewMode(item)` renvoie 'app' pour un fond d'écran, 'sheet' pour le reste, null sans objet. `previewCanBuy(item, owned, coins)` renvoie 'buy', 'poor', 'owned' ou 'premium'.
- Fiche (`dialog#previewDlg`, en verre) : le perso en grand avec l'objet (`shopPreview`), le nom, la rareté, Acheter (en deux temps) et Fermer. Pour une victoire, le perso alterne repos et célébration toutes les 900 ms. Toucher hors de la fiche ou Échap la ferme.
- Fond d'écran : `applyTheme(id)` sur toute l'appli, avec une barre de verre en haut (`#previewBar`) qui propose Acheter et Fermer. Fermer, changer d'onglet ou acheter remet le fond porté.
- `purchaseCosmetic(id)` (profile.js) est l'achat partagé par la boutique et l'aperçu.
- Le bouton « Aperçu » n'apparaît que sur les objets pas encore possédés (y compris les tenues Premium).
- Tests : tests/preview.test.js (unitaires), t_preview (navigateur), assertion e2e.
