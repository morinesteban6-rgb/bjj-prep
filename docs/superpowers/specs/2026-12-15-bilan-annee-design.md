# Bilan de l'année — design

**But :** en fin d'année, voir et partager tout ce qu'on a fait.

- `yearSummary({history, mats}, année)` (summary.js) : jours d'entraînement distincts, séances de prépa, entraînements et temps de JJB, rounds, soumissions placées, compétitions (victoires, défaites, médailles), technique la plus notée, mois le plus actif.
- `yearText(bilan, année)` : texte à partager (« Mon année 2026 avec BJJ Prep » puis une ligne par chiffre).
- Historique : carte « Mon année 2026 » sous le bilan du mois, cachée tant que l'année est vide ; bouton « Partager mon année » (menu de partage du téléphone, sinon copie dans le presse-papiers).
- `MONTH_NAMES` passe de history.js à summary.js (chargé avant).
