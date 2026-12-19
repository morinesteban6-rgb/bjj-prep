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

// UPC-E (8 chiffres, petits emballages) déplié en UPC-A (12 chiffres), clé vérifiée ; sinon null.
function upceToUpca(code) {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const [d1, d2, d3, d4, d5, d6] = code.slice(1, 7);
  const last = Number(d6);
  const body = last <= 2 ? `${d1}${d2}${d6}0000${d3}${d4}${d5}`
    : last === 3 ? `${d1}${d2}${d3}00000${d4}${d5}`
      : last === 4 ? `${d1}${d2}${d3}${d4}00000${d5}`
        : `${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  const upca = code[0] + body + code[7];
  return validBarcode(upca) ? upca : null;
}

// Le premier code valable parmi ceux que le détecteur a vus.
function scanCode(found) {
  for (const b of found || []) {
    const raw = String(b.rawValue || '');
    const code = b.format === 'upc_e' ? upceToUpca(raw) : validBarcode(raw) ? raw : null;
    if (code) return code;
  }
  return null;
}

// Un code n'est retenu que lu deux fois de suite en moins de 1,5 s : évite d'ouvrir un mauvais produit.
function scanConfirm(st, code, now) {
  if (st.code === code && now - st.at <= 1500) { st.code = null; return code; }
  st.code = code;
  st.at = now;
  return null;
}

// Zone à analyser (autour du cadre blanc), en pixels de la vidéo. La vidéo est rognée pour remplir
// l'élément (object-fit: cover) : on retrouve la partie visible, puis 4-96 % en largeur, 22-78 % en hauteur.
function scanRegion(vw, vh, ew, eh) {
  if (!ew || !eh) return { sx: 0, sy: 0, sw: vw, sh: vh };
  const scale = Math.max(ew / vw, eh / vh);
  const w = ew / scale;
  const h = eh / scale;
  const x0 = (vw - w) / 2;
  const y0 = (vh - h) / 2;
  return { sx: Math.round(x0 + w * 0.04), sy: Math.round(y0 + h * 0.22), sw: Math.round(w * 0.92), sh: Math.round(h * 0.56) };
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
  // Produit déjà gardé (créé à la main ou déjà choisi) : reconnu tout de suite, même hors ligne.
  const saved = loadFood().custom['off:' + code];
  if (saved) { done([saved]); return; }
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
    if (data && data.product && !food) offPartials.set(code, offPartial(data.product));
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

const scanState = { stream: null, raf: 0, detector: null, busy: false, last: 0, n: 0, t0: 0, confirm: {}, canvas: null, hinted: false, torch: false };
const SCAN_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const SCAN_EVERY = 120; // ms entre deux analyses
const SCAN_HINT_AFTER = 7000;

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
  const tools = el('div', 'scan-tools');
  const torch = el('button', 'chip scan-torch', 'Lampe');
  torch.type = 'button';
  torch.id = 'scanTorch';
  torch.hidden = true;
  torch.setAttribute('aria-pressed', 'false');
  const type = el('button', 'chip', 'Taper le code');
  type.type = 'button';
  type.id = 'scanType';
  tools.append(torch, type);
  sheet.replaceChildren(head, frame, msg, tools);
  return video;
}

// Caméra arrière en haute définition (sinon 640x480 par défaut : barres trop fines), mise au point continue.
const SCAN_VIDEO = { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } };

async function scanTuneTrack(track) {
  const caps = track && track.getCapabilities ? track.getCapabilities() : {};
  const adv = {};
  if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) adv.focusMode = 'continuous';
  if (Object.keys(adv).length) { try { await track.applyConstraints({ advanced: [adv] }); } catch { /* réglage refusé */ } }
  const torch = document.getElementById('scanTorch');
  if (torch) torch.hidden = !caps.torch;
}

async function toggleTorch() {
  const track = scanState.stream && scanState.stream.getVideoTracks()[0];
  if (!track) return;
  const on = !scanState.torch;
  try {
    await track.applyConstraints({ advanced: [{ torch: on }] });
    scanState.torch = on;
    const b = document.getElementById('scanTorch');
    if (b) b.setAttribute('aria-pressed', String(on));
  } catch { /* lampe indisponible */ }
}

// Une image sur deux : la zone du cadre à pleine définition (agrandie si petite), sinon l'image entière.
function scanSource(video) {
  scanState.n += 1;
  if (scanState.n % 2 === 0) return video;
  const frame = video.parentElement;
  const r = scanRegion(video.videoWidth, video.videoHeight, frame ? frame.clientWidth : 0, frame ? frame.clientHeight : 0);
  const k = Math.min(2.5, Math.max(1, 1280 / r.sw));
  const c = scanState.canvas || (scanState.canvas = document.createElement('canvas'));
  c.width = Math.round(r.sw * k);
  c.height = Math.round(r.sh * k);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(video, r.sx, r.sy, r.sw, r.sh, 0, 0, c.width, c.height);
  return c;
}

async function startScan() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    toast('Pas d\'appareil photo ici : tape le code-barres dans la recherche');
    return;
  }
  const video = scanView('Place le code-barres dans le cadre, à 10-15 cm.');
  try {
    scanState.stream = await navigator.mediaDevices.getUserMedia({ video: SCAN_VIDEO, audio: false });
  } catch {
    backToSearch('');
    toast('Autorise l\'appareil photo, ou tape les chiffres du code-barres dans la recherche');
    return;
  }
  video.srcObject = scanState.stream;
  scanTuneTrack(scanState.stream.getVideoTracks()[0]);
  try { await video.play(); } catch { /* lecture lancée par le navigateur */ }
  let detector;
  try {
    detector = await barcodeDetector();
  } catch {
    stopScan();
    toast('Scan indisponible : tape les chiffres du code-barres dans la recherche');
    return;
  }
  Object.assign(scanState, { n: 0, confirm: {}, hinted: false, torch: false, t0: performance.now() });
  const tick = async (now) => {
    if (!scanState.stream) return;
    scanState.raf = requestAnimationFrame(tick);
    if (scanState.busy || now - scanState.last < SCAN_EVERY || video.readyState < 2) return;
    scanState.busy = true;
    scanState.last = now;
    try {
      const code = scanCode(await detector.detect(scanSource(video)));
      if (code && scanState.stream && scanConfirm(scanState.confirm, code, now)) foundBarcode(code);
    } catch { /* image suivante */ }
    scanState.busy = false;
    if (!scanState.hinted && scanState.stream && now - scanState.t0 > SCAN_HINT_AFTER) {
      scanState.hinted = true;
      const msg = document.getElementById('scanMsg');
      if (msg) msg.textContent = 'Rapproche ou éloigne un peu, code bien à plat et éclairé. Sinon, tape les chiffres.';
    }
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
