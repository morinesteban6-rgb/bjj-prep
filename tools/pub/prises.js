// L'appli filmée en marche, image par image (24/s) : node prises.js <dossier> <prise> [pas]   (serveur local, port 8765)
const { open, settle } = require('./tour_lib'); const fs = require('fs');
const [, , O, QUOI, PAS = 1] = process.argv; const T0 = Date.parse('2026-12-22T17:30:00Z'); const MS = 1000 / 24;
const CACHE = '.coach{display:block!important}.coach-figure,.mini-perso{display:none!important}.ex summary{grid-template-columns:1fr!important}.wo-figure,.wo-figure-next,.wo-figure-small,.perso3d,.mascot,.home-avatar{display:none!important} .toast,.nav-dot,.xp-tip{display:none!important} *{caret-color:transparent!important;transition:none!important;animation:none!important} #doigt{position:fixed;z-index:99999;width:54px;height:54px;margin:-27px;border-radius:50%;background:rgba(255,255,255,.42);box-shadow:0 0 0 1.5px rgba(255,255,255,.55);pointer-events:none;opacity:0}';
const doux = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * x * (x * (6 * x - 15) + 10); };
(async () => { fs.mkdirSync(O, { recursive: true });
  const { b, p, errs } = await open('rich', { viewport: { width: 402, height: 812 }, deviceScaleFactor: 2.5, jour: T0 });
  await p.evaluate((c) => { const s = document.createElement('style'); s.textContent = c; document.head.append(s); const d = document.createElement('div'); d.id = 'doigt'; document.body.append(d); window.beep = () => {}; }, CACHE);
  const temps = (ms) => p.clock.setFixedTime(new Date(T0 + ms));
  const haut = (y) => p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
  const vue = async (v) => { await p.evaluate((v) => { showView(v); scrollTo(0, 0); }, v); await p.waitForTimeout(1300); };
  const doigt = (sel, k) => p.evaluate(([sel, k]) => { const d = document.getElementById('doigt'); const e = sel ? document.querySelector(sel) : null; if (!e || k <= 0) { d.style.opacity = 0; return; } const r = e.getBoundingClientRect(); d.style.left = r.left + r.width * 0.62 + 'px'; d.style.top = r.top + r.height * 0.55 + 'px'; d.style.opacity = Math.min(1, k * 2); d.style.transform = `scale(${1.5 - 0.6 * k})`; e.style.transform = `scale(${1 - 0.035 * k})`; e.style.filter = `brightness(${1 + 0.25 * k})`; }, [sel, k]);
  const appui = (n, c) => Math.max(0, 1 - Math.abs(n - c) / 4);                       // doigt posé autour de l'image c
  const photo = (n) => p.screenshot({ path: `${O}/${QUOI}_${String(n).padStart(3, '0')}.jpg`, quality: 93, type: 'jpeg' });
  const film = async (N, f) => { for (let n = 0; n < N; n += +PAS) { await f(n, n * MS); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await photo(n); } console.log(QUOI, N); };

  if (QUOI === 'chrono') { await vue('rounds');                                       // repos 0:02, 0:01, puis round 2
    await p.evaluate((t) => { roundsRun = { cfg: { ...ROUNDS_DEFAULTS, roundSec: 300, restSec: 60, rounds: 5 }, startAt: t, pausedAt: null }; }, T0 - 0);
    const deb = await p.evaluate(() => (roundsRun.cfg.prepSec + 360) * 1000);
    await film(72, async (n, t) => { await temps(deb - 2000 + t + 1); await p.evaluate(() => renderRounds()); }); }
  if (QUOI === 'seance') { await vue('seance');
    await film(72, async (n) => { await haut(560 * doux((n - 8) / 34) - 560 * doux((n - 42) / 16)); await doigt('#startBtn', appui(n, 64)); }); }
  if (QUOI === 'serie') { await vue('seance'); await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(600);
    await p.evaluate(() => { const i = wo.items.findIndex((x) => x.loaded && x.id.startsWith('dev')); wo.pos = { i: i < 0 ? 3 : i, set: 0 }; wo.phase = 'work'; prepareDraft(); renderWorkout(); });
    let fait = false; await film(84, async (n, t) => { await temps(t); if (n >= 40 && !fait) { fait = true; await p.evaluate(() => { [...document.querySelectorAll('#view-workout button')].find((x) => /Série faite/.test(x.textContent)).click(); }); }
      if (n < 40) { await p.evaluate(() => { const x = [...document.querySelectorAll('#view-workout button')].find((x) => /Série faite/.test(x.textContent)); x.id = 'fait'; }); await doigt('#fait', appui(n, 37)); } else { await doigt('', 0); await p.evaluate(() => tick && tick()).catch(() => {}); } }); }
  if (QUOI === 'agenda') { await vue('historique'); await film(60, async (n) => { await haut(1180 * doux((n - 14) / 44)); }); }
  if (QUOI === 'records') { await vue('records'); await film(48, async (n) => { await haut(1500 * doux(n / 46)); });
    await haut(0); const l = p.locator('#view-records .card, #view-records li, #view-records .record').filter({ hasText: 'Développé couché' }).first(); await l.screenshot({ path: `${O}/carte.png`, omitBackground: true }).catch((e) => console.log('carte', e.message.split('\n')[0])); }
  if (QUOI === 'nutrition') { await vue('nutrition');
    const repas = [['matin', 'avoine', 90], ['matin', 'oeuf', 180], ['matin', 'banane', 120], ['midi', 'poulet', 200], ['midi', 'riz_blanc', 300], ['midi', 'huile_olive', 12], ['soir', 'saumon', 180], ['soir', 'pates', 300], ['collation', 'skyr', 200]];
    console.log(await p.evaluate(() => [MEALS.map ? JSON.stringify(MEALS) : Object.keys(MEALS), FOODS.filter((f) => /^(avoine|flocons|oeuf|banane|poulet|saumon|skyr|pates|riz_blanc|huile)/.test(f.id)).map((f) => f.id).join()].join(' | ')));
    await film(60, async (n) => { await p.evaluate(([k, R]) => { const d = nutriDate(); let s = { ...loadFood(), days: {}, water: {} }; const M = (Array.isArray(MEALS) ? MEALS.map((m) => m.id || m[0] || m) : Object.keys(MEALS)); const map = { matin: M[0], midi: M[1], soir: M[2], collation: M[3] };
        R.forEach(([m, id, g], i) => { const q = Math.min(1, k * R.length - i); const f = FOODS.find((f) => f.id.startsWith(id)); if (f && q > 0) s = addFoodEntry(s, d, map[m], f, g * q); }); s.water = { [d]: Math.floor(k * 9) }; saveFood(s); renderNutrition(); }, [doux((n - 4) / 46), repas]); }); }
  if (QUOI === 'ceinture') { await vue('ceinture'); const H = await p.evaluate(() => [localStorage['bjjprep.history'], localStorage['bjjprep.mat']].map((x) => JSON.parse(x)));
    let av = -1; await film(60, async (n) => { const k = doux((n - 4) / 46); const j = Math.round(3 + 39 * k); if (j !== av) { av = j; await p.evaluate(([H, lim]) => { localStorage['bjjprep.history'] = JSON.stringify(H[0].filter((x) => x.startedAt <= lim)); localStorage['bjjprep.mat'] = JSON.stringify(H[1].filter((x) => x.startedAt <= lim)); document.querySelectorAll('dialog[open]').forEach((d) => d.close()); showView('accueil'); showView('ceinture'); }, [H, T0 - (42 - j) * 864e5]); } }); }
  if (QUOI === 'murs') { for (const [v, y] of [['accueil', 0], ['seance', 480], ['rounds', 0], ['historique', 0], ['historique', 820], ['records', 200], ['ceinture', 0], ['nutrition', 0], ['profil', 330], ['jjb', 0], ['profil', 1050]]) { await vue(v); await haut(y); await p.waitForTimeout(200); await p.screenshot({ path: `${O}/mur_${v}${y}.jpg`, quality: 93, type: 'jpeg' }); } }
  if (errs.length) console.log('ERREURS', errs); await b.close(); })();
