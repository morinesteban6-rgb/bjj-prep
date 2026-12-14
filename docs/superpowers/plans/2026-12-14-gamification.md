# Gamification (ceinture de régularité, niveaux de force) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter à BJJ Prep une ceinture de régularité, des niveaux de force, une série de semaines, des défis, des médailles, l'enregistrement des entraînements de JJB et un onglet Profil.

**Architecture:** La logique de jeu est pure (aucun DOM) et répartie en petits fichiers chargés comme scripts classiques (`settings.js`, `mat.js`, `ranks.js`, `strength.js`, `rewards.js`). Tout est recalculé à partir des données (historique de prépa + entraînements de JJB) ; seul « déjà fêté » est stocké. L'affichage vit dans `profile.js` et dans les fichiers d'écran existants.

**Tech Stack:** JavaScript sans dépendance (scripts classiques, variables globales), `localStorage`, tests avec `node --test` (Node 22) en chargeant les scripts dans un `vm`, test de bout en bout avec Playwright (déjà installé).

**Spec:** `docs/superpowers/specs/2026-12-14-gamification-design.md`

## Global Constraints

- Aucune dépendance npm ni étape de build : les fichiers sont servis tels quels et listés dans `sw.js`.
- Textes de l'interface en français, tutoiement.
- La ceinture ne redescend jamais à cause du temps qui passe : les points ne font que s'ajouter (seule une suppression de données par l'utilisateur peut en retirer).
- Points : prépa complète 100, modérée 70, légère 40, au prorata des séries faites (minimum 20) ; tatami 60 par heure ; compétition +100 ; défi réussi +50.
- Ceinture : 25 paliers (blanche, bleue, violette, marron, noire × 0 à 4 barrettes), seuil cumulé du palier n = 95 × n².
- Série : une semaine (lundi → dimanche) compte si activités (prépa + tatami) ≥ objectif hebdo (réglage 1 à 7, défaut 2) ; la semaine en cours ne casse pas la série.
- Force : 5 qualités `tirage`, `poussee`, `jambes`, `gainage`, `grip` ; niveaux 0 à 10 (0 = pas encore évalué) ; 1RM d'Epley = charge × (1 + reps / 30) ; barèmes hommes / femmes.
- L'appli parle de « ta ceinture BJJ Prep », jamais de la vraie ceinture.
- Tout nouveau fichier JS est ajouté à `index.html` (avant `app.js`) et à `FILES` dans `sw.js`.

## Review Focus

