# Flamme du jour (étape 54)

Demande : rendre l'appli addictive ; choix « série de jours + flamme ». La règle reste saine :
on ne pousse pas à s'entraîner tous les jours.

## Règle (streak.js, `dayStreak`)
- Un jour compte s'il y a une activité (séance de prépa ou entraînement de JJB).
- Un jour de repos prévu (jours de prépa choisis, ni prépa ni JJB ce jour-là) compte aussi,
  sans coûter de gel.
- Un jour raté prend un gel s'il en reste ; sinon la flamme s'éteint.
- Gels : 1 au départ, +1 tous les 3 jours actifs, 2 en réserve au plus.
- Aujourd'hui ne casse jamais la flamme : la journée n'est pas finie.
- `flameTier` : taille de la flamme (1 j, 3 j, 7 j, 30 j : cœur bleu).

## Écran Séance
Première case : la flamme dessinée à l'encre (grandit avec la série, vacille une fois la
journée gardée), le nombre de jours, une phrase selon l'état (à allumer, à garder, repos
prévu, gardée), les gels en réserve.

## Tests
tests/streak.test.js (série, gel, gains de gel, repos prévu, tailles) ; navigateur iPhone 13
et SE ; e2e.
