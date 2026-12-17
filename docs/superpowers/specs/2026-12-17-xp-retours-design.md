# Étape 55 — XP animée et retours satisfaisants

## But
Rendre la fin de séance et chaque série gratifiantes, sans pousser au surentraînement.

## Ce qui change
- `xpReward(before, after)` (rewards.js) : XP gagnés, ceinture avant/après, passage de barrette, remplissage de barre.
- Fin de séance : carte « Séance validée ! » avec compteur +XP animé, barre qui se remplit, barrette atteinte, confettis (canvas, 1,4 s).
- Chaque série validée : vibration courte, petit « pop » sonore si l'audio est actif, onomatopée manga (OSS !, BAM !…) 0,7 s.
- `prefers-reduced-motion` : pas de compteur animé, pas de confettis ni d'onomatopée.

## Tests
- Unitaires : `xpReward`, `onomatopoeia` (tests/rewards.test.js).
- Navigateur : t_xp.js (iPhone 13 et SE), étape e2e.
