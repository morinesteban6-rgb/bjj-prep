# Étape 95 : nutrition façon Yazio (produits du commerce, scan)

Demande : « tous les aliments commercialisés dans la partie nutrition avec leur apport nutritionnel ».

## Source
Open Food Facts (base libre, environ 3 millions de produits).
- Recherche au fil de la frappe : Search-a-licious `https://search.openfoodfacts.org/search?q=…&langs=fr,en`
  (l'ancienne `cgi/search.pl` est limitée à 10 recherches/min/IP et interdite pour la frappe : risque de blocage).
  Réponse lue dans `hits` (ou `products`), noms par langue ou texte simple, marques en liste ou texte.
- Code-barres : `https://world.openfoodfacts.org/api/v2/product/<code>.json` (15 lectures/min/IP), 404 = produit inconnu.

## Code-barres
- Tapé dans la recherche (EAN-13, EAN-8, UPC-A, clé de contrôle vérifiée, espaces tolérés).
- Bouton Scanner : caméra arrière (`getUserMedia`), détection `BarcodeDetector` du téléphone si elle lit l'EAN-13
  (Android), sinon `vendor/barcode-detector` (MIT) + `zxing_reader.wasm` servi par l'appli, chargés au premier scan
  (iPhone). Rien n'est chargé depuis un CDN. Code trouvé : vibration, son, la fiche du produit s'ouvre.
- Caméra refusée ou absente : message, et on peut taper le code.
- La caméra est coupée dès que le code est lu, et quand on ferme.

## Fiche produit
Photo (seulement `images.openfoodfacts.org`), marque, Nutri-Score (A à E, couleurs officielles), quantité,
et étiquette : énergie, matières grasses (dont saturés), glucides (dont sucres), fibres, protéines, sel, pour 100 g
et pour la quantité choisie (mise à jour en direct). Les aliments de base n'ont que leurs 4 lignes.
Les produits ajoutés sont gardés avec ces valeurs (récents, synchro), photo et Nutri-Score vérifiés à la lecture.

## Tests
`tests/food-scan.test.js` ; navigateur : recherche, code tapé, produit inconnu, scan (détection simulée),
moteur intégré qui lit un EAN-13 dessiné sans rien charger hors de l'appli.

## Correctif 0.95.2 : le scan lisait mal
Cause (reproduite avec une fausse caméra) : sans réglage, les téléphones filment en 640x480 ; un code tenu
à 15-20 cm n'a alors que 1 à 2 pixels par barre et devient illisible. La même scène en 1920x1080 se lit en 0,2 s.
- Caméra demandée en 1920x1080 (idéal), mise au point continue si le téléphone la propose.
- Une image sur deux : seulement la zone du cadre, à pleine définition (agrandie si petite) : 10x plus rapide
  que l'image entière, donc plus d'essais par seconde sur iPhone.
- Code retenu après 2 lectures identiques en moins de 1,5 s (pas de mauvais produit sur une lecture ratée).
- UPC-E (petits emballages) déplié en UPC-A.
- Bouton Lampe (si le téléphone en a une), bouton « Taper le code », conseil après 7 s sans lecture.
