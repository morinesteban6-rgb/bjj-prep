const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const G = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'],
  ['generateSession', 'sessionTypeFor', 'sanitizeSettings', 'competitionPhase', 'daysUntil']);

const base = (extra = {}) => ({ bjjDays: ['lun', 'mer'], prepDays: ['mar', 'jeu', 'ven', 'sam', 'dim'], equipment: ['halteres', 'traction'], level: 'intermediaire', sensitiveZones: [], unit: 'kg', configured: true, ...extra });
const ven = new Date(2026, 11, 18, 10); // vendredi, pas de BJJ ni le lendemain : séance complète

test('compDate : date valide gardée, le reste rejeté', () => {
  const { sanitizeSettings } = G();
  assert.strictEqual(sanitizeSettings({}).compDate, null);
  assert.strictEqual(sanitizeSettings({ compDate: '2027-02-14' }).compDate, '2027-02-14');
  for (const bad of ['2027-02-30', '14/02/2027', 20270214, 'x', '']) assert.strictEqual(sanitizeSettings({ compDate: bad }).compDate, null, String(bad));
});

test('daysUntil compte des jours calendaires', () => {
  const { daysUntil } = G();
  assert.strictEqual(daysUntil('2026-12-18', ven), 0);
  assert.strictEqual(daysUntil('2026-12-19', new Date(2026, 11, 18, 23, 59)), 1);
  assert.strictEqual(daysUntil('2027-03-28', new Date(2027, 2, 27, 12)), 1); // passage à l'heure d'été
  assert.strictEqual(daysUntil('2026-12-17', ven), -1);
});

test('phases de compétition', () => {
  const { competitionPhase } = G();
  const at = (d) => competitionPhase({ compDate: d }, ven);
  assert.strictEqual(competitionPhase({ compDate: null }, ven), null);
  assert.strictEqual(at('2026-12-17'), null);
  assert.strictEqual(at('2026-12-18').phase, 'jour');
  assert.strictEqual(at('2026-12-20').phase, 'veille');
  assert.strictEqual(at('2026-12-21').phase, 'affutage');
  assert.strictEqual(at('2026-12-25').phase, 'affutage');
  assert.strictEqual(at('2026-12-26').phase, 'prepa');
  assert.strictEqual(at('2027-01-29').phase, 'prepa'); // 42 jours
  assert.strictEqual(at('2027-01-30'), null);
  assert.strictEqual(at('2026-12-26').days, 8);
});

test('sans date de compétition, la séance est identique', () => {
  const { generateSession } = G();
  const a = generateSession(base(), ven, 0);
  const b = generateSession(base({ compDate: '2026-12-01' }), ven, 0); // passée
  const ids = (s) => s.blocks.map((bl) => bl.title + ':' + bl.items.map((it) => it.ex.id).join(',')).join('|');
  assert.strictEqual(ids(a), ids(b));
  assert.strictEqual(a.type, 'complete');
  assert.strictEqual(a.reason, b.reason);
});

test('jour J et veille : séance légère', () => {
  const { generateSession } = G();
  for (const d of ['2026-12-18', '2026-12-19', '2026-12-20']) {
    const s = generateSession(base({ compDate: d }), ven, 0);
    assert.strictEqual(s.type, 'legere', d);
  }
  assert.match(generateSession(base({ compDate: '2026-12-18' }), ven, 0).reason, /jour de (la )?compét/i);
});

test('affûtage : jamais plus que modérée', () => {
  const { generateSession } = G();
  const s = generateSession(base({ compDate: '2026-12-23' }), ven, 0);
  assert.strictEqual(s.type, 'moderee');
  assert.match(s.reason, /5 jours/);
  // un jour de BJJ reste léger
  const lun = new Date(2026, 11, 21, 10);
  assert.strictEqual(generateSession(base({ compDate: '2026-12-23' }), lun, 0).type, 'legere');
});

test('prépa compét : bloc cardio en plus dans la séance complète', () => {
  const { generateSession } = G();
  const s = generateSession(base({ compDate: '2027-01-15' }), ven, 0);
  assert.strictEqual(s.type, 'complete');
  const cardio = s.blocks.find((b) => b.title === 'Cardio compét');
  assert.ok(cardio, s.blocks.map((b) => b.title).join(','));
  assert.ok(cardio.items.length >= 1 && cardio.items.every((it) => it.ex.cat === 'cardio'));
  const ids = s.blocks.flatMap((b) => b.items.map((it) => it.ex.id));
  assert.strictEqual(new Set(ids).size, ids.length, 'pas de doublon');
  assert.match(s.reason, /4 semaines/);
});

