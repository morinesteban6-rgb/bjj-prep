// Sous-titres et carton de fin de la pub à voix off : node titres_voix.js <dossier>
const { chromium } = require('playwright'); const fs = require('fs'); const F = __dirname + '/../../fonts/'; const O = process.argv[2];
const b64 = (f) => fs.readFileSync(F + f).toString('base64');
const T = [['New to', 'jiu-jitsu?'], ['Or coming back', 'after a break?'], ['No pressure.'], ['BJJ Prep builds', 'every workout'], ['around', 'your level.'], ['Each exercise', 'is explained,'], ['step by step.'], ['Log your rounds', 'after class,'], ['and watch', 'your progress.'], ['Go at', 'your own pace.']];
(async () => { fs.mkdirSync(O, { recursive: true }); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const css = `<style>@font-face{font-family:C;src:url(data:font/woff2;base64,${b64('barlow-condensed-latin-800.woff2')})}@font-face{font-family:T;src:url(data:font/woff2;base64,${b64('barlow-latin-600.woff2')})}
  *{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;background:transparent;color:#fff}.t{position:absolute;left:0;right:0;top:158px;height:250px;display:flex;flex-direction:column;justify-content:center;text-align:center;font:800 126px/.97 C;letter-spacing:-.01em;text-shadow:0 2px 5px rgba(0,0,0,.55),0 0 34px rgba(0,0,0,.6)}
  .f{position:absolute;left:0;right:0;top:660px;text-align:center}.n{font:800 270px/.95 C;letter-spacing:-.02em}.p{font:600 52px/1.2 T;margin-top:22px}.b{display:inline-block;margin-top:64px;white-space:nowrap;padding:30px 46px;border-radius:22px;background:#f1efe8;color:#14151c;font:600 40px/1.1 T}.v{position:absolute;left:0;right:0;bottom:430px;text-align:center;font:400 28px/1 T;opacity:.75}.h{visibility:hidden}</style>`;
  const photo = async (nom, h) => { await p.setContent(css + h); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${O}/${nom}.png`, omitBackground: true }); };
  for (const [i, l] of T.entries()) await photo('t' + i, `<div class="t">${l.map((x) => `<div>${x}</div>`).join('')}</div>`);
  for (const i of [1, 2]) await photo('fin' + i, `<div class="f"><div class="n">BJJ Prep</div><div class="p">Strength &amp; conditioning for jiu-jitsu</div><div class="b ${i < 2 ? 'h' : ''}">Coming soon to the App Store and Play Store</div></div><div class="v">AI-generated voice</div>`);
  await b.close(); })();
