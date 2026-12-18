# Boutique de titres (étape 65)

## But
Quand les 16 objets des coffres sont débloqués, les coffres suivants ne doivent pas devenir inutiles.

## Règles
- Pièces = coffres gagnés − nombre d'objets (UNLOCKS) − pièces dépensées, jamais négatif.
- 8 titres (`TITLES`, 2 à 8 pièces). Acheter un titre le porte aussitôt.
- Un titre acheté se porte ou se retire sans repayer ; un seul titre porté à la fois.
- Le titre porté s'affiche sous le nom de la ceinture, « entre guillemets ».
- `sanitizeChests` ignore les titres inconnus, recalcule `spent` à partir des titres possédés et refuse un titre porté non possédé.

## Interface
Carte « Boutique » dans Profil, après la collection : verrouillée tant que la collection est incomplète, sinon solde de pièces et liste de boutons (prix, « Porter », « Porté »), prix grisé si trop cher.
