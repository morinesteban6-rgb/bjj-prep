/* Appli Android/iOS (Capacitor) : bouton retour d'Android et barres système. */

// Ce que fait le bouton retour, dans l'ordre : rien pendant l'ouverture d'un coffre,
// sinon fermer la fenêtre ouverte, sinon l'écran secondaire, sinon revenir à l'accueil, sinon quitter.
const BACK_ORDER = ['#composerBack', '#composerClose', 'dialog[open]', '#celebrate', '#premiumSheet', '#foodSheet', '#socialBack', '#backBtn'];
function backPlan(isShown, view) {
  if (isShown('#loot')) return 'wait';
  const hit = BACK_ORDER.find((s) => isShown(s));
  if (hit) return hit;
  if (view === 'workout') return 'wait'; // séance en cours : on ne la quitte pas par erreur
  return view === 'accueil' ? 'exit' : 'home';
}

function shownInPage(sel) {
  const e = document.querySelector(sel);
  return Boolean(e && !e.hidden && !e.closest('[hidden]') && e.getClientRects().length > 0);
}

function nativeBack(app) {
  const view = (location.hash.slice(1) || 'accueil');
  const plan = backPlan(shownInPage, VIEWS.includes(view) ? view : 'accueil');
  if (plan === 'wait') return;
  if (plan === 'exit') { if (app && app.minimizeApp) app.minimizeApp(); else if (app) app.exitApp(); return; }
  if (plan === 'home') { location.hash = 'accueil'; return; }
  if (plan === 'dialog[open]') { document.querySelector('dialog[open]').close(); return; }
  if (plan === '#celebrate') { document.getElementById('celebrateNext').click(); return; }
  if (plan === '#premiumSheet') { closePaywall(); return; }
  if (plan === '#foodSheet') { closeFoodSheet(); return; }
  document.querySelector(plan).click();
}

if (typeof window !== 'undefined' && typeof isNativeApp === 'function' && isNativeApp()) {
  const app = window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (app) app.addListener('backButton', () => nativeBack(app));
}