- Unités mélangées : historique en kg, réglages passés en lb (ou l'inverse) → poids de corps et charges convertis (1 kg = 2.20462 lb) avant de calculer un niveau. Test : Task 4.
- Pas de poids de corps renseigné → les exercices avec charge sont ignorés, ceux au poids du corps comptent quand même. Test : Task 4.
- Historique déjà présent au premier lancement de cette version, ou import d'une grosse sauvegarde → aucune avalanche d'animations : l'état « déjà fêté » est initialisé silencieusement. Test : Task 5.
- Séances enregistrées avant cette version (sans `sets`, `target`, voire sans `type`) → points calculés sans erreur (ratio 1, type « complete »). Test : Task 3.
- Limite de semaine : une activité le dimanche 23 h et une le lundi 0 h 30 tombent dans deux semaines différentes ; la semaine en cours inachevée ne casse pas la série. Test : Task 3.

---

### Task 1: Harnais de tests et réglages purs (`settings.js`)

**Files:**
- Create: `tests/helpers/load.js`, `tests/settings.test.js`, `settings.js`
- Modify: `app.js` (retirer `OPTIONS`, `MULTI`, `DEFAULT_SETTINGS`, `SETTINGS_KEY`, `loadSettings`, `sanitizeSettings`), `index.html` (charger `settings.js` en premier), `sw.js`

**Interfaces:**
- Produces: `loadScripts(files: string[], names: string[], extra?: object) -> object` dans `tests/helpers/load.js` : concatène les fichiers (chemins relatifs à la racine), les exécute dans un contexte `vm` muni de `console`, `structuredClone` et d'un faux `localStorage` en mémoire (`getItem`, `setItem`, `removeItem`, `clear`), puis renvoie un objet avec les globales nommées (`const`/`let` compris, via une ligne `globalThis.__exports = {…}` ajoutée à la fin). `extra` fusionne des globales supplémentaires dans le contexte (ex. une date figée).
- Produces (`settings.js`) : `OPTIONS`, `MULTI`, `DEFAULT_SETTINGS`, `SETTINGS_KEY`, `loadSettings()`, `sanitizeSettings(obj)`. Nouvelles clés : `bodyweight: number|null` (défaut `null`, gardé seulement si nombre fini entre 20 et 400), `standard: 'h'|'f'` (défaut `'h'`, options `[['h','Hommes'],['f','Femmes']]`), `weeklyGoal: 1..7` (défaut `2`, options `[['1','1'],…,['7','7']]` stockées en nombre).

- [ ] **Step 1: Écrire `tests/settings.test.js`**

```js
const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');
const S = () => loadScripts(['settings.js'], ['sanitizeSettings', 'DEFAULT_SETTINGS']);

test('valeurs par défaut des nouveaux réglages', () => {
  const s = S().sanitizeSettings(null);
  assert.strictEqual(s.bodyweight, null);
  assert.strictEqual(s.standard, 'h');
  assert.strictEqual(s.weeklyGoal, 2);
});
test('valeurs invalides rejetées', () => {
  const s = S().sanitizeSettings({ bodyweight: 'x', standard: 'z', weeklyGoal: 9 });
  assert.deepStrictEqual([s.bodyweight, s.standard, s.weeklyGoal], [null, 'h', 2]);
  assert.strictEqual(S().sanitizeSettings({ bodyweight: 5000 }).bodyweight, null);
});
test('valeurs valides gardées', () => {
  const s = S().sanitizeSettings({ bodyweight: 77.5, standard: 'f', weeklyGoal: 4, level: 'avance' });
  assert.deepStrictEqual([s.bodyweight, s.standard, s.weeklyGoal, s.level], [77.5, 'f', 4, 'avance']);
});
```

- [ ] **Step 2: Lancer `node --test tests/` → FAIL (`settings.js` introuvable)**
- [ ] **Step 3: Écrire `tests/helpers/load.js` et `settings.js`** (déplacer le code existant de `app.js` sans changer son comportement ; ajouter les trois clés ; `weeklyGoal` passe par les chips comme les autres choix uniques, la valeur stockée est un nombre).
- [ ] **Step 4: `node --test tests/` → PASS ; ouvrir l'appli (onglet Réglages) et vérifier dans la console qu'il n'y a aucune erreur.**
- [ ] **Step 5: Commit** `git commit -m "Réglages purs dans settings.js et harnais de tests"`

### Task 2: Entraînements de JJB : stockage (`mat.js`)

**Files:**
- Create: `mat.js`, `tests/mat.test.js`
- Modify: `index.html`, `sw.js`

**Interfaces:**
- Produces: `MAT_KEY = 'bjjprep.mat'` ; `MAT_TYPES = [['cours','Cours'],['openmat','Open mat'],['compet','Compétition']]` ; `cleanMat(obj) -> Mat|null` où `Mat = { id: string, date: 'YYYY-MM-DD', startedAt: number, minutes: number (1..600), type: 'cours'|'openmat'|'compet' }` ; `loadMats() -> Mat[]` (triés par `startedAt`, entrées invalides écartées) ; `addMat({ minutes, type, date }, now: Date) -> Mat` (id = `'mat-' + now.getTime()`, `startedAt` = midi du jour `date`) ; `deleteMat(id) -> void`.
- Consumes: `dateKey(date)` de `generator.js`.

- [ ] **Step 1: Tests** : `cleanMat` refuse date mal formée, minutes ≤ 0 ou > 600, type inconnu ; `addMat({minutes:90,type:'cours',date:'2026-12-14'}, new Date('2026-12-14T20:00'))` puis `loadMats()` renvoie 1 entrée de 90 min ; `deleteMat` la retire ; un `localStorage` contenant du JSON abîmé donne `[]`.
- [ ] **Step 2: `node --test tests/mat.test.js` → FAIL**
- [ ] **Step 3: Implémenter `mat.js`**
- [ ] **Step 4: `node --test tests/` → PASS**
- [ ] **Step 5: Commit** `git commit -m "Stockage des entraînements de JJB"`

### Task 3: Points, ceinture et série (`ranks.js`)

**Files:**
- Create: `ranks.js`, `tests/ranks.test.js`
- Modify: `index.html`, `sw.js`

**Interfaces:**
- Consumes: `Mat` (Task 2) ; entrées d'historique de prépa `{ date, type?, exercises: [{ sets?, log: [] }] }`.
- Produces:
  - `BELTS = [['blanche','Blanche'],['bleue','Bleue'],['violette','Violette'],['marron','Marron'],['noire','Noire']]`
  - `sessionXP(entry) -> number` : base selon `type` (inconnu → 100) × (séries faites / séries prévues), prévues = somme des `sets` connus sinon = séries faites ; arrondi ; minimum 20.
  - `matXP(mat) -> number` : `Math.round(mat.minutes)` (60 par heure) + 100 si `compet`.
  - `stepThreshold(n) -> number` = 95 × n².
  - `beltFromXP(xp) -> { step: 0..24, belt: 'blanche'|…, beltLabel, stripes: 0..4, progress: 0..1, xpToNext: number|null }` (`xpToNext` null au palier 24).
  - `weekKey(date: Date|'YYYY-MM-DD') -> 'YYYY-MM-DD'` (lundi, en date locale).
  - `weeklyStreak(history, mats, goal, today: Date) -> { current, best, thisWeek: number }`.

- [ ] **Step 1: Tests**
  - `sessionXP({type:'moderee', exercises:[{sets:4,log:[{},{}]}]}) === 35` (70 × 2/4) ; `sessionXP({exercises:[{log:[{}]}]}) === 100` (ancienne entrée) ; `sessionXP({type:'legere', exercises:[{sets:10,log:[{}]}]}) === 20` (minimum).
  - `matXP({minutes:90,type:'cours'}) === 90` ; `matXP({minutes:60,type:'compet'}) === 160`.
  - `beltFromXP(0)` → step 0, blanche, 0 barrette ; `beltFromXP(2375)` → step 5, bleue, 0 barrette ; `beltFromXP(2374).step === 4` ; `beltFromXP(1e9)` → step 24, noire, 4 barrettes, `xpToNext === null`.
  - `weekKey('2026-12-20') === '2026-12-14'` (dimanche) et `weekKey('2026-12-21') === '2026-12-21'` (lundi).
  - Objectif 2, activités les semaines du 23/11 (2), 30/11 (2), 07/12 (1), 14/12 (2) avec `today` = 2026-12-16 → `current === 1`, `best === 2`, `thisWeek === 2`.
  - Même jeu sans activité la semaine du 14/12 et `today` = 2026-12-16 → `current === 0` (07/12 a raté) ; semaine en cours incomplète, semaines précédentes complètes → la semaine en cours ne remet pas `current` à 0.
- [ ] **Step 2: FAIL**
- [ ] **Step 3: Implémenter `ranks.js`**
- [ ] **Step 4: PASS**
- [ ] **Step 5: Commit** `git commit -m "Points, ceinture de régularité et série de semaines"`

### Task 4: Niveaux de force (`strength.js`)

**Files:**
- Create: `strength.js`, `tests/strength.test.js`
- Modify: `index.html`, `sw.js`

**Interfaces:**
- Consumes: `bestOf(ex)` n'est pas réutilisé (logique différente) ; entrées d'historique avec `unit`.
- Produces:
  - `QUALITIES = [['tirage','Tirage'],['poussee','Poussée'],['jambes','Jambes'],['gainage','Gainage'],['grip','Grip']]`
  - `STANDARDS` : `{ [exerciseId]: { quality, measure: 'ratio'|'reps'|'seconds', h: [l1, l10], f: [l1, l10] } }` avec, au minimum (valeurs = approximations, commentées comme telles ; pour les haltères, la charge notée est celle d'une seule haltère) :
    - tirage : `tractions` reps h[1,15] f[1,8] ; `rowing_inverse` reps h[3,25] f[2,18] ; `rowing_haltere` ratio h[0.2,0.8] f[0.12,0.5] ; `rowing_barre` ratio h[0.4,1.3] f[0.25,0.85]
    - poussee : `pompes` reps h[5,50] f[2,30] ; `developpe_halteres` ratio h[0.15,0.6] f[0.08,0.35] ; `developpe_militaire` ratio h[0.1,0.45] f[0.06,0.28] ; `developpe_couche` ratio h[0.5,1.5] f[0.3,0.9]
    - jambes : `squat_pdc` reps h[10,60] f[10,60] ; `squat_goblet` ratio h[0.2,0.8] f[0.15,0.6] ; `squat_barre` ratio h[0.6,2.2] f[0.4,1.5] ; `souleve_terre` ratio h[0.8,2.6] f[0.5,1.9]
    - gainage : `planche` seconds h[30,300] f[30,300] ; `hollow` seconds h[15,120] f[15,120] ; `releves_jambes` reps h[3,20] f[2,15]
    - grip : `suspension` seconds h[20,120] f[15,90] ; `suspension_serviette` seconds h[10,90] f[5,60] ; `tractions_serviette` reps h[1,10] f[1,5]
  - `e1rm(weight, reps) -> number` (Epley ; reps ≤ 1 → weight).
  - `levelFor(value, [lo, hi]) -> 0..10` : 0 si value ≤ 0 ; sinon `clamp(1 + floor(9 × (value − lo) / (hi − lo)), 1, 10)`.
  - `strengthLevels(history, settings) -> { [quality]: { level, exId|null, value|null } }` : meilleur niveau sur toute l'histoire ; `ratio` = e1rm (converti dans l'unité des réglages) / `settings.bodyweight`, ignoré si `bodyweight` est null.

- [ ] **Step 1: Tests**
  - `levelFor(1, [1,15]) === 1`, `levelFor(15, [1,15]) === 10`, `levelFor(99, [1,15]) === 10`, `levelFor(0, [1,15]) === 0`, `levelFor(8, [1,15]) === 5`.
  - `e1rm(100, 1) === 100`, `e1rm(100, 10)` ≈ 133.33.
  - Tractions 8 reps, réglages `standard:'h'` → `tirage.level === 5` ; avec `standard:'f'` → plus haut (10).
  - Développé couché 60 kg × 10, `bodyweight: 80`, unité kg → ratio 1.0 → `poussee.level === 5` ; mêmes données avec réglages `unit:'lb', bodyweight: 176.37` → même niveau (conversion).
  - `bodyweight: null` : le développé couché est ignoré (`poussee.level === 0`) mais 30 pompes donnent `poussee.level > 0`.
  - Historique vide → les 5 qualités à 0.
- [ ] **Step 2: FAIL**
- [ ] **Step 3: Implémenter `strength.js`**
- [ ] **Step 4: PASS**
- [ ] **Step 5: Commit** `git commit -m "Niveaux de force par qualité"`

### Task 5: Défis, médailles et état du jeu (`rewards.js`)

**Files:**
- Create: `rewards.js`, `tests/rewards.test.js`
- Modify: `index.html`, `sw.js`

**Interfaces:**
- Consumes: Tasks 2-4 ; `seededRandom(text)` (`generator.js`) ; `bestOf`, `seriesFor` (`history.js`).
- Produces:
  - `CHALLENGES` : liste fixe, **indépendante des réglages** (pour que les points ne changent pas quand on modifie ses réglages) : `prepa_2` « 2 séances de prépa » (2), `prepa_3` « 3 séances de prépa » (3), `mat_2` « 2 entraînements de JJB » (2), `mat_3h` « 3 h de tatami » (180 min), `series_40` « 40 séries » (40), `mobilite_4` « 4 exercices de mobilité » (4), `record_1` « Bats un record » (1). Chaque défi : `{ id, text, target, count(weekHistory, weekMats, allHistoryBefore) -> number }`.
  - `weeklyChallenges(wk: 'YYYY-MM-DD') -> Challenge[3]` : 3 défis distincts tirés avec `seededRandom('defis#' + wk)`.
  - `challengeStatus(wk, history, mats) -> [{ id, text, count, target, done }]`.
  - `challengesDoneCount(history, mats, today) -> number` : total des défis réussis sur toutes les semaines ayant une activité, jusqu'à aujourd'hui.
  - `MEDALS` : `{ id, name, desc, earned(ctx) -> boolean }` avec au moins : `premiere_seance` (≥1 prépa), `dix_seances` (≥10), `cinquante_seances` (≥50), `premier_jjb` (≥1 tatami), `dix_heures` (≥600 min), `cent_heures` (≥6000 min), `premiere_compet`, `serie_4` (meilleure série ≥4), `serie_12` (≥12), `premier_record`, `ceinture_bleue` (palier ≥5), `niveau_5` (une qualité ≥5), `complet` (5 qualités ≥1).
  - `gameState(settings, history, mats, today) -> { xp, belt, streak, levels, challenges, medals: [{ id, name, desc, earned }] }` ; `xp` = Σ `sessionXP` + Σ `matXP` + 50 × `challengesDoneCount`.
  - `SEEN_KEY = 'bjjprep.seen'` ; `diffAchievements(seen|null, state) -> { items: [{ kind: 'belt'|'level'|'medal', title, text }], seen }` : si `seen` est null, `items` est vide et `seen` reflète l'état actuel (pas d'avalanche) ; sinon un élément par palier de ceinture gagné (un seul, le plus haut), par qualité montée, par médaille nouvelle.

