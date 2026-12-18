const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const R = () => loadScripts(['figure.js', 'ring.js'], ['ringSvg', 'beltRingSvg', 'ringFrac']);
const offset = (svg) => Number(svg.match(/class="ring-arc"[^>]*stroke-dashoffset="([\d.]+)"/)[1]);
const circ = (svg) => Number(svg.match(/--c:([\d.]+)/)[1]);

test('anneau : l\'arc couvre la part demandée, bornée entre 0 et 1', () => {
  const { ringSvg, ringFrac } = R();
  const s = ringSvg(0.25, { size: 100, width: 10 });
  assert.ok(Math.abs(offset(s) - circ(s) * 0.75) < 0.1);
  assert.strictEqual(ringFrac(2), 1);
  assert.strictEqual(ringFrac(-1), 0);
  assert.strictEqual(ringFrac(NaN), 0);
  assert.strictEqual(offset(ringSvg(5)), 0);
  assert.ok(!ringSvg(0).includes('ring-arc'), 'rien à remplir : pas de point d\'arc');
  assert.ok(ringSvg(0.5).includes('aria-hidden="true"'));
});

test('anneau de ceinture : couleur de la ceinture et barrettes au centre', () => {
  const { beltRingSvg } = R();
  const blue = beltRingSvg({ belt: 'bleue', stripes: 3, progress: 0.4 });
  assert.ok(blue.includes('#1d3bff'), 'arc couleur de ceinture');
  assert.strictEqual((blue.match(/class="ring-stripe on"/g) || []).length, 3);
  assert.strictEqual((blue.match(/class="ring-stripe"/g) || []).length, 1);
  const top = beltRingSvg({ belt: 'noire', stripes: 4, progress: 1 });
  assert.strictEqual(offset(top), 0);
});
