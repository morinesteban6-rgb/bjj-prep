'use strict';

/*
  Aperçu des cosmétiques de la boutique (étape 135).
  Un fond d'écran s'essaie en vrai sur toute l'appli, avec une barre Acheter / Fermer.
  Le reste s'ouvre dans une fiche : le perso en grand qui porte l'objet (la victoire tourne en boucle).
  On peut acheter depuis l'aperçu, avec la même confirmation en deux temps que la boutique.
*/

function previewMode(item) {
  if (!item) return null;
  return item.kind === 'theme' ? 'app' : 'sheet';
}

// Ce que le bouton d'achat de l'aperçu propose. offer : { price, locked } pour une offre du jour.
function previewCanBuy(item, owned, coins, offer = null) {
  if (owned.includes(item.id)) return 'owned';
  if (item.premium || (offer && offer.locked)) return 'premium';
  return coins >= (offer ? offer.price : item.price) ? 'buy' : 'poor';
}

let previewId = null;
let previewOffer = null; // { price, locked } quand l'aperçu vient des offres du jour
let previewConfirm = false;
let previewTimer = null;

function previewAction(item) {
  const { s, coins } = shopWallet();
  const state = previewCanBuy(item, ownedItems(s), coins, previewOffer);
  const price = previewOffer ? previewOffer.price : item.price;
  const b = el('button', 'btn preview-buy');
  b.type = 'button';
  b.id = 'previewBuy';
  if (state === 'buy') {
    b.classList.add('btn-primary');
    b.textContent = previewConfirm ? 'Confirmer ?' : `Acheter · ${fmtCoins(price)}`;
  } else if (state === 'premium') {
    b.classList.add('btn-primary');
    b.textContent = 'Réservé Premium';
    b.dataset.premium = previewOffer ? 'offers' : 'outfits';
  } else {
    b.textContent = state === 'owned' ? 'Déjà à toi' : 'Pas assez de pièces';
    b.disabled = true;
  }
  return b;
}

function closeButton() {
  const c = el('button', 'btn btn-ghost preview-close', 'Fermer');
  c.type = 'button';
  c.id = 'previewClose';
  return c;
}

function renderPreviewBar() {
  const item = shopItem(previewId);
  const bar = document.getElementById('previewBar');
  const txt = el('p', 'preview-bar-text');
  txt.append(el('span', 'muted small', 'Aperçu'), el('strong', null, item.name));
  const acts = el('div', 'preview-bar-acts');
  acts.append(previewAction(item), closeButton());
  bar.replaceChildren(txt, acts);
  bar.hidden = false;
}

function renderPreviewSheet() {
  const item = shopItem(previewId);
  const dlg = document.getElementById('previewDlg');
  const fig = el('div', 'preview-figure');
  fig.dataset.rarity = item.rarity;
  fig.innerHTML = shopPreview(item);
  if (item.kind === 'bg') fig.dataset.bg = item.id;
  if (item.kind === 'banner') fig.classList.add('is-banner');
  clearInterval(previewTimer);
  if (item.kind === 'victory') {
    // La victoire : le perso enchaîne repos et célébration.
    let up = true;
    previewTimer = setInterval(() => {
      up = !up;
      fig.innerHTML = mascotSvg(myAvatar(), figureBelt(), { ...figureOutfit(), victory: item.id }, up ? 'victoire' : 'idle', item.name);
    }, 900);
  }
  const head = el('div', 'preview-head');
  const title = el('h2', 'preview-name', item.name);
  title.id = 'previewName';
  const tag = el('p', 'rarity-tag', item.premium ? 'Premium' : rarityInfo(item.rarity).name);
  tag.dataset.rarity = item.rarity;
  head.append(title, tag);
  const nodes = [fig, head];
  if (previewOffer && !previewOffer.locked) nodes.push(el('p', 'muted small preview-deal', `Offre du jour : ${fmtCoins(previewOffer.price)} au lieu de ${fmtCoins(item.price)}.`));
  const acts = el('div', 'preview-acts');
  acts.append(previewAction(item), closeButton());
  dlg.replaceChildren(...nodes, acts);
}

function openShopPreview(id, offer = null) {
  const item = shopItem(id);
  const mode = previewMode(item);
  if (!mode) return;
  previewId = id;
  previewOffer = offer;
  previewConfirm = false;
  if (mode === 'app') {
    applyTheme(id);
    renderPreviewBar();
    return;
  }
  renderPreviewSheet();
  const dlg = document.getElementById('previewDlg');
  if (!dlg.open) dlg.showModal();
}

function closeShopPreview() {
  if (!previewId) return;
  const item = shopItem(previewId);
  previewId = null;
  previewOffer = null;
  previewConfirm = false;
  clearInterval(previewTimer);
  if (previewMode(item) === 'app') applyTheme(loadChests().theme);
  const bar = document.getElementById('previewBar');
  bar.hidden = true;
  bar.replaceChildren();
  const dlg = document.getElementById('previewDlg');
  if (dlg.open) dlg.close();
  dlg.replaceChildren();
}

function previewBuy() {
  const item = shopItem(previewId);
  if (!previewConfirm) {
    previewConfirm = true;
    playSfx('click');
    if (previewMode(item) === 'app') renderPreviewBar(); else renderPreviewSheet();
    return;
  }
  const ok = previewOffer ? purchaseOffer(previewId) : purchaseCosmetic(previewId);
  closeShopPreview();
  if (ok) {
    renderProfile();
    if (typeof renderCoach === 'function') renderCoach(new Date());
  }
}

if (typeof document !== 'undefined' && document.getElementById('previewDlg')) {
  document.addEventListener('click', (e) => {
    if (e.target.closest('#previewClose')) { closeShopPreview(); return; }
    const buy = e.target.closest('#previewBuy');
    if (buy && !buy.disabled && !buy.dataset.premium) { previewBuy(); return; }
    if (buy && buy.dataset.premium) { closeShopPreview(); return; }
    // Changer d'onglet ferme l'essai du fond d'écran.
    if (e.target.closest('.navbtn')) closeShopPreview();
  });
  const dlg = document.getElementById('previewDlg');
  dlg.addEventListener('close', () => { if (previewId) closeShopPreview(); });
  // Toucher en dehors de la fiche la ferme.
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeShopPreview(); });
}
