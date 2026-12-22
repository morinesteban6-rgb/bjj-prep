# Étape 141 : tour complet de l'appli

But : regarder chaque écran comme un client (402 × 778 et 320 × 568, compte neuf et compte de 6 semaines), noter ce qui
cloche ou charge l'œil, corriger sans changer le style.

## Corrigé
- Cartes collées sur Accueil, Ceinture et Nutrition : même écart (14 px) partout. Réglages resserrés.
- Deux styles de carte (verre et bleu nuit plein) : un seul. Pas de flou sur les listes longues.
- `.card p` écrasait les marges de certains textes : lettre du programme qui débordait, titre « Comme en compét » collé.
- Bibliothèque : vignette 3D, recherche, une ligne d'infos courte.
- Historique : 10 séances puis « Voir plus » ; une recherche regarde tout.
- Premium : les prix sont au-dessus du tableau, le bouton collé en bas ne les cache plus.
- Message court (`.toast`) : fond plein (il était devenu transparent avec le design en verre), durée selon la longueur.
- Création du perso : vrai cadenas. Formulaire JJB : le type avant les détails facultatifs.
- Écriture : virgule décimale, « JJB » partout (BJJ reste dans le nom), espaces insécables.

## Images 3D
`loadSheet` : deux nouveaux essais (0,3 s puis 0,9 s) avec `?essai=N` pour éviter une vieille réponse gardée par le
téléphone ; hors connexion, repli tout de suite. Le service worker range l'image sous son adresse simple et l'affiche même
si le stockage est plein.
