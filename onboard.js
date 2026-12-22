'use strict';

/*
  Premier lancement : écran d'accueil (« Commencer » / « J'ai un compte »), puis quelques questions
  pour régler l'appli d'un coup. Les réponses vont dans les réglages, modifiables ensuite dans Réglages.
*/

const ONBOARD_STEPS = [
  { key: 'bjjSince', type: 'single', required: true, title: 'Depuis combien de temps tu fais du JJB ?', note: 'Ta prépa démarre au bon niveau.', options: OPTIONS.bjjSince },
  { key: 'standard', type: 'single', required: true, title: 'Tu es…', note: 'Pour comparer ta force aux bons barèmes.', options: [['h', 'Un homme'], ['f', 'Une femme']] },
  { key: 'ageGroup', type: 'single', title: 'Quel âge as-tu ?', options: OPTIONS.ageGroup },
  { key: 'height', type: 'number', title: 'Quelle est ta taille ?', unit: 'cm', min: 100, max: 250, placeholder: '175' },
  { key: 'bodyweight', type: 'weight', title: 'Combien tu pèses ?', note: 'Pour tes niveaux de force et ton suivi de poids.', min: 20, max: 400, placeholder: '75' },
  { key: 'bjjDays', type: 'multi', title: 'Quels jours tu fais du JJB ?', note: 'Ta prépa se cale autour, avec des jours de repos.', options: OPTIONS.bjjDays },
  { key: 'equipment', type: 'multi', title: 'Quel matériel as-tu ?', note: 'Rien ? Pas de souci : il y a plein d\'exercices au poids du corps.', options: OPTIONS.equipment },
  { key: 'sensitiveZones', type: 'multi', title: 'Une zone à ménager ?', note: 'On évite les exercices qui la chargent.', options: OPTIONS.sensitiveZones },
];

const SINCE_LEVEL = { lt6m: 'debutant', '6m2a': 'intermediaire', '2a5a': 'avance', gt5a: 'avance' };

// Seulement au tout premier lancement : rien de réglé et rien d'enregistré.
function onboardNeeded(s, history, mats) {
  return !s.configured && !history.length && !mats.length;
}

function onboardCanContinue(step, answers) {
  const v = answers[step.key];
  if (v == null) return !step.required;
  if (step.type === 'number' || step.type === 'weight') return typeof v === 'number' && v >= step.min && v <= step.max;
  return true;
}

function finishOnboarding(s, answers) {
  const out = sanitizeSettings({ ...s, ...answers, configured: true });
  if (SINCE_LEVEL[out.bjjSince]) out.level = SINCE_LEVEL[out.bjjSince];
  return out;
}

/* ---------- Écrans ---------- */

const onboard = { page: 'welcome', from: 'start', answers: {}, email: '' };

function onboardOptions(step) {
  const box = el('div', `onboard-options${step.type === 'multi' && step.options.length > 4 ? ' onboard-grid' : ''}`);
  const value = onboard.answers[step.key];
  for (const [k, label] of step.options) {
    const b = el('button', 'onboard-option', label);
    b.type = 'button';
    b.dataset.value = k;
    b.setAttribute('aria-pressed', step.type === 'multi' ? (value || []).includes(k) : value === k);
    box.append(b);
  }
  return box;
}

function onboardInput(step) {
  const wrap = el('div', 'onboard-input');
  const input = document.createElement('input');
  input.type = 'text'; // accepte la virgule des claviers français
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.maxLength = 6;
  input.id = 'onboardValue';
  input.placeholder = step.placeholder;
  input.setAttribute('aria-label', step.title);
  const v = onboard.answers[step.key];
  if (v != null && Number.isFinite(v)) input.value = v;
  wrap.append(input);
  if (step.type === 'weight') {
    const units = el('div', 'onboard-units');
    for (const u of ['kg', 'lb']) {
      const b = el('button', 'chip', u);
      b.type = 'button';
      b.dataset.unit = u;
      b.setAttribute('aria-pressed', (onboard.answers.unit || 'kg') === u);
      units.append(b);
    }
    wrap.append(units);
  } else {
    wrap.append(el('span', 'onboard-unit', step.unit));
  }
  return wrap;
}

function onboardLogo(cls) {
  const logo = document.createElement('img');
  logo.src = 'icons/icon.svg';
  logo.alt = '';
  logo.className = 'onboard-logo' + (cls ? ' ' + cls : '');
  return logo;
}

