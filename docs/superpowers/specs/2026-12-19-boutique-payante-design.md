# Boutique payante (étape 88)

## But
Acheter des pièces avec de l'argent réel pour aller plus vite dans la boutique, sans casser la
progression gratuite (étape 87 : 1 pièce pour 2 XP, légendaire à 8 000 pièces).

## Packs
| Pack | Pièces | Prix | Bonus vs 0,99 € |
|---|---|---|---|
| p1000 | 1 000 | 0,99 € | – |
| p2500 | 2 500 | 1,99 € | +26 % |
| p7000 | 7 000 | 4,99 € | +39 % |
| p15000 | 15 000 | 9,99 € | +49 % |
| p32000 | 32 000 | 19,99 € | +58 % |

Le serveur (`supabase/functions/_shared/coins.mjs`) est la seule source des prix : le client
n'envoie que l'identifiant du pack.

## Parcours
1. Profil > Boutique > « + » ou onglet « Pièces ».
2. Il faut un compte (les pièces suivent la personne) ; sinon bouton « Créer mon compte ».
3. Case obligatoire : renonciation au droit de rétractation (contenu numérique livré tout de
   suite, art. L221-28). Moins de 18 ans : case « un parent est d'accord » en plus.
4. `create-checkout` vérifie le jeton, crée une session Stripe Checkout (EUR, `client_reference_id`
   = utilisateur) et renvoie l'URL.
5. Stripe appelle `stripe-webhook` (signature HMAC vérifiée, tolérance 5 min). L'achat est inscrit
   dans `coin_purchases` (unique par session : un webhook rejoué ne crédite pas deux fois).
   Un remboursement (`charge.refunded`) marque la ligne `refunded` : les pièces disparaissent.
6. Retour `?achat=ok` : l'app relit `my_coins()` jusqu'à voir le nouveau total et fête
   « +N pièces ! ». `?achat=annule` : simple message.

## Règles
- Jamais de coffre payant : les pièces achetées ne servent qu'à acheter un objet précis
  (pas de loot box payante).
- La table n'est lisible que par son propriétaire, et seul le service (webhook) écrit.
- `PAY_ENABLED = false` dans `pay.js` tant que Stripe, les secrets et les CGV ne sont pas prêts :
  l'onglet affiche « Bientôt ».

## Limites connues
Les achats d'objets restent calculés sur le téléphone (comme avant) : quelqu'un de bricoleur
peut se donner des pièces gratuites en local. Les pièces payées, elles, sont comptées par le
serveur. Déplacer l'inventaire côté serveur sera une étape à part.
