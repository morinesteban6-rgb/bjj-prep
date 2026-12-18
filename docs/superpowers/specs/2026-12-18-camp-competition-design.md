# Étape 63 — Camp de compétition

Quand une date de compétition est réglée, les 42 jours qui la précèdent forment un « camp » avec des
missions sur toute la période (pas de pression jour par jour) :
8 séances de prépa, 10 h de tatami, 30 rounds notés, et « Pèse-toi 4 fois » si un poids visé est réglé.
- Carte « Camp de compétition » sur l'écran Séance pendant le camp (masquée avant et après).
- En affûtage (7 derniers jours), le texte demande de récupérer plutôt que de forcer.
- Chaque mission réussie donne un coffre (`chestsEarned`), qui reste acquis après la compétition.
- Recalculé à partir des données (`campStatus`), rien n'est stocké en plus.

Tests : chests.test.js (fenêtre du camp, missions, coffres), t_camp.js (iPhone 13 et SE), étape e2e.