function onboardField(id, type, label, autocomplete) {
  const wrap = el('label', 'onboard-field');
  wrap.htmlFor = id;
  const input = document.createElement('input');
  input.id = id;
  input.type = type;
  input.autocomplete = autocomplete;
  if (type === 'email') { input.inputMode = 'email'; input.autocapitalize = 'off'; input.spellcheck = false; }
  wrap.append(el('span', 'onboard-field-label', label), input);
  return wrap;
}

// Pages de compte : connexion, création, nouveau mot de passe.
const ACCOUNT_PAGES = {
  login: { title: 'Connexion', note: 'Retrouve ta progression et tes réglages.', next: 'Se connecter', pw: 'current-password' },
  signup: { title: 'Sauvegarde ta progression', note: 'Crée ton compte : tu retrouveras tout sur n\'importe quel téléphone.', next: 'Créer mon compte', pw: 'new-password' },
  newpass: { title: 'Nouveau mot de passe', note: 'Choisis ton nouveau mot de passe (6 caractères minimum).', next: 'Enregistrer', pw: 'new-password' },
};

// Création du perso : aperçu + couleurs (peau, cheveux, coiffure, yeux), gratuites.
function avatarDraft() {
  return sanitizeAvatar(onboard.from === 'profile' ? onboard.avatar : (onboard.answers.avatar || settings.avatar), ownedItems(loadChests()));
}
function avatarPicker() {
  const a = avatarDraft();
  const wrap = el('div', 'avatar-maker');
  const prev = el('div', 'avatar-preview');
  prev.id = 'avatarPreview';
  prev.innerHTML = mascotSvg(a, figureBelt(), figureOutfit(), 'idle', 'Ton personnage', 'buste');
  wrap.append(prev);
  const owned = ownedItems(loadChests());
  const rows = [['skin', 'Peau', avatarChoices('skin')], ['hair', 'Couleur des cheveux', avatarChoices('hair')], ['style', 'Coiffure', AVATAR_STYLES], ['beard', 'Barbe', AVATAR_BEARDS], ['eyes', 'Yeux', avatarChoices('eyes')]];
  for (const [part, label, list] of rows) {
    const g = el('div', 'avatar-row');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', label);
    g.append(el('p', 'avatar-label', label));
    const opts = el('div', list[0].color ? 'avatar-swatches' : 'avatar-chips');
    for (const o of list) {
      const b = el('button', o.color ? 'swatch' : 'chip', o.color ? '' : o.name);
      b.type = 'button';
      b.dataset.avatarPart = part;
      b.dataset.avatarId = o.id;
      if (o.color) { b.style.setProperty('--sw', o.color); b.setAttribute('aria-label', o.name); }
      // Couleur rare pas encore achetée : cadenas, à débloquer dans la boutique.
      if (o.price && !owned.includes(o.id)) { b.classList.add('is-locked'); b.append(iconEl('span', 'swatch-lock', 'cadenas', '')); b.dataset.price = o.price; b.setAttribute('aria-label', `${o.name} : ${o.price} pièces dans la boutique`); }
      b.setAttribute('aria-pressed', a[part] === o.id);
      opts.append(b);
    }
    g.append(opts);
    wrap.append(g);
  }
  return wrap;
}
function setAvatarPart(part, id) {
  const a = { ...avatarDraft(), [part]: id };
  if (onboard.from === 'profile') onboard.avatar = a; else onboard.answers.avatar = a;
  document.getElementById('avatarPreview').innerHTML = mascotSvg(a, figureBelt(), figureOutfit(), 'idle', 'Ton personnage', 'buste');
  document.querySelectorAll(`[data-avatar-part="${part}"]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.avatarId === id));
  if (typeof playSfx === 'function') playSfx('click');
}
// Depuis le Profil : modifier son perso.
function openAvatarEditor() {
  onboard.page = 'avatar';
  onboard.from = 'profile';
  onboard.avatar = sanitizeAvatar(settings.avatar);
  showOverlay();
}
function saveAvatarEditor() {
  settings.avatar = sanitizeAvatar(onboard.avatar);
  saveSettings();
  closeOnboarding();
  renderProfile();
  if (typeof renderCoach === 'function') renderCoach(new Date());
  toast('Perso enregistré ✓');
}

function renderOnboarding() {
  const box = document.getElementById('onboard');
  const body = document.getElementById('onboardBody');
  const next = document.getElementById('onboardNext');
  const skip = document.getElementById('onboardSkip');
  const back = document.getElementById('onboardBack');
  const bar = document.getElementById('onboardBar');
  const page = onboard.page;
  box.dataset.page = typeof page === 'number' ? 'question' : page;
  back.hidden = page === 'welcome' || page === 'checkmail' || (page === 'newpass');
  bar.parentElement.hidden = typeof page !== 'number';
  skip.hidden = false;
  next.disabled = false;
  if (page === 'welcome') {
    const hero = el('div', 'onboard-hero');
    hero.append(onboardLogo(), el('h2', 'onboard-brand', 'BJJ Prep'), el('p', 'onboard-tagline', 'La prépa physique qui suit ton jiu-jitsu. Gagne ta ceinture, garde ta flamme.'));
    body.replaceChildren(hero);
    next.textContent = 'Commencer';
    skip.textContent = 'J\'ai un compte';
  } else if (ACCOUNT_PAGES[page]) {
    const cfg = ACCOUNT_PAGES[page];
    const form = el('form', 'onboard-account');
    form.id = 'accountForm';
    form.noValidate = true;
    form.append(el('h2', 'onboard-title', cfg.title), el('p', 'onboard-note', page === 'signup' && onboard.from !== 'settings' ? 'Ta prépa est prête. Crée ton compte pour la retrouver sur n\'importe quel téléphone.' : cfg.note));
    if (page !== 'newpass') form.append(onboardField('accountEmail', 'email', 'E-mail', 'email'));
    form.append(onboardField('accountPassword', 'password', 'Mot de passe', cfg.pw));
    const err = el('p', 'onboard-error');
    err.id = 'accountError';
    err.setAttribute('role', 'alert');
    form.append(err);
    if (page === 'login') {
      const forgot = el('button', 'onboard-link', 'Mot de passe oublié ?');
      forgot.type = 'button';
      forgot.id = 'forgotBtn';
      const imp = el('button', 'onboard-link', 'Recharger un fichier de sauvegarde');
      imp.type = 'button';
      imp.id = 'onboardImport';
      form.append(forgot, imp);
    }
    body.replaceChildren(form);
    const emailField = form.querySelector('#accountEmail');
    if (emailField && onboard.email) emailField.value = onboard.email;
    next.textContent = cfg.next;
    if (page === 'login') skip.textContent = onboard.from === 'settings' ? 'Pas de compte ? En créer un' : 'Pas de compte ? Commencer';
    else if (page === 'signup') skip.textContent = onboard.from === 'settings' ? 'J\'ai déjà un compte' : 'Plus tard';
    else skip.hidden = true;
  } else if (page === 'checkmail') {
    const p = el('div', 'onboard-hero');
    p.append(onboardLogo('onboard-logo-small'), el('h2', 'onboard-title', 'Vérifie tes e-mails'),
      el('p', 'onboard-note', `On t'a envoyé un lien à ${onboard.email || 'ton adresse'}. Ouvre-le pour activer ton compte : ta progression sera alors sauvegardée.`),
      el('p', 'onboard-note', 'Rien reçu ? Si tu as déjà activé un compte avec cet e-mail, connecte-toi simplement.'));
    body.replaceChildren(p);
    next.textContent = 'C\'est parti';
    skip.textContent = 'J\'ai déjà un compte : me connecter';
  } else if (page === 'avatar') {
    const q = el('div', 'onboard-question');
    q.append(el('h2', 'onboard-title', 'Crée ton perso'), el('p', 'onboard-note', 'Il portera ta ceinture et les tenues que tu gagneras.'), avatarPicker());
    body.replaceChildren(q);
    next.textContent = onboard.from === 'profile' ? 'Enregistrer' : 'Continuer';
    skip.hidden = true;
  } else if (page === 'done') {
    const p = el('div', 'onboard-hero');
    p.append(onboardLogo('onboard-logo-small'), el('h2', 'onboard-title', 'Ta prépa est prête'), el('p', 'onboard-note', 'Une séance du jour adaptée à tes jours de JJB et à ton matériel. Tu pourras tout changer dans Réglages.'));
    body.replaceChildren(p);
    next.textContent = 'C\'est parti';
    skip.hidden = true;
  } else {
    const step = ONBOARD_STEPS[page];
    bar.style.width = `${Math.round(((page + 1) / ONBOARD_STEPS.length) * 100)}%`;
    const q = el('div', 'onboard-question');
    q.append(el('p', 'onboard-count', `${page + 1} sur ${ONBOARD_STEPS.length}`), el('h2', 'onboard-title', step.title));
    if (step.note) q.append(el('p', 'onboard-note', step.note));
    q.append(step.type === 'number' || step.type === 'weight' ? onboardInput(step) : onboardOptions(step));
    body.replaceChildren(q);
    next.textContent = 'Continuer';
    next.disabled = !onboardCanContinue(step, onboard.answers);
    skip.textContent = 'Passer';
    skip.hidden = step.required || step.type === 'multi';
  }
  body.classList.remove('onboard-in');
  void body.offsetWidth;
  body.classList.add('onboard-in');
}

