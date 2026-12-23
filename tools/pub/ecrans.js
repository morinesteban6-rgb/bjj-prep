const { open, settle } = require('./tour_lib'); const O = __dirname;
(async () => { const { b, p, errs } = await open('rich', { viewport: { width: 402, height: 812 }, deviceScaleFactor: 3 });
  const snap = async (n) => { await settle(p); await p.waitForTimeout(1800); await p.evaluate(() => document.querySelectorAll('.toast.show').forEach((t) => t.classList.remove('show'))); await p.waitForTimeout(300); await p.screenshot({ path: `${O}/e_${n}.png` }); };
  for (const v of ['accueil', 'seance', 'ceinture', 'nutrition', 'profil']) { await p.evaluate((v) => showView(v), v); await p.waitForTimeout(2500); await snap(v); }
  await p.evaluate(() => showView('seance')); await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(700);
  await p.evaluate(() => { wo.pos = { i: 3, set: 1 }; wo.phase = 'work'; prepareDraft(); renderWorkout(); }); await p.waitForTimeout(900); await snap('wo');
  console.log(errs); await b.close(); })();
