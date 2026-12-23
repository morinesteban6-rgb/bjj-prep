// Écrans de la pub à voix off, en anglais, 24 images/s : LANGUE=en node prises_voix.js <dossier> <prise>   (serveur local, port 8765)
// Les durées suivent la voix (voir SCENES dans montage_voix.py).
const { open } = require('./tour_lib'); const fs = require('fs');
const [, , O, QUOI] = process.argv; const T0 = Date.parse('2026-12-22T17:30:00Z');
const CACHE = /const CACHE = '(.*)';/.exec(fs.readFileSync(__dirname + '/prises.js', 'utf8'))[1].replace(/\\'/g, "'");      // même doigt, mêmes éléments cachés que la pub pro
const doux = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * x * (x * (6 * x - 15) + 10); };
const appui = (n, c) => Math.max(0, 1 - Math.abs(n - c) / 4);
(async () => { fs.mkdirSync(O, { recursive: true });
  const { b, p, errs } = await open('rich', { viewport: { width: 402, height: 812 }, deviceScaleFactor: 2.5, jour: T0 });
  await p.evaluate((c) => { const s = document.createElement('style'); s.textContent = c + ' .onboard *,.btn,.chip{transition:none!important;animation:none!important}'; document.head.append(s); const d = document.createElement('div'); d.id = 'doigt'; document.body.append(d); window.beep = () => {}; }, CACHE);
  const temps = (ms) => p.clock.setFixedTime(new Date(T0 + ms));
  const haut = (y) => p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
  const vue = async (v) => { await p.evaluate((v) => { showView(v); scrollTo(0, 0); }, v); await p.waitForTimeout(1300); };
  const doigt = (sel, k) => p.evaluate(([sel, k]) => { const d = document.getElementById('doigt'); d.style.zIndex = 9999; const e = sel ? document.querySelector(sel) : null; if (!e || k <= 0) { d.style.opacity = 0; return; } const r = e.getBoundingClientRect(); d.style.left = r.left + r.width / 2 + 'px'; d.style.top = r.top + r.height / 2 + 'px'; d.style.opacity = k; }, [sel, k]);
  // taps : [image, sélecteur, texte ou null, action éventuelle]
  const film = async (N, taps, f) => { const T = taps.map((t) => ({ n: t[0], sel: t[1], txt: t[2], fait: false }));
    for (let n = 0; n < N; n++) { if (f) await f(n);
      const t = T.find((t) => Math.abs(n - t.n) < 4);
      await p.evaluate(() => document.getElementById('cible')?.removeAttribute('data-cible'));
      if (t) { const ok = await p.evaluate(([sel, txt, clic]) => { document.querySelectorAll('[data-cible]').forEach((x) => x.removeAttribute('data-cible')); const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length && (!txt || x.textContent.includes(txt))); if (!e) return false; if (clic) e.click(); e.dataset.cible = '1'; return true; }, [t.sel, t.txt, n >= t.n && !t.fait]); if (n >= t.n) t.fait = true; if (!ok && n <= t.n) console.log(QUOI, n, 'introuvable', t.sel, t.txt); await doigt('[data-cible]', appui(n, t.n)); } else await doigt('', 0);
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await p.screenshot({ path: `${O}/${QUOI}_${String(n).padStart(3, '0')}.jpg`, quality: 94, type: 'jpeg' }); }
    console.log(QUOI, N); };
  const seance = async () => { await vue('seance'); await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(600); };

  if (QUOI === 'debut') { await p.evaluate(() => openOnboarding()); await p.waitForTimeout(900);
    await film(105, [[26, '#onboardNext', null], [70, '.onboard-option', 'Less than 6']]); }
  if (QUOI === 'zone') { await p.evaluate(() => { openOnboarding(); onboard.page = 7; renderOnboarding(); }); await p.waitForTimeout(900);
    await film(45, [[12, '.onboard-option', 'Knees'], [28, '.onboard-option', 'Lower back']]); }
  if (QUOI === 'plan') { await vue('seance');
    await film(97, [], (n) => haut(500 * doux((n - 14) / 36))); }
  if (QUOI === 'exo') { await seance();
    await p.evaluate(() => { const e = EXERCISES.find((x) => /goblet/i.test(x.id + x.name)); Object.assign(wo.items[2], { id: e.id, name: e.name, cat: e.cat, mode: e.mode, loaded: e.loaded, perSide: !!e.perSide }); wo.pos = { i: 2, set: 0 }; wo.phase = 'work'; prepareDraft(); wo.draft.weight = 13; renderWorkout(); scrollTo(0, 0); });
    await film(90, [[14, '#view-workout [aria-label*="plus"][aria-label^="Weight"], #view-workout [aria-label*="+"][aria-label^="Weight"]'], [21, '#view-workout [aria-label*="plus"][aria-label^="Weight"], #view-workout [aria-label*="+"][aria-label^="Weight"]'], [28, '#view-workout [aria-label*="plus"][aria-label^="Weight"], #view-workout [aria-label*="+"][aria-label^="Weight"]'], [66, '#view-workout button', 'Set done']], (n) => temps(n * 1000 / 24)); }
  if (QUOI === 'carnet') { await vue('jjb'); await p.evaluate(() => { document.getElementById('matDetails').open = true; }); await p.waitForTimeout(200);
    const y = await p.evaluate(() => document.querySelector('[data-counter=rounds]').getBoundingClientRect().top + scrollY - 200); await haut(y);
    await film(60, [[12, '[data-counter=rounds] [data-step="1"]'], [21, '[data-counter=rounds] [data-step="1"]'], [30, '[data-counter=rounds] [data-step="1"]'], [44, '[data-counter=subsFor] [data-step="1"]']]); }
  if (QUOI === 'progres') { await vue('ceinture'); const H = await p.evaluate(() => [localStorage['bjjprep.history'], localStorage['bjjprep.mat']].map((x) => JSON.parse(x)));
    let av = -1; await film(45, [], async (n) => { const j = Math.round(3 + 39 * doux(n / 32)); if (j !== av) { av = j; await p.evaluate(([H, lim]) => { localStorage['bjjprep.history'] = JSON.stringify(H[0].filter((x) => x.startedAt <= lim)); localStorage['bjjprep.mat'] = JSON.stringify(H[1].filter((x) => x.startedAt <= lim)); showView('ceinture'); scrollTo(0, 0); }, [H, T0 - (42 - j) * 864e5]); } }); }
  if (QUOI === 'fatigue') { await vue('seance'); await film(56, [[18, '#tiredChip', null]]); }
  if (errs.length) console.log('ERREURS', errs); await b.close(); })();