function showOverlay() {
  document.getElementById('onboard').hidden = false;
  document.body.classList.add('onboarding');
  renderOnboarding();
}

function openOnboarding() {
  onboard.page = 'welcome';
  onboard.from = 'start';
  onboard.answers = {};
  showOverlay();
}

// Depuis Réglages (ou un lien reçu par e-mail) : seulement les pages de compte.
function openAccountPage(page) {
  onboard.page = page;
  onboard.from = 'settings';
  showOverlay();
}

function closeOnboarding() {
  document.getElementById('onboard').hidden = true;
  document.body.classList.remove('onboarding');
}

function goOnboard(page) {
  onboard.page = page;
  renderOnboarding();
}

// Réponses enregistrées dans les réglages (avant la création du compte, pour qu'elles partent avec).
function saveOnboardAnswers() {
  settings = finishOnboarding(settings, onboard.answers);
  saveSettings();
  if (settings.bodyweight != null) {
    try { saveWeights(recordWeight(loadWeights(), dateKey(new Date()), toKg(settings.bodyweight, settings.unit))); } catch { /* pas grave */ }
  }
  onboard.answers = {};
}

function endOnboarding() {
  if (!settings.configured) saveOnboardAnswers();
  closeOnboarding();
  renderSettings();
  if (typeof renderAccount === 'function') renderAccount();
  showView(onboard.from === 'settings' ? location.hash.slice(1) : 'accueil');
}

