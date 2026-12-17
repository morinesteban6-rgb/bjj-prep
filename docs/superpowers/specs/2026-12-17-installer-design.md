# Installer l'appli (étape 48)

## But
Beaucoup ne savent pas qu'une appli web s'installe sur l'écran d'accueil. Une carte
« Installer l'appli » en haut des Réglages l'explique selon le téléphone.

## Comportement
- `installMode({ua, standalone, prompt, touch})` renvoie :
  - `installed` : l'appli tourne déjà en plein écran → la carte est cachée ;
  - `ios` : iPhone / iPad (y compris l'iPad qui se dit Mac, repéré par l'écran tactile)
    → les étapes Safari (Partager puis « Sur l'écran d'accueil ») ;
  - `prompt` : le navigateur a proposé l'installation (`beforeinstallprompt`)
    → bouton « Installer BJJ Prep » qui ouvre la fenêtre du système ;
  - `other` : conseil général (menu du navigateur).
- Le bouton ne sert qu'une fois : après la réponse, il disparaît. `appinstalled` cache la carte.

## Tests
- tests/install.test.js : les six cas de `installMode`.
- Navigateur : iPhone 13 et SE (texte iOS, pas de bouton), Pixel 7 avec un faux
  `beforeinstallprompt` (bouton, puis prompt appelé), plein écran (carte cachée).
- e2e : `installMode` et le texte de la carte.
