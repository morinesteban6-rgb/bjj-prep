# Étape 100 : offres du jour

Demande : reprendre les mécaniques de la boutique d'une autre appli de sport (offres tournantes en promo,
offres réservées aux abonnés, consommables, bannières, bordures de profil, thèmes, packs de monnaie),
« retransformées à notre façon ». Mêmes mécaniques, noms et look à nous. Découpage :
100 offres du jour, 101 boosts, 102 bannières de profil, 103 cadres d'avatar, 104 thèmes de l'appli.

## Offres du jour
- Onglet « Offres », le premier et celui par défaut de la boutique.
- Chaque jour : 2 offres pour tous (commun, rare, épique ; -20, -25, -30 ou -40 %) et 2 offres Premium
  (rare, épique, légendaire ; -40 ou -50 %), jamais un objet déjà possédé, jamais deux fois le même.
- Tirées au hasard à la première ouverture du jour, puis gardées (`chests.offers`) : un achat ne fait pas
  bouger les autres offres. Nouvelles offres à minuit, avec un compte à rebours.
- « ↻ 100 » : d'autres offres pour cette section contre 100 pièces, en deux temps (« Confirmer ? »).
  Section Premium : seulement pour les membres.
- Achat en deux temps au prix réduit (arrondi à la dizaine). Le prix payé est gardé (`chests.deals`)
  pour que les pièces restent justes après rechargement ; les tirages payés aussi (`rerollSpent`).
- Fiche « i » : type d'objet et prix normal.
- Sans Premium, les offres Premium ont un bouton « Premium » qui ouvre la page d'abonnement
  (nouvel avantage « Offres Premium » sur cette page).

## Au passage
La bourse en haut de la boutique dépassait de l'écran sur iPhone SE avec beaucoup de pièces
(toute la page devenait plus large) : l'en-tête passe à la ligne.

## Tests
`tests/offers.test.js` ; navigateur `t_offers` (iPhone 13 et SE) ; étape e2e 100.
