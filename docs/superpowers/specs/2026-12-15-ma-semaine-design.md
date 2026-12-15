# Étape 15 — Ma semaine

Décidé en autonomie (l'utilisateur a demandé de continuer sans validation).

- `weekPlan(settings, from)` (generator.js) : les 7 jours à partir d'aujourd'hui, avec le JJB prévu (jours de BJJ), le type de prépa conseillé (même règle que la séance du jour, compétition comprise) et le jour de compétition.
- Écran Séance, carte « Ma semaine » sous la séance : une ligne par jour (« Auj. », « Sam 19 »…) : Compétition, « JJB » (« JJB · mobilité si tu veux » quand la prépa du jour est légère), « Prépa complète », « Prépa modérée » ou « Mobilité ». Coche « fait » sur aujourd'hui si une séance ou un entraînement de JJB est enregistré.
- Limite connue : chaque jour libre affiche une prépa ; le repos n'est pas planifié (même logique que la séance du jour).
