# Étape 57 — Le personnage, coach de l'écran Séance

Le conseil du jour (#sessionReason) était déjà une bulle de BD sans personne pour la dire.
Le personnage (ceinture et tenue de l'utilisateur) se tient maintenant à gauche de la bulle :
- en garde, qui sautille (FIGURE_COACH, pas de 650 ms) ;
- bras levés en V une fois la journée validée (FIGURE_COACH_HAPPY), même règle que la flamme.
L'animation s'arrête dès qu'on quitte l'écran Séance, et reste fixe si « réduire les animations » est activé.
`animateFigure` accepte une liste de poses et des options (stepMs, viewBox).

Tests : figure.test.js (poses du coach, durée de pas), t_coach.js (iPhone 13 et SE), étape e2e.