const P = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['weekPlan']);

test('weekPlan : 7 jours à partir d\'aujourd\'hui, JJB et prépa', () => {
  const { weekPlan } = P();
  const plan = weekPlan(base(), ven); // ven 18 déc. ; BJJ lun + mer
  assert.strictEqual(plan.length, 7);
  assert.strictEqual(plan.map((d) => `${d.day}:${d.bjj ? 'jjb' : ''}${d.type}`).join(' '),
    'ven:complete sam:complete dim:moderee lun:jjblegere mar:moderee mer:jjblegere jeu:complete');
  assert.strictEqual(plan[0].date, '2026-12-18');
  assert.strictEqual(plan[6].date, '2026-12-24');
});

test('weekPlan : le jour de compétition est marqué, et la prépa s\'adapte', () => {
  const { weekPlan } = P();
  const plan = weekPlan(base({ compDate: '2026-12-20' }), ven);
  assert.strictEqual(plan.map((d) => (d.comp ? 'C' : d.type[0])).join(''), 'llClmlc');
});

const WU = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['generateWarmup']);

test('échauffement JJB : mobilité puis mouvements de JJB, une série chacun', () => {
  const { generateWarmup } = WU();
  const s = generateWarmup(base(), ven);
  assert.strictEqual(s.type, 'legere');
  assert.strictEqual(s.label, 'Échauffement JJB');
  assert.strictEqual(s.blocks.map((b) => b.title).join('|'), 'Mobilité|Mouvements de JJB');
  assert.strictEqual(s.blocks[0].items[0].ex.id, 'rotations');
  assert.strictEqual(s.blocks[0].items.length, 2);
  assert.strictEqual(s.blocks[1].items.map((it) => it.ex.id).join(','), 'shrimps,releve_technique,marche_ours,pont_rotation');
  assert.ok(s.blocks.every((b) => b.items.every((it) => it.sets === 1)));
  assert.ok(s.minutes >= 5 && s.minutes <= 12, 'durée ' + s.minutes);
  assert.strictEqual(generateWarmup(base(), ven).blocks[0].items[1].ex.id, s.blocks[0].items[1].ex.id, 'même tirage le même jour');
});

test('échauffement JJB : respecte les zones à ménager', () => {
  const { generateWarmup } = WU();
  const s = generateWarmup(base({ sensitiveZones: ['cou', 'poignets'] }), ven);
  const ids = s.blocks.flatMap((b) => b.items.map((it) => it.ex.id));
  assert.ok(!ids.includes('pont_rotation') && !ids.includes('releve_technique') && !ids.includes('marche_ours'), ids.join(','));
  assert.ok(ids.includes('shrimps'));
});

const F = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['generateSession', 'fitSession']);

test('fitSession : raccourcit la séance au temps disponible en gardant la force', () => {
  const { generateSession, fitSession } = F();
  const full = generateSession(base({ level: 'avance' }), ven, 0);
  assert.ok(full.minutes > 30, 'séance complète ' + full.minutes);
  for (const max of [30, 20]) {
    const s = fitSession(full, max);
    assert.ok(s.minutes <= max, `${max} → ${s.minutes}`);
    const cats = s.blocks.flatMap((b) => b.items.map((it) => it.ex.cat));
    for (const c of ['jambes', 'poussee', 'tirage']) assert.ok(cats.includes(c), `${max} garde ${c}`);
    assert.ok(cats.includes('mobilite'), 'garde un échauffement');
    assert.ok(s.blocks.every((b) => b.items.length), 'pas de bloc vide');
  }
  assert.ok(!fitSession(full, 20).blocks.flatMap((b) => b.items).some((it) => it.ex.cat === 'cardio'), 'le finisher part en premier');
  assert.strictEqual(fitSession(full, 120).minutes, full.minutes, 'assez de temps : rien ne change');
  assert.strictEqual(full.blocks.flatMap((b) => b.items).length, generateSession(base({ level: 'avance' }), ven, 0).blocks.flatMap((b) => b.items).length, 'la séance d\'origine n\'est pas modifiée');
});

const E = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['generateSession', 'easeSession']);

