# Étape 19 — Partager ma semaine

Décidé en autonomie (l'utilisateur a demandé de continuer sans validation).

- Profil, carte de la série : bouton « Partager ma semaine ».
- `shareWeekData(state, history, mats, today)` (share.js) : semaine en cours (du lundi à aujourd'hui) — séances de prépa, entraînements de JJB, temps de tatami, rounds, soumissions placées — plus la ceinture BJJ Prep et la série.
- `drawShareImage` dessine une image 1080 × 1350 (format portrait des réseaux) aux couleurs tatami, polices de l'appli. Tout est fait dans le téléphone : aucune donnée n'est envoyée nulle part, l'utilisateur choisit où partager (menu de partage), sinon l'image est téléchargée.
