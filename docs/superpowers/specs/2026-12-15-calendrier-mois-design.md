# Calendrier du mois — design

**But :** voir d'un coup d'œil les jours d'entraînement du mois, dans la carte « bilan du mois » de l'Historique.

- `monthDays({history, mats}, année, mois)` (summary.js) : `{ lead, days: [{day, date, prep, mat}] }`, semaine commençant le lundi.
- Grille 7 colonnes sous les chiffres du mois : case claire = séance de prépa, point rouge = JJB, contour = aujourd'hui. Légende en dessous, libellé accessible avec les totaux de jours.
- Affiché seulement si le mois a au moins une activité ; suit la navigation mois précédent / suivant.
