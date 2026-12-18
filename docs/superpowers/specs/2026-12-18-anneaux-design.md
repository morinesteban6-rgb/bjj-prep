# Anneaux de progression (étape 69)

Signature du design premium : des anneaux qui se remplissent (animation CSS de 1,1 s, sans rebond ; rien si mouvement réduit).

- `ring.js` : `ringSvg(frac, opts)` (arc qui part du haut, part bornée entre 0 et 1, pas d'arc à 0) et `beltRingSvg(belt)`.
- Séance : l'anneau autour de la flamme montre l'objectif de la semaine (activités / objectif), avec la ligne « Semaine : x / y ».
- Défi du jour (violet, vert une fois réussi) et tournoi du mois (or, vert une fois gagné) : anneau autour de l'icône à la place de la barre.
- Profil : l'anneau de ceinture remplace la ceinture dessinée et sa barre. L'arc prend la couleur de la ceinture (liseré pour que la noire reste visible) et montre la progression vers la prochaine barrette ; au centre, le bout noir avec les quatre barrettes.
