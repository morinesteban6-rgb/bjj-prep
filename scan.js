'use strict';

/*
  Code-barres des produits du commerce : tapé dans la recherche ou scanné avec l'appareil photo.
  Le produit vient d'Open Food Facts (offProductUrl dans nutrition.js).
  Détection : celle du téléphone si elle existe (Android), sinon barcode-detector + zxing (vendor/),
  chargé seulement au premier scan.
*/

// EAN-13, EAN-8, UPC-A (12) : chiffres et clé de contrôle.
function validBarcode(code) {
  if (typeof code !== 'string' || !/^(\d{8}|\d{12}|\d{13})$/.test(code)) return false;
  const d = code.split('').map(Number);
  const check = d.pop();
  const sum = d.reverse().reduce((n, v, i) => n + v * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

// Un code-barres tapé dans la recherche (espaces tolérés), sinon null.
function barcodeIn(text) {
  const code = String(text || '').replace(/\s+/g, '');
  return validBarcode(code) ? code : null;
}

/* ---------- Produit par code-barres ---------- */

async function lookupBarcode(code, { open = false } = {}) {
  const key = 'code:' + code;
  const done = (list) => {
    if (barcodeIn(foodSheet.query) !== code) return;
    foodSheet.off = list;
    foodSheet.offState = 'done';
    if (open && list.length) showFoodQty(list[0]);
    else renderFoodResults();
  };
  if (offCache.has(key)) { done(offCache.get(key)); return; }
  if (foodSheet.ctrl) foodSheet.ctrl.abort();
  const ctrl = new AbortController();
  foodSheet.ctrl = ctrl;
  foodSheet.offState = 'loading';
  renderFoodResults();
  try {
    const res = await fetch(offProductUrl(code), { signal: ctrl.signal });
    // 404 : produit inconnu (pas une panne)
    if (!res.ok && res.status !== 404) throw new Error(String(res.status));
    const data = res.ok ? await res.json() : null;
    const food = data && data.product ? offToFood({ ...data.product, code }) : null;
    const list = food ? [food] : [];
    offCache.set(key, list);
    done(list);
  } catch (e) {
    if (e.name === 'AbortError' || barcodeIn(foodSheet.query) !== code) return;
    foodSheet.offState = 'error';
    renderFoodResults();
  }
}

/* ---------- Appareil photo ---------- */

const scanState = { stream: null, raf: 0, detector: null, busy: false, last: 0 };
const SCAN_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

async function barcodeDetector() {
  if (scanState.detector) return scanState.detector;
  if ('BarcodeDetector' in window) {
    try {
      const ok = await window.BarcodeDetector.getSupportedFormats();
      if (ok.includes('ean_13')) { scanState.detector = new window.BarcodeDetector({ formats: SCAN_FORMATS.filter((f) => ok.includes(f)) }); return scanState.detector; }
    } catch { /* on prend la version intégrée */ }
  }
  if (!window.BarcodeDetectionAPI) {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/barcode-detector/ponyfill.js';
      s.onload = resolve;
      s.onerror = reject;
      document.head.append(s);
    });
  }
  const api = window.BarcodeDetectionAPI;
  api.prepareZXingModule({ overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? 'vendor/barcode-detector/zxing_reader.wasm' : prefix + path) } });
  scanState.detector = new api.BarcodeDetector({ formats: SCAN_FORMATS });
  return scanState.detector;
}

function scanView(text) {
  const sheet = document.getElementById('foodSheet');
  const head = el('div', 'food-head');
  const title = el('h2', null, 'Scanner un produit');
  title.id = 'foodSheetTitle';
  const close = el('button', 'food-close', '×');
  close.type = 'button';
  close.id = 'scanStop';
  close.setAttribute('aria-label', 'Arrêter le scan');
  head.append(title, close);
  const frame = el('div', 'scan-frame');
  const video = el('video', 'scan-video');
  video.id = 'scanVideo';
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  frame.append(video, el('span', 'scan-target'));
  const msg = el('p', 'muted small scan-msg', text);
  msg.id = 'scanMsg';
  msg.setAttribute('role', 'status');
  sheet.replaceChildren(head, frame, msg);
  return video;
}

async function startScan() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    toast('Pas d\'appareil photo ici : tape le code-barres dans la recherche');
    return;
  }
  const video = scanView('Vise le code-barres du produit.');
  try {
    scanState.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch {
    backToSearch('');
    toast('Autorise l\'appareil photo, ou tape les chiffres du code-barres dans la recherche');
    return;
  }
  video.srcObject = scanState.stream;
  try { await video.play(); } catch { /* lecture lancée par le navigateur */ }
  let detector;
  try {
    detector = await barcodeDetector();
  } catch {
    stopScan();
    toast('Scan indisponible : tape les chiffres du code-barres dans la recherche');
    return;
  }
  const tick = async (now) => {
    if (!scanState.stream) return;
    scanState.raf = requestAnimationFrame(tick);
    if (scanState.busy || now - scanState.last < 200 || video.readyState < 2) return;
    scanState.busy = true;
    scanState.last = now;
    try {
      const found = await detector.detect(video);
      const code = found.map((b) => b.rawValue).find((v) => validBarcode(v));
      if (code && scanState.stream) foundBarcode(code);
    } catch { /* image suivante */ }
    scanState.busy = false;
  };
  scanState.raf = requestAnimationFrame(tick);
}

function stopTracks() {
  cancelAnimationFrame(scanState.raf);
  if (scanState.stream) scanState.stream.getTracks().forEach((t) => t.stop());
  scanState.stream = null;
  scanState.busy = false;
}

function stopScan() {
  const was = !!scanState.stream || !!document.getElementById('scanVideo');
  stopTracks();
  if (was && !document.getElementById('foodSheet').hidden) backToSearch('');
}

function backToSearch(q) {
  openFoodSheet(foodSheet.meal);
  const input = document.getElementById('foodSearch');
  input.value = q;
  if (q) onFoodSearch(q);
}

function foundBarcode(code) {
  stopTracks();
  if (navigator.vibrate) navigator.vibrate(40);
  if (typeof playSfx === 'function') playSfx('coin');
  openFoodSheet(foodSheet.meal);
  document.getElementById('foodSearch').value = code;
  foodSheet.query = code;
  foodSheet.off = null;
  lookupBarcode(code, { open: true });
}
