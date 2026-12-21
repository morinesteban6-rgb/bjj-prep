# Étapes 133-134 : design en verre et fonds d'écran premium

L'utilisateur a choisi le design en verre avec le fond gris (maquette « ceinture blanche ») pour la version finale. Il veut aussi des fonds aux couleurs premium, à vendre dans la boutique.

## 133 : verre
- Fond d'écran : `body::before`, deux taches floues (`--w1`, `--w2`) sur une base (`--w0`). Par défaut gris : #1a1f2c / #55657f / #3a4660.
- Cartes : verre teinté sombre `rgba(8, 10, 20, .4)` avec un léger reflet blanc, `backdrop-filter: blur(26px)`, liseré clair. `--surface-2` et `--line` deviennent translucides.
- `--surface` reste opaque pour les feuilles et les dialogues. `--muted` passe à #c9cbe6.
- La barre du bas flotte (pilule arrondie, 12 px des bords).
- Test de lisibilité : la carte posée sur la tache la plus claire donne au moins 7:1 pour le texte et 4.5:1 pour le texte secondaire.

## 134 : fonds dans la boutique
- Un thème = un fond d'écran (`w0`, `w1`, `w2`) plus accent, anneaux et textes. `applyTheme` ne touche plus `--surface-2` ni `--line`, pour que le verre reste translucide.
- Les 10 anciens thèmes gardent leurs ids (rien n'est perdu) et s'appellent « Fond … ».
- 8 nouveaux : Lave et Émeraude (rare) ; Aurore boréale, Améthyste et Glacier (épique) ; Holographique, Champagne et Cosmos (légendaire). Leurs couleurs sont choisies pour passer le test de lisibilité.
- Les fonds du perso (kind 'bg') s'appellent maintenant « Décor … » et leur onglet « Décors », pour ne pas les confondre avec les fonds d'écran.
- Pyramide des raretés gardée : 24 / 23 / 22 / 9 (la borne des légendaires passe à 10).
