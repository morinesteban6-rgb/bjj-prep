# Design « tatami » Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Donner à BJJ Prep une identité « tatami » : palette noir chaud + rouge, polices Barlow embarquées, icônes SVG maison à la place des emojis, nouveau logo nœud de ceinture, ceinture du Profil dessinée comme une vraie.

**Architecture:** On garde le HTML, le JS et les sélecteurs actuels. `styles.css` est réécrit autour de nouvelles variables ; un nouveau fichier `icons.js` fournit les icônes (`icon(name)` et `hydrateIcons(root)`), utilisées par le HTML (`<span data-icon="…">`) et par le JS. Les polices sont des fichiers `woff2` dans `fonts/`, mis en cache par le service worker.

**Tech Stack:** HTML/CSS/JS sans dépendance, SVG en ligne, `node --test`, Playwright (déjà installé) pour le bout en bout, les captures et la génération des PNG d'icônes.

**Spec:** `docs/superpowers/specs/2026-12-15-design-tatami-design.md`

## Global Constraints

- Aucune dépendance npm à l'exécution, pas d'étape de build ; tout nouveau fichier est listé dans `FILES` de `sw.js`.
- Rien chargé depuis internet : polices en `woff2` dans le dépôt (Barlow Condensed 700/800 pour titres et chiffres, Barlow 400/600 pour le texte, sous-ensemble latin, licence OFL incluse).
- Hauteur tactile minimale 64 px conservée (`--tap`) ; contraste texte ≥ 4.5:1.
- Palette : fond `#0f0d0c`, surfaces `#1a1715` / `#24201d`, texte `#f3ede6`, secondaire `#a89f95`, rouge principal `#c8102e`, danger distinct du rouge principal.
- Aucun emoji pictographique (`\p{Extended_Pictographic}`) dans l'interface (`index.html` et les `.js` de l'appli) ; les boîtes `confirm`/`alert` gardent du texte simple.
- `prefers-reduced-motion` respecté ; pas de mode clair ; aucune fonctionnalité ni calcul modifié.
- Les sélecteurs utilisés par les tests et scripts (`#startBtn`, `.navbtn[data-view=…]`, `[data-act=…]`, `#matBtn`, `#celebrate…`, `#profile`, etc.) ne changent pas.
- Textes en français, tutoiement.

## Review Focus

- Petit écran (iPhone SE, 375 × 667) : titres condensés en majuscules et barre du bas ne débordent pas, rien n'est coupé. Test : capture SE en Task 5.
- Police pas encore chargée / hors connexion au premier lancement après mise à jour : le texte reste lisible (`font-display: swap`, repli système) et les polices sont dans le cache du service worker. Test : unit test Task 1 (fichiers de `FILES` existent, polices listées).
- Contraste du texte blanc sur le rouge principal et du texte secondaire sur les surfaces. Test : unit test de contraste Task 1.
- Une icône demandée par un nom qui n'existe pas : `icon()` renvoie un SVG vide sans lever d'erreur, et le test interdit ce cas en amont. Test : Task 2, chaque `data-icon` et chaque nom utilisé dans le JS existe dans `ICONS`.
- Ancienne icône d'appli en cache sur le téléphone : le manifeste et les PNG changent de nom de cache avec la version. Test : Task 4 (tailles PNG) et Task 5 (version de cache).

---

### Task 1: Polices et palette

**Files:**
- Create: `fonts/barlow-latin-400.woff2`, `fonts/barlow-latin-600.woff2`, `fonts/barlow-condensed-latin-700.woff2`, `fonts/barlow-condensed-latin-800.woff2`, `fonts/OFL.txt` (copiés depuis les paquets npm `@fontsource/barlow` et `@fontsource/barlow-condensed`, fichiers `files/*-latin-<poids>-normal.woff2` et `LICENSE`, récupérés avec `npm pack` dans le scratchpad, pas installés)
- Modify: `styles.css` (bloc `:root` et `@font-face`, `font-family` de `body` et des titres), `sw.js` (`FILES`), `manifest.webmanifest` et `<meta name="theme-color">` (`#0f0d0c`)
- Test: `tests/design.test.js`