test('easeSession : jour de fatigue, une série de moins et pas d\'explosivité', () => {
  const { generateSession, easeSession } = E();
  const full = generateSession(base({ level: 'avance' }), ven, 0);
  const items = (s) => s.blocks.flatMap((b) => b.items);
  assert.ok(items(full).some((it) => ['puissance', 'cardio'].includes(it.ex.cat)), 'la séance complète a de la puissance ou du cardio');
  const s = easeSession(full);
  assert.ok(!items(s).some((it) => ['puissance', 'cardio'].includes(it.ex.cat)), 'ni puissance ni cardio');
  for (const c of ['jambes', 'poussee', 'tirage', 'mobilite']) assert.ok(items(s).some((it) => it.ex.cat === c), 'garde ' + c);
  for (const it of items(s)) {
    const before = items(full).find((x) => x.ex.id === it.ex.id);
    if (it.ex.cat === 'mobilite') assert.strictEqual(it.sets, before.sets, 'mobilité inchangée');
    else assert.strictEqual(it.sets, Math.max(1, before.sets - 1), it.ex.id);
  }
  assert.ok(s.blocks.every((b) => b.items.length), 'pas de bloc vide');
  assert.ok(s.minutes < full.minutes);
  assert.strictEqual(s.type, full.type);
  assert.strictEqual(items(full).length, items(generateSession(base({ level: 'avance' }), ven, 0)).length, 'l\'original n\'est pas modifié');
});

const SW = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['generateSession', 'swapItem', 'availableExercises']);

test('swapItem : remplace un exercice par un autre de la même famille', () => {
  const { generateSession, swapItem, availableExercises } = SW();
  const st = base({ level: 'avance' });
  const s0 = generateSession(st, ven, 0);
  const ids = (s) => s.blocks.flatMap((b) => b.items.map((it) => it.ex.id));
  const target = s0.blocks.flatMap((b) => b.items).find((it) => it.ex.cat === 'tirage');
  const s1 = swapItem(s0, st, target.ex.id, 1);
  const s2 = swapItem(s0, st, target.ex.id, 2);
  const at = (s) => s.blocks.flatMap((b) => b.items).find((it) => it.orig === target.ex.id);
  assert.ok(at(s1), 'l\'exercice remplacé garde la trace de l\'original');
  assert.notStrictEqual(at(s1).ex.id, target.ex.id);
  assert.strictEqual(at(s1).ex.cat, 'tirage');
  assert.ok(availableExercises(st).some((e) => e.id === at(s1).ex.id), 'faisable avec le matériel');
  assert.strictEqual(new Set(ids(s1)).size, ids(s1).length, 'pas de doublon');
  assert.strictEqual(ids(s1).length, ids(s0).length);
  const n = availableExercises(st).filter((e) => e.cat === 'tirage' && !e.catalog && !ids(s0).includes(e.id)).length;
  if (n > 1) assert.notStrictEqual(at(s2).ex.id, at(s1).ex.id, 'tirage suivant différent');
  assert.strictEqual(JSON.stringify(ids(swapItem(s0, st, target.ex.id, n + 1))), JSON.stringify(ids(s0)), 'après le dernier : retour à l\'original');
  assert.strictEqual(at(swapItem(s0, st, target.ex.id, n + 2)).ex.id, at(s1).ex.id, 'puis on recommence');
  assert.strictEqual(JSON.stringify(ids(swapItem(s0, st, 'inconnu', 1))), JSON.stringify(ids(s0)), 'id inconnu : rien ne change');
  assert.ok(ids(s0).includes(target.ex.id), 'l\'original n\'est pas modifié');
  assert.ok(typeof at(s1).sets === 'number' && at(s1).sets >= 1);
});

const X = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['generateSession', 'sanitizeSettings', 'exerciseIssues', 'EXERCISES']);

test('exercices exclus : jamais proposés, signalés dans la bibliothèque', () => {
  const { generateSession, sanitizeSettings, exerciseIssues, EXERCISES } = X();
  const st = base({ level: 'avance' });
  const first = generateSession(st, ven, 0).blocks.flatMap((b) => b.items.map((it) => it.ex.id));
  const excluded = first.slice(0, 3);
  const s2 = sanitizeSettings({ ...st, excluded: [...excluded, excluded[0], 42, 'x'.repeat(80)] });
  assert.strictEqual(s2.excluded.join(), excluded.join(), 'nettoyé, sans doublon');
  for (let k = 0; k < 5; k++) {
    const ids = generateSession(s2, ven, k).blocks.flatMap((b) => b.items.map((it) => it.ex.id));
    assert.ok(!ids.some((id) => excluded.includes(id)), 'tirage ' + k);
  }
  const ex = EXERCISES.find((e) => e.id === excluded[0]);
  assert.ok(exerciseIssues(ex, s2).some((i) => i.type === 'excluded'));
  assert.strictEqual(JSON.stringify(sanitizeSettings({}).excluded), '[]');
});

const R = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['weekPlan', 'isRestDay', 'sanitizeSettings']);

