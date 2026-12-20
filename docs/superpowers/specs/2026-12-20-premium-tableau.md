# Étape 111 : page Premium en tableau (v0.111.0)

- `paywallRows()` (premium.js) : ligne « Séances, ceinture, coffres et amis » gratuite, puis un rang par avantage
  de `PREMIUM_PERKS` ; `free`/`premium` valent true, false ou une quantité (« 3 » / « 30 », « 2 000 », « 4 »).
- Rendu : grille à 3 colonnes (role table/row/cell), colonne Premium encadrée et teintée à la couleur du thème,
  l'avantage demandé surligné avec son explication. Pas de chiffre marketing inventé.
- Tests : unitaire (premium-perks.test.js), navigateur t_premium (en-têtes, 9 lignes, explication), e2e.
