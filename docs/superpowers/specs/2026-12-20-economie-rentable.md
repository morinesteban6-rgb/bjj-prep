# Étape 129 : économie qui rend les packs intéressants

Demande : « trouve un bon ratio pour que les achats soient rentables ; si on n'a pas besoin d'acheter des pièces, je perds de l'argent ».

Principe (classique des jeux gratuits) : tout reste gagnable en s'entraînant, mais lentement ;
un petit pack fait gagner un mois, un gros pack des mois.

- 1 pièce pour 50 XP (une semaine type, 470 XP, ≈ 9 pièces).
- Prix : commun 50 (~5 semaines), rare 120 (~13), épique 300 (~32), légendaire 800 (~85, plus d'un an et demi).
- Packs (ids `p<pièces>`, identiques dans `pay.js` et `supabase/functions/_shared/coins.mjs`) :
  60 / 0,99 € (un commun), 130 / 1,99 €, 350 / 4,99 € (un épique), 800 / 9,99 € (un légendaire),
  1 800 / 19,99 € (+49 % de pièces par euro).
- Premium : 150 pièces par mois (un rare et un peu plus).
- Titres 40 à 250, gourdes 60 et 100, nouvelles offres 10, rallumer la flamme 20 à 200,
  promos arrondies à 5 pièces. Doublons des coffres : toujours la moitié du prix.
- Le rang (ceinture) ne s'achète toujours pas.
- À refaire au moment des achats intégrés App Store / Google Play (mêmes paliers de prix).