test('jours de prépa choisis : les autres jours sans JJB sont des jours de repos', () => {
  const { weekPlan, isRestDay, sanitizeSettings } = R();
  const st = sanitizeSettings({ ...base(), prepDays: ['mar', 'ven', 'xxx'] });
  assert.strictEqual(st.prepDays.join(), 'mar,ven');
  // vendredi 18 déc. : prépa ; samedi 19 : repos ; lundi 21 : JJB (pas repos)
  assert.strictEqual(isRestDay(st, ven), false);
  assert.strictEqual(isRestDay(st, new Date(2026, 11, 19, 10)), true);
  assert.strictEqual(isRestDay(st, new Date(2026, 11, 21, 10)), false);
  assert.strictEqual(isRestDay(base(), new Date(2026, 11, 19, 10)), false, 'sans choix : jamais repos');
  const plan = weekPlan(st, ven);
  assert.strictEqual(plan.map((d) => (d.rest ? 'R' : '-')).join(''), '-RR---R', 'ven prépa, sam dim repos, lun JJB, mar prépa, mer JJB, jeu repos');
});

const AD = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['generateSession', 'addItems', 'availableExercises']);

test('addItems : exercices ajoutés à la main dans un bloc « Ajouts »', () => {
  const { generateSession, addItems, availableExercises } = AD();
  const st = base({ level: 'avance' });
  const s0 = generateSession(st, ven, 0);
  const inS = new Set(s0.blocks.flatMap((b) => b.items.map((it) => it.ex.id)));
  const extra = availableExercises(st).filter((e) => !inS.has(e.id) && e.cat !== 'mobilite').slice(0, 2).map((e) => e.id);
  const s = addItems(s0, st, [...extra, [...inS][0], 'inconnu']);
  const last = s.blocks[s.blocks.length - 1];
  assert.strictEqual(last.title, 'Ajouts');
  assert.strictEqual(last.items.map((it) => it.ex.id).join(), extra.join(), 'déjà dans la séance ou inconnu : ignoré');
  assert.ok(last.items.every((it) => it.added && it.sets >= 1));
  assert.ok(s.minutes > s0.minutes);
  assert.strictEqual(addItems(s0, st, []), s0);
  assert.strictEqual(s0.blocks.length, generateSession(st, ven, 0).blocks.length, 'original intact');
});

const CD = () => loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['generateSession', 'generateCooldown', 'generateWarmup', 'EXERCISES', 'swapItem']);

test('récup après le JJB : étirements seulement, jamais dans les séances de prépa', () => {
  const { generateSession, generateCooldown, generateWarmup, EXERCISES } = CD();
  const stretches = EXERCISES.filter((e) => e.stretch).map((e) => e.id);
  assert.ok(stretches.length >= 4);
  const c = generateCooldown(base(), ven);
  const items = c.blocks.flatMap((b) => b.items);
  assert.strictEqual(c.label, 'Récup après le JJB');
  assert.strictEqual(c.type, 'legere');
  assert.ok(items.length >= 4 && items.every((it) => it.ex.stretch && it.seconds === 45 && it.sets === 1));
  assert.ok(c.minutes <= 12, c.minutes + ' min');
  for (let k = 0; k < 8; k++) {
    const ids = generateSession(base({ level: 'avance' }), new Date(2026, 11, 14 + k, 10), k).blocks.flatMap((b) => b.items.map((it) => it.ex.id));
    assert.ok(!ids.some((id) => stretches.includes(id)), 'séance ' + k);
  }
  assert.ok(!generateWarmup(base(), ven).blocks.flatMap((b) => b.items).some((it) => it.ex.stretch));
  // zones sensibles respectées
  const noHips = generateCooldown(base({ sensitiveZones: ['hanches'] }), ven).blocks.flatMap((b) => b.items);
  assert.ok(!noHips.some((it) => it.ex.zones.includes('hanches')));
});

