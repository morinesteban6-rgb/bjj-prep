'use strict';

/*
  Sauvegarde : export et import des données dans un fichier.
  Le fichier contient les réglages, tout l'historique et les entraînements de JJB. Il peut être rangé
  n'importe où (Fichiers, Drive, mail…) et ré-importé sur un autre téléphone.
*/

const LAST_EXPORT_KEY = 'bjjprep.lastExport';
const BACKUP_FORMAT = 1;
const REMIND_AFTER_DAYS = 14;

function lastExportInfo() {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_EXPORT_KEY));
    if (v && Number.isFinite(v.at)) return v;
  } catch { /* abîmé */ }
  return null;
}

/* ---------- Vérification des données importées ---------- */

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const str = (v, max = 200) => (typeof v === 'string' && v.length <= max ? v : null);

function cleanSet(l) {
  if (!l || typeof l !== 'object') return null;
  const out = {};
  for (const k of ['reps', 'weight', 'seconds']) {
    const v = num(l[k]);
    if (v != null) out[k] = v;
  }
  return Object.keys(out).length ? out : null;
}

function cleanExercise(e) {
  if (!e || typeof e !== 'object') return null;
  const id = str(e.id, 60);
  const name = str(e.name);
  if (!id || !name || !Array.isArray(e.log)) return null;
  const log = e.log.map(cleanSet).filter(Boolean);
  if (!log.length) return null;
  const out = {
    id, name,
    cat: str(e.cat, 30) || '',
    mode: e.mode === 'time' ? 'time' : 'reps',
    loaded: e.loaded === true,
    log,
  };
  if (num(e.sets) != null) out.sets = e.sets;
  if (num(e.target) != null) out.target = e.target;
  return out;
}

function cleanSession(h) {
  if (!h || typeof h !== 'object') return null;
  const date = str(h.date, 10);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const startedAt = num(h.startedAt);
  if (startedAt == null || !Array.isArray(h.exercises)) return null;
  const finishedAt = num(h.finishedAt);
  return {
    id: str(h.id, 40) || String(startedAt),
    date,
    startedAt,
    finishedAt: finishedAt != null && finishedAt >= startedAt ? finishedAt : startedAt,
    type: ['complete', 'moderee', 'legere'].includes(h.type) ? h.type : 'complete',
    label: str(h.label, 60) || 'Séance',
    unit: h.unit === 'lb' ? 'lb' : 'kg',
    exercises: h.exercises.map(cleanExercise).filter(Boolean),
    ...(isFeel(h.feel) ? { feel: h.feel } : {}),
    ...([2, 3].includes(h.boost) ? { boost: h.boost } : {}),
    ...(str(h.note, SESSION_NOTE_MAX) && h.note.trim() ? { note: h.note.trim() } : {}),
  };
}

// Lit un fichier de sauvegarde. Renvoie { settings, history, dropped, mats, droppedMats }
// ou lance une erreur lisible. Les anciennes sauvegardes n'ont pas de mats.
function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Ce fichier n\'est pas une sauvegarde BJJ Prep (illisible).');
  }
  if (!data || data.app !== 'bjj-prep') {
    throw new Error('Ce fichier n\'est pas une sauvegarde BJJ Prep.');
  }
  if (typeof data.format === 'number' && data.format > BACKUP_FORMAT) {
    throw new Error('Cette sauvegarde vient d\'une version plus récente de l\'appli : mets l\'appli à jour d\'abord.');
  }
  const rawHistory = Array.isArray(data.history) ? data.history : [];
  const history = rawHistory.map(cleanSession).filter(Boolean);
  const rawMats = Array.isArray(data.mats) ? data.mats : [];
  const mats = rawMats.map(cleanMat).filter(Boolean);
  const rawWeights = Array.isArray(data.weights) ? data.weights : [];
  const weights = rawWeights.map(cleanWeight).filter(Boolean);
  return {
    settings: data.settings && typeof data.settings === 'object' ? sanitizeSettings(data.settings) : null,
    history,
    dropped: rawHistory.length - history.length,
    mats,
    droppedMats: rawMats.length - mats.length,
    weights,
    droppedWeights: rawWeights.length - weights.length,
    exNotes: cleanExNotes(data.exNotes),
    templates: cleanTemplates(data.templates),
    exportedAt: num(data.exportedAt),
  };
}

