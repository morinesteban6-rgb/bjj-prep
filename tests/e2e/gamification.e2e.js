'use strict';
/*
  Test de bout en bout de la gamification (Playwright, déjà installé).
  Lancer depuis la racine : node tests/e2e/gamification.e2e.js  → affiche OK.
  Il démarre son propre serveur web sur un port libre.
*/
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const assert = require('node:assert');
const { chromium, devices } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');

function freePort() {
  return new Promise((resolve) => {
    const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
}

async function waitForServer(url) {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(url)).ok) return; } catch { /* pas encore prêt */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Le serveur web ne démarre pas');
}

(async () => {
  const port = await freePort();
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const url = `http://127.0.0.1:${port}/`;
  let browser;
  try {
    await waitForServer(url);
    browser = await chromium.launch();
    const page = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
    // un jour d'XP doublée surprise, l'annonce s'ouvrirait au lancement : marquée déjà vue (le test ne dépend pas de la date)
    const bonusSeen = () => { const d = new Date(); localStorage.setItem('bjjprep.bonusSeen', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); };
    await page.addInitScript(bonusSeen);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('dialog', (d) => (d.type() === 'prompt' ? d.accept('Prise large') : d.accept()));
    await page.clock.install({ time: new Date('2026-12-19T10:00:00') });
    await page.addInitScript(() => {
      if (!localStorage.getItem('bjjprep.settings')) {
        localStorage.setItem('bjjprep.settings', JSON.stringify({
          bjjDays: ['lun', 'mer'], equipment: [], level: 'debutant', sensitiveZones: [], unit: 'kg', configured: true,
        }));
      }
    });
    await page.goto(url);

    const dismiss = async () => { while (await page.isVisible('#celebrateNext')) await page.click('#celebrateNext'); };
    const points = async () => {
      await page.click('.navbtn[data-view=profil]');
      await page.click('[data-profile-tab=progres]');
      const m = (await page.textContent('#profile .hero-xp')).match(/(\d[\d\s]*) XP/);
      return Number(m[1].replace(/\s/g, ''));
    };

    // Réglages : poids de corps
    await page.evaluate(() => { showView('reglages'); document.querySelectorAll('#view-reglages details').forEach((d) => { d.open = true; }); });
    await page.fill('#bodyweight', '77.5');
    await page.press('#bodyweight', 'Enter');
    await page.locator('#bodyweight').blur();
    assert.strictEqual(await page.evaluate(() => settings.bodyweight), 77.5);

    // Séance complète, toutes les séries faites
    await page.click('.navbtn[data-view=seance]');
    await page.evaluate(() => { if (document.getElementById('view-seance').hidden && !document.getElementById('view-accueil').hidden) showView('seance'); }); await page.click('#startBtn');
    for (let guard = 0; guard < 300; guard++) {
      if (await page.isVisible('[data-act=save]')) break;
      for (const act of ['done', 'starttimer', 'stoptimer', 'skiprest']) {
        const btn = page.locator(`[data-act=${act}]`);
        if (await btn.isVisible()) { await btn.click(); break; }
      }
    }
    // Fin de séance : trois tuiles (durée, records, XP).
    assert.strictEqual(await page.locator('.done-tile').count(), 3);
    // Note d'exercice : gardée hors de la séance.
    await page.evaluate(() => setExNote('test_e2e', 'Prise large'));
    assert.strictEqual(await page.evaluate(() => loadExNotes().test_e2e), 'Prise large');
    await page.click('[data-feel=correct]');
    await page.click('[data-act=save]');
    assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('bjjprep.history')).at(-1).feel), 'correct');
    assert.ok(await page.isVisible('#celebrate'), 'la première séance est fêtée');
    await dismiss();
    const afterSession = await points();
    assert.ok(afterSession >= 100, 'points après séance : ' + afterSession);
    await page.click('[data-profile-tab=collection]');
    const earned = await page.$$eval('#profile .medal.earned .medal-name', (els) => els.map((e) => e.textContent));
    assert.ok(earned.includes('Premier pas'), 'médaille Premier pas : ' + earned);

    // Entraînement de JJB d'1 h 30
    await page.click('.navbtn[data-view=seance]');
    await page.evaluate(() => { if (document.getElementById('view-seance').hidden && !document.getElementById('view-accueil').hidden) showView('seance'); }); await page.click('#matBtn');
    assert.ok(await page.isHidden('#matOtherRow'), 'le champ « autre durée » est caché tant que « Autre » n\'est pas choisi');
    await page.click('[data-mat=minutes] [data-value="90"]');
    assert.strictEqual(await page.getAttribute('#matDetails', 'open'), null, 'détails repliés par défaut');
    await page.click('#matDetails summary');
    for (let i = 0; i < 5; i++) await page.click('#matCounters [data-counter=rounds] [data-step="1"]');
    // chiffre tapé sans événement « change » (clic direct sur Enregistrer) : il doit compter
    await page.evaluate(() => { document.querySelector('#matCounters [data-counter=subsAgainst] input').value = '2'; });
    await page.fill('#matNotes', 'Kimura, garde araignée');
    await page.click('#matSave');
    await dismiss();
    assert.strictEqual(await points(), afterSession + 90, 'les détails ne donnent pas de points');
    const tatami = await page.$$eval('#profile .tatami-figure', (els) => els.map((e) => e.textContent));
    assert.ok(tatami.some((t) => /^5\s*rounds$/.test(t.trim())), 'carte Tatami : ' + tatami);
    assert.ok((await page.textContent('#profile .tatami-tech')).includes('Kimura'), 'technique dans la carte Tatami');
    assert.ok(tatami.some((t) => /^0 \/ 2/.test(t.trim())), 'soumissions subies tapées : ' + tatami);

    // Mes techniques : marquer « À revoir », puis la retrouver en raccourci
    await page.click('#gotoTechniques');
    const tech = page.locator('#techList .tech-item').first();
    await tech.locator('summary').click();
    await tech.locator('[data-review]').click();
    await page.click('.navbtn[data-view=seance]');
    await page.evaluate(() => { if (document.getElementById('view-seance').hidden && !document.getElementById('view-accueil').hidden) showView('seance'); }); await page.click('#matBtn');
    await page.click('#matDetails summary');
    assert.strictEqual((await page.$$eval('#matReview .chip', (els) => els.map((e) => e.textContent))).join('|'), 'Kimura');
    await page.click('#matReview .chip');
    assert.strictEqual(await page.inputValue('#matNotes'), 'Kimura');
    await page.click('#backBtn');

    // Objectif compétition : compte à rebours et prépa adaptée
    assert.ok(await page.isHidden('#compCard'), 'pas de compte à rebours sans date');
    await page.evaluate(() => { showView('reglages'); document.querySelectorAll('#view-reglages details').forEach((d) => { d.open = true; }); });
    await page.click('#compAdd');
    await page.fill('#compDate', '2027-01-16');
    await page.dispatchEvent('#compDate', 'change');
    await page.click('.navbtn[data-view=seance]');
    assert.match(await page.textContent('#compCard'), /Compétition dans 4 semaines/);
    assert.ok((await page.textContent('#sessionBlocks')).includes('Cardio compét'), 'bloc cardio en prépa compét');
    await page.evaluate(() => { showView('reglages'); document.querySelectorAll('#view-reglages details').forEach((d) => { d.open = true; }); });
    await page.click('#compClear');
    await page.click('.navbtn[data-view=seance]');
    assert.ok(await page.isHidden('#compCard'), 'date effacée');

    // Partager ma semaine : le bouton est dans Profil
    await page.click('.navbtn[data-view=profil]');
    assert.ok(await page.isVisible('#shareWeekBtn'));

    // Bilan du mois dans l'Historique
    await page.evaluate(() => showView('historique'));
    assert.strictEqual(await page.textContent('#monthTitle'), 'Décembre 2026');
    assert.match(await page.textContent('#monthCard'), /activités/);
    await page.click('.navbtn[data-view=seance]');

    // Ma semaine : 7 jours sur l'écran Séance, aujourd'hui coché (séance et JJB faits)
    assert.strictEqual(await page.locator('#weekList li').count(), 7);
    assert.ok(await page.isVisible('#weekList li:first-child .week-done'), 'aujourd\'hui coché');

    // Suivi du poids : une pesée dans Réglages, la carte Poids apparaît dans Profil
    await page.evaluate(() => { showView('reglages'); document.querySelectorAll('#view-reglages details').forEach((d) => { d.open = true; }); });
    await page.fill('#bodyweight', '79.5');
    await page.dispatchEvent('#bodyweight', 'change');
    await page.click('.navbtn[data-view=profil]');
    assert.match(await page.textContent('#profile .weight-card'), /79,5 kg/);
    await page.click('.navbtn[data-view=seance]');

    // Temps disponible : la séance se raccourcit
    await page.evaluate(() => { if (document.getElementById('view-seance').hidden && !document.getElementById('view-accueil').hidden) showView('seance'); }); await page.click('#timeChips [data-value="20"]');
    assert.ok(Number((await page.textContent('#sessionMinutes')).match(/\d+/)[0]) <= 20, 'séance de 20 min');
    await page.evaluate(() => { if (document.getElementById('view-seance').hidden && !document.getElementById('view-accueil').hidden) showView('seance'); }); await page.click('#timeChips [data-value="0"]');

    // Échauffement avant le JJB : séance guidée courte
    assert.match(await page.textContent('#warmupBtn'), /Échauffement avant le JJB/);
    // Récup après le JJB : étirements guidés
    assert.match(await page.textContent('#cooldownBtn'), /Récup après le JJB \(≈ \d+\smin\)/);

    // Chrono de rounds : 1 round de 3 min, puis noter dans le carnet
    await page.evaluate(() => { if (document.getElementById('view-seance').hidden && !document.getElementById('view-accueil').hidden) showView('seance'); }); await page.click('#roundsBtn');
    await page.click('#roundsPresets [data-belt=bleue]');
    assert.strictEqual(await page.getAttribute('[data-rounds=roundSec] [data-value="360"]', 'aria-pressed'), 'true');
    await page.click('[data-rounds=roundSec] [data-value="180"]');
    await page.click('[data-rounds=restSec] [data-value="0"]');
    await page.fill('#roundsCount', '1');
    await page.evaluate(() => { window.__beeps = []; window.beep = (n) => window.__beeps.push(n); });
    await page.click('#roundsStart');
    await page.click('.navbtn[data-view=profil]'); // le chrono continue ailleurs
    await page.clock.runFor(10000 + 180000 + 500);
    assert.strictEqual((await page.evaluate(() => window.__beeps)).join(','), '2,1,3', 'bips du chrono');
    await page.click('.navbtn[data-view=seance]');
    await page.evaluate(() => { if (document.getElementById('view-seance').hidden && !document.getElementById('view-accueil').hidden) showView('seance'); }); await page.click('#roundsBtn');
    assert.match(await page.textContent('#roundsDoneText'), /^1 round terminé/);
    await page.click('#roundsLog');
    assert.strictEqual(await page.inputValue('#matCounters [data-counter=rounds] input'), '1');
    await page.click('#backBtn');

    // Modifier un entraînement de JJB depuis l'Historique : même id, nouvelles notes.
    await page.evaluate(() => showView('historique'));
    const editId = await page.evaluate(() => {
      const d = document.querySelector('#histList details.mat');
      d.open = true;
      return d.querySelector('[data-edit-mat]').dataset.editMat;
    });
    await page.click(`[data-edit-mat="${editId}"]`);
    assert.strictEqual(await page.textContent('#matSaveText'), 'Mettre à jour');
    await page.fill('#matNotes', 'Berimbolo');
    await page.click('#matSave');
    while (await page.isVisible('#celebrate')) await page.click('#celebrateNext');
    const edited = await page.evaluate((id) => JSON.parse(localStorage.getItem('bjjprep.mat')).find((m) => m.id === id), editId);
    assert.strictEqual(edited.notes, 'Berimbolo');

    // Jour de fatigue : la séance du jour perd la puissance et le cardio.
    await page.click('.navbtn[data-view=seance]');
    // Mes records depuis le Profil.
    await page.click('.navbtn[data-view=profil]');
    if (await page.isVisible('#gotoRecords')) {
      await page.click('#gotoRecords');
      assert.ok(await page.locator('.record-item').count() >= 1);
    }

    // Palmarès : une compét avec médaille apparaît dans le Profil.
    await page.evaluate(() => addMat({ minutes: 120, type: 'compet', date: dateKey(new Date()), wins: 2, losses: 1, medal: 'bronze' }));
    await page.evaluate(() => showView('historique'));
    await page.click('.navbtn[data-view=profil]');
    while (await page.isVisible('#celebrate')) await page.click('#celebrateNext');
    assert.match(await page.textContent('#palmares'), /2 victoires, 1 défaite · 1 bronze/);

    // Jours de prépa : réglage présent dans les Réglages.
    await page.evaluate(() => { showView('reglages'); document.querySelectorAll('#view-reglages details').forEach((d) => { d.open = true; }); });
    assert.strictEqual(await page.locator('[data-setting=prepDays] .chip').count(), 7);
    // Repos entre les séries : choix enregistré.
    await page.click('[data-setting=restPace] [data-value=court]');
    assert.strictEqual(await page.evaluate(() => settings.restPace), 'court');
    await page.click('[data-setting=restPace] [data-value=normal]');

    // Export tableur : contient l'en-tête et au moins une série de prépa.
    assert.match(await page.evaluate(() => toCsv(loadHistory(), loadMats())), /^date;activité[\s\S]*;Prépa;/);

    // Filtre par type dans l'Historique.
    await page.evaluate(() => showView('historique'));
    await page.click('#histKinds [data-kind=mat]');
    assert.strictEqual(await page.locator('#histList > details[data-kind=prep]:not([hidden])').count(), 0);
    await page.click('#histKinds [data-kind=tout]');
    // Mes séances perso : créer, voir dans la liste, supprimer.
    await page.click('.navbtn[data-view=seance]');
    await page.evaluate(() => { if (document.getElementById('view-seance').hidden && !document.getElementById('view-accueil').hidden) showView('seance'); }); await page.click('#persoCard [data-new-place="pdc"]');
    await page.fill('#tplName', 'Grip');
    await page.click('#tplAddBtn');
    await page.click('#exPickList [data-pick="planche"]');
    await page.click('#exPickDone');
    await page.click('#tplSave');
    assert.match(await page.textContent('#tplList'), /Grip.*1 exercice/);
    await page.click('[data-tpl-delete]', { delay: 1100 });
    assert.strictEqual(await page.locator('.tpl-card').count(), 0);
    await page.evaluate(() => showView('historique'));
    // Semaine légère : pas proposée sans 5 semaines bien remplies.
    assert.strictEqual(await page.evaluate(() => needsDeload(loadHistory(), new Date())), false);
    // Bibliothèque : fiche perso des exercices déjà faits.
    assert.ok(await page.evaluate(() => exerciseFacts(loadHistory()).size > 0));
    // Chrono de séance.
    assert.strictEqual(await page.evaluate(() => elapsedText(3_723_000)), '1:02:03');
    // Séries d'échauffement à la barre.
    assert.strictEqual(await page.evaluate(() => warmupSets(100, 'kg').length), 4);
    // Calcul des disques pour la barre.
    assert.strictEqual(await page.evaluate(() => platesText(100, 'kg')), 'Par côté : 25 + 15 (barre de 20 kg)');
    // Note de séance : champ présent sur l'écran de fin (vérifié par le test navigateur), gardée à l'import.
    assert.strictEqual(await page.evaluate(() => parseBackup(JSON.stringify({ app: 'bjj-prep', history: [{ id: 'n', date: '2026-12-01', startedAt: 1, exercises: [], note: 'ok' }] })).history[0].note), 'ok');
    // Équilibre des familles sur 4 semaines.
    assert.ok(await page.isVisible('#balanceCard'));
    assert.strictEqual(await page.locator('.balance-row').count(), 8);
    // Garder comme séance perso : un bouton par séance de prépa.
    assert.strictEqual(await page.locator('#histList [data-keep-session]').count(), await page.locator('#histList > details[data-kind=prep]').count());
    // Refaire une séance : un bouton par séance de prépa.
    const preps = await page.locator('#histList > details[data-kind=prep]').count();
    assert.ok(preps > 0);
    assert.strictEqual(await page.locator('#histList [data-repeat-session]').count(), preps);

    // Bilan de l'année dans l'Historique.
    await page.evaluate(() => showView('historique'));
    assert.ok(await page.isVisible('#yearCard'));
    assert.match(await page.textContent('#yearTitle'), /^Mon année \d{4}$/);

    // Calendrier du mois dans l'Historique.
    await page.evaluate(() => showView('historique'));
    assert.ok(await page.locator('#monthCard .cal-day.prep').count() >= 1, 'jour de prépa marqué');
    await page.click('.navbtn[data-view=seance]');

    // Ne plus proposer un exercice, puis le reproposer.
    const exclId = await page.evaluate(() => currentSession && currentSession.blocks[0] && currentSession.blocks[0].items[0].ex.id);
    if (exclId) {
      assert.strictEqual(await page.evaluate((id) => toggleExcluded(id), exclId), true);
      assert.strictEqual(await page.evaluate((id) => toggleExcluded(id), exclId), false);
    }

    // Ajouter un exercice à la séance.
    await page.evaluate(() => { if (document.getElementById('view-seance').hidden) showView('seance'); });
    await page.click('#addExBtn');
    const addId = await page.evaluate(() => (document.querySelector('#exPickList [data-pick]:not([disabled])') || {}).dataset?.pick);
    if (!addId) await page.click('#exPickClose');
    if (addId) {
      await page.click(`#exPickList [data-pick="${addId}"]`);
      await page.click('#exPickDone');
      assert.match(await page.textContent('#sessionBlocks'), /Ajouts/);
      await page.evaluate(() => saveToday(dateKey(new Date()), { added: [] }));
    }

    // Changer d'exercice : un autre de la même famille.
    const swapId = await page.evaluate(() => {
      const btn = document.querySelector('#sessionBlocks [data-swap]');
      if (!btn) return null;
      btn.closest('details').open = true;
      return btn.dataset.swap;
    });
    if (swapId) {
      await page.click(`[data-swap="${swapId}"]`);
      assert.ok(await page.evaluate(() => typeof JSON.parse(localStorage.getItem('bjjprep.today')).swaps === 'object'));
    }
    if (await page.isVisible('#tiredChip')) {
      await page.evaluate(() => { if (document.getElementById('view-seance').hidden && !document.getElementById('view-accueil').hidden) showView('seance'); }); await page.click('#tiredChip');
      assert.strictEqual(await page.getAttribute('#tiredChip', 'aria-pressed'), 'true');
      assert.match(await page.textContent('#sessionReason'), /^Jour de fatigue/);
      await page.evaluate(() => { if (document.getElementById('view-seance').hidden && !document.getElementById('view-accueil').hidden) showView('seance'); }); await page.click('#tiredChip');
    }

    // Installer l'appli : la carte des réglages sait dans quel cas on est.
    assert.strictEqual(await page.evaluate(() => installMode({ ua: 'iPhone', standalone: false, prompt: false, touch: 5 })), 'ios');
    assert.ok(await page.evaluate(() => document.getElementById('installText').textContent.length > 20));

    // Jour de BJJ : les techniques « À revoir » sur l'écran Séance.
    assert.strictEqual(await page.evaluate(() => reviewForDay({ bjjDays: ['jeu'], toReview: ['kimura'] },
      [{ id: 'x', date: '2026-12-15', startedAt: 1, minutes: 60, type: 'cours', notes: 'Kimura' }], new Date(2026, 11, 17)).join()), 'Kimura');

    // Max estimé (1RM) dans la fiche d'un exercice chargé.
    assert.strictEqual(await page.evaluate(() => exerciseFacts([{ id: 'm', date: '2026-12-01', startedAt: 1, unit: 'kg',
      exercises: [{ id: 'squat', name: 'Squat', mode: 'reps', loaded: true, log: [{ reps: 5, weight: 120 }] }] }]).get('squat').max.value), 140);

    // Corriger la dernière série : disponible dans la page.
    assert.strictEqual(await page.evaluate(() => undoSet({ items: [{ log: [{ reps: 5 }] }], pos: { i: 0, set: 1 }, phase: 'rest', last: { i: 0 } }).reps), 5);

    // Personnage animé : chaque exercice a ses poses, dessin à la couleur de ceinture.
    assert.ok(await page.evaluate(() => EXERCISES.every((e) => FIGURE_POSES[e.id]) && figureMarkup(FIGURE_POSES.pompes[0], 'bleue').includes('#1d3bff')));

    // Flamme du jour : visible en haut de l'écran Séance.
    assert.match(await page.textContent('#flameDays'), /^\d+$/);

    // Étape 55 : XP animée
    const xr = await page.evaluate(() => { const r = xpReward(0, 120); return { g: r.gained, ono: onomatopoeia(0), has: !!document.getElementById('celebrateXp') }; });
    assert.strictEqual(xr.g, 120);
    assert.strictEqual(xr.ono, 'OSS !');
    assert.ok(xr.has);
    // Étape 56 : défi du jour, coffres et tenue du personnage
    const ch = await page.evaluate(() => ({ n: UNLOCKS.length, toOpen: chestsToOpen(), outfit: figureOutfit().gi.front }));
    assert.ok(ch.n >= 6);
    assert.ok(Number.isInteger(ch.toOpen));
    assert.strictEqual(ch.outfit, '#ffffff');
    // Étape 57 : le personnage est le coach de l'écran Séance
    assert.ok(await page.evaluate(() => !!document.querySelector('#coachFigure svg')));
    // Étape 58 : jingles de célébration
    assert.strictEqual(await page.evaluate(() => jingleNotes('chest').length), 5);
    // Étape 59 : une nouvelle barrette montre le personnage avec sa ceinture
    assert.ok(await page.evaluate(() => { celebrateQueue.push({ kind: 'belt', title: 't', text: 't' }); showNextCelebration(); const ok = !document.getElementById('celebrateFigure').hidden; document.getElementById('celebrate').hidden = true; celebrateQueue.length = 0; return ok; }));
    // Étape 60 : fonds de case à débloquer
    assert.ok(await page.evaluate(() => UNLOCKS.filter((u) => u.kind === 'bg').length >= 4 && chestOutfit(sanitizeChests(null)).bg === null));
    // Étape 61 : tournoi du mois
    assert.match(await page.textContent('#questTitle'), /^Tournoi d/);
    // Étape 62 : récap de la semaine passée
    assert.ok(await page.evaluate(() => typeof recapToShow === 'function' && !!document.getElementById('celebrateRecap')));
    // Étape 63 : camp de compétition
    assert.ok(await page.evaluate(() => typeof campStatus === 'function' && !!document.getElementById('campCard')));
    // Étape 64 : tenues no-gi
    assert.ok(await page.evaluate(() => UNLOCKS.filter((u) => u.nogi).length >= 3));
    // Étape 65 : boutique de titres
    assert.ok(await page.evaluate(() => TITLES.length >= 6 && typeof buyTitle === 'function' && typeof coinsOf === 'function'));
    // Étape 66 : sons d'interface, réglage du son
    assert.ok(await page.evaluate(() => typeof playSfx === 'function' && sfxNotes('check', 1)[0].f > sfxNotes('check', 0)[0].f && settings.sound === 'on'));
    assert.strictEqual(await page.locator('[data-setting=sound] .chip').count(), 2);
    // Étape 67 : roulement de tambour et flamme
    assert.ok(await page.evaluate(() => sfxNotes('drum').length >= 8 && sfxNotes('flame').length >= 4 && typeof revealChest === 'function'));
    // Étape 68 : design sport premium (fond nuit)
    assert.strictEqual(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()), '#0f1022');
    // Étape 69 : anneaux de progression (semaine, ceinture)
    await page.click('.navbtn[data-view=accueil]');
    assert.ok(await page.isVisible('#flameRing svg.ring'));
    await page.click('.navbtn[data-view=profil]');
    assert.strictEqual(await page.locator('.profile-hero .belt-ring svg.ring-belt').count(), 1);
    // Étape 70 : écran Séance désencombré
    await page.click('.navbtn[data-view=seance]');
    assert.ok(await page.evaluate(() => !!document.querySelector('#todayCard #flameCard') && !!document.querySelector('#todayCard #questCard') && !!document.querySelector('.jjb-links #matBtn')));
    assert.ok(await page.isHidden('#settingsSummary'));
    // Étape 71 : clic sec pour l'interface, fanfare pour les exploits
    assert.ok(await page.evaluate(() => sfxNotes('click').length === 2 && sfxNotes('tap').length === 0 && sfxNotes('exploit').length >= 4 && typeof liveExploits === 'function'));
    // Étape 72 : XP doublée surprise
    assert.ok(await page.evaluate(() => typeof isBonusDay === 'function' && isBonusDay('2026-12-20') && !isBonusDay('2026-12-17')));
    // Cartes de techniques : l'écran « Mes cartes » montre la collection avec sa rareté.
    await page.click('.navbtn[data-view=profil]');
    await page.click('[data-profile-tab=progres]');
    await page.click('#gotoTechniques');
    assert.strictEqual(await page.textContent('#viewTitle'), 'Mes cartes');
    assert.match(await page.textContent('#techCollection'), /^\d+ cartes?/);
    assert.ok(await page.locator('#techList .tech-card .tech-rarity').count() > 0, 'chaque carte affiche sa rareté');
    // Premier lancement sur un téléphone neuf : logo, accueil, puis questions de départ.
    const fresh = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
    await fresh.addInitScript(bonusSeen);
    fresh.on('pageerror', (e) => errors.push(e.message));
    await fresh.goto(url);
    await fresh.waitForSelector('#splash', { state: 'detached', timeout: 3000 });
    assert.strictEqual(await fresh.textContent('#onboardNext'), 'Commencer');
    await fresh.click('#onboardNext');
    await fresh.click('.onboard-option[data-value="lt6m"]');
    await fresh.click('#onboardNext');
    await fresh.click('.onboard-option[data-value="f"]');
    await fresh.click('#onboardNext');
    for (let i = 0; i < 15 && !(await fresh.isHidden('#onboard')); i++) {
      await fresh.click((await fresh.isVisible('#onboardSkip')) ? '#onboardSkip' : '#onboardNext');
    }
    assert.strictEqual(await fresh.evaluate(() => [settings.configured, settings.level, settings.standard].join()), 'true,debutant,f');
    // Onglet Amis : sans compte, invitation à en créer un.
    await page.click('.navbtn[data-view=amis]');
    assert.strictEqual(await page.textContent('#viewTitle'), 'Feed');
    assert.ok(await page.isVisible('#socialSignup'));
    // Fil d'activité : rien sans compte ; les textes partagés sont prêts.
    assert.strictEqual(await page.$$eval('#feed', (e) => e.length), 0);
    assert.strictEqual(await page.evaluate(() => activityText({ kind: 'mat', payload: { minutes: 45, type: 'openmat' } })), "a fait 45 min d'open mat");
    // Fiche publique : fermée par défaut, textes prêts.
    assert.strictEqual(await page.evaluate(() => document.getElementById('friendSheet').open), false);
    assert.strictEqual(await page.evaluate(() => friendProfile({}, 'x').belt), 'Ceinture blanche');
    // Défis : pas de point sans compte, objectifs lisibles.
    assert.ok(await page.evaluate(() => document.getElementById('duelDot').hidden));
    assert.strictEqual(await page.evaluate(() => duelGoal('mat', 180)), '3 h de tatami');
    // Demandes d'amis : messages prêts.
    assert.strictEqual(await page.evaluate(() => friendAddMessage({ status: 'sent', pseudo: 'x' })), "Demande envoyée à x : vous serez amis dès qu'il l'accepte");
    // Mascotte : le perso créé à l'accueil est dans les réglages, le coach est la mascotte.
    assert.ok(await fresh.evaluate(() => settings.avatar && settings.avatar.skin));
    assert.ok(await page.isVisible('#coachFigure .mascot') || (await page.$$eval('#coachFigure .mascot', (e) => e.length)) === 1);
    // Boutique : visible dans le Profil, avec la bourse.
    await page.click('.navbtn[data-view=profil]');
    while (await page.isVisible('#celebrateNext')) await page.click('#celebrateNext');
    await page.click('[data-profile-tab=boutique]');
    assert.ok(await page.isVisible('#shopCard .shop-coins'));
    // Étape 83 : Mon profil, le perso en héros, des chiffres clairs et une vitrine.
    assert.ok(await page.isVisible('.profile-hero #heroFigure .mascot'));
    await page.click('[data-profile-tab=progres]');
    assert.strictEqual(await page.locator('.xp-chart .xp-col').count(), 8);
    await page.click('[data-profile-tab=collection]');
    assert.strictEqual(await page.locator('.showcase .showcase-tile').count(), 4);
    // Étape 84 : raretés, de la lumière blanche (commun) à la dorée (légendaire) ; la boutique vend tout.
    assert.strictEqual(await page.evaluate(() => [rarityOf('couronne'), rarityOf('bandeau_rouge'), COSMETICS.length === ownedItems({ opened: 0, shop: COSMETICS.map((i) => i.id) }).length].join()), 'legendaire,commun,true');
    await page.click('[data-profile-tab=boutique]');
    await page.click('[data-shop-tab=acc]');
    assert.ok(await page.isVisible('#shopGrid .shop-item[data-rarity=legendaire] .rarity-tag'));
    // Étape 85 : coffres au tirage (légendaire 2 %) et coffre gratuit chaque jour.
    assert.strictEqual(await page.evaluate(() => [CHEST_ODDS.legendaire, typeof dailyChestReady(loadChests())].join()), '2,boolean');
    await page.click('[data-profile-tab=collection]');
    // Étape 86 : raretés derrière le « ! », garantie affichée, roulette prête.
    await page.click('#oddsInfo');
    assert.strictEqual(await page.locator('#oddsPanel:not([hidden]) .odds-list li').count(), 4);
    assert.match(await page.textContent('.chest-card .chest-pity'), /Légendaire garanti dans \d+ coffres?/);
    assert.ok(await page.evaluate(() => typeof spinWheel === 'function' && wheelStrip('rare').tiles.length > 30));
    // Étapes 87-88 : économie à 50 XP par pièce (étape 128), onglet Pièces (paiement pas encore branché).
    assert.strictEqual(await page.evaluate(() => [XP_PER_COIN, rarityInfo('legendaire').price, COIN_PACKS.length, PAY_ENABLED].join()), '50,800,5,false');
    await page.click('[data-profile-tab=boutique]');
    await page.click('.shop-plus');
    assert.strictEqual(await page.locator('.pay-grid .pay-pack').count(), 0, 'pas de prix tant que l\'achat n\'est pas branché');
    assert.match(await page.textContent('.pay-box'), /arriveront avec l'appli/);
    assert.match(await page.textContent('.pay-note'), /jamais de coffre payant/);
    // Étape 89 : Accueil (photo + XP, bourse +), onglet Ceinture avec la courbe.
    assert.deepStrictEqual(await page.$$eval('.navbtn', (l) => l.map((b) => b.dataset.view)), ['accueil', 'seance', 'ceinture', 'nutrition', 'amis', 'profil']);
    await page.click('.navbtn[data-view=accueil]');
    assert.ok(await page.isVisible('#homeAvatar svg'));
    assert.match(await page.textContent('#homeXp'), /XP/);
    await page.click('.navbtn[data-view=ceinture]');
    assert.ok(await page.isVisible('#beltChart .belt-line'));
    assert.strictEqual(await page.evaluate(() => xpCurve(loadHistory(), loadMats(), new Date(), 4)[3].xp), await page.evaluate(() => Math.round(gameState(settings, loadHistory(), loadMats(), new Date(), loadWeights()).xp)));
    // Étape 90 : Nutrition (objectifs, 4 repas, recherche d'aliments, quantité).
    await page.click('.navbtn[data-view=nutrition]');
    assert.strictEqual(await page.locator('.nutri-meal').count(), 4);
    await page.click('.nutri-meal[data-meal=diner] .nutri-add');
    await page.fill('#foodSearch', 'riz');
    await page.click('#foodResults [data-food=riz_blanc]');
    await page.click('#foodAdd');
    assert.match(await page.textContent('.nutri-meal[data-meal=diner]'), /Riz blanc cuit/);
    assert.match(await page.textContent('#nutriSum'), /260/);
    // Étape 91 : conseils nutrition (entraînement, compétition, idées de repas) ; Premium depuis l'étape 98.
    await page.click('[data-ntab=conseils]');
    assert.ok(await page.isVisible('.premium-teaser'), 'réservé Premium');
    await page.evaluate(() => { savePremium({ ...loadPremium(), test: true }); premiumChanged(); });
    // Étape 99 : Premium actif -> la bourse du mois est fêtée
    await page.waitForSelector('#celebrate:not([hidden])');
    assert.match(await page.textContent('#celebrateTitle'), /150 pièces/);
    while (await page.isVisible('#celebrate')) await page.click('#celebrateNext');
    await page.waitForSelector('#tipsFuel');
    assert.ok(await page.isVisible('#tipsIdeas'));
    assert.ok(await page.isVisible('#tipsComp'));
    // Étape 92 : qui peut voir mes publications (jamais « tout le monde » avant 18 ans).
    assert.deepStrictEqual(await page.evaluate(() => [audienceOptions({ ageGroup: 'lt18' }).map((o) => o[0]).join(), feedAudience(settings)]), ['private,friends', 'friends']);
    // Étape 93 : le personnage montre le trajet du mouvement (flèche) et la pose d'arrivée.
    assert.deepStrictEqual(await page.evaluate(() => [figureTrail(figurePoses('developpe_militaire')).key, !!figureGuides(figurePoses('squat_pdc')), figureGuides(figurePoses('planche'))]), ['ha1', true, null]);
    // Étape 95 : produits du commerce (code-barres vérifié, étiquette complète).
    assert.deepStrictEqual(await page.evaluate(() => [validBarcode('3017620422003'), validBarcode('3017620422004'), barcodeIn(' 3017 6204 22003 '), nutritionLabel({ kcal: 539, p: 6.3, c: 57.5, f: 30.9, more: { sugars: 56.3 } }, 15).length]), [true, false, '3017620422003', 5]);
    // Étape 96 : plus de produits (populaires d'abord, une valeur manquante = 0) et produits créés à la main.
    assert.deepStrictEqual(await page.evaluate(() => [new URL(offSearchUrl('skyr', 2)).searchParams.get('sort_by'), offToFood({ code: '3302740044786', product_name: 'Blanc de poulet', nutriments: { 'energy-kcal_100g': 105, proteins_100g: 21, fat_100g: 2.1 } }).c, ownFood('2000000000008', { name: 'Galette', kcal: '380', p: '12', c: '60', f: '9' }).mine]), ['-unique_scans_n', 0, true]);
    // Étape 97 : aliments génériques de la table Ciqual (Anses) dans la recherche.
    await page.click('.navbtn[data-view=nutrition]');
    await page.click('[data-ntab=journal]');
    await page.click('.nutri-meal[data-meal=diner] .nutri-add');
    await page.fill('#foodSearch', 'oeuf dur');
    await page.waitForSelector('#foodResults [data-food="cq:22010"]');
    await page.keyboard.press('Escape');
    // Étape 98 : Premium (4,99 €/mois, 29,99 €/an, 7 jours d'essai) et détail des nutriments.
    assert.deepStrictEqual(await page.evaluate(() => [PREMIUM_PLANS.map((p) => premiumPrice(p)).join(' / '), PREMIUM_TRIAL_DAYS, nutrientRows(dayNutrients([{ mi: { iron: 7 } }])).find((r) => r.key === 'iron').pct]), ['29,99 € par an / 4,99 € par mois', 7, 50]);
    // Étape 99 : avantages Premium (pièces du mois, tenues exclusives, stats avancées, séances perso illimitées).
    assert.deepStrictEqual(await page.evaluate(() => [PREMIUM_PERKS.some((x) => x.soon), PREMIUM_MONTHLY_COINS, PREMIUM_ITEMS.length, templateLimit(false), templateLimit(true), advancedStats([], [], new Date()).weeks.length]), [false, 150, 4, 3, 30, 12]);
    // Étape 100 : offres du jour (2 pour tous, 2 Premium), mêmes toute la journée, nouvelles contre des pièces.
    assert.deepStrictEqual(await page.evaluate(() => { const s = ensureOffers(sanitizeChests(null), new Date(2026, 11, 20)); return [s.offers.reg.length, s.offers.pro.length, OFFER_REROLL, offerPrice('gi_or', 50)]; }), [2, 2, 10, 400]);
    // Étape 101 : boosts (gourde x2 / x3 pour la prochaine activité, rallumer la flamme).
    assert.deepStrictEqual(await page.evaluate(() => [BOOSTS.x2.price, BOOSTS.x3.price, activityMult({ date: '2026-12-10', boost: 3 }), takeBoost(activateBoost(buyBoost(sanitizeChests(null), 0, 50000, 'x2'), 'x2')).mult]), [60, 100, 3, 2]);
    // Étape 102 : bannières de profil (9 décors dessinés, dans les coffres et la boutique).
    assert.deepStrictEqual(await page.evaluate(() => [SHOP_ITEMS.filter((i) => i.kind === 'banner').length, bannerSvg('ban_podium').startsWith('<svg'), WEARABLE.includes('banner')]), [9, true, true]);
    // Étape 103 : cadres d'avatar (8 cadres, celui de ceinture suit la progression).
    assert.deepStrictEqual(await page.evaluate(() => [SHOP_ITEMS.filter((i) => i.kind === 'frame').length, (frameSvg('cadre_ceinture', { color: '#1d3bff', stripes: 2 }).match(/stroke-width="4"/g) || []).length, WEARABLE.includes('frame')]), [8, 2, true]);
    // Étape 104 : thèmes de l'appli (18 fonds depuis l'étape 134, appliqués à toute l'appli).
    assert.deepStrictEqual(await page.evaluate(() => { const n = SHOP_ITEMS.filter((i) => i.kind === 'theme').length; applyTheme('theme_menthe'); const a = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(); applyTheme(loadChests().theme); return [n, a, WEARABLE.includes('theme')]; }), [18, '#12805a', true]);
    // Étape 105 : maintenir pour confirmer (un simple tap ne supprime rien, le clavier garde la question).
    assert.deepStrictEqual(await page.evaluate(() => [holdDecision({ held: false, detail: 1 }), holdDecision({ held: false, detail: 0 }), holdDecision({ held: true, detail: 0 })]), ['hint', 'ask', 'go']);
    // Étape 106 : onglets qui s'étirent (le bord avant mène, l'arrière rattrape).
    assert.deepStrictEqual(await page.evaluate(() => { const t = pillTiming({ left: 0, width: 50 }, { left: 100, width: 50 }); return [t.dir, t.right.delay, t.left.delay > 0]; }), [1, 0, true]);
    // Étape 107 : « Oss » liquide (l'or monte dans le bouton quand on l'active).
    assert.strictEqual(await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<button class="oss-btn oss-pop" aria-pressed="true">Oss</button>'; document.body.append(d); const n = getComputedStyle(d.firstChild, '::before').animationName; d.remove(); return n; }), 'oss-liquid');
    // Étape 108 : fenêtres qui sortent du bouton touché, bouton qui devient une barre de chargement.
    assert.deepStrictEqual(await page.evaluate(() => { const bt = document.createElement('button'); bt.className = 'btn'; setBusy(bt, true); const on = bt.getAttribute('aria-busy'); setBusy(bt, false); return [growOrigin({ x: 50, y: 60, t: 0 }, { left: 0, top: 10, width: 100, height: 100 }, 10), on, bt.hasAttribute('aria-busy')]; }), ['50px 50px', 'true', false]);
    // 0.108.1 : passage de minuit détecté (l'écran est redessiné pour le nouveau jour).
    assert.deepStrictEqual(await page.evaluate(() => [dayRolled('2026-12-19', new Date(2026, 11, 20, 0, 1)), dayRolled('2026-12-20', new Date(2026, 11, 20, 23, 0))]), ['2026-12-20', null]);
    // 0.108.2 : séance pas finie un jour d'avant : plus proposée, rangée à sa vraie date.
    assert.strictEqual(await page.evaluate(() => expireWorkout({ date: '2000-01-01', startedAt: 1, items: [{ log: [] }] }, '2000-01-02').entry), null);
    // Étape 111 : page Premium en tableau Gratuit / Premium.
    assert.strictEqual(await page.evaluate(() => paywallRows().length), await page.evaluate(() => PREMIUM_PERKS.length + 1));
    // Étape 112 : podium (2e, 1er, 3e) et ta place.
    assert.deepStrictEqual(await page.evaluate(() => { const l = leaderboard([{ user_id: 'a', pseudo: 'A', stats: { flame: 5 } }, { user_id: 'b', pseudo: 'B', stats: { flame: 9 } }], 'a', 'flame', 'w'); return [podiumSlots(l).map((r) => r && r.id), myPlace(l)]; }), [['a', 'b', null], { rank: 2, top: 100 }]);
    // Étape 113 : « Flemme ! » à partir de 3 jours sans séance.
    assert.strictEqual(await page.evaluate(() => slackers([{ user_id: 'x', pseudo: 'X', stats: { lastDay: '2000-01-01' } }], 'me').length), 1);
    // Étape 114 : posts en cartes et recherche d'amis.
    assert.deepStrictEqual(await page.evaluate(() => [postView({ kind: 'mat', payload: { type: 'cours', minutes: 90, rounds: 5 } }).title, friendMatches('Léa_BJJ', 'LEA')]), ['Cours de JJB', true]);
    // Étape 115 : photo de profil (chemin dans son dossier, carré centré de 256 px).
    assert.deepStrictEqual(await page.evaluate(() => [photoPathOk('0b9c2f3e-1a2b-4c5d-8e9f-0123456789ab/a1.jpg'), photoPathOk('../a.jpg'), cropSquare(1000, 500).size]), [true, false, 256]);
    // Étape 116 : photos de séance (1280 px, 4 au plus) et posts masqués.
    assert.deepStrictEqual(await page.evaluate(() => [fitBox(2560, 1440).w, withPostPhoto({ photos: ['a', 'b', 'c', 'd'].map((x) => `0b9c2f3e-1a2b-4c5d-8e9f-0123456789ab/${x}.jpg`) }, 'x'), visibleFeed([{ id: 1 }, { id: 2 }], [1]).length]), [1280, null, 1]);
    // Étape 117 : publier comme une story (photo seule + légende).
    assert.deepStrictEqual(await page.evaluate(() => { const p = buildPost(null, ['0b9c2f3e-1a2b-4c5d-8e9f-0123456789ab/a.jpg'], ' Oss ', 0, 0); return [p.kind, p.payload.caption, composerReady({ item: null, photos: 0 })]; }), ['photo', 'Oss', false]);
    // Étape 118 : bouton Poster (dernière séance, dernier succès, libre).
    assert.deepStrictEqual(await page.evaluate(() => { const c = postChoices([{ key: 'm:1', kind: 'mat', at: 1, payload: {} }, { key: 'belt:2', kind: 'belt', at: 1, payload: {} }], ['belt:2']); return [c.session.state, c.win.state]; }), ['new', 'shared']);
    // Étape 119 : réactions selfie et commentaires.
    assert.deepStrictEqual(await page.evaluate(() => [commentOk('  a  b '), commentOk('   '), realmojiRow([], 'x').mine, canDeleteComment({ user_id: 'a' }, { user_id: 'b' }, 'b')]), ['a b', null, null, true]);
    // Étape 121 : bouton retour Android (accueil puis quitter).
    assert.deepStrictEqual(await page.evaluate(() => [isNativeApp(), backPlan(() => false, 'nutrition'), backPlan(() => false, 'accueil')]), [false, 'home', 'exit']);
    // Étape 122 : mes posts (les miens, du plus récent) et suppression dans les fils gardés.
    assert.deepStrictEqual(await page.evaluate(() => [myPostsView([{ id: 1, user_id: 'a', created_at: '1' }, { id: 2, user_id: 'b', created_at: '2' }, { id: 3, user_id: 'a', created_at: '3' }], 'a').map((p) => p.id), dropPost([{ id: 1 }, { id: 2 }], 2).length]), [[3, 1], 1]);
    // Étape 123 : bouton photo dans l'onglet Profil (sans compte : créer un compte).
    assert.deepStrictEqual(await page.evaluate(() => [myPhotoAction(null, null), document.querySelector('#heroPhotoPick') ? 1 : 0]), ['signup', 1]);
    // Étape 124 : catalogue salle / poids du corps et choix plein écran.
    assert.ok(await page.evaluate(() => catalogFor('salle', settings).length > catalogFor('pdc', settings).length && catalogFor('pdc', settings).every((e) => !e.equip.length)));
    assert.strictEqual(await page.locator('#exPicker[open]').count(), 0);
    // Étape 130 : objectif et muscles.
    assert.deepStrictEqual(await page.evaluate(() => [!!exGoal('squat_barre'), /Quadriceps/.test(exMuscles('squat_barre')), exMuscles('pigeon')]), [true, true, '']);
    // Étape 132 : interface allégée (réglages repliés, version hors en-tête).
    assert.deepStrictEqual(await page.evaluate(() => [document.querySelectorAll('#view-reglages details.set-item').length >= 14, !document.querySelector('.topbar #version'), !!document.querySelector('.jjb-links #histBtn')]), [true, true, true]);
    // Étapes 133-134 : design en verre (fond gris) et fonds d'écran premium.
    assert.deepStrictEqual(await page.evaluate(() => [getComputedStyle(document.documentElement).getPropertyValue('--w1').trim(), SHOP_ITEMS.filter((i) => i.kind === 'theme').length, rarityOf('theme_holo'), !('--surface-2' in themeVars('theme_cosmos'))]), ['#55657f', 18, 'legendaire', true]);
    // Étape 135 : aperçu des cosmétiques (fiche pour les tenues, essai en vrai pour les fonds d'écran).
    assert.deepStrictEqual(await page.evaluate(() => [previewMode(shopItem('theme_cosmos')), previewMode(shopItem('gi_or')), !!document.getElementById('previewDlg'), !!document.getElementById('previewBar')]), ['app', 'sheet', true, true]);
    assert.strictEqual(await page.evaluate(() => previewCanBuy(shopItem('gi_or'), [], 500, { price: 480 })), 'buy');
    // Étape 138 : perso 3D animé sur tous les exercices, aux couleurs du joueur.
    assert.deepStrictEqual(await page.evaluate(() => [EXERCISES.every((e) => hasPerso3d(e.id)), typeof showExDemo, perso3dColors('blanche', null).top]), [true, 'undefined', '#2f66d8']);
    // Étape 139 : mascotte 3D, toutes les images de l'écran sont composées.
    await page.evaluate(() => showView('profil'));
    await page.waitForFunction(() => document.querySelector('#heroFigure .mascot image') && !document.querySelector('#heroFigure .mascot image:not([href])'));
    // Étape 140 : programme de 4 semaines, on peut remplacer ou décaler un exercice.
    assert.deepStrictEqual(await page.evaluate(() => { const g = programFor(settings, new Date()); return [['A', 'B'].includes(g.letter), g.weeks, typeof replaceItem, typeof laterExercise, !!document.getElementById('planDlg')]; }), [true, 4, 'function', 'function', true]);
    // Étape 141 : les cartes ne se touchent jamais, la bibliothèque a ses images et sa recherche, le prix Premium est visible.
    for (const v of ['accueil', 'seance', 'ceinture', 'nutrition', 'historique', 'profil', 'jjb', 'rounds', 'reglages']) {
      const stuck = await page.evaluate((name) => {
        showView(name);
        const boxes = [...document.querySelectorAll(`#view-${name} .card`)].filter((c) => c.offsetParent && !c.parentElement.closest('.card')).map((c) => c.getBoundingClientRect());
        return boxes.slice(1).filter((b, k) => b.top >= boxes[k].bottom - 1 && b.top - boxes[k].bottom < 7).length;
      }, v);
      assert.strictEqual(stuck, 0, `cartes collées : ${v}`);
    }
    assert.match(await page.evaluate(() => { toast('Essai'); return getComputedStyle(document.getElementById('toast')).backgroundColor; }), /^rgb\(/, 'message court : fond plein');
    await page.evaluate(() => showView('bibliotheque'));
    await page.fill('#libSearch', 'SQUAT');
    assert.ok(await page.evaluate(() => { const n = [...document.querySelectorAll('#libList .lib-ex')]; return n.length > 0 && n.every((x) => /squat/i.test(x.textContent) && x.querySelector('.mini-perso canvas')); }));
    await page.fill('#libSearch', 'zzz');
    assert.strictEqual(await page.locator('#libList .pick-empty').count(), 1);
    await page.fill('#libSearch', '');
    const prem = await page.evaluate(() => { const k = localStorage.getItem('bjjprep.premium'); localStorage.removeItem('bjjprep.premium'); openPaywall(); return k; });
    assert.ok(await page.evaluate(() => document.querySelector('.premium-plans').getBoundingClientRect().bottom < document.getElementById('premiumBuy').getBoundingClientRect().top));
    await page.evaluate((k) => { closePaywall(); if (k) localStorage.setItem('bjjprep.premium', k); }, prem);

    // Étape 126 : quitter en pleine séance avec confirmation.
    assert.deepStrictEqual(await page.evaluate(() => [quitChoices({ items: [{ log: [] }] }).actions.length, !!document.getElementById('quitDlg')]), [2, true]);
    assert.deepStrictEqual(errors, []);
    console.log('OK');
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch((e) => { console.error('FAIL:', e.message, e.stack.split('\n').find((l) => l.includes('e2e.js'))); process.exit(1); });
