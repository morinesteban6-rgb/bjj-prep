# Design manga / BD (étape 52)

Demande : le look « tatami » (noir chaud, rouge) faisait trop « IA ». Choix de l'utilisateur :
style manga / BD.

## Système
- Couleurs : papier blanc `#ffffff` sous une trame de points grise, encre `#000000`,
  rouge d'action `#e4002b` (boutons principaux, jamais du texte), jaune `#ffe14d` (cartouches,
  choix actifs, onglet actif), bleu kimono `#1d3bff` (progression).
- Polices : Bangers (lettrage BD, OFL) pour titres et boutons ; Barlow Condensed pour les
  chiffres (chasse fixe, le chrono ne bouge pas) ; Barlow pour le texte.
- Cases : trait d'encre de 3 px, coins presque droits, ombre dure décalée. Un bouton
  « s'enfonce » dans son ombre quand on appuie.
- Signatures : la raison du jour est une bulle du coach ; les titres de blocs sont des
  cartouches jaunes inclinés ; repos et chrono sont entourés de traits de vitesse ; les
  fêtes sont un éclat jaune en rayons.
- Logo : ceinture bleue à l'encre sur éclat jaune ; icônes PNG régénérées.

## Tests
design.test.js vérifie l'encre, le papier, la police BD, le manifeste et le logo.
