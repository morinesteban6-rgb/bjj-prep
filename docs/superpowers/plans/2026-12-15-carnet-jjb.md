# Carnet de JJB Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Noter rounds, soumissions placées / subies et techniques travaillées pour chaque entraînement de JJB, les afficher (Historique, Profil), et en tirer 3 médailles et 2 défis.

**Architecture:** Champs facultatifs ajoutés à l'objet « mat » existant (`mat.js`), nettoyés par `cleanMat` ; statistiques pures dans `mat.js` (`matStats`, `techniquesOf`) ; médailles et défis dans `rewards.js` avec une liste de défis versionnée par semaine ; affichage dans `index.html` / `mat.js` (formulaire), `history.js` (détails, recherche), `profile.js` (carte Tatami).

**Tech Stack:** JS sans dépendance, `node --test` (vm via `tests/helpers/load.js`), Playwright pour le bout en bout.

**Spec:** `docs/superpowers/specs/2026-12-15-carnet-jjb-design.md`

## Global Constraints

- Rien d'obligatoire : enregistrer « 1 h 30 » reste possible sans ouvrir les détails ; détails repliés par défaut.
- Rounds, soumissions : entiers 1 à 99 ; 0, vide ou invalide = champ non stocké. Notes : texte `trim`, ≤ 300 caractères (au-delà : tronqué à 300), vide = non stocké.
- Les points ne changent pas (pas de points pour rounds / soumissions) et les défis des semaines avant le lundi `2026-12-21` sont tirés exactement comme aujourd'hui.
- Aucun emoji ; icônes via `icon()` / `data-icon` ; style tatami ; sélecteurs existants inchangés.
- Textes en français, tutoiement. Tout nouveau fichier listé dans `FILES` de `sw.js` (aucun prévu).

## Review Focus

- Ancien entraînement ou ancienne sauvegarde sans détails : tout s'affiche et se compte sans erreur (pas de « undefined rounds »). Test : Task 1 et Task 2.
- Note avec texte hostile (`<img onerror>`) : affichée comme texte, jamais comme HTML. Test : Task 4 (navigateur).
- Note très longue ou pleine de virgules vides (`" , ,garde,, "`) : pas de technique vide, longueur bornée. Test : Task 1 et Task 2.
- Semaine de bascule des défis : semaines ≤ 2026-12-14 identiques à l'ancien tirage ; points déjà gagnés inchangés. Test : Task 2.
- Recherche avec accents / majuscules (« Toréando » trouve « toreando ») et recherche vide = liste complète. Test : Task 4.

---

### Task 1: Données des détails

**Files:**
- Modify: `mat.js`
- Test: `tests/mat.test.js`

