const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const S = __dirname;
const D = { ...devices['iPhone 15 Pro'], viewport: { width: 402, height: 778 }, deviceScaleFactor: 1.5, serviceWorkers: 'block', locale: process.env.LANGUE === 'en' ? 'en-US' : 'fr-FR' };   // LANGUE=en : l'appli en anglais
// Pratiquant réaliste : 6 semaines, séances produites par le vrai générateur.
const seed = (note) => {
  const S = { bjjDays: ['lun', 'mer', 'ven'], prepDays: ['mar', 'jeu', 'sam'], equipment: ['halteres', 'barre', 'traction', 'kettlebell', 'banc'], level: 'intermediaire', sensitiveZones: [], unit: 'kg', configured: true, bodyweight: 78, belt: 'bleue', name: 'Karim', sex: 'homme', age: 29, height: 178 };
  const h = []; const mat = [];
  for (let i = 42; i >= 1; i--) {
    const d = new Date(); d.setDate(d.getDate() - i); d.setHours(18, 0, 0, 0);
    const k = dateKey(d); const wd = d.getDay(); const wk = Math.floor((42 - i) / 7);
    if ([2, 4, 6].includes(wd) && i % 13) {
      const s = generateSession(S, d);
      const t = d.getTime();
      h.push({ id: String(t), date: k, startedAt: t, finishedAt: t + 47 * 60000, type: s.type, label: s.label, unit: 'kg', exercises: s.blocks.flatMap((b) => b.items).map((it) => { const e = it.ex; return { id: e.id, name: e.name, cat: e.cat, mode: e.mode, loaded: e.loaded, target: it.reps || it.time, log: Array.from({ length: it.sets || 1 }, () => e.mode === 'time' ? { time: it.time || 35 } : { reps: it.reps || 10, ...(e.loaded ? { weight: 20 + wk * 2.5 } : {}) }) }; }) });
    }
    if ([1, 3, 5].includes(wd)) mat.push({ id: 'm' + i, date: k, startedAt: d.getTime(), minutes: 90, type: 'cours', rounds: 5, notes: note, subsFor: 2, subsAgainst: 1, techniques: ['triangle', 'kimura'] });
  }
  localStorage.setItem('bjjprep.settings', JSON.stringify(S)); localStorage.setItem('bjjprep.onboarded', '1');
  for (const x of h) for (const e of x.exercises) if (e.mode === 'time') for (const l of e.log) { l.seconds = l.time || 35; delete l.time; }
  localStorage.setItem('bjjprep.history', JSON.stringify(h)); localStorage.setItem('bjjprep.mat', JSON.stringify(mat));
  return h.length + ' ' + mat.length + ' ' + JSON.stringify(h.at(-1)).slice(0, 300);
};
async function open(mode, extra = {}) {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...D, ...extra }); const p = await ctx.newPage(); if (extra.jour) await p.clock.setFixedTime(new Date(extra.jour));
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  if (!extra.social) await p.route(/supabase\.co/, (r) => r.abort());
  await p.goto('http://localhost:8765/');
  if (mode === 'rich') { const r = await p.evaluate(seed, process.env.LANGUE === 'en' ? 'Half guard pass' : 'Passage en demi-garde'); if (process.env.VERB) console.log(r); await p.reload(); await p.waitForSelector('#splash', { state: 'detached' }); await p.waitForTimeout(900); let k = 0; for (; k < 60 && await p.isVisible('#celebrate'); k++) { await p.evaluate(() => document.querySelector('#celebrateNext').click()); await p.waitForTimeout(120); } console.log('fêtes à la suite', k); }
  return { b, ctx, p, errs };
}
async function settle(p) { await p.waitForFunction(() => ![...document.querySelectorAll('.mascot image:not([href])')].some((i) => i.getClientRects().length), null, { timeout: 15000 }).catch(() => console.log('mascotte vide')); await p.waitForTimeout(500); }
// Captures successives d'un écran, rangées côte à côte.
async function strip(p, name, max = 6) {
  await settle(p); const H = 778; const n = Math.min(max, Math.ceil(await p.evaluate(() => (document.documentElement.scrollHeight - 80) / (innerHeight - 190)))); const f = [];
  for (let i = 0; i < Math.max(1, n); i++) { await p.evaluate((i) => scrollTo({ top: i * (innerHeight - 190), behavior: 'instant' }), i); await p.waitForTimeout(250); const x = `${S}/tour/_${name}_${i}.png`; await p.screenshot({ path: x }); f.push(x); }
  execFileSync(S + '/bl/venv/bin/python', ['-c', 'import sys;from PIL import Image\nI=[Image.open(f) for f in sys.argv[2:]]\nw,h=I[0].size\no=Image.new("RGB",((w+16)*len(I),h),(255,0,255))\nfor i,m in enumerate(I):o.paste(m,(i*(w+16),0))\no.save(sys.argv[1])', `${S}/tour/${name}.png`, ...f]);
  console.log(name, f.length, 'pages', await p.evaluate(() => document.documentElement.scrollHeight));
}
module.exports = { open, strip, settle, S };