**Interfaces:**
- Produces: variables CSS `--bg`, `--surface`, `--surface-2`, `--text`, `--muted`, `--accent` (rouge), `--accent-text`, `--danger`, `--ok`, `--font-display` (`"Barlow Condensed"`), `--font-text` (`"Barlow"`), et les ceintures `--belt-blanche`, `--belt-bleue`, `--belt-violette`, `--belt-marron`, `--belt-noire`.

- [ ] **Step 1: Tests** dans `tests/design.test.js` (lecture de fichiers, pas de vm) :
  - `chaque fichier de FILES existe` : extraire les chaînes de `FILES` dans `sw.js`, `fs.existsSync` pour chacune (sauf `'./'`).
  - `les polices sont en cache` : `FILES` contient les 4 `fonts/*.woff2`.
  - `contrastes suffisants` : lire les valeurs `--x: #hex` du `:root` de `styles.css`, ratio WCAG ≥ 4.5 pour `text/bg`, `text/surface`, `muted/surface`, `muted/bg`, `accent-text/accent`.
- [ ] **Step 2: FAIL** — `timeout 60 node --test` → les tests polices/contraste échouent (pas de `fonts/`, accent jaune avec texte foncé peut passer : au moins `les polices sont en cache` échoue).
- [ ] **Step 3: Implémenter** : copier les fichiers, `@font-face` avec `font-display: swap`, nouvelles valeurs de palette, `body { font-family: var(--font-text), system-ui, sans-serif }`, titres/chiffres en `var(--font-display)` majuscules. `--accent-text: #fff`.
- [ ] **Step 4: PASS** — `timeout 60 node --test` et `node tests/e2e/gamification.e2e.js` → `OK`.
- [ ] **Step 5: Commit** `Design : polices et palette tatami`

### Task 2: Icônes SVG maison

