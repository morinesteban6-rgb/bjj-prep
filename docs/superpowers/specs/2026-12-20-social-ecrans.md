# Étape 114 : social en 3 écrans, posts en cartes

## Pourquoi
L'onglet Feed empilait tout sur une page (classement, défis, amis, code, fil). L'utilisateur l'a jugé peu intuitif.

## Ce qui change
- Barre du haut : un menu déroulant (Amis, Découverte, Classements) et un bouton « amis » avec une pastille indiquant les demandes reçues.
- Fil (Amis ou Découverte) : bandeau « demandes d'amis » et bandeau « défi », carte de partage, invitation si on n'a pas encore d'amis, puis les posts.
- Post = carte : avatar (initiale entourée de la couleur de la ceinture, qui deviendra la photo à l'étape 115), pseudo, heure et ceinture, titre (`postView`), jusqu'à 4 chiffres clés, puis Oss.
- Classements : chips, podium, ta place et défis, sur leur propre écran.
- Mes amis : demandes, recherche (sans accents ni majuscules, `friendMatches`), liste avec relance « Flemme » intégrée, « Inviter un ami », ajout par code.

## Tests
- `tests/social.test.js` : `postView` (séance, cours, compétition, ceinture, flamme) et `friendMatches`.
- Navigateur : t_social, t_friend, t_duel, t_flemme, t_feed (iPhone 13 et SE).
- e2e : titre d'un post et recherche d'amis.
