# Équilibre des familles — design

## But
Voir d'un coup d'œil ce que tu travailles et ce que tu négliges (comme la carte des
muscles des applis de muscu), adapté aux familles de l'appli.

## Comportement
- Carte « Équilibre » dans l'Historique, sous « Séances par semaine », cachée tant
  qu'aucune série n'a été faite sur la période.
- `categoryBalance(history, today)` : séries faites par famille (les 8 de la
  bibliothèque, dans leur ordre) sur les 28 derniers jours, aujourd'hui compris.
- Une barre horizontale par famille, une seule couleur (os), longueur relative à la
  famille la plus travaillée, le nombre écrit à droite (sert de tableau). Chaque ligne
  a un aria-label « Jambes : 8 séries ».
- Conseil : si les familles de force (jambes, poussée, tirage) totalisent au moins 12
  séries et que la moins travaillée a moins de la moitié de la plus travaillée, elle est
  mise en avant avec « Le tirage est en retard : ajoute-en à tes prochaines séances. »

## Tests
- Unitaire : `tests/summary.test.js` (équilibre des 4 dernières semaines).
- Navigateur : 8 lignes, longueurs, conseil, pas de débordement sur SE.
- e2e : carte visible avec 8 lignes.
