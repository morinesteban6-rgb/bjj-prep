// Titres de la pub pro : une image transparente par état : node titres_pro.js <dossier>
const { chromium } = require('playwright'); const fs = require('fs'); const F = __dirname + '/../../fonts/'; const O = process.argv[2];
const b64 = (f) => fs.readFileSync(f).toString('base64');
const T = { chrono: ['Ton prochain combat', 'se prépare ici.'], seance: ['Une prépa calée', 'sur tes cours de JJB.'], serie: ['Forge', 'ton grip.'], compet: ['Des rounds', 'comme en compét.'], jjb: ['Note tes rounds,', 'tes soumissions.'], cartes: ['Collectionne', 'tes techniques.'], nutrition: ['Mange pour', 'performer.'], ceinture: ['Vois', 'ta progression.'] };
(async () => { fs.mkdirSync(O, { recursive: true }); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const css = `<style>@font-face{font-family:C;src:url(data:font/woff2;base64,${b64(F + 'barlow-condensed-latin-800.woff2')})}@font-face{font-family:T;src:url(data:font/woff2;base64,${b64(F + 'barlow-latin-600.woff2')})}
  *{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;background:transparent;color:#fff}.t{position:absolute;left:72px;top:190px;font:800 168px/.94 C;letter-spacing:-.012em}.t div{white-space:pre}.h{visibility:hidden}
  .f{position:absolute;left:0;right:0;top:640px;text-align:center}.n{font:800 270px/.95 C;letter-spacing:-.02em}.p{font:600 58px/1.2 T;margin-top:22px}.b{display:inline-block;margin-top:64px;white-space:nowrap;padding:30px 46px;border-radius:22px;background:#fff;color:#0b0c10;font:600 46px/1 T}</style>`;
  const photo = async (nom, h) => { await p.setContent(css + h); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${O}/${nom}.png`, omitBackground: true }); };
  for (const [k, l] of Object.entries(T)) for (const i of [1, 2]) await photo(k + i, `<div class="t" style="font-size:${{ chrono: 124, seance: 122, jjb: 146, compet: 134, cartes: 156 }[k] || 168}px" >${l.map((x, j) => `<div class="${j < i ? '' : 'h'}">${x}</div>`).join('')}</div>`);
  for (const i of [1, 2, 3]) await photo('fin' + i, `<div class="f"><div class="n">BJJ Prep</div><div class="p ${i < 2 ? 'h' : ''}">La prépa physique du jiu-jitsu</div><div class="b ${i < 3 ? 'h' : ''}">Bientôt sur l'App Store et le Play Store</div></div>`);
  await b.close(); })();
