# Étape 126 : quitter en pleine séance

Demande : pouvoir quitter une séance en cours avec un bouton et un « Tu es sûr ? ».

- Bouton discret « Quitter la séance » en bas de l'écran pendant l'exercice, le repos et le chrono
  (pas sur le bilan, qui a déjà Enregistrer / Supprimer).
- Fenêtre « Quitter la séance ? » (`quitChoices`) :
  - aucune série faite : « Quitter sans enregistrer » ou « Continuer la séance » ;
  - au moins une série : en plus, « Finir ici et enregistrer », qui ouvre le bilan de fin de séance.
- Quitter sans enregistrer efface la séance en cours et revient à l'onglet Séance.
- Tests : unitaire `quitChoices`, e2e, navigateur (iPhone 13 et SE).