/* ---------- Export tableur (CSV) ---------- */

// Point-virgule et virgule décimale : s'ouvre tel quel dans un tableur réglé en français.
const CSV_HEAD = ['date', 'activité', 'exercice ou type', 'série', 'répétitions', 'charge', 'unité', 'secondes', 'minutes', 'rounds', 'placées', 'subies', 'victoires', 'défaites', 'médaille', 'notes'];

function csvCell(v) {
  if (v == null) return '';
  const en = typeof APP_LANG === 'string' && APP_LANG === 'en'; // en anglais : virgule entre les cases, point décimal
  const t = typeof v === 'number' ? (en ? String(v) : String(v).replace('.', ',')) : String(v);
  return (en ? /[,"\r\n]/ : /[;"\r\n]/).test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

function toCsv(history, mats) {
  const rows = [];
  for (const m of mats) {
    const type = MAT_TYPES.find(([k]) => k === m.type);
    rows.push({ at: m.date + ' 0', cells: [m.date, 'JJB', type ? type[1] : m.type, null, null, null, null, null, m.minutes, m.rounds, m.subsFor, m.subsAgainst, m.wins, m.losses, m.medal, m.notes] });
  }
  for (const h of history) {
    let note = h.note; // la note de séance va sur la 1re ligne de la séance
    for (const ex of h.exercises || []) {
      (ex.log || []).forEach((l, i) => {
        rows.push({ at: h.date + ' 1', cells: [h.date, 'Prépa', ex.name, i + 1, l.reps, l.weight, l.weight ? h.unit : null, l.seconds, null, null, null, null, null, null, null, note] });
        note = null;
      });
    }
  }
  // Tri stable par date : JJB puis prépa le même jour, ordre des séries gardé.
  rows.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  if (typeof APP_LANG === 'string' && APP_LANG === 'en') { // la dernière case (notes) reste comme tu l'as écrite
    return [CSV_HEAD.map(trad).join(','), ...rows.map((r) => r.cells.map((c, i) => csvCell(typeof c === 'string' && i < 15 ? trad(c) : c)).join(','))].join('\r\n');
  }
  return [CSV_HEAD.join(';'), ...rows.map((r) => r.cells.map(csvCell).join(';'))].join('\r\n');
}

function exportCsv() {
  const name = `bjj-prep-tableur-${dateKey(new Date())}.csv`;
  // BOM : accents corrects à l'ouverture dans un tableur.
  const blob = new Blob(['\ufeff' + toCsv(loadHistory(), loadMats())], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast('Tableur exporté');
}

/* ---------- Export ---------- */

async function exportData() {
  const now = new Date();
  const payload = {
    app: 'bjj-prep',
    format: BACKUP_FORMAT,
    appVersion: APP_VERSION,
    exportedAt: now.getTime(),
    settings,
    history: loadHistory(),
    mats: loadMats(),
    weights: loadWeights(),
    exNotes: loadExNotes(),
    templates: loadTemplates(),
  };
  const name = `bjj-prep-sauvegarde-${dateKey(now)}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
  let done = false;

  // Sur téléphone : menu de partage (Fichiers, Drive, mail…).
  try {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: trad('Sauvegarde BJJ Prep') });
      done = true;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return; // partage annulé par l'utilisateur
  }

  // Sinon : téléchargement classique.
  if (!done) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  try {
    localStorage.setItem(LAST_EXPORT_KEY, JSON.stringify({ at: now.getTime(), sessions: payload.history.length }));
  } catch { /* pas grave */ }
  toast('Sauvegarde créée ✓');
  renderBackup();
  renderBackupReminder();
}

/* ---------- Import ---------- */

async function importFile(file) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) {
    alert('Ce fichier est trop gros pour être une sauvegarde BJJ Prep.');
    return;
  }
  let parsed;
  try {
    parsed = parseBackup(await file.text());
  } catch (err) {
    alert(err.message);
    return;
  }

  const current = loadHistory();
  const ids = new Set(current.map((h) => h.id));
  const fresh = parsed.history.filter((h) => !ids.has(h.id));
  const currentMats = loadMats();
  const matIds = new Set(currentMats.map((m) => m.id));
  const freshMats = parsed.mats.filter((m) => !matIds.has(m.id));
  const lines = [
    `Sauvegarde${parsed.exportedAt ? ' du ' + shortDate(dateKey(new Date(parsed.exportedAt))) : ''} :`,
    `• ${parsed.history.length} séance${parsed.history.length > 1 ? 's' : ''}, dont ${fresh.length} nouvelle${fresh.length > 1 ? 's' : ''} à ajouter`,
  ];
  if (parsed.mats.length) {
    const n = parsed.mats.length;
    lines.push(`• ${n} entraînement${n > 1 ? 's' : ''} de JJB, dont ${freshMats.length} nouveau${freshMats.length > 1 ? 'x' : ''}`);
  }
  const currentWeights = loadWeights();
  const weightDates = new Set(currentWeights.map((w) => w.date));
  const freshWeights = parsed.weights.filter((w) => !weightDates.has(w.date));
  if (parsed.weights.length) {
    lines.push(`• ${parsed.weights.length} pesée${parsed.weights.length > 1 ? 's' : ''}, dont ${freshWeights.length} nouvelle${freshWeights.length > 1 ? 's' : ''}`);
  }
  const nNotes = Object.keys(parsed.exNotes).length;
  if (nNotes) lines.push(`• ${nNotes} note${nNotes > 1 ? 's' : ''} d'exercice`);
  const tplIds = new Set(loadTemplates().map((t) => t.id));
  const freshTpls = parsed.templates.filter((t) => !tplIds.has(t.id));
  if (parsed.templates.length) lines.push(`• ${parsed.templates.length} séance${parsed.templates.length > 1 ? 's' : ''} perso, dont ${freshTpls.length} nouvelle${freshTpls.length > 1 ? 's' : ''}`);
  if (parsed.settings) lines.push('• tes réglages actuels seront remplacés par ceux de la sauvegarde');
  if (parsed.dropped) lines.push(`• ${parsed.dropped} séance${parsed.dropped > 1 ? 's' : ''} abîmée${parsed.dropped > 1 ? 's' : ''}, ignorée${parsed.dropped > 1 ? 's' : ''}`);
  if (parsed.droppedMats) lines.push(`• ${parsed.droppedMats} entraînement${parsed.droppedMats > 1 ? 's' : ''} de JJB abîmé${parsed.droppedMats > 1 ? 's' : ''}, ignoré${parsed.droppedMats > 1 ? 's' : ''}`);
  lines.push('', 'Tes séances actuelles sont conservées. Importer ?');
  if (!confirm(lines.join('\n'))) return;

  const merged = [...current, ...fresh].sort((a, b) => a.startedAt - b.startedAt);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(merged));
    if (freshMats.length) saveMats([...currentMats, ...freshMats]);
    // Notes d'exercice : celles du téléphone gagnent en cas de doublon.
    if (Object.keys(parsed.exNotes).length) saveExNotes({ ...parsed.exNotes, ...loadExNotes() });
    // Séances perso : celles du téléphone gagnent en cas de doublon.
    if (freshTpls.length) saveTemplates([...loadTemplates(), ...freshTpls]);
    if (freshWeights.length) saveWeights([...currentWeights, ...freshWeights].sort((a, b) => (a.date < b.date ? -1 : 1)));
    if (parsed.settings) {
      settings = parsed.settings;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    }
  } catch {
    alert('Impossible d\'enregistrer : la mémoire du navigateur est peut-être pleine.');
    return;
  }
  renderSettings();
  renderBackup();
  checkAchievements({ silent: true });
  toast(`Import terminé : ${fresh.length} séance${fresh.length > 1 ? 's' : ''} ajoutée${fresh.length > 1 ? 's' : ''}${freshMats.length ? `, ${freshMats.length} entraînement${freshMats.length > 1 ? 's' : ''} de JJB` : ''}`);
}

