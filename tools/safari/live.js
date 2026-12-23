// Ouvre l'appli EN LIGNE avec le moteur de Safari (WebKit) et vérifie que les images 3D s'affichent,
// à la première visite puis après rechargement, quand le service worker sert les fichiers.
const { webkit, devices } = require('playwright');

const URL_APP = process.env.APP_URL || 'https://morinesteban6-rgb.github.io/bjj-prep/';
(async () => {
  const b = await webkit.launch();
  const ctx = await b.newContext({ ...devices['iPhone 15 Pro'], locale: 'fr-FR' });
  const p = await ctx.newPage();
  const log = [];
  p.on('pageerror', (e) => log.push(`erreur ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') log.push(`console ${m.text()}`); });
  p.on('requestfailed', (r) => log.push(`échec ${r.url()} ${r.failure() && r.failure().errorText}`));
  p.on('response', (r) => { if (r.status() >= 400) log.push(`${r.status()} ${r.url()}`); });
  await p.addInitScript(() => {
    localStorage.setItem('bjjprep.settings', JSON.stringify({ bjjDays: ['lun'], equipment: ['halteres'], level: 'intermediaire', sensitiveZones: [], unit: 'kg', configured: true }));
  });
  let bad = 0;
  for (const tour of ['première visite', 'rechargement', 'troisième']) {
    await p.goto(URL_APP);
    await p.waitForTimeout(6000);
    const r = await p.evaluate(async () => {
      profileTab = 'boutique';
      showView('profil');
      const box = document.createElement('div');
      box.className = 'wo-figure';
      box.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#1b1e2c';
      document.body.append(box);
      showExercise(box, 'pec_deck', 'blanche', figureOutfit());
      await new Promise((k) => { setTimeout(k, 6000); });
      const c = box.querySelector('canvas');
      const all = [...document.querySelectorAll('.mascot image')];
      return {
        version: APP_VERSION,
        sw: !!navigator.serviceWorker.controller,
        exo3d: !!(c && c.dataset.frame),
        mascottes: all.length,
        vides: all.filter((i) => !i.getAttribute('href')).length,
      };
    });
    console.log(tour, JSON.stringify(r));
    if (!r.exo3d || r.vides) bad += 1;
    await p.screenshot({ path: `safari-${tour.replace(/\W/g, '')}.png` });
  }
  console.log(log.slice(0, 20).join('\n') || 'aucune erreur');
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
