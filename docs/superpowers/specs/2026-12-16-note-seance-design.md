# Note de séance — design

## But
Garder un mot sur une séance de prépa (douleur, forme, record, réglage) et le retrouver.

## Comportement
- Écran de fin : champ « Une note sur la séance ? (facultatif) » sous le ressenti,
  200 caractères au plus. Enregistré au fil de la frappe dans la séance en cours
  (survit à un rechargement ou au choix du ressenti).
- À l'enregistrement : `entry.note` (texte nettoyé) si non vide.
- Historique : la note s'affiche dans le détail de la séance ; la recherche la trouve.
- Sauvegarde : gardée à l'import (texte de 200 caractères au plus, sinon ignorée).
- Tableur : dans la colonne « notes », sur la 1re ligne de la séance seulement.

## Tests
- Unitaire : `tests/backup.test.js` (note de séance).
- Navigateur : saisie, ressenti, rechargement, enregistrement, affichage, recherche.
- e2e : note gardée à l'import.
