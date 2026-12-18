# Sons d'interface (étape 66)

## Problème
Le son n'était autorisé qu'au démarrage d'une séance ou à l'ouverture d'un coffre (règle des navigateurs : pas de son avant un appui). Le reste de l'appli était muet.

## Règles
- Le contexte audio se prépare au tout premier appui, n'importe où (pointerdown, touchend, keydown).
- Sons courts (moins de 0,4 s), définis dans `SFX` / `sfxNotes` (rewards.js) :
  - `nav` : changement d'onglet ;
  - `toggle` : choix (chips), porter un titre ;
  - `tap` : tout autre bouton, très discret ;
  - `check` : série validée ; monte d'un demi-ton à chaque série de la séance (combo), plafonné à une octave ; remis à zéro au démarrage d'une séance ;
  - `coin` : achat d'un titre ;
  - `tick` : le compteur d'XP qui défile (au plus un tic toutes les 55 ms).
- Les boutons qui ont leur propre son (série validée, fin du chrono, boutique) ne jouent pas en plus le `tap`.
- Réglage « Sons » : Activés (par défaut) ou Coupés. Coupe sons d'interface et jingles ; les bips du minuteur restent.
