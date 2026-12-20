# Étape 104 : thèmes de l'appli

## But
Dernier morceau de la boutique façon « on prend tout et on le refait à notre façon » : des thèmes qui changent les couleurs de toute l'appli.

## Modèle
- `themes.js` : `THEMES` (10 thèmes : bg, surface, surface2, line, text, muted, accent, accentText, ring), `themeVars(id)`, `applyTheme(id)`, `themeSwatch(id, label)`.
- `applyTheme` pose les variables CSS sur `<html>` (`--bg`, `--ink`, `--surface`, `--surface-2`, `--line`, `--text`, `--muted`, `--accent`, `--accent-press` (accent assombri), `--accent-text`, `--ring`, `--blue`), met `data-theme` et la couleur de la barre du navigateur. Thème classique = on retire tout.
- Appliqué au chargement (`loadChests().theme`) et à chaque `saveChests`.
- Objets `kind: 'theme'` dans `SHOP_ITEMS`, portables (`WEARABLE`), `theme: null` par défaut.
- Raretés : commun (Cerise, Menthe, Océan, Ardoise), rare (Automne, Hiver, Printemps), épique (Minuit total, Néon, Or noir). Comptes : 24 > 21 > 19 > 6.
- L'or des récompenses ne change pas.

## Lisibilité
Thèmes sombres uniquement. Le test vérifie pour chaque thème : texte/carte ≥ 7, texte secondaire/carte ≥ 4,5, texte du bouton/bouton ≥ 4,5, anneaux/carte ≥ 3.

## Écrans
- Boutique : onglet « Thèmes », aperçu = mini écran aux couleurs du thème.
- Garde-robe : ligne « Thème » (« Nuit (classique) » pour revenir).
- CSS : barres du haut/bas et halos violets passent par `color-mix` sur `--bg` / `--accent` pour suivre le thème.

## Tests
`tests/themes.test.js`, e2e étape 104, test navigateur t_themes (iPhone 13 et SE).
