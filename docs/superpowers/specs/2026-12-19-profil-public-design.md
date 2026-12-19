# Étape 78 : fiche publique d'un ami

## But
Toucher un partenaire dans le classement (ou son nom, sa pastille dans le fil) ouvre sa fiche : de quoi se comparer et se motiver, sans rien de privé.

## Contenu
`friendProfile(stats, semaine)` (social.js) transforme ses chiffres publics (`profiles.stats`, voir étape 76) en textes :
- personnage en tenue (`stats.outfit`) et ceinture, en pose de victoire ;
- « Ceinture bleue, 2 barrettes », barre de progression, XP total ;
- « Flamme de 12 jours (record 30) » ou « Pas de flamme en ce moment » ;
- sa semaine : XP, jours actifs, temps de tatami (à zéro si ses chiffres datent d'une semaine passée) ;
- médailles gagnées (noms tirés de `MEDALS`, identifiants inconnus ignorés) ;
- « 12 cartes de techniques, dont 3 rares et 1 épique » : le nombre seulement, jamais le nom des techniques.

Jamais : poids, taille, notes, zones sensibles (ils ne sont pas dans `stats`).

Sa propre fiche affiche « C'est ce que voient tes amis » avec le rappel de ce qui reste privé.

## Écran
`<dialog id="friendSheet">` ouvert en modal (`showModal`) : feuille qui monte du bas, fond flouté. Fermer : bouton « Fermer », Échap, ou toucher le fond. Le focus va sur le nom (pas sur « Fermer ») ; les lignes du classement sont atteignables au clavier (Entrée), avec `preventDefault` pour que l'Entrée n'actionne pas aussitôt « Fermer ».

## Tests
tests/social.test.js (textes de la fiche, semaine passée, profil vide), test navigateur à deux téléphones (fiche de Léa vue par Tom, rien de privé, sa propre fiche, Échap, clavier), étape e2e.