/* ---------- Tout effacer ---------- */

function wipeAll() {
  if (!confirm('Effacer TOUTES tes données (réglages, historique, entraînements de JJB, séance en cours) de ce téléphone ? Si tu es connecté, tu seras aussi déconnecté (ton compte garde sa sauvegarde).')) return;
  if (!confirm('Vraiment ? C\'est définitif. Pense à exporter une sauvegarde avant.')) return;
  wipeLocalData();
  toast('Données effacées');
}

// Efface tout ce que l'appli garde sur ce téléphone (sans rien demander).
function wipeLocalData() {
  for (const k of [SETTINGS_KEY, HISTORY_KEY, CURRENT_KEY, TODAY_KEY, LAST_EXPORT_KEY, MAT_KEY, SEEN_KEY, ROUNDS_KEY, ROUNDS_RUN_KEY, WEIGHTS_KEY, EXNOTES_KEY, TEMPLATES_KEY, DELOAD_KEY, CHESTS_KEY, RECAP_KEY, BONUS_KEY, SESSION_KEY, SYNC_KEY, SETTINGS_AT_KEY, PROFILE_KEY, FRIENDS_KEY, STATS_HASH_KEY, PENDING_FRIEND_KEY, PUBLISHED_KEY, FEED_KEY, PUBLIC_FEED_KEY, MY_POSTS_KEY, DUELS_KEY, REQUESTS_KEY, BOUGHT_KEY, FOOD_KEY]) {
    try { localStorage.removeItem(k); } catch { /* rien */ }
  }
  settings = loadSettings();
  wo = null;
  if (typeof renderAccount === 'function') renderAccount();
  checkAchievements(); // repart de zéro : les prochaines médailles seront fêtées
  renderSettings();
  renderBackup();
}

