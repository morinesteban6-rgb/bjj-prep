# Étape 11 — Objectif compétition

Décidé en autonomie (l'utilisateur a demandé d'avancer sans validation à chaque étape).

## But
Noter la date de sa prochaine compétition ; la prépa du jour s'adapte à l'approche, et un compte à rebours s'affiche.

## Réglage
- `compDate` : `'YYYY-MM-DD'` ou `null`. Date valide uniquement (sinon `null`). Sauvegardé / importé avec les réglages (`sanitizeSettings`).
- Réglages : carte « Ma prochaine compétition », champ date + bouton « Effacer ».

## Phases (jours restants `d` = date compét − aujourd'hui, en jours calendaires)
| d | phase | séance |
|---|---|---|
| < 0 ou pas de date | aucune | inchangée |
| 0 | `jour` | légère, « Jour de compétition » |
| 1–2 | `veille` | légère |
| 3–7 | `affutage` | au plus modérée (complète → modérée) |
| 8–42 | `prepa` | inchangée, et la séance complète gagne un bloc « Cardio compét » (2 exercices cardio) |
| > 42 | aucune | inchangée |

La raison affichée commence par le compte à rebours de la phase. Sans date, les séances générées sont exactement les mêmes qu'avant (même tirage).

## Affichage
Écran Séance : carte `#compCard` « Compétition dans N jours » (ou « C'est aujourd'hui ! », « demain ») quand une date future (≤ 365 j) ou du jour est notée. Rien après la date.

## Hors périmètre
Résultat de la compétition (déjà couvert par le type d'entraînement « Compétition »), plusieurs compétitions.