// Après les questions : créer un compte, sauf si on est déjà connecté.
function afterQuestions() {
  goOnboard(typeof loadSession === 'function' && loadSession() ? 'done' : 'signup');
}

// Après un import lancé depuis l'accueil : l'appli est réglée, on ferme.
function onboardAfterImport() {
  if (!document.getElementById('onboard').hidden && !onboardNeeded(settings, loadHistory(), loadMats())) {
    closeOnboarding();
    showView('accueil');
  }
}

async function submitAccount() {
  const page = onboard.page;
  const err = document.getElementById('accountError');
  const next = document.getElementById('onboardNext');
  const emailInput = document.getElementById('accountEmail');
  const email = emailInput ? emailInput.value.trim() : '';
  const password = document.getElementById('accountPassword').value;
  err.textContent = '';
  err.classList.remove('is-ok');
  if (page !== 'newpass' && !emailOk(email)) { err.textContent = 'Entre une adresse e-mail valide.'; return; }
  if (password.length < 6) { err.textContent = 'Mot de passe : au moins 6 caractères.'; return; }
  const label = next.textContent;
  next.disabled = true;
  setBusy(next, true);
  next.textContent = 'Un instant…';
  try {
    if (page === 'login') {
      await accountSignIn(email, password);
      await syncNow();
      if (onboard.from === 'settings' || settings.configured) {
        endOnboarding();
        toast('Connecté ✓');
      } else {
        goOnboard(0); // compte encore vide : on fait les questions
      }
    } else if (page === 'signup') {
      if (onboard.from !== 'settings' && !settings.configured) saveOnboardAnswers();
      const { session } = await accountSignUp(email, password);
      if (session) {
        await syncNow();
        endOnboarding();
        toast('Compte créé : ta progression est sauvegardée ✓');
      } else {
        onboard.email = email;
        goOnboard('checkmail');
      }
    } else if (page === 'newpass') {
      await accountSetPassword(password);
      endOnboarding();
      toast('Mot de passe changé ✓');
    }
  } catch (e) {
    err.textContent = authErrorText(e.info);
  } finally {
    setBusy(next, false);
    if (document.getElementById('accountError') === err) {
      next.disabled = false;
      next.textContent = label;
    }
  }
}

