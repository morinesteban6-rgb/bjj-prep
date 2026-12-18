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

const onboard = { page: 'welcome', answers: {} };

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

function renderOnboarding() {
  const box = document.getElementById('onboard');
  const body = document.getElementById('onboardBody');
  const next = document.getElementById('onboardNext');
  const skip = document.getElementById('onboardSkip');
  const back = document.getElementById('onboardBack');
  const bar = document.getElementById('onboardBar');
  const page = onboard.page;
  box.dataset.page = typeof page === 'number' ? 'question' : page;
  back.hidden = page === 'welcome';
  bar.parentElement.hidden = typeof page !== 'number';
  skip.hidden = false;
  next.disabled = false;
  if (page === 'welcome') {
    const hero = el('div', 'onboard-hero');
    const logo = document.createElement('img');
    logo.src = 'icons/icon.svg';
    logo.alt = '';
    logo.className = 'onboard-logo';
    hero.append(logo, el('h2', 'onboard-brand', 'BJJ Prep'), el('p', 'onboard-tagline', 'La prépa physique qui suit ton jiu-jitsu. Gagne ta ceinture, garde ta flamme.'));
    body.replaceChildren(hero);
    next.textContent = 'Commencer';
    skip.textContent = 'J\'ai un compte';
  } else if (page === 'account') {
    const p = el('div', 'onboard-account');
    p.append(
      el('h2', 'onboard-title', 'Connexion'),
      el('p', 'onboard-note', 'Les comptes arrivent bientôt : tu retrouveras ta progression sur n\'importe quel téléphone.'),
      el('p', 'onboard-note', 'En attendant, si tu as un fichier de sauvegarde BJJ Prep, tu peux le recharger ici.'),
    );
    body.replaceChildren(p);
    next.textContent = 'Importer une sauvegarde';
    skip.textContent = 'Commencer sans compte';
  } else if (page === 'done') {
    const p = el('div', 'onboard-hero');
    const logo = document.createElement('img');
    logo.src = 'icons/icon.svg';
    logo.alt = '';
    logo.className = 'onboard-logo onboard-logo-small';
    p.append(logo, el('h2', 'onboard-title', 'Ta prépa est prête'), el('p', 'onboard-note', 'Une séance du jour adaptée à tes jours de JJB et à ton matériel. Tu pourras tout changer dans Réglages.'));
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

function openOnboarding() {
  onboard.page = 'welcome';
  onboard.answers = {};
  document.getElementById('onboard').hidden = false;
  document.body.classList.add('onboarding');
  renderOnboarding();
}

function closeOnboarding() {
  document.getElementById('onboard').hidden = true;
  document.body.classList.remove('onboarding');
}

function goOnboard(page) {
  onboard.page = page;
  renderOnboarding();
}

function endOnboarding() {
  settings = finishOnboarding(settings, onboard.answers);
  saveSettings();
  if (settings.bodyweight != null) {
    try { saveWeights(recordWeight(loadWeights(), dateKey(new Date()), toKg(settings.bodyweight, settings.unit))); } catch { /* pas grave */ }
  }
  closeOnboarding();
  renderSettings();
  showView('seance');
}

// Après un import lancé depuis l'accueil : l'appli est réglée, on ferme.
function onboardAfterImport() {
  if (!document.getElementById('onboard').hidden && !onboardNeeded(settings, loadHistory(), loadMats())) {
    closeOnboarding();
    showView('seance');
  }
}

function initOnboardUI() {
  const box = document.getElementById('onboard');
  document.getElementById('onboardNext').addEventListener('click', () => {
    const page = onboard.page;
    if (page === 'welcome') goOnboard(0);
    else if (page === 'account') document.getElementById('importInput').click();
    else if (page === 'done') endOnboarding();
    else goOnboard(page + 1 < ONBOARD_STEPS.length ? page + 1 : 'done');
  });
  document.getElementById('onboardSkip').addEventListener('click', () => {
    const page = onboard.page;
    if (page === 'welcome') goOnboard('account');
    else if (page === 'account') goOnboard(0);
    else if (typeof page === 'number') {
      delete onboard.answers[ONBOARD_STEPS[page].key];
      goOnboard(page + 1 < ONBOARD_STEPS.length ? page + 1 : 'done');
    }
  });
  document.getElementById('onboardBack').addEventListener('click', () => {
    const page = onboard.page;
    if (page === 'account' || page === 0) goOnboard('welcome');
    else if (page === 'done') goOnboard(ONBOARD_STEPS.length - 1);
    else goOnboard(page - 1);
  });
  box.addEventListener('click', (e) => {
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
    if (e.key === 'Enter' && e.target.id === 'onboardValue' && !document.getElementById('onboardNext').disabled) document.getElementById('onboardNext').click();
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
