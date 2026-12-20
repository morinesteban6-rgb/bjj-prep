# Étape 98 : Premium et détail des nutriments

Demande : un mode Premium par abonnement qui comprend la nutrition avancée, et un écran « détail des
nutriments » (vitamines, minéraux, types de graisses…) dans la nutrition.

## Choix de l'utilisateur
- Nutrition : base gratuite (calories, macros, recherche, journal) ; Premium : scan des codes-barres,
  détail des nutriments, conseils et plan compétition.
- Prix : 4,99 € par mois ou 29,99 € par an ; 7 jours d'essai.
- Autres avantages prévus (étapes suivantes) : pièces chaque mois, tenues exclusives, stats avancées,
  programmes illimités (affichés « bientôt »).

## Premium (premium.js)
- État `bjjprep.premium` : until, plan (month, year, trial), trialUsed, test. isPremium = test ou until futur.
- STORE_BILLING = false : les abonnements passeront par Apple et Google (achats intégrés obligatoires
  pour un contenu numérique) quand l'appli sera emballée ; d'ici là « Essayer » affiche « bientôt ».
- PREMIUM_TEST_SWITCH = true : case « Test Premium » dans Réglages pour essayer. À passer à false
  avant la sortie.
- Page d'abonnement : avantages (celui demandé encadré), formules (annuel par défaut), bouton fixé en bas,
  conditions de renouvellement, « Restaurer mes achats », liens CGV et confidentialité (exigés par Apple).
- premiumGate(avantage) : ouvre la page si l'utilisateur n'est pas Premium.

## Détail des nutriments (nutrients.js)
- 30 lignes : sucres, fibres ; saturées, mono, poly ; cholestérol, sodium, sel, eau, alcool ;
  vitamines A, B1, B2, B3, B5, B6, B9, B12, C, D, E, K ; calcium, fer, magnésium, phosphore, potassium,
  zinc, sélénium, iode. Biotine et graisses trans absentes de Ciqual : pas affichées.
- % des valeurs de référence de l'adulte (règlement UE 1169/2011, annexe XIII ; fibres 25 g, EFSA).
- Sources : table Ciqual (colonnes ajoutées à data/ciqual.json, 184 Ko compressés) et Open Food Facts
  (grammes convertis en mg et µg, valeurs impossibles écartées).
- Chaque repas garde ses nutriments pour la quantité mangée (`mi`) ; totaux du jour, « - » si inconnu,
  et une note dit combien d'aliments ont le détail.

## Tests
`tests/nutrients.test.js` ; navigateur `t_premium` (iPhone 13 et SE) ; t_scan, t_scancam, t_ntips et
l'e2e activent le mode test Premium ; étape e2e 98.