- [ ] **Step 1: Tests**
  - `weeklyChallenges('2026-12-14')` renvoie 3 ids distincts, identiques à un second appel, et différents pour au moins une autre semaine parmi 10.
  - Semaine avec 3 séances de prépa et 200 min de tatami : `prepa_3`, `mat_3h` marqués `done`.
  - `gameState` sur historique vide : `xp === 0`, belt blanche, toutes médailles non gagnées.
  - `gameState` : 1 séance complète (toutes séries faites) + 1 h de tatami → `xp >= 160`, médailles `premiere_seance` et `premier_jjb` gagnées.
  - `diffAchievements(null, state)` → `items.length === 0` même avec 5 médailles gagnées.
  - `diffAchievements(seen, state)` après une nouvelle médaille → exactement 1 item `kind:'medal'` ; après passage de blanche 0 à bleue 0 (5 paliers d'un coup) → 1 seul item `kind:'belt'`.
- [ ] **Step 2: FAIL**
- [ ] **Step 3: Implémenter `rewards.js`**
- [ ] **Step 4: PASS**
- [ ] **Step 5: Commit** `git commit -m "Défis, médailles et état du jeu"`

### Task 6: Réglages et navigation

**Files:**
- Modify: `index.html`, `app.js`, `styles.css`

**Interfaces:**
- Consumes: nouvelles clés de Task 1.
- Produces: onglets `seance`, `historique`, `profil`, `reglages` ; vue `profil` (`#view-profil`, contenu `#profile`, vide pour l'instant) ; vue `sauvegarde` devient secondaire (`data-parent="reglages"`), ouverte par un bouton « 💾 Sauvegarde et données » en bas de Réglages.

- [ ] **Step 1: Réglages** : carte « Mon poids de corps » (champ nombre, unité affichée, enregistré au `change`, vide = null), carte « Barème de force » (chips Hommes / Femmes, phrase : « Sert seulement à calculer tes niveaux de force. »), carte « Objectif par semaine » (chips 1 à 7, phrase : « Séances de prépa + entraînements de JJB. »).
- [ ] **Step 2: Navigation** : remplacer l'onglet Sauvegarde par Profil (`VIEWS` inclut `profil`), ajouter le bouton vers la sauvegarde.
- [ ] **Step 3: Vérifier dans le navigateur** (Playwright, iPhone 13) : poids 77,5 saisi → `JSON.parse(localStorage['bjjprep.settings']).bodyweight === 77.5` après rechargement ; l'onglet Profil s'ouvre ; ← depuis Sauvegarde revient à Réglages ; aucune erreur console.
- [ ] **Step 4: Commit** `git commit -m "Réglages de force et onglet Profil"`

### Task 7: Écran « J'ai fait du JJB » et historique

**Files:**
- Modify: `index.html`, `mat.js` (partie affichage), `history.js`, `app.js`, `styles.css`

**Interfaces:**
- Consumes: `addMat`, `deleteMat`, `loadMats`, `MAT_TYPES` (Task 2) ; `checkAchievements()` (Task 8, appelé s'il existe : `typeof checkAchievements === 'function'`).
- Produces: vue `jjb` (`data-parent="seance"`, titre « Entraînement JJB ») ; bouton `#matBtn` « 🥋 J'ai fait du JJB » sur l'écran Séance ; `initMatUI()`.

- [ ] **Step 1: Écran** : chips jour (Aujourd'hui, Hier), durée (1 h, 1 h 30, 2 h, Autre → champ minutes), type (`MAT_TYPES`), bouton « ✓ Enregistrer ». Défauts : aujourd'hui, 1 h 30, cours. Après enregistrement : toast « Entraînement enregistré 🥋 », retour à Séance, `checkAchievements()`.
- [ ] **Step 2: Historique** : la liste « Mes séances » mélange prépa et JJB par date décroissante ; une entrée JJB affiche « 🥋 Cours · 1 h 30 » et un bouton de suppression (même confirmation que la prépa). Les chiffres clés et le graphique restent sur la prépa.
- [ ] **Step 3: Vérifier dans le navigateur** : enregistrer 1 h 30 « Open mat » hier → présent dans `loadMats()` avec la date d'hier et visible dans l'historique ; « Autre » à 45 → 45 min ; suppression → disparu ; aucune erreur console.
- [ ] **Step 4: Commit** `git commit -m "Enregistrer un entraînement de JJB"`

### Task 8: Onglet Profil et animations

**Files:**
- Create: `profile.js`
- Modify: `index.html`, `app.js`, `workout.js` (`saveToHistory` appelle `checkAchievements()`), `styles.css`, `sw.js`

**Interfaces:**
- Consumes: `gameState`, `diffAchievements`, `SEEN_KEY`, `QUALITIES`, `BELTS` (Tasks 3-5).
- Produces: `renderProfile()` (appelé par `showView('profil')`) ; `checkAchievements()` : calcule l'état, compare au « déjà fêté » stocké, enregistre le nouveau, affiche les animations une par une ; appelé au démarrage pour initialiser silencieusement.

- [ ] **Step 1: Profil**, de haut en bas : ceinture dessinée en CSS (bande de la couleur de la ceinture, embout noir — rouge pour la noire — avec 0 à 4 barrettes blanches), « Ta ceinture BJJ Prep : Bleue · 2 barrettes », barre de points « 340 / 1 120 points avant la prochaine barrette » (ou « Palier maximum atteint ») ; série « 🔥 3 semaines d'affilée · record : 5 » + « Cette semaine : 1 / 2 » ; 5 qualités avec niveau sur 10 et barre à 10 segments, « — » si non évaluée, et si `bodyweight` est null une ligne « Ajoute ton poids de corps dans Réglages pour compter les exercices avec charge » ; 3 défis avec progression ; grille de médailles (gagnées en couleur, autres grisées avec leur description).
- [ ] **Step 2: Animation** : voile plein écran, titre et texte de l'item, bouton « Continuer » ; items affichés à la suite ; `prefers-reduced-motion` respecté.
- [ ] **Step 3: Brancher** `checkAchievements()` après `saveToHistory`, après l'enregistrement JJB, après un import (Task 9) et au démarrage.
- [ ] **Step 4: Vérifier dans le navigateur** : avec un historique existant au premier lancement → aucune animation ; enregistrer un premier entraînement JJB → animation « Premier entraînement de JJB » ; recharger → pas de nouvelle animation ; captures d'écran du Profil vide et rempli ; aucune erreur console.
- [ ] **Step 5: Commit** `git commit -m "Onglet Profil et animations de progression"`

### Task 9: Sauvegarde des entraînements de JJB

**Files:**
- Modify: `backup.js`, `tests/backup.test.js` (créé ici)

**Interfaces:**
- Consumes: `cleanMat`, `MAT_KEY` (Task 2) ; `SEEN_KEY` (Task 5).
- Produces: export avec `mats: Mat[]` ; `parseBackup(text)` renvoie aussi `mats` (nettoyés) et `droppedMats` ; import fusionne les mats par `id` ; « Tout effacer » retire aussi `MAT_KEY` et `SEEN_KEY`.

- [ ] **Step 1: Tests** (`parseBackup` est pur) : une sauvegarde avec 2 mats valides et 1 abîmé → `mats.length === 2`, `droppedMats === 1` ; une ancienne sauvegarde sans `mats` → `mats` vide, pas d'erreur.
- [ ] **Step 2: FAIL**
- [ ] **Step 3: Implémenter**, avec le résumé d'import qui mentionne « dont N entraînements de JJB nouveaux ».
- [ ] **Step 4: PASS, puis dans le navigateur** : exporter, tout effacer, importer → mêmes mats, même ceinture dans le Profil, pas d'avalanche d'animations.
- [ ] **Step 5: Commit** `git commit -m "Sauvegarde des entraînements de JJB"`

### Task 10: Version, test de bout en bout, documentation

**Files:**
- Create: `tests/e2e/gamification.e2e.js`
- Modify: `app.js` (`APP_VERSION = '0.8.0'`), `sw.js` (`CACHE = 'bjj-prep-v0.8.0'`, tous les nouveaux fichiers), `README.md`

- [ ] **Step 1: Test de bout en bout** (lance `python3 -m http.server` sur un port libre, Playwright iPhone 13, horloge figée au 2026-12-19) : réglages + poids → séance complète → enregistrement → Profil montre ≥ 100 points et la médaille « Première séance » ; entraînement JJB 1 h 30 → points augmentés de 90 ; aucune erreur console. Lancer : `node tests/e2e/gamification.e2e.js` → sortie finale `OK`.
- [ ] **Step 2: Vérifier que chaque fichier JS de `index.html` est dans `FILES` de `sw.js`** (`grep`), et `node --test tests/` → PASS.
- [ ] **Step 3: README** : section « Avancement » complétée (étape 8 : ceinture, force, défis, médailles, JJB) et ligne « Lancer les tests : `node --test tests/` ».
- [ ] **Step 4: Commit** `git commit -m "Version 0.8.0 : gamification"` et push sur la branche de travail.