/* ---------- Affichage ---------- */

function daysSince(ts) {
  return Math.floor((Date.now() - ts) / 86400000);
}

function renderBackup() {
  const n = loadHistory().length;
  const last = lastExportInfo();
  let txt = `${n} séance${n > 1 ? 's' : ''} enregistrée${n > 1 ? 's' : ''} dans ce téléphone.`;
  if (!last) txt += ' Aucune sauvegarde pour l\'instant.';
  else {
    const d = daysSince(last.at);
    txt += ` Dernière sauvegarde : ${d === 0 ? 'aujourd\'hui' : d === 1 ? 'hier' : 'il y a ' + d + ' jours'}.`;
  }
  document.getElementById('backupStatus').textContent = txt;
}

// Petit rappel sur l'écran Séance quand des séances ne sont pas sauvegardées depuis longtemps.
function renderBackupReminder() {
  const box = document.getElementById('backupReminder');
  const n = loadHistory().length;
  const last = lastExportInfo();
  const unsaved = n - (last ? last.sessions || 0 : 0);
  const old = !last || daysSince(last.at) >= REMIND_AFTER_DAYS;
  box.hidden = !(n >= 3 && unsaved > 0 && old);
  if (!box.hidden) {
    box.querySelector('.reminder-text').textContent = last
      ? `${unsaved} séance${unsaved > 1 ? 's' : ''} pas encore sauvegardée${unsaved > 1 ? 's' : ''}.`
      : 'Tes séances ne sont que dans ce téléphone.';
  }
}

function initBackupUI() {
  document.getElementById('exportBtn').addEventListener('click', exportData);
  document.getElementById('csvBtn').addEventListener('click', exportCsv);
  const input = document.getElementById('importInput');
  document.getElementById('importBtn').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    await importFile(input.files[0]);
    input.value = '';
    if (typeof onboardAfterImport === 'function') onboardAfterImport();
  });
  document.getElementById('wipeBtn').addEventListener('click', wipeAll);

  // Demande au navigateur de ne pas effacer les données de lui-même quand il manque de place.
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persisted().then((p) => (p ? true : navigator.storage.persist())).catch(() => {});
  }
}
