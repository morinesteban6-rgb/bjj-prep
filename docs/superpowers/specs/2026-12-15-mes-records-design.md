# Mes records — design

**But :** une liste de ses meilleures performances, exercice par exercice, comme dans les applis de muscu.

- `personalRecords(historique)` (history.js) : pour chaque exercice fait, la meilleure performance selon la mesure déjà utilisée par la courbe de progression (`seriesFor`/`bestOf` : charge max avec le plus de répétitions à égalité, sinon répétitions max ou durée tenue), la date où elle a été faite (la première fois en cas d'égalité) et le nombre de séances. Triée par nom.
- Profil, carte « Niveaux de force » : bouton « Mes records (N) » s'il y en a, vers l'écran « Mes records » (retour vers le Profil).