test('temps de repos : court, normal ou long, la mobilité reste sans repos', () => {
  const { generateSession, sanitizeSettings } = G();
  assert.strictEqual(sanitizeSettings({}).restPace, 'normal');
  assert.strictEqual(sanitizeSettings({ restPace: 'long' }).restPace, 'long');
  assert.strictEqual(sanitizeSettings({ restPace: 'x' }).restPace, 'normal');
  const rests = (pace) => generateSession({ ...base(), restPace: pace }, ven).blocks.flatMap((b) => b.items).map((it) => it.rest);
  const norm = rests('normal'); const court = rests('court'); const long = rests('long');
  assert.strictEqual(norm.length, court.length);
  norm.forEach((r, i) => {
    if (r === 0) { assert.strictEqual(court[i], 0); assert.strictEqual(long[i], 0); return; }
    assert.ok(court[i] < r && court[i] >= 30 && court[i] % 15 === 0, `court ${court[i]} < ${r}`);
    assert.ok(long[i] > r && long[i] % 15 === 0, `long ${long[i]} > ${r}`);
  });
  assert.ok(norm.includes(90) && court[norm.indexOf(90)] === 60 && long[norm.indexOf(90)] === 135);
  const mins = (pace) => generateSession({ ...base(), restPace: pace }, ven).minutes;
  assert.ok(mins('court') <= mins('normal') && mins('normal') <= mins('long'));
});

test('refaire une séance passée : mêmes exercices, mêmes séries et objectifs', () => {
  const { repeatSession } = loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['repeatSession']);
  const entry = {
    id: '1', date: '2026-12-10', startedAt: 1, finishedAt: 2, type: 'complete', label: 'Prépa complète', unit: 'kg',
    exercises: [
      { id: 'tractions', name: 'Tractions', cat: 'tirage', mode: 'reps', log: [{ reps: 6 }, { reps: 5 }], sets: 3, target: 6 },
      { id: 'planche', name: 'Planche', cat: 'gainage', mode: 'time', log: [{ seconds: 40 }], sets: 2, target: 40 },
      { id: 'disparu', name: 'Ancien exo', cat: 'force', mode: 'reps', log: [{ reps: 5 }], sets: 3, target: 5 },
      { id: 'tractions', name: 'Tractions', cat: 'tirage', mode: 'reps', log: [{ reps: 6 }] },
    ],
  };
  const s = repeatSession(entry, { ...base(), restPace: 'normal' }, ven);
  const items = s.blocks.flatMap((b) => b.items);
  assert.strictEqual(items.map((it) => it.ex.id).join(), 'tractions,planche,tractions');
  assert.strictEqual(s.label, 'Prépa complète');
  assert.strictEqual(s.type, 'complete');
  assert.strictEqual(s.date, '2026-12-18');
  assert.strictEqual(items[0].sets, 3); assert.strictEqual(items[0].reps, 6); assert.ok(items[0].rest > 0);
  assert.strictEqual(items[1].sets, 2); assert.strictEqual(items[1].seconds, 40);
  assert.strictEqual(items[2].sets, 1, 'sans séries prévues : autant que de séries faites');
  assert.ok(s.minutes >= 5);
  assert.match(s.reason, /10 déc/);
  assert.strictEqual(repeatSession({ ...entry, exercises: [] }, base(), ven), null);
});

test('semaine légère : mêmes exercices, une série de moins (2 au moins), la mobilité ne bouge pas', () => {
  const { generateSession, deloadSession } = loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['generateSession', 'deloadSession']);
  const s = generateSession(base(), ven);
  const d = deloadSession(s);
  const a = s.blocks.flatMap((b) => b.items);
  const b = d.blocks.flatMap((x) => x.items);
  assert.strictEqual(b.map((it) => it.ex.id).join(), a.map((it) => it.ex.id).join());
  a.forEach((it, i) => {
    const want = it.ex.cat === 'mobilite' || it.sets <= 2 ? it.sets : it.sets - 1;
    assert.strictEqual(b[i].sets, want, it.ex.id);
  });
  assert.ok(d.minutes <= s.minutes);
});

test('Ma semaine suit le vrai calendrier : fin d\'année, changement d\'heure, 7 jours qui se suivent', () => {
  const { weekPlan, sanitizeSettings } = loadScripts(['settings.js', 'exercises.js', 'generator.js'], ['weekPlan', 'sanitizeSettings']);
  const s = sanitizeSettings({ bjjDays: ['lun'], configured: true });
  const next = (k) => { const [y, m, d] = k.split('-').map(Number); const t = new Date(y, m - 1, d + 1, 12); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  for (const from of [new Date(2026, 11, 29, 23, 30), new Date(2027, 2, 26, 0, 10), new Date(2027, 9, 29, 23, 59), new Date(2028, 1, 27, 8)]) {
    const days = weekPlan(s, from);
    assert.strictEqual(days.length, 7);
    assert.strictEqual(days[0].date, `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-${String(from.getDate()).padStart(2, '0')}`, 'commence aujourd\'hui');
    for (let i = 1; i < 7; i++) assert.strictEqual(days[i].date, next(days[i - 1].date));
    for (const d of days) assert.strictEqual(d.bjj, d.day === 'lun');
  }
});