**Interfaces:**
- Produces: mat = `{ id, date, startedAt, minutes, type, rounds?, subsFor?, subsAgainst?, notes? }` ; `addMat({ minutes, type, date, rounds?, subsFor?, subsAgainst?, notes? }, now)` ; `techniquesOf(notes: string) → string[]` (morceaux nettoyés, non vides, dans l'ordre).

- [ ] **Step 1: Tests** :
  - `cleanMat garde les détails valides` : `{…ok, rounds: 6, subsFor: 2, subsAgainst: 1, notes: ' garde araignée '}` → mêmes valeurs, `notes === 'garde araignée'`.
  - `cleanMat ignore les détails invalides` : `rounds: 0`, `subsFor: -1`, `subsAgainst: 2.5`, `rounds: 100`, `notes: '   '` → clé absente (`'rounds' in r === false`, etc.) ; `notes` de 400 caractères → longueur 300.
  - `ancien format sans détails` : objet sans les clés → aucune des 4 clés.
  - `techniquesOf découpe la note` : `' Garde araignée, ,toreando;\nkimura ,, '` → `['Garde araignée', 'toreando', 'kimura']` (comparer via `join('|')`, piège cross-realm des tableaux).
  - `addMat enregistre les détails`.
- [ ] **Step 2: FAIL** — `timeout 60 node --test`.
- [ ] **Step 3: Implémenter** dans `cleanMat` (n'ajoute une clé que si valide) et `addMat` (transmet les champs), plus `techniquesOf` (split `/[,;\n]+/`, `trim`, filtre vides).
- [ ] **Step 4: PASS** — `timeout 60 node --test`.
- [ ] **Step 5: Commit** `Carnet JJB : rounds, soumissions et notes dans les entraînements`

### Task 2: Statistiques, médailles et défis

**Files:**
- Modify: `mat.js` (`matStats`), `rewards.js`
- Test: `tests/mat.test.js`, `tests/rewards.test.js`

**Interfaces:**
- Consumes: champs et `techniquesOf` de Task 1.
- Produces: `matStats(mats) → { count, minutes, rounds, subsFor, subsAgainst, techniques: [{ name, count }] }` (techniques triées par nombre décroissant puis première apparition ; regroupées sans tenir compte des majuscules, accents ni espaces ; `name` = forme de la première apparition) ; `CHALLENGES_V2_FROM = '2026-12-21'` ; `weeklyChallenges(wk)` utilise l'ancienne liste avant cette date, la nouvelle (ancienne + `rounds_10` groupe `rounds`, cible 10, `unit` absent ; `soumissions_3` groupe `soumissions`, cible 3) à partir d'elle ; 3 médailles `cent_rounds` « 100 rounds » (rounds ≥ 100), `premiere_soumission` « Première soumission » (subsFor ≥ 1), `finisseur` « Finisseur » (subsFor ≥ 25) ; `gameState` expose aussi `tatami: matStats(mats)`.

- [ ] **Step 1: Tests** :
  - `matStats additionne et classe les techniques` : 3 mats (un sans détails, notes `'Kimura, garde'`, `'kimura'`) → rounds/subs sommés, `techniques[0]` = `{ name: 'Kimura', count: 2 }`, `count === 3`, `minutes` sommés.
  - `matStats sans entraînement` → tout à 0, `techniques.length === 0`.
  - `les défis d'avant la bascule ne changent pas` : pour 30 semaines de `2026-05-04` à `2026-12-14`, les ids de `weeklyChallenges(wk)` sont identiques à ceux calculés par une copie locale de l'ancien algorithme sur l'ancienne liste d'ids (`prepa_2, prepa_3, mat_2, mat_3h, series_40, mobilite_4, record_1` dans cet ordre, mêmes groupes).
  - `les nouveaux défis apparaissent après la bascule` : sur 40 semaines à partir de `2026-12-21`, au moins une contient `rounds_10` et une `soumissions_3` ; jamais deux défis du même groupe.
  - `défis rounds et soumissions comptent` : `count` de `rounds_10` sur une semaine avec mats de 6 et 5 rounds → 11 ; `soumissions_3` compte `subsFor` seulement.
  - `nouvelles médailles` : `gameState` avec mats totalisant 100 rounds et 25 soumissions → les 3 médailles gagnées ; `MEDALS.length === 16`.
- [ ] **Step 2: FAIL**.
- [ ] **Step 3: Implémenter**.
- [ ] **Step 4: PASS** — `timeout 60 node --test`.
- [ ] **Step 5: Commit** `Carnet JJB : statistiques, médailles et défis`

### Task 3: Formulaire des détails

**Files:**
- Modify: `index.html` (dans `#view-jjb`, entre « Combien de temps ? » et « Quel type ? » : `<details class="card mat-details" id="matDetails">` avec `<summary>` « Détails (facultatif) », 3 compteurs dans `#matCounters`, `<textarea id="matNotes" maxlength="300">` avec étiquette « Travaillé aujourd'hui » et aide « Sépare les techniques par des virgules »), `mat.js` (`MAT_COUNTERS = [['rounds','Rounds'],['subsFor','Soumissions placées'],['subsAgainst','Soumissions subies']]`, compteurs −/+ bornés 0–99 réutilisant les classes `.stepper`, `.stepbtn`, `.stepval` ; remise à zéro et repli à chaque ouverture de l'écran ; envoi à `addMat`), `styles.css` (`.mat-details`)

- [ ] **Step 1: Vérification navigateur écrite d'abord** (scratchpad `t_carnet3.js`, iPhone 13) : ouvrir l'écran, `#matDetails` fermé ; enregistrer sans ouvrir → mat sans détails ; rouvrir l'écran, ouvrir les détails, `+` ×6 sur rounds, `+` ×2 sur placées, saisir « Kimura, garde araignée », enregistrer → mat `{ rounds: 6, subsFor: 2, notes: 'Kimura, garde araignée' }` sans `subsAgainst` ; rouvrir → compteurs à 0, note vide, détails repliés ; aucune erreur console.
- [ ] **Step 2: FAIL** (pas de `#matDetails`).
- [ ] **Step 3: Implémenter**.
- [ ] **Step 4: PASS** + `timeout 60 node --test` + e2e `OK` + capture relue.
- [ ] **Step 5: Commit** `Carnet JJB : détails à l'enregistrement`

### Task 4: Historique, recherche et carte Tatami

**Files:**
- Modify: `history.js` (`renderMatItem` : ligne « 6 rounds · 2 placées · 1 subie » si présents, note en paragraphe texte ; champ `<input id="histSearch" type="search" placeholder="Chercher (technique, date…)">` au-dessus de `#histList` dans `index.html`, filtre `filterSessions(query)` qui masque les éléments dont le texte normalisé (`normalize('NFD')`, sans diacritiques, minuscules) ne contient pas la requête), `profile.js` (carte « Tatami » après la série : `fmtMinutes` total, rounds, « placées / subies », 3 techniques), `styles.css`

- [ ] **Step 1: Vérification navigateur écrite d'abord** (`t_carnet4.js`) : données semées (un mat avec note `<img src=x onerror="window.__xss=1">, Toreando`, un sans détails) ; Historique montre la ligne des détails et la note en texte (`window.__xss` indéfini) ; recherche « toréando » → 1 élément visible ; recherche vide → tous ; Profil : carte « Tatami » avec « Toreando » ; sans aucun mat → pas de carte Tatami ; aucune erreur console.
- [ ] **Step 2: FAIL**.
- [ ] **Step 3: Implémenter** (textContent uniquement).
- [ ] **Step 4: PASS** + unit + e2e + captures relues (iPhone 13 et SE).
- [ ] **Step 5: Commit** `Carnet JJB : détails dans l'historique, recherche et carte Tatami`

### Task 5: Version 0.10.0

**Files:**
- Modify: `app.js` (`APP_VERSION = '0.10.0'`), `sw.js` (`CACHE = 'bjj-prep-v0.10.0'`), `README.md` (« Étape 10 : carnet de JJB »), `tests/e2e/gamification.e2e.js` (l'entraînement JJB du test ouvre les détails, note 5 rounds ; Profil montre la carte Tatami avec 5 rounds)

- [ ] **Step 1:** e2e étendu → `OK` ; `timeout 60 node --test` → PASS ; export/import (script `t_task9.js`) garde les détails.
- [ ] **Step 2: Commit** `Version 0.10.0 : carnet de JJB` et push sur la branche de travail.
