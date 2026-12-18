# Étape 74 : écran de chargement, accueil et questions de départ

## But
Une vraie première impression : plus de page noire au lancement, un accueil clair, et l'appli réglée en une minute par quelques questions au lieu de l'écran Réglages.

## Écran de chargement
- Logo et nom sur fond nuit, affichés dès le HTML (style en ligne, avant la feuille de style).
- Reste au moins 0,6 s depuis le début du chargement, puis s'efface en 0,35 s. Ne bloque jamais les touchers.

## Accueil (premier lancement seulement)
- Affiché quand rien n'est réglé et qu'il n'y a ni séance ni entraînement enregistré.
- Gros bouton « Commencer », lien plus petit « J'ai un compte ».
- « J'ai un compte » : en attendant les comptes (étape suivante, Supabase), propose de recharger un fichier de sauvegarde ; un import réussi ferme l'accueil.

## Questions (8, une par écran, barre de progression, retour arrière qui garde les réponses)
1. Depuis combien de temps tu fais du JJB (obligatoire) : règle aussi le niveau de prépa.
2. Homme ou femme (obligatoire) : barème de force.
3. Âge (tranche), facultatif.
4. Taille en cm (100 à 250), facultative.
5. Poids (kg ou lb, virgule acceptée), facultatif : devient la première pesée.
6. Jours de JJB, 7. matériel, 8. zones à ménager (choix multiples, peuvent rester vides).
Puis « Ta prépa est prête » → « C'est parti » ouvre la séance du jour.

## Réglages
Nouvelles cartes « Mon JJB » (ancienneté) et « Âge et taille ». Les nouveaux réglages (bjjSince, ageGroup, height) suivent la sauvegarde comme les autres.

## Fichiers
onboard.js (nouveau), settings.js, app.js, backup.js, index.html, styles.css, sw.js, tests/onboard.test.js.
