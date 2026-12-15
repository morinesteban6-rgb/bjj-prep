# Design « tatami » — conception

Date : 2026-12-15. Approuvé par l'utilisateur (« oui go tatami »).

## Intention

L'utilisateur trouve le look actuel « très IA » : emojis partout, palette gris-bleu + jaune générique, police système, logo banal. But : une appli qui a sa propre identité, qui ressemble à un vrai produit pour pratiquants de JJB et donne envie d'être ouverte. Pas de copie du look de Liftoff ni d'une autre appli.

## Objectifs

- Ambiance « tatami » : fond noir chaud, texture discrète de toile de kimono, un rouge sang comme couleur forte (rappel du rouge de la ceinture noire), les vraies couleurs de ceintures pour les grades.
- Titres en police condensée grasse, style affiche de combat, en majuscules ; texte courant dans une police simple et lisible.
- Tous les emojis de l'interface remplacés par des icônes SVG dessinées pour l'appli, traits épais, un seul style.
- Nouveau logo : un nœud de ceinture stylisé (icônes de l'appli 192, 512, maskable, et SVG).
- Profil : la ceinture dessinée comme une vraie (bande de couleur, bout noir, barrettes blanches).

## Non-objectifs

- Pas de changement de fonctionnalité, de données ni de calcul (points, niveaux, défis…).
- Pas de mode clair.
- Pas de refonte de la structure des écrans (mêmes onglets, mêmes vues) : on change le look, pas le parcours.

## Anti-objectifs (échec même si ça « marche »)

- Le résultat ressemble encore à un gabarit générique (dégradés violets, glassmorphisme, cartes toutes identiques, icônes de bibliothèque connues).
- Les boutons deviennent plus petits ou moins lisibles : on garde la hauteur tactile de 64 px et un contraste AA (4.5:1 pour le texte).
- L'appli ne marche plus hors connexion (police ou image chargée depuis internet).
- Les animations gênent : `prefers-reduced-motion` reste respecté.

## Contraintes

- Aucune dépendance npm à l'exécution, pas d'étape de build : polices en fichiers `woff2` dans le dépôt, déclarées en `@font-face`, ajoutées au cache du service worker.
- Polices sous licence libre (OFL), fichier de licence inclus.
- Nouveaux fichiers listés dans `FILES` de `sw.js`, version de cache montée.
- Les tests existants (unitaires et bout en bout) restent verts ; les sélecteurs qu'ils utilisent ne changent pas.

## Approches considérées

1. **Restyler le CSS existant + icônes SVG en ligne (retenue).** On garde le HTML et le JS, on remplace les variables et styles, et un petit fichier `icons.js` fournit les icônes SVG (sprite injecté). Peu risqué, testable, aucune dépendance.
2. Bibliothèque d'icônes existante (Lucide, Phosphor…) : rapide mais c'est justement le look « vu partout » qu'on veut quitter.
3. Réécriture complète de l'interface (framework, composants) : beaucoup plus long, aucun gain pour l'utilisateur à ce stade.

## Décisions prises par l'utilisateur

- Direction « tatami » telle que décrite ci-dessus.

## Choix laissés au réalisateur (mes appels, à confirmer en relisant)

- Polices : **Barlow Condensed** (700/800) pour les titres et chiffres, **Barlow** (400/600) pour le texte — même famille, lisible, libre, moins vue que Bebas/Inter. Sous-ensemble latin seulement.
- Palette précise : fond ~#0f0d0c, surfaces ~#1a1715 / #24201d, texte ~#f3ede6, texte secondaire ~#a89f95, rouge ~#c8102e (vérifié pour le contraste des boutons), succès vert ceinture, danger reste distinct du rouge principal (orange-rouge).
- Texture « toile » en SVG/CSS très légère (pas d'image lourde).
- Icônes dessinées : séance, historique, profil, réglages, JJB (kimono), série (flamme), médaille, cadenas, record, retour, lecture, pause, poubelle, etc. — inventaire fait à partir des emojis présents dans le code.
- Logo : nœud de ceinture noire avec bout rouge, sur fond noir chaud.