**Files:**
- Create: `icons.js`
- Modify: `index.html` (emojis → `<span class="ico" data-icon="nom"></span>`, script `icons.js` avant `settings.js`), `exercises.js` (3e valeur de `CATEGORIES` = nom d'icône), `app.js`, `history.js`, `workout.js`, `profile.js`, `mat.js`, `strength.js`, `backup.js` (emojis retirés ou remplacés par `icon(...)`), `sw.js`, `styles.css` (`.ico svg` : 1em, `stroke: currentColor`)
- Test: `tests/design.test.js`

**Interfaces:**
- Produces: `ICONS` (objet nom → contenu SVG `viewBox="0 0 24 24"`, traits `stroke-width` 2.5, bouts ronds), `icon(name: string, cls?: string) → SVGElement`, `hydrateIcons(root: ParentNode) → void` (remplit chaque `[data-icon]` vide). `hydrateIcons(document)` appelé au démarrage dans `app.js` et après chaque rendu qui insère du HTML avec `data-icon`.
- Noms d'icônes (inventaire des emojis actuels) : `seance`, `historique`, `profil`, `reglages`, `kimono`, `flamme`, `medaille`, `cadenas`, `record`, `play`, `stop`, `check`, `retour`, `suivant`, `sauvegarde`, `export`, `import`, `melange`, `bibliotheque`, `attention`, `blessure`, `interdit`, `repeter`, `alterner`, `stats`, `force`, `fete`, et catégories `mobilite`, `jambes`, `poussee`, `tirage`, `gainage`, `grip`, `puissance`, `cardio`.

- [ ] **Step 1: Tests** :
  - `aucun emoji dans l'interface` : pour `index.html` et chaque `*.js` racine sauf `sw.js`, aucune ligne ne matche `/\p{Extended_Pictographic}/u` ; message = fichier:ligne.
  - `chaque icône utilisée existe` : charger `icons.js` avec `loadScripts(['icons.js'], ['ICONS'])` ; tous les `data-icon="x"` de `index.html`, tous les `icon('x'` des `.js`, et toutes les 3e valeurs de `CATEGORIES` sont des clés de `ICONS`.
- [ ] **Step 2: FAIL** (emojis présents, `icons.js` absent).
- [ ] **Step 3: Implémenter** : dessiner les icônes (formes simples, propres, cohérentes : un seul trait, coins arrondis ; `kimono` = col croisé + ceinture, `profil` = ceinture nouée, `seance` = haltère/kettlebell), puis remplacer chaque emoji de l'inventaire. Dans `confirm`/`alert`/`toast`, supprimer l'emoji (texte seul).
- [ ] **Step 4: PASS** — unit tests + e2e `OK` + `smoke` (toutes les vues, aucune erreur console).
- [ ] **Step 5: Commit** `Design : icônes SVG maison à la place des emojis`

### Task 3: Écrans restylés

**Files:**
- Modify: `styles.css` (et marquage HTML minimal si un style l'exige, sans toucher aux sélecteurs listés en Global Constraints), `profile.js` (`beltVisual` : bande, bout noir — rouge pour la ceinture noire — et barrettes blanches)

**Interfaces:**
- Consumes: variables de Task 1, `.ico` de Task 2.

- [ ] **Step 1: Captures avant** (iPhone 13, `deviceScaleFactor` 1) de Séance, Séance en cours, Historique, Profil, Réglages, JJB et une célébration, dans le scratchpad.
- [ ] **Step 2: Restyler** suivant la spec : titres condensés majuscules, barre du bas sobre avec onglet actif en rouge, boutons primaires rouges pleins, cartes avec texture « toile » légère (SVG en `data:` dans le CSS), chips et compteurs en Barlow Condensed, célébration en style affiche. Respecter `--tap`, `prefers-reduced-motion`.
- [ ] **Step 3: Vérifier** : captures après, mêmes écrans ; relire chaque capture (rien de coupé, hiérarchie claire, pas de look « gabarit ») ; unit tests + e2e `OK` + `t_task7/8/9` + `smoke` sans erreur.
- [ ] **Step 4: Commit** `Design : écrans au style tatami`

### Task 4: Logo nœud de ceinture

**Files:**
- Modify: `icons/icon.svg`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-maskable-512.png` (générés depuis le SVG avec Playwright : `page.setContent` + `screenshot` à la bonne taille ; la version maskable garde le logo dans les 80 % centraux)
- Test: `tests/design.test.js`

- [ ] **Step 1: Test** `icônes de l'appli aux bonnes tailles` : lire largeur/hauteur dans l'en-tête PNG (octets 16–23) → 192×192, 512×512, 512×512 ; et `manifest.webmanifest` `background_color` et `theme_color` = `#0f0d0c`.
- [ ] **Step 2: FAIL** si les couleurs du manifeste ne sont pas encore à jour (sinon noter que le test pin l'existant et passer).
- [ ] **Step 3: Dessiner** le nœud de ceinture noire avec bout rouge sur fond `#0f0d0c`, générer les PNG.
- [ ] **Step 4: PASS** + capture de l'icône à 192 px relue.
- [ ] **Step 5: Commit** `Design : logo nœud de ceinture`

### Task 5: Version 0.9.0 et vérification finale

**Files:**
- Modify: `app.js` (`APP_VERSION = '0.9.0'`), `sw.js` (`CACHE = 'bjj-prep-v0.9.0'`), `README.md` (Avancement : « Étape 9 : design tatami »)

- [ ] **Step 1:** monter les versions ; `timeout 60 node --test` → PASS ; `node tests/e2e/gamification.e2e.js` → `OK`.
- [ ] **Step 2:** captures iPhone SE (375×667) et iPhone 13 de toutes les vues ; relire : rien ne déborde.
- [ ] **Step 3: Commit** `Version 0.9.0 : design tatami` et push sur la branche de travail.
