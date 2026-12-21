const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const P = () => loadScripts(['settings.js', 'generator.js', 'chests.js', 'preview.js'], ['previewMode', 'previewCanBuy', 'shopItem']);

test('aperçu : un fond d\'écran s\'essaie sur toute l\'appli, le reste dans une fiche', () => {
  const { previewMode, shopItem } = P();
  assert.strictEqual(previewMode(shopItem('theme_cosmos')), 'app');
  for (const id of ['gi_or', 'nogi_rouge', 'casquette', 'cheveux_rose', 'fond_tatami', 'ban_podium', 'cadre_feu', 'vic_flex', 'gi_etoile']) {
    assert.strictEqual(previewMode(shopItem(id)), 'sheet', id);
  }
  assert.strictEqual(previewMode(undefined), null);
});

test('aperçu : on peut acheter depuis l\'aperçu seulement ce qui est à vendre et pas encore à soi', () => {
  const { previewCanBuy, shopItem } = P();
  assert.strictEqual(previewCanBuy(shopItem('gi_or'), [], 900), 'buy');
  assert.strictEqual(previewCanBuy(shopItem('gi_or'), [], 10), 'poor');
  assert.strictEqual(previewCanBuy(shopItem('gi_or'), ['gi_or'], 900), 'owned');
  assert.strictEqual(previewCanBuy(shopItem('gi_etoile'), [], 9999), 'premium');
});

test('aperçu d\'une offre du jour : prix réduit, offres Premium verrouillées sans abonnement', () => {
  const { previewCanBuy, shopItem } = P();
  const gi = shopItem('gi_or');
  assert.strictEqual(previewCanBuy(gi, [], 500, { price: 480 }), 'buy', 'assez pour le prix réduit');
  assert.strictEqual(previewCanBuy(gi, [], 500), 'poor', 'pas assez au prix normal');
  assert.strictEqual(previewCanBuy(gi, [], 9999, { price: 480, locked: true }), 'premium');
});
