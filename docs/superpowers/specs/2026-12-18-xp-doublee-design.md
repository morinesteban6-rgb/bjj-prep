# XP doublée surprise (étape 72)

- `isBonusDay(date)` : tirage à partir de la date seule (`seededRandom('xp2#' + date) < 1/6`), à partir du 2026-12-18. La date seule décide : changer ses réglages ne change pas les points passés, et les points gagnés avant le lancement ne bougent pas.
- Un jour doublé, chaque séance de prépa et chaque entraînement de JJB rapportent deux fois leurs XP (`gameState`). Les défis gardent leurs points habituels.
- Révélation : à la première ouverture de la journée, une fête « Surprise : XP doublée ! » avec son jingle (`bonusToShow`, clé `bjjprep.bonusSeen`). Pas d'annonce ni de pastille un jour de repos prévu : rien ne pousse à s'entraîner un jour de repos.
- Pastille dorée « XP ×2 aujourd'hui » qui scintille en haut de la carte Aujourd'hui (immobile si mouvement réduit).
- La fête de fin de séance mentionne « XP doublée aujourd'hui ! ».
- Correctif au passage : la piste des anneaux du défi et du tournoi était invisible (même couleur que la tuile).
