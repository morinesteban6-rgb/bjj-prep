# Export en tableur (CSV) — design

**But :** analyser ses données dans Excel, Numbers ou Google Sheets.

- `toCsv(historique, mats)` (backup.js) : en-tête puis une ligne par série de prépa (date, exercice, n° de série, répétitions, charge, unité, secondes) et une par entraînement de JJB (type, minutes, rounds, soumissions, victoires, défaites, médaille, notes), triées par date.
- Format français : point-virgule, virgule décimale, guillemets doublés si besoin, BOM UTF-8 pour les accents.
- Écran Sauvegarde : bouton « Exporter en tableur (CSV) » (téléchargement `bjj-prep-tableur-AAAA-MM-JJ.csv`). Ce fichier ne sert pas à réimporter : la sauvegarde JSON reste la référence.
