# Étape 73 : cartes de techniques

## But
Donner envie de noter ce qu'on travaille au tatami : chaque technique notée devient une carte à collectionner, qui monte de rareté à force d'être travaillée.

## Règles
- Une carte par technique (même clé que le carnet : sans accents ni majuscules).
- Rareté selon le nombre d'entraînements où elle est notée : Commune dès 1, Rare à 3, Épique à 6, Légendaire à 10.
- Famille devinée d'après le nom (Sortie, Soumission, Passage, Balayage, Projection, Garde, Contrôle, sinon Technique), avec une icône.
- Rien n'est enregistré : tout est recalculé à partir des notes, donc corriger une note corrige la carte.

## Écran
- « Mes cartes » (ancien écran Techniques), ouvert depuis le Profil par « Mes cartes de techniques (n) ».
- En-tête de collection : « 12 cartes, 3 rares, 1 épique ».
- Grille de deux colonnes ; une carte ouverte prend toute la largeur et garde « À revoir » et l'historique des notes.
- Cadres : Commune trait discret, Rare violet clair, Épique dégradé violet-rose, Légendaire or avec reflet (coupé si l'utilisateur réduit les animations).

## Fête
- Après l'enregistrement ou la correction d'un entraînement : une fenêtre par carte qui monte (« Carte Rare ! »), une seule pour les nouvelles cartes (« Nouvelle carte ! » ou « 3 nouvelles cartes ! »), après les autres fêtes. Jingle propre aux cartes.

## Fichiers
cards.js (nouveau), profile.js, mat.js, rewards.js, styles.css, index.html, sw.js, tests/cards.test.js.
