'use strict';

/*
  « Maintenir pour confirmer » : les boutons qui effacent quelque chose (classe .hold) se remplissent
  tant qu'on garde le doigt dessus. Lâcher trop tôt et le remplissage se vide : rien n'est supprimé.
  Au clavier ou au lecteur d'écran (clic sans pointeur), la confirmation classique reste proposée.
  Le code qui supprime appelle holdOk(bouton, question) à la place de confirm(question).
*/

const HOLD_MS = 900;

// Que faire d'un clic sur un bouton .hold ? 'go' (tenu jusqu'au bout), 'ask' (clavier), 'hint' (simple tap).
function holdDecision({ held, detail }) {
  if (held) return 'go';
  return detail === 0 ? 'ask' : 'hint';
}

// true si l'appui a été tenu jusqu'au bout (consommé une fois), sinon la confirmation classique.
function holdOk(btn, question, ask = (q) => confirm(q)) {
  if (btn && btn.dataset && btn.dataset.held === '1') {
    delete btn.dataset.held;
    return true;
  }
  return ask(question);
}

function initHold() {
  let cur = null;
  const stop = () => {
    if (!cur) return;
    clearTimeout(cur.timer);
    cur.btn.classList.remove('is-holding');
    cur = null;
  };
  document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest && e.target.closest('.hold');
    if (!btn || btn.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stop();
    btn.style.setProperty('--hold-ms', HOLD_MS + 'ms');
    btn.classList.remove('hold-nudge');
    btn.classList.add('is-holding');
    if (navigator.vibrate) navigator.vibrate(8);
    cur = {
      btn,
      timer: setTimeout(() => {
        cur = null;
        btn.classList.remove('is-holding');
        btn.classList.add('is-held');
        setTimeout(() => btn.classList.remove('is-held'), 450);
        if (navigator.vibrate) navigator.vibrate(30);
        btn.dataset.held = '1';
        btn.swallowClick = true; // le vrai clic qui suit le lâcher ne doit rien refaire
        setTimeout(() => { btn.swallowClick = false; }, 800);
        btn.click();
        if (btn.dataset.held === '1') delete btn.dataset.held;
      }, HOLD_MS),
    };
  }, true);
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'scroll']) document.addEventListener(type, stop, true);
  document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('.hold')) e.preventDefault(); }, true);
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('.hold');
    if (!btn) return;
    if (e.isTrusted && btn.swallowClick) {
      btn.swallowClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (holdDecision({ held: btn.dataset.held === '1', detail: e.detail }) !== 'hint') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    void btn.offsetWidth;
    btn.classList.add('hold-nudge');
    toast('Garde le doigt appuyé pour confirmer');
  }, true);
}

if (typeof document !== 'undefined') initHold();
