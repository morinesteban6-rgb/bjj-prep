# Séries d'échauffement à la barre — design

## But
Avant une charge lourde (squat, soulevé de terre, développé couché, rowing à la barre),
dire quelles séries d'échauffement faire, avec les disques à mettre.

## Comportement
- `warmupSets(total, unit)` (plates.js) : barre seule × 10, ~50 % × 5, ~70 % × 3,
  ~85 % × 1, arrondis au plus petit écart faisable (2,5 kg ou 5 lb). Une étape est
  sautée si elle ne dépasse pas la précédente ou si elle est à moins de deux écarts de
  la charge de travail. Rien sous deux fois le poids de la barre (40 kg / 90 lb).
- En séance, sur un exercice à la barre seule, avant la 1re série : bloc replié
  « Séries d'échauffement » sous la ligne des disques, une ligne par série
  (« 5 × 50 kg · par côté : 15 »). Il suit la charge saisie et se cache si elle est trop légère.
- Ces séries ne sont pas enregistrées (ce sont des repères, pas des séries de travail).

## Tests
- Unitaire : `tests/plates.test.js` (séries d'échauffement).
- Navigateur : liste pour 100 kg, cachée à 30 kg, absente après la 1re série.
- e2e : 4 séries pour 100 kg.
