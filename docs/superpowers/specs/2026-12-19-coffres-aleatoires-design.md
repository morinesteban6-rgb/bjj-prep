# Étape 85 : coffres aléatoires et coffre du jour

Demande : tous les cosmétiques s'obtiennent dans les coffres. Un coffre gratuit chaque jour. Les légendaires sont ultra rares (ou s'achètent), les épiques un peu moins rares, etc.

## Tirage (chests.js)
- `CHEST_ODDS` : commun 60 %, rare 28 %, épique 10 %, légendaire 2 %.
- `rollChest(s, rng)` tire une rareté, puis un objet de cette rareté que le joueur n'a pas encore. Si toute la rareté est déjà possédée, le coffre donne la moitié du prix en pièces (`s.coins`).
- `openChestState(s, { daily, today, rng })` ouvre le coffre et met l'objet porté tout de suite. Une couleur rare est appliquée au perso dans profile.js.
- Le coffre du jour (`s.daily` = date du dernier pris) : un par jour, jours de repos compris, sans rien à faire pour l'avoir. Il ne compte pas parmi les coffres gagnés.
- `s.items` : objets sortis des coffres. Pour un ancien joueur, ce sont les premiers objets de UNLOCKS (ils sortaient dans l'ordre). `s.opened` n'est plus plafonné : les coffres gagnés en trop redeviennent des coffres à ouvrir au lieu de pièces.
- Pièces : 1 pour 20 XP, plus les doublons, moins les achats.

## Interface
- La carte coffre annonce le coffre du jour, le nombre de coffres gagnés, la collection (x/43) et les chances par rareté.
- Pendant le suspense, la lueur du coffre a déjà la couleur de la rareté. La fête affiche « Rare ! », « Épique ! » ou « Légendaire ! » dans sa couleur, et les épiques et légendaires jouent la fanfare.
- Un point doré apparaît sur l'onglet Collection (et sur Profil) quand un coffre attend.
