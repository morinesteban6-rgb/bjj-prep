# Étape 60 — Fonds de case à débloquer

La collection passe de 8 à 12 objets : après les kimonos et bandeaux (ordre inchangé, donc rien ne bouge
pour qui a déjà ouvert des coffres) viennent 4 fonds de case derrière le personnage :
soleil levant, éclairs, tatami, trame bleue. Dessinés en CSS (`[data-bg=…]`), posés par `setFigureBg`
sur la case du personnage en séance, dans la bibliothèque, dans « Ma tenue » et dans les célébrations.
Pas de fond derrière le petit coach de l'écran Séance (il n'a pas de case).
« Ma tenue » affiche une ligne « Fond » (Classique + fonds débloqués) dès le premier fond obtenu.

Tests : chests.test.js (ordre conservé, fond refusé tant qu'il n'est pas débloqué), t_bg.js, étape e2e.
