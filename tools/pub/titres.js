// Textes de la vidéo, image par image, sur fond transparent : node titres.js <dossier> [pas]
const { chromium } = require('playwright'); const fs = require('fs'); const F = __dirname + '/../../fonts/'; const [, , O, PAS = 1] = process.argv;
const b64 = (f) => fs.readFileSync(f).toString('base64');
// [classe, haut en px, lignes, entrée de chaque ligne, sortie]
const T = [
  ['h', 96, ['Le tatami,', 'ça se prépare.'], [0.75, 1.5], 3.7],
  ['h', 150, ['Vois ta', 'progression.'], [4.25, 4.5], 6.75],
  ['h', 190, ['Suis le geste.'], [7.25], 9.75],
  ['h', 190, ['Garde la flamme.'], [10.25], 11.7],
  ['n', 1210, ['BJJ Prep'], [13.0], 99], ['p', 1432, ['La prépa physique du JJB'], [13.35], 99], ['b', 1535, ['Bientôt sur iPhone'], [13.7], 99],
];
(async () => { fs.mkdirSync(O, { recursive: true }); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(`<style>@font-face{font-family:C;src:url(data:font/woff2;base64,${b64(F + 'barlow-condensed-latin-800.woff2')})}@font-face{font-family:T;src:url(data:font/woff2;base64,${b64(F + 'barlow-latin-600.woff2')})}
  *{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;position:relative;overflow:hidden;background:transparent;color:#fff;text-align:center}.g{position:absolute;left:0;right:0}
  .h div{font:800 158px/1.0 C;letter-spacing:-.01em;filter:drop-shadow(0 6px 26px rgba(0,0,0,.75))}.n div{font:800 200px/1 C;filter:drop-shadow(0 6px 30px rgba(0,0,0,.7))}.p div{font:600 54px/1.2 T;color:#d6d4f6}.b div{display:inline-block;padding:30px 60px;border-radius:999px;background:#6a48f5;font:600 48px/1 T}
  span{display:inline-block;white-space:pre}</style>${T.map(([c, y, l]) => `<div class="g ${c}" style="top:${y}px">${l.map((x) => `<div>${c === 'h' || c === 'n' ? x.split(' ').map((m) => `<span>${m}</span>`).join(' ') : `<span>${x}</span>`}</div>`).join('')}</div>`).join('')}`);
  await p.evaluate(() => document.fonts.ready);
  for (let n = 0; n < 384; n += +PAS) { if (process.env.SEUL && !process.env.SEUL.split(',').includes(String(n))) continue; const f = `${O}/${String(n).padStart(4, '0')}.png`; if (fs.existsSync(f)) continue;
    await p.evaluate(([t, T]) => { const sortir = (x) => 1 - (1 - Math.min(Math.max(x, 0), 1)) ** 4;
      document.querySelectorAll('.g').forEach((g, i) => { const [c, , , ent, fin] = T[i]; const out = Math.min(Math.max((t - fin) / 0.2, 0), 1);
        g.style.visibility = t < ent[0] || out >= 1 ? 'hidden' : 'visible'; g.style.opacity = 1 - out; g.style.transform = `scale(${1 + 0.02 * Math.min(Math.max(t - ent[0], 0), 3) + 0.35 * out * out})`;
        [...g.children].forEach((d, j) => [...d.querySelectorAll('span')].forEach((s, m) => { const x = (t - ent[j] - m * 0.07 + 0.04) / 0.42; const k = sortir(x);
          s.style.opacity = Math.min(Math.max(x * 3, 0), 1); s.style.transform = c === 'b' ? `scale(${0.6 + 0.4 * k + 0.05 * Math.sin(Math.max(0, t - 14.2) * 5) ** 2 * (t > 14.2)})` : `translateY(${(1 - k) * 70}px) scale(${1.35 - 0.35 * k})`; s.style.filter = x < 1 ? `blur(${(1 - k) * 14}px)` : 'none'; })); }); }, [n / 24, T]);
    await p.screenshot({ path: f, omitBackground: true }); }
  await b.close(); })();
