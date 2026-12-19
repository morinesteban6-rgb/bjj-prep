const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const N = () => loadScripts(['settings.js', 'generator.js', 'foods.js', 'nutrition.js', 'scan.js'],
  ['offToFood', 'sanitizeFood', 'nutritionLabel', 'offSearchUrl', 'offProductUrl', 'validBarcode', 'barcodeIn', 'scanRegion', 'scanConfirm', 'upceToUpca', 'scanCode']);

const NUTELLA = {
  code: '3017620422003', product_name_fr: 'Nutella', brands: 'Ferrero', serving_quantity: 15, nutriscore_grade: 'e',
  image_front_small_url: 'https://images.openfoodfacts.org/images/products/301/762/042/2003/front_fr.633.200.jpg',
  nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9, 'saturated-fat_100g': 10.6, sugars_100g: 56.3, fiber_100g: 0, salt_100g: 0.107 },
};

test('code-barres : EAN-13, EAN-8 et UPC-A avec la bonne clé de contrôle', () => {
  const { validBarcode, barcodeIn } = N();
  assert.ok(validBarcode('3017620422003'));
  assert.ok(!validBarcode('3017620422004'), 'mauvaise clé');
  assert.ok(validBarcode('96385074'));
  assert.ok(validBarcode('036000291452'));
  assert.ok(!validBarcode('12345'));
  assert.ok(!validBarcode('abc'));
  // tapé dans la recherche, avec des espaces
  assert.strictEqual(barcodeIn(' 3017620 422003 '), '3017620422003');
  assert.strictEqual(barcodeIn('nutella'), null);
});

