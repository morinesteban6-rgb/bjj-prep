# Étape 86 : « ! » des raretés, roulette d'ouverture, garantie

Demande :
- Les raretés derrière un petit cercle « ! » en haut à droite de la carte coffre.
- Une roulette qui tourne à l'ouverture (commun, rare, épique, légendaire), qui tombe parfois exprès à côté du légendaire pour donner un commun.
- Des raretés qui donnent envie de revenir.

## Choix
- **Le tirage reste honnête.** Le résultat est tiré d'abord avec les chances affichées (`rollChest`). La roulette (`wheelStrip`) ne fait que l'animer. Le « juste à côté » est purement visuel : pour un résultat qui n'est pas légendaire, une fois sur trois la bande s'arrête au bord de la case, juste à côté d'une case dorée. Il n'arrive jamais quand le tirage est légendaire. Les pourcentages derrière le « ! » sont donc vrais.
- **Garantie (`PITY`)** : un épique ou mieux au plus tard au 10e coffre, un légendaire au plus tard au 50e. Les compteurs `sinceEpic` et `sinceLegend` sont gardés dans les coffres. La carte affiche « Légendaire garanti dans N coffres ».
- **Fenêtre du « ! » (`oddsPanel`)** : pour chaque rareté, les chances et la collection possédée (x/y), plus la garantie et la règle des doublons.

## Roulette (`spinWheel`)
- 36 cases, dont 3 légendaires qui défilent avant l'arrêt. Arrêt sur la case 31, avec un léger décalage dans la case.
- 4,2 s, décélération quartique, un tic à chaque case. Le coffre s'ouvre en fond avec le roulement de tambour.
- À l'arrêt, la case grossit. « Rare ! », « Épique ! » ou « Légendaire ! » s'affiche dans sa couleur, ou « Juste à côté du légendaire ! » avec un petit son qui descend. Puis la fête habituelle.
- Si l'utilisateur réduit les animations : pas de roulette, le résultat s'affiche directement.
