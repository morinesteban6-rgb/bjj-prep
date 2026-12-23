// Captures de l'appli pour la pub : node ecrans.js (serveur local sur le port 8765). Un mardi, jour de séance.
const { open, settle } = require('./tour_lib'); const O = __dirname;
(async () => { const { b, p, errs } = await open('rich', { viewport: { width: 402, height: 812 }, deviceScaleFactor: 3, jour: '2026-12-22T17:30:00' });
  const snap = async (n) => { await settle(p); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelectorAll('.toast.show').forEach((t) => t.classList.remove('show'))); await p.waitForTimeout(300); await p.screenshot({ path: `${O}/e_${n}.png` }); };
  for (const v of ['accueil', 'seance', 'ceinture']) { await p.evaluate((v) => showView(v), v); await p.waitForTimeout(2300); await snap(v); }
  await p.evaluate(() => { showView('seance'); document.getElementById('startBtn').click(); }); await p.waitForTimeout(700);
  console.log(await p.evaluate(() => wo.queue ? wo.queue.map((q, i) => i + ' ' + (q.ex ? q.ex.id : q.id) + ' ' + q.mode).join(', ') : Object.keys(wo).join()));
  const i = process.env.EXO ? +process.env.EXO : 4;
  await p.evaluate((i) => { wo.pos = { i, set: 1 }; wo.phase = 'work'; prepareDraft(); renderWorkout(); }, i); await p.waitForTimeout(900); await snap('wo');
  // l'exercice image par image, pour l'écran animé de la vidéo
  const n = await p.evaluate(() => PERSO3D.tractions.n).catch(() => 16);
  for (let f = 0; f < n; f++) { await p.evaluate((f) => { window.perso3dFrame = () => f; }, f); await p.waitForTimeout(150); await p.screenshot({ path: `${O}/e_wo${f}.png` }); }
  console.log(errs); await b.close(); })();