test('produit du commerce : valeurs complètes, Nutri-Score et photo', () => {
  const { offToFood } = N();
  const f = offToFood(NUTELLA);
  assert.deepStrictEqual({ ...f.more }, { sat: 10.6, sugars: 56.3, fiber: 0, salt: 0.11 });
  assert.strictEqual(f.nutriscore, 'e');
  assert.match(f.image, /^https:\/\/images\.openfoodfacts\.org\//);
  // format de la nouvelle recherche : nom par langue, marques en liste
  const g = offToFood({ ...NUTELLA, product_name_fr: undefined, product_name: { fr: 'Pâte à tartiner', en: 'Spread' }, brands: ['Ferrero', 'Nutella'] });
  assert.strictEqual(g.name, 'Pâte à tartiner');
  assert.strictEqual(g.brand, 'Ferrero');
  // photo d'ailleurs ou Nutri-Score inconnu : ignorés
  const h = offToFood({ ...NUTELLA, image_front_small_url: 'https://pub.example.com/x.jpg', nutriscore_grade: 'unknown' });
  assert.ok(!('image' in h) && !('nutriscore' in h));
  // sans valeurs en plus : rien en plus
  const bare = offToFood({ code: '9', product_name: 'Riz', nutriments: { 'energy-kcal_100g': 350, proteins_100g: 7, carbohydrates_100g: 78, fat_100g: 1 } });
  assert.ok(!('more' in bare));
});

test('produits gardés : valeurs complètes conservées, photo vérifiée', () => {
  const { offToFood, sanitizeFood } = N();
  const f = offToFood(NUTELLA);
  const s = sanitizeFood({ custom: { [f.id]: f, 'off:5555': { ...f, id: 'off:5555', image: 'javascript:alert(1)', nutriscore: 'z', more: { sugars: -3, salt: 'x' } } } });
  const kept = s.custom[f.id];
  assert.deepStrictEqual({ ...kept.more }, { sat: 10.6, sugars: 56.3, fiber: 0, salt: 0.11 });
  assert.strictEqual(kept.nutriscore, 'e');
  assert.strictEqual(kept.image, f.image);
  const bad = s.custom['off:5555'];
  assert.ok(!('image' in bad) && !('nutriscore' in bad) && !('more' in bad));
});

test('tableau nutritionnel : pour 100 g et pour la quantité choisie', () => {
  const { offToFood, nutritionLabel } = N();
  const rows = [...nutritionLabel(offToFood(NUTELLA), 15)].map((r) => [...r]);
  assert.deepStrictEqual(rows[0], ['Énergie', '539 kcal', '81 kcal']);
  assert.deepStrictEqual(rows.map((r) => r[0]), ['Énergie', 'Matières grasses', 'dont acides gras saturés', 'Glucides', 'dont sucres', 'Fibres', 'Protéines', 'Sel']);
  assert.deepStrictEqual(rows[4], ['dont sucres', '56,3 g', '8,4 g']);
  // aliment de base : les 4 lignes connues seulement
  const base = [...nutritionLabel({ kcal: 130, p: 2.7, c: 28, f: 0.3 }, 200)].map((r) => r[0]);
  assert.deepStrictEqual(base, ['Énergie', 'Matières grasses', 'Glucides', 'Protéines']);
});

test('adresses Open Food Facts : recherche rapide et produit par code-barres', () => {
  const { offSearchUrl, offProductUrl } = N();
  const u = new URL(offSearchUrl('pâte à tartiner'));
  assert.strictEqual(u.origin, 'https://search.openfoodfacts.org');
  assert.strictEqual(u.searchParams.get('q'), 'pâte à tartiner');
  assert.strictEqual(u.searchParams.get('langs'), 'fr,en');
  assert.match(u.searchParams.get('fields'), /nutriments/);
  const p = new URL(offProductUrl('3017620422003'));
  assert.strictEqual(p.origin + p.pathname, 'https://world.openfoodfacts.org/api/v2/product/3017620422003.json');
  assert.match(p.searchParams.get('fields'), /nutriscore_grade/);
});

test('recherche rapide : marques en étiquettes « xx:ferrero » remises au propre', () => {
  const { offToFood } = N();
  assert.strictEqual(offToFood({ ...NUTELLA, brands: ['xx:ferrero', 'xx:nutella'] }).brand, 'Ferrero');
  assert.strictEqual(offToFood({ ...NUTELLA, brands: ['en:Lidl'] }).brand, 'Lidl');
  assert.strictEqual(offToFood({ ...NUTELLA, brands: 'Ferrero, Nutella' }).brand, 'Ferrero');
});

test('scan : on analyse la zone du cadre, en pixels de la vidéo (vidéo rognée pour remplir le cadre)', () => {
  const { scanRegion } = N();
  // Vidéo 1920x1080 dans un cadre 4/3 de 400x300 : la vidéo est rognée sur les côtés.
  const r = scanRegion(1920, 1080, 400, 300);
  // Largeur visible : 1440 px (1080 * 4/3), centrée (décalage 240). Zone : 4 % à 96 % en largeur, 22 % à 78 % en hauteur.
  assert.deepStrictEqual({ ...r }, { sx: 298, sy: 238, sw: 1325, sh: 605 });
  // Vidéo verticale (téléphone) 1080x1920 dans le même cadre : rognée en haut et en bas.
  const v = scanRegion(1080, 1920, 400, 300);
  assert.strictEqual(v.sx, 43);
  assert.strictEqual(v.sw, 994);
  assert.ok(v.sy > 600 && v.sy + v.sh < 1320);
  // Pas encore de taille : toute l'image.
  assert.deepStrictEqual({ ...scanRegion(640, 480, 0, 0) }, { sx: 0, sy: 0, sw: 640, sh: 480 });
});

test('scan : un code n\'est retenu que lu deux fois de suite (moins de mauvais produits)', () => {
  const { scanConfirm } = N();
  const st = {};
  assert.strictEqual(scanConfirm(st, '3017620422003', 1000), null);
  assert.strictEqual(scanConfirm(st, '3017620422003', 1200), '3017620422003');
  const st2 = {};
  scanConfirm(st2, '3017620422003', 0);
  assert.strictEqual(scanConfirm(st2, '5000159407236', 100), null, 'autre code : on recompte');
  assert.strictEqual(scanConfirm(st2, '3017620422003', 200), null);
  const st3 = {};
  scanConfirm(st3, '3017620422003', 0);
  assert.strictEqual(scanConfirm(st3, '3017620422003', 5000), null, 'trop espacé');
});

test('scan : UPC-E (8 chiffres) converti en UPC-A, codes faux écartés', () => {
  const { upceToUpca, scanCode } = N();
  assert.strictEqual(upceToUpca('04252614'), '042100005264');
  assert.strictEqual(upceToUpca('01234565'), '012345000065');
  assert.strictEqual(upceToUpca('22345678'), null, 'système 2 : pas un UPC-E');
  assert.strictEqual(upceToUpca('04252615'), null, 'mauvaise clé');
  assert.strictEqual(scanCode([{ rawValue: '04252614', format: 'upc_e' }]), '042100005264');
  assert.strictEqual(scanCode([{ rawValue: '3017620422004', format: 'ean_13' }, { rawValue: '3017620422003', format: 'ean_13' }]), '3017620422003');
  assert.strictEqual(scanCode([{ rawValue: '96385074', format: 'ean_8' }]), '96385074');
  assert.strictEqual(scanCode([]), null);
});
