# Fiche perso dans la bibliothèque — design

## But
En ouvrant un exercice dans la bibliothèque, voir ce que tu as déjà fait dessus.

## Comportement
- `exerciseFacts(history)` (history.js) : pour chaque exercice déjà fait, le record
  (texte de « Mes records ») et sa date, la dernière fois (date et séries : « 6 · 6 · 5 »,
  « 5×82,5 · 4×82,5 kg », « 45 s ») et le nombre de séances. Calculé une fois par affichage.
- Dans le détail de l'exercice, sous la phrase BJJ : un encadré « Record : … (1 déc.) »,
  « Dernière fois (10 déc.) : … », « Fait sur 2 séances ». Rien pour un exercice jamais fait.
- La note d'exercice (« Ta note : … ») s'affiche aussi dans la bibliothèque.

## Tests
- Unitaire : `tests/history.test.js` (fiche exercice).
- Navigateur : fiche des tractions, rien pour la planche, pas de débordement.
- e2e : au moins une fiche après les séances du parcours.
