# Filtrer mes séances par type — design

**But :** retrouver vite ses entraînements de JJB ou ses compétitions quand l'historique grandit.

- Historique, au-dessus de la recherche : puces Tout / Prépa / JJB / Compét (une seule active, Tout par défaut).
- Chaque élément de la liste porte `data-kind` (`prep`, `mat`, ou `mat compet`). Le filtre se combine avec la recherche ; « Aucune séance ne correspond » s'affiche si rien ne reste.