function initOnboardUI() {
  const box = document.getElementById('onboard');
  document.getElementById('onboardNext').addEventListener('click', () => {
    const page = onboard.page;
    if (page === 'welcome') goOnboard(0);
    else if (ACCOUNT_PAGES[page]) submitAccount();
    else if (page === 'done' || page === 'checkmail') endOnboarding();
    else if (page === 'avatar') {
      if (onboard.from === 'profile') saveAvatarEditor();
      else { onboard.answers.avatar = avatarDraft(); afterQuestions(); }
    } else if (page + 1 < ONBOARD_STEPS.length) goOnboard(page + 1);
    else goOnboard('avatar');
  });
  document.getElementById('onboardSkip').addEventListener('click', () => {
    const page = onboard.page;
    if (page === 'welcome') goOnboard('login');
    else if (page === 'checkmail') goOnboard('login');
    else if (page === 'login') goOnboard(onboard.from === 'settings' ? 'signup' : 0);
    else if (page === 'signup') {
      if (onboard.from === 'settings') goOnboard('login');
      else endOnboarding();
    } else if (typeof page === 'number') {
      delete onboard.answers[ONBOARD_STEPS[page].key];
      if (page + 1 < ONBOARD_STEPS.length) goOnboard(page + 1);
      else goOnboard('avatar');
    }
  });
  document.getElementById('onboardBack').addEventListener('click', () => {
    const page = onboard.page;
    if (onboard.from === 'settings' && ACCOUNT_PAGES[page]) closeOnboarding();
    else if (page === 'avatar' && onboard.from === 'profile') closeOnboarding();
    else if (page === 'avatar') goOnboard(ONBOARD_STEPS.length - 1);
    else if (page === 'login' || page === 0) goOnboard('welcome');
    else if (page === 'signup' || page === 'done') goOnboard('avatar');
    else goOnboard(page - 1);
  });
  box.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!document.getElementById('onboardNext').disabled) submitAccount();
  });
  box.addEventListener('click', async (e) => {
    const part = e.target.closest('[data-avatar-part]');
    if (part && part.classList.contains('is-locked')) { toast(`Couleur rare : ${part.dataset.price} pièces dans la boutique du Profil`); return; }
    if (part) { setAvatarPart(part.dataset.avatarPart, part.dataset.avatarId); return; }
    if (e.target.closest('#onboardImport')) { document.getElementById('importInput').click(); return; }
    if (e.target.closest('#forgotBtn')) {
      const email = document.getElementById('accountEmail').value.trim();
      const err = document.getElementById('accountError');
      if (!emailOk(email)) { err.classList.remove('is-ok'); err.textContent = 'Entre ton e-mail au-dessus, puis touche « Mot de passe oublié ? ».'; return; }
      try {
        await accountRecover(email);
        err.classList.add('is-ok');
        err.textContent = `E-mail envoyé à ${email} : ouvre le lien pour choisir un nouveau mot de passe (regarde aussi dans les spams).`;
      } catch (ex) {
        err.classList.remove('is-ok');
        err.textContent = authErrorText(ex.info);
      }
      return;
    }
    const step = ONBOARD_STEPS[onboard.page];
    if (!step) return;
    const opt = e.target.closest('.onboard-option');
    const unit = e.target.closest('[data-unit]');
    if (opt && step.type === 'multi') {
      const list = onboard.answers[step.key] || [];
      const v = opt.dataset.value;
      onboard.answers[step.key] = list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
      opt.setAttribute('aria-pressed', onboard.answers[step.key].includes(v));
    } else if (opt) {
      onboard.answers[step.key] = opt.dataset.value;
      for (const b of opt.parentElement.children) b.setAttribute('aria-pressed', b === opt);
      document.getElementById('onboardNext').disabled = false;
    } else if (unit) {
      onboard.answers.unit = unit.dataset.unit;
      for (const b of unit.parentElement.children) b.setAttribute('aria-pressed', b === unit);
    }
  });
  box.addEventListener('input', (e) => {
    const step = ONBOARD_STEPS[onboard.page];
    if (!step || e.target.id !== 'onboardValue') return;
    const raw = String(e.target.value).replace(',', '.').trim();
    if (raw === '') delete onboard.answers[step.key];
    else onboard.answers[step.key] = parseFloat(raw);
    document.getElementById('onboardNext').disabled = !onboardCanContinue(step, onboard.answers);
  });
  box.addEventListener('keydown', (e) => {
    const field = e.target.id === 'onboardValue' || e.target.id === 'accountEmail' || e.target.id === 'accountPassword';
    if (e.key === 'Enter' && field && !document.getElementById('onboardNext').disabled) {
      e.preventDefault();
      document.getElementById('onboardNext').click();
    }
  });
}

// Écran de chargement : le logo reste au moins un court instant, puis s'efface.
function hideSplash() {
  const splash = document.getElementById('splash');
  if (!splash) return;
  const wait = Math.max(0, 600 - performance.now());
  setTimeout(() => {
    splash.classList.add('splash-out');
    setTimeout(() => splash.remove(), 400);
  }, wait);
}
