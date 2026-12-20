const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'history.js', 'summary.js', 'mat.js', 'ranks.js', 'strength.js', 'rewards.js', 'streak.js', 'chests.js', 'cards.js', 'account.js', 'social.js'];
const S = () => loadScripts(FILES, ['pseudoOk', 'makeFriendCode', 'friendCodeFrom', 'publicStats', 'leaderboard', 'myPlace', 'podiumSlots', 'idleDays', 'postView', 'friendMatches', 'photoPathOk', 'cropSquare', 'newPhotoPath', 'fitBox', 'postPhotos', 'withPostPhoto', 'withoutPostPhoto', 'visibleFeed', 'buildPost', 'composerReady', 'storyPeople', 'postChoices', 'commentOk', 'myPhotoAction', 'myPostsView', 'dropPost', 'commentsView', 'canDeleteComment', 'realmojiRow', 'slackers', 'nudgeText', 'sanitizeSettings', 'friendLink'], { URLSearchParams });
const mat = (date, minutes = 60, notes = '') => ({ id: 'm' + date + minutes, date, startedAt: Date.parse(date + 'T19:00:00'), minutes, type: 'cours', notes });

test('pseudo : 3 à 20 lettres, chiffres, point, tiret ou souligné', () => {
  const { pseudoOk } = S();
  assert.ok(pseudoOk('lea_bjj'));
  assert.ok(pseudoOk('Tom.92'));
  assert.ok(!pseudoOk('ab'));
  assert.ok(!pseudoOk('a'.repeat(21)));
  assert.ok(!pseudoOk('léa'));
  assert.ok(!pseudoOk('lea bjj'));
});

test('code ami : OSS- puis 6 caractères faciles à lire', () => {
  const { makeFriendCode } = S();
  let i = 0;
  const code = makeFriendCode(() => [0, 0.5, 0.99, 0.2, 0.7, 0.4][i++]);
  assert.match(code, /^OSS-[A-HJ-NP-Z2-9]{6}$/);
  assert.notStrictEqual(makeFriendCode(Math.random), makeFriendCode(Math.random));
});

test('code ami lu dans un lien ou tapé à la main', () => {
  const { friendCodeFrom, friendLink } = S();
  assert.strictEqual(friendCodeFrom('#ami=OSS-ABC234'), 'OSS-ABC234');
  assert.strictEqual(friendCodeFrom(' oss-abc234 '), 'OSS-ABC234');
  assert.strictEqual(friendCodeFrom('abc234'), 'OSS-ABC234');
  assert.strictEqual(friendCodeFrom('#profil'), null);
  assert.strictEqual(friendCodeFrom('OSS-12'), null);
  assert.strictEqual(friendLink('https://x.github.io/bjj-prep/', 'OSS-ABC234'), 'https://x.github.io/bjj-prep/#ami=OSS-ABC234');
});

test('stats publiques de la semaine, sans poids, taille ni notes', () => {
  const { publicStats, sanitizeSettings } = S();
  const settings = sanitizeSettings({ bodyweight: 80, height: 180, configured: true, weeklyGoal: 2 });
  const mats = [mat('2026-12-14', 90, 'Kimura secrète'), mat('2026-12-16', 60, 'Triangle'), mat('2026-12-16', 30), mat('2026-12-08', 60)];
  const st = publicStats(settings, [], mats, new Date('2026-12-17T10:00:00'), null);
  assert.strictEqual(st.week, '2026-12-14');
  assert.strictEqual(st.daysWeek, 2);
  assert.strictEqual(st.activitiesWeek, 3);
  assert.strictEqual(st.matWeek, 180);
  assert.ok(st.xpWeek > 0);
  assert.ok(st.xp >= st.xpWeek);
  assert.strictEqual(typeof st.belt.beltLabel, 'string');
  assert.strictEqual(st.cards.total, 2);
  const text = JSON.stringify(st);
  assert.ok(!/80|180|Kimura|Triangle|bodyweight|height/i.test(text.replace(/"(xp|xpWeek|matWeek|step)":\d+/g, '')), text);
});

test('classement : semaine en cours seulement, moi repéré, égalités par pseudo', () => {
  const { leaderboard } = S();
  const rows = [
    { user_id: 'a', pseudo: 'zoe', stats: { week: '2026-12-14', xpWeek: 300, daysWeek: 2 } },
    { user_id: 'b', pseudo: 'lea', stats: { week: '2026-12-14', xpWeek: 300, daysWeek: 4 } },
    { user_id: 'c', pseudo: 'tom', stats: { week: '2026-12-07', xpWeek: 900, daysWeek: 6 } },
    { user_id: 'd', pseudo: 'max', stats: {} },
  ];
  const xp = leaderboard(rows, 'a', 'xpWeek', '2026-12-14');
  assert.strictEqual(xp.map((r) => `${r.rank}:${r.pseudo}:${r.value}`).join(), '1:lea:300,1:zoe:300,3:max:0,3:tom:0');
  assert.strictEqual(xp.find((r) => r.me).pseudo, 'zoe');
  const days = leaderboard(rows, 'a', 'daysWeek', '2026-12-14');
  assert.strictEqual(days[0].pseudo, 'lea');
});

const F = () => loadScripts(FILES, ['feedItems', 'sharesPending', 'audienceOptions', 'feedAudience', 'activityText', 'timeAgo', 'sanitizeSettings'], { URLSearchParams });
const sess = (date, min = 45) => ({ id: 's' + date, date, startedAt: Date.parse(date + 'T08:00:00'), finishedAt: Date.parse(date + 'T08:00:00') + min * 60000, label: 'Prépa complète', exercises: [{ log: [{}, {}] }, { log: [{}] }] });

test('fil : séances et entraînements récents, sans les notes', () => {
  const { feedItems, sanitizeSettings } = F();
  const m = { ...mat('2026-12-16', 90, 'Kimura secrète'), rounds: 5, subsFor: 2 };
  const items = feedItems(sanitizeSettings({ configured: true }), [sess('2026-12-17'), sess('2026-11-01')], [m], new Date('2026-12-17T20:00:00'));
  const keys = items.map((i) => i.key);
  assert.ok(keys.includes('h:s2026-12-17'));
  assert.ok(keys.includes('m:' + m.id));
  assert.ok(!keys.includes('h:s2026-11-01'), 'trop vieux pour le fil');
  const mi = items.find((i) => i.kind === 'mat');
  assert.strictEqual([mi.payload.minutes, mi.payload.rounds, mi.payload.subsFor, mi.payload.type].join(), '90,5,2,cours');
  assert.ok(!JSON.stringify(items).includes('Kimura'));
  const si = items.find((i) => i.kind === 'session');
  assert.strictEqual([si.payload.minutes, si.payload.sets, si.payload.exercises].join(), '45,3,2');
  assert.ok(items.some((i) => i.kind === 'belt'));
});

test('fil : la première fois, seuls les entraînements récents sont à partager ; ensuite le nouveau', () => {
  const { sharesPending } = F();
  const now = Date.parse('2026-12-17T20:00:00');
  const items = [
    { key: 'h:old', kind: 'session', at: now - 5 * 86400e3 },
    { key: 'm:new', kind: 'mat', at: now - 3600e3 },
    { key: 'belt:3', kind: 'belt', at: now },
  ];
  const first = sharesPending(items, null, now);
  assert.strictEqual(first.pending.map((i) => i.key).join(), 'm:new');
  assert.strictEqual([...first.handled].sort().join(), 'belt:3,h:old', 'ce qui est ancien est rangé, pas publié');
  const next = sharesPending([...items, { key: 'medal:x', kind: 'medal', at: now }], first.handled, now);
  assert.strictEqual(next.pending.map((i) => i.key).join(), 'm:new,medal:x', 'rien ne part tant qu\'on n\'a pas choisi');
  const done = sharesPending(items, [...first.handled, 'm:new'], now);
  assert.strictEqual(done.pending.length, 0);
});

test('fil : qui peut voir (moi seul, amis, tout le monde ; pas « tout le monde » avant 18 ans)', () => {
  const { audienceOptions, feedAudience, sanitizeSettings } = F();
  const adult = sanitizeSettings({ configured: true, ageGroup: '18_29' });
  assert.strictEqual([...audienceOptions(adult)].map((o) => o[0]).join(), 'private,friends,public');
  assert.strictEqual(feedAudience(adult), 'friends', 'amis par défaut');
  assert.strictEqual(feedAudience(sanitizeSettings({ ...adult, feedAudience: 'public' })), 'public');
  const teen = sanitizeSettings({ configured: true, ageGroup: 'lt18', feedAudience: 'public' });
  assert.strictEqual([...audienceOptions(teen)].map((o) => o[0]).join(), 'private,friends');
  assert.strictEqual(feedAudience(teen), 'friends', 'jamais public pour un mineur');
  assert.strictEqual(sanitizeSettings({ feedAudience: 'n_importe' }).feedAudience, 'friends');
});

test('fil : phrases en français', () => {
  const { activityText } = F();
  assert.strictEqual(activityText({ kind: 'mat', payload: { minutes: 90, type: 'cours', rounds: 5, subsFor: 2 } }), 'a fait 1 h 30 de JJB : 5 rounds, 2 soumissions placées');
  assert.strictEqual(activityText({ kind: 'mat', payload: { minutes: 45, type: 'openmat' } }), 'a fait 45 min d\'open mat');
  assert.strictEqual(activityText({ kind: 'mat', payload: { minutes: 120, type: 'compet', wins: 3, medal: 'or' } }), 'était en compétition : 3 victoires, médaille d\'or');
  assert.strictEqual(activityText({ kind: 'session', payload: { label: 'Prépa complète', minutes: 45, sets: 18 } }), 'a fait sa prépa (Prépa complète) : 18 séries en 45 min');
  assert.strictEqual(activityText({ kind: 'belt', payload: { beltLabel: 'Bleue', stripes: 0 } }), 'passe ceinture bleue');
  assert.strictEqual(activityText({ kind: 'belt', payload: { beltLabel: 'Blanche', stripes: 2 } }), 'gagne sa 2e barrette de ceinture blanche');
  assert.strictEqual(activityText({ kind: 'medal', payload: { name: 'Premier pas' } }), 'gagne la médaille « Premier pas »');
  assert.strictEqual(activityText({ kind: 'flame', payload: { days: 30 } }), 'tient sa flamme depuis 30 jours');
});

test('fil : il y a combien de temps', () => {
  const { timeAgo } = F();
  const now = Date.parse('2026-12-17T20:00:00');
  assert.strictEqual(timeAgo(now - 30e3, now), 'à l\'instant');
  assert.strictEqual(timeAgo(now - 5 * 60e3, now), 'il y a 5 min');
  assert.strictEqual(timeAgo(now - 3 * 3600e3, now), 'il y a 3 h');
  assert.strictEqual(timeAgo(now - 30 * 3600e3, now), 'hier');
  assert.strictEqual(timeAgo(now - 4 * 86400e3, now), 'il y a 4 jours');
});

test('profil public : ce qu\'on montre d\'un ami', () => {
  const { friendProfile } = loadScripts(FILES, ['friendProfile'], { URLSearchParams });
  const stats = {
    week: '2026-W51', xpWeek: 190, daysWeek: 2, activitiesWeek: 3, matWeek: 90, xp: 2400,
    belt: { step: 7, belt: 'bleue', beltLabel: 'Bleue', stripes: 2, progress: 0.4 },
    flame: 12, flameBest: 30, medals: ['premiere_seance', 'premier_jjb', 'inconnue'],
    cards: { total: 12, rare: 3, epique: 1, legendaire: 0 },
  };
  const p = friendProfile(stats, '2026-W51');
  assert.strictEqual(p.belt, 'Ceinture bleue, 2 barrettes');
  assert.strictEqual(p.progress, 40);
  assert.strictEqual(p.flame, 'Flamme de 12 jours (record 30)');
  assert.strictEqual(p.week.map(([k, v]) => `${k}=${v}`).join(), 'XP=190,Jours actifs=2,Tatami=1 h 30');
  assert.strictEqual(p.medals.join(), 'Premier pas,Sur le tatami');
  assert.strictEqual(p.cards, '12 cartes de techniques, dont 3 rares et 1 épique');
  // semaine passée : compteurs à zéro ; profil presque vide
  const old = friendProfile({ ...stats, week: '2026-W49' }, '2026-W51');
  assert.strictEqual(old.week.map(([, v]) => v).join(), '0,0,0 min');
  const empty = friendProfile({}, '2026-W51');
  assert.strictEqual(empty.belt, 'Ceinture blanche');
  assert.strictEqual(empty.flame, 'Pas de flamme en ce moment');
  assert.strictEqual(empty.cards, 'Aucune carte de technique');
  assert.strictEqual(empty.medals.length, 0);
});

test('défis : objectif lisible', () => {
  const { duelGoal } = loadScripts(FILES, ['duelGoal'], { URLSearchParams });
  assert.strictEqual(duelGoal('activities', 5), '5 activités');
  assert.strictEqual(duelGoal('days', 1), '1 jour actif');
  assert.strictEqual(duelGoal('days', 4), '4 jours actifs');
  assert.strictEqual(duelGoal('mat', 180), '3 h de tatami');
});

test('défis : où en est chacun', () => {
  const { duelStatus } = loadScripts(FILES, ['duelStatus'], { URLSearchParams });
  const wk = '2026-12-14';
  const stats = { me: { week: wk, activitiesWeek: 5, daysWeek: 2 }, tom: { week: wk, activitiesWeek: 2 } };
  const ch = { id: 'c1', from_user: 'tom', to_user: 'me', kind: 'activities', target: 5, week: wk, status: 'pending', winner: null };
  const s1 = duelStatus(ch, 'me', stats, wk);
  assert.strictEqual(s1.state, 'invited');
  assert.strictEqual(s1.other, 'tom');
  assert.strictEqual(duelStatus(ch, 'tom', stats, wk).state, 'waiting');
  const run = duelStatus({ ...ch, status: 'accepted' }, 'me', stats, wk);
  assert.strictEqual(run.state, 'running');
  assert.strictEqual(run.mine, 5);
  assert.strictEqual(run.theirs, 2);
  assert.strictEqual(run.claim, true, 'objectif atteint : je peux réclamer la victoire');
  assert.strictEqual(duelStatus({ ...ch, status: 'accepted' }, 'tom', stats, wk).claim, false);
  assert.strictEqual(duelStatus({ ...ch, status: 'done', winner: 'me' }, 'me', stats, wk).state, 'won');
  assert.strictEqual(duelStatus({ ...ch, status: 'done', winner: 'me' }, 'tom', stats, wk).state, 'lost');
  assert.strictEqual(duelStatus({ ...ch, status: 'declined' }, 'tom', stats, wk).state, 'declined');
  // semaine finie sans vainqueur ; chiffres d'une autre semaine comptent zéro
  const over = duelStatus({ ...ch, status: 'accepted' }, 'me', stats, '2026-12-21');
  assert.strictEqual(over.state, 'over');
  assert.strictEqual(over.claim, false);
  assert.strictEqual(duelStatus({ ...ch, status: 'pending' }, 'me', stats, '2026-12-21').state, 'over');
  assert.strictEqual(duelStatus({ ...ch, status: 'accepted', week: '2026-12-07' }, 'me', stats, '2026-12-07').mine, 0);
});

test('défis gagnés : un coffre chacun, gardés avec les coffres', () => {
  const { sanitizeChests } = loadScripts(FILES, ['sanitizeChests'], { URLSearchParams });
  assert.strictEqual(sanitizeChests({ duels: ['a', 'b', 'a', 3, null] }).duels.join(), 'a,b');
  assert.strictEqual(sanitizeChests(null).duels.length, 0);
});

test('demandes d\'amis : message selon la réponse du serveur', () => {
  const { friendAddMessage } = loadScripts(FILES, ['friendAddMessage'], { URLSearchParams });
  assert.strictEqual(friendAddMessage({ status: 'sent', pseudo: 'tom92' }), 'Demande envoyée à tom92 : vous serez amis dès qu\'il l\'accepte');
  assert.strictEqual(friendAddMessage({ status: 'friends', pseudo: 'tom92' }), 'Tu es maintenant ami avec tom92');
  assert.strictEqual(friendAddMessage({ status: 'already', pseudo: 'tom92' }), 'tom92 est déjà ton ami');
  // ancien script SQL (sans demandes) : l'ajout était direct
  assert.strictEqual(friendAddMessage({ pseudo: 'tom92', user_id: 'x' }), 'Tu es maintenant ami avec tom92');
});

test('classement : la série et la ceinture comptent même si la semaine a changé', () => {
  const { leaderboard } = S();
  const rows = [
    { user_id: 'a', pseudo: 'Ana', stats: { week: '2026-12-07', flame: 12, xp: 5000, xpWeek: 900 } },
    { user_id: 'b', pseudo: 'Bob', stats: { week: '2026-12-14', flame: 3, xp: 8000, xpWeek: 100 } },
  ];
  assert.deepStrictEqual(leaderboard(rows, 'a', 'flame', '2026-12-14').map((r) => [r.id, r.value]), [['a', 12], ['b', 3]]);
  assert.deepStrictEqual(leaderboard(rows, 'a', 'xp', '2026-12-14').map((r) => [r.id, r.value]), [['b', 8000], ['a', 5000]]);
  assert.deepStrictEqual(leaderboard(rows, 'a', 'xpWeek', '2026-12-14').map((r) => [r.id, r.value]), [['b', 100], ['a', 0]]);
});

test('classement : ta place (#2, top 50 %) et le podium dans l\'ordre 2e, 1er, 3e', () => {
  const { leaderboard, myPlace, podiumSlots } = S();
  const rows = ['a', 'b', 'c', 'd'].map((id, i) => ({ user_id: id, pseudo: id.toUpperCase(), stats: { flame: 10 - i } }));
  const list = leaderboard(rows, 'b', 'flame', 'w');
  assert.deepStrictEqual({ ...myPlace(list) }, { rank: 2, top: 50 });
  assert.deepStrictEqual([...podiumSlots(list)].map((r) => r && r.id), ['b', 'a', 'c']);
  assert.deepStrictEqual([...podiumSlots(list.slice(0, 2))].map((r) => r && r.id), ['b', 'a', null]);
  assert.strictEqual(myPlace([]), null);
});

test('flemme : jours sans séance d\'un ami (3 jours et plus), et message de relance', () => {
  const { publicStats, sanitizeSettings, idleDays, slackers, nudgeText } = S();
  const settings = sanitizeSettings({ configured: true });
  const st = publicStats(settings, [], [mat('2026-12-14', 60), mat('2026-12-16', 30), mat('2026-12-19', 30)], new Date('2026-12-17T10:00:00'), null);
  assert.strictEqual(st.lastDay, '2026-12-16', 'dernier jour actif, sans compter le futur');
  const today = new Date('2026-12-20T09:00:00');
  assert.strictEqual(idleDays({ lastDay: '2026-12-16' }, today), 4);
  assert.strictEqual(idleDays({}, today), null, 'ancienne version : on ne sait pas');
  const rows = [
    { user_id: 'me', pseudo: 'Moi', stats: { lastDay: '2026-12-01' } },
    { user_id: 'a', pseudo: 'Ana', stats: { lastDay: '2026-12-18' } },
    { user_id: 'b', pseudo: 'Bob', stats: { lastDay: '2026-12-17' } },
    { user_id: 'c', pseudo: 'Cid', stats: { lastDay: '2026-12-10' } },
    { user_id: 'd', pseudo: 'Dan', stats: {} },
  ];
  assert.deepStrictEqual(slackers(rows, 'me', today).map((r) => [r.id, r.days]), [['c', 10], ['b', 3]]);
  assert.match(nudgeText('Bob', 3), /Bob.*3 jours sans séance/);
});

test('fil en cartes : un titre et les chiffres clés de chaque publication', () => {
  const { postView, friendMatches } = S();
  const v = (a) => JSON.parse(JSON.stringify(postView(a)));
  assert.deepStrictEqual(v({ kind: 'session', payload: { label: 'Full body', minutes: 53, sets: 20, exercises: 6 } }),
    { title: 'Full body', stats: [['Durée', '53 min'], ['Séries', '20'], ['Exercices', '6']], badge: null });
  assert.deepStrictEqual(v({ kind: 'mat', payload: { type: 'cours', minutes: 90, rounds: 5, subsFor: 2 } }),
    { title: 'Cours de JJB', stats: [['Durée', '1 h 30'], ['Rounds', '5'], ['Soumissions', '2']], badge: null });
  assert.deepStrictEqual(v({ kind: 'mat', payload: { type: 'compet', minutes: 240, wins: 3, losses: 1, medal: 'or' } }).stats,
    [['Durée', '4 h'], ['Victoires', '3'], ['Défaites', '1'], ['Médaille', 'Or']]);
  const belt = v({ kind: 'belt', payload: { beltLabel: 'Bleue', stripes: 0, belt: 'bleue' } });
  assert.deepStrictEqual([belt.title, belt.badge], ['Ceinture bleue !', 'kimono']);
  assert.strictEqual(v({ kind: 'flame', payload: { days: 30 } }).title, '30 jours de flamme');
  // Recherche d'amis : sans accents ni majuscules
  assert.ok(friendMatches('Léa_BJJ', 'lea'));
  assert.ok(friendMatches('tom92', ''));
  assert.ok(!friendMatches('tom92', 'lea'));
});

test('photo de profil : chemin sûr, carré centré, nom de fichier', () => {
  const { photoPathOk, cropSquare, newPhotoPath, leaderboard } = S();
  const uid = '0b9c2f3e-1a2b-4c5d-8e9f-0123456789ab';
  assert.ok(photoPathOk(`${uid}/k3x9a.jpg`));
  assert.ok(!photoPathOk(`${uid}/../x.jpg`));
  assert.ok(!photoPathOk('autre/x.jpg'));
  assert.ok(!photoPathOk(null));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(cropSquare(4000, 3000, 256))), { sx: 500, sy: 0, s: 3000, size: 256 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(cropSquare(100, 200, 256))), { sx: 0, sy: 50, s: 100, size: 100 });
  const p = newPhotoPath(uid, 0.5);
  assert.ok(photoPathOk(p) && p.startsWith(uid + '/'));
  const l = leaderboard([{ user_id: uid, pseudo: 'A', stats: {}, photo: `${uid}/a.jpg` }, { user_id: 'b', pseudo: 'B', stats: {}, photo: '../x' }], uid, 'flame', 'w');
  assert.deepStrictEqual(l.map((r) => r.photo), [`${uid}/a.jpg`, null]);
});

test('photos de séance : taille, 4 au plus, ajout et retrait, posts masqués', () => {
  const { fitBox, postPhotos, withPostPhoto, withoutPostPhoto, visibleFeed } = S();
  const j = (x) => JSON.parse(JSON.stringify(x));
  assert.deepStrictEqual(j(fitBox(4000, 3000, 1280)), { w: 1280, h: 960 });
  assert.deepStrictEqual(j(fitBox(3000, 4000, 1280)), { w: 960, h: 1280 });
  assert.deepStrictEqual(j(fitBox(800, 600, 1280)), { w: 800, h: 600 });
  const uid = '0b9c2f3e-1a2b-4c5d-8e9f-0123456789ab';
  const ph = (n) => `${uid}/p${n}.jpg`;
  assert.deepStrictEqual(j(postPhotos({ photos: [ph(1), '../x', ph(2), ph(3), ph(4), ph(5)] })), [ph(1), ph(2), ph(3), ph(4)]);
  assert.deepStrictEqual(j(postPhotos({})), []);
  assert.deepStrictEqual(j(postPhotos(null)), []);
  const p = { minutes: 30, photos: [ph(1)] };
  assert.deepStrictEqual(j(withPostPhoto(p, ph(2))), { minutes: 30, photos: [ph(1), ph(2)] });
  assert.strictEqual(withPostPhoto({ photos: [ph(1), ph(2), ph(3), ph(4)] }, ph(5)), null);
  assert.deepStrictEqual(j(withoutPostPhoto(p, ph(1))), { minutes: 30, photos: [] });
  assert.deepStrictEqual(j(p), { minutes: 30, photos: [ph(1)] }, 'pas modifié sur place');
  assert.deepStrictEqual(j(visibleFeed([{ id: 1 }, { id: 2 }, { id: 3 }], [2]).map((a) => a.id)), [1, 3]);
});

test('nouveau post façon story : photo seule ou séance, légende, gens du jour', () => {
  const { buildPost, composerReady, storyPeople, postView } = S();
  const j = (x) => JSON.parse(JSON.stringify(x));
  const uid = '0b9c2f3e-1a2b-4c5d-8e9f-0123456789ab';
  const ph = `${uid}/a1.jpg`;
  const now = Date.UTC(2026, 11, 20, 12);
  const photoOnly = j(buildPost(null, [ph, '../x'], '  Super cours   ce soir  ', now, 0.5));
  assert.strictEqual(photoOnly.kind, 'photo');
  assert.match(photoOnly.key, /^p:[a-z0-9]+$/);
  assert.deepStrictEqual(photoOnly.payload, { caption: 'Super cours ce soir', photos: [ph] });
  assert.strictEqual(photoOnly.created_at, new Date(now).toISOString());
  const item = { key: 'm:m1', kind: 'mat', at: now - 3600e3, payload: { minutes: 90 } };
  const withItem = j(buildPost(item, [], '', now));
  assert.deepStrictEqual(withItem, { key: 'm:m1', kind: 'mat', payload: { minutes: 90 }, created_at: new Date(now - 3600e3).toISOString() });
  assert.deepStrictEqual(j(item.payload), { minutes: 90 }, 'séance pas modifiée');
  assert.strictEqual(j(buildPost(null, [], 'x'.repeat(300), now)).payload.caption.length, 140);
  assert.ok(composerReady({ item: null, photos: 1 }));
  assert.ok(composerReady({ item, photos: 0 }));
  assert.ok(composerReady({ item: null, photos: 0, caption: ' Oss ' }), 'post libre en texte');
  assert.ok(!composerReady({ item: null, photos: 0, caption: '  ' }));
  const iso = (h) => new Date(now - h * 3600e3).toISOString();
  const rows = [{ user_id: 'b', created_at: iso(1) }, { user_id: 'me', created_at: iso(2) }, { user_id: 'c', created_at: iso(5) }, { user_id: 'b', created_at: iso(6) }, { user_id: 'd', created_at: iso(60) }];
  assert.deepStrictEqual(j(storyPeople(rows, 'me', now)), ['b', 'c']);
  assert.deepStrictEqual(j(postView({ kind: 'photo', payload: { caption: 'hey' } })), { title: '', stats: [], badge: null });
});

test('bouton Poster : dernière séance, dernier succès ou libre', () => {
  const { postChoices } = S();
  const j = (x) => JSON.parse(JSON.stringify(x));
  const now = Date.UTC(2026, 11, 20, 12);
  const items = [
    { key: 'h:1', kind: 'session', at: now - 5 * 3600e3, payload: {} },
    { key: 'm:2', kind: 'mat', at: now - 2 * 3600e3, payload: {} },
    { key: 'medal:a', kind: 'medal', at: now, payload: { name: 'A' } },
    { key: 'flame:7:x', kind: 'flame', at: now, payload: { days: 7 } },
    { key: 'belt:3', kind: 'belt', at: now, payload: {} },
  ];
  const c = j(postChoices(items, []));
  assert.deepStrictEqual([c.session.item.key, c.session.state], ['m:2', 'new']);
  assert.deepStrictEqual([c.win.item.key, c.win.state], ['belt:3', 'new'], 'la ceinture passe avant la flamme et les médailles');
  const shared = j(postChoices(items, ['m:2', 'belt:3']));
  assert.deepStrictEqual([shared.session.item.key, shared.session.state], ['m:2', 'shared'], 'la dernière séance déjà postée');
  assert.deepStrictEqual([shared.win.item.key, shared.win.state], ['flame:7:x', 'new'], 'succès suivant pas encore posté');
  const none = j(postChoices([], []));
  assert.deepStrictEqual([none.session.state, none.win.state], ['none', 'none']);
  const allWins = j(postChoices(items, ['belt:3', 'flame:7:x', 'medal:a']));
  assert.deepStrictEqual([allWins.win.item.key, allWins.win.state], ['belt:3', 'shared']);
});

test('réactions selfie et commentaires', () => {
  const { commentOk, commentsView, canDeleteComment, realmojiRow } = S();
  const j = (x) => JSON.parse(JSON.stringify(x));
  assert.strictEqual(commentOk('  Bien   joué  '), 'Bien joué');
  assert.strictEqual(commentOk('   '), null);
  assert.strictEqual(commentOk('x'.repeat(400)).length, 280);
  const cs = [1, 2, 3, 4].map((id) => ({ id, created_at: `2026-12-20T1${id}:00:00Z` }));
  assert.deepStrictEqual(j(commentsView([cs[2], cs[0], cs[3], cs[1]], false)), { shown: [cs[2], cs[3]], more: 2 });
  assert.deepStrictEqual(j(commentsView(cs, true)), { shown: cs, more: 0 });
  assert.deepStrictEqual(j(commentsView(undefined, false)), { shown: [], more: 0 });
  assert.ok(canDeleteComment({ user_id: 'me' }, { user_id: 'x' }, 'me'), 'mon commentaire');
  assert.ok(canDeleteComment({ user_id: 'x' }, { user_id: 'me' }, 'me'), 'sous mon post');
  assert.ok(!canDeleteComment({ user_id: 'x' }, { user_id: 'y' }, 'me'));
  const uid = (n) => `0b9c2f3e-1a2b-4c5d-8e9f-01234567890${n}`;
  const r = (n, kind = 'feu') => ({ user_id: uid(n), kind, photo: `${uid(n)}/r.jpg`, pseudo: 'p' + n });
  const list = [r(1), r(2, 'lol'), r(3), r(4), r(5), r(6), r(7), r(8), { ...r(9), photo: '../x' }];
  const row = j(realmojiRow(list, uid(5)));
  assert.strictEqual(row.mine.user_id, uid(5));
  assert.deepStrictEqual(row.shown.map((x) => x.user_id), [uid(5), uid(1), uid(3), uid(4), uid(6)], 'moi d\'abord, réactions douteuses écartées');
  assert.strictEqual(row.more, 2);
  assert.strictEqual(j(realmojiRow([], 'me')).mine, null);
});

test('mes posts : les miens seulement, du plus récent au plus ancien, avec leurs compteurs', () => {
  const { myPostsView: raw } = S();
  const myPostsView = (...a) => JSON.parse(JSON.stringify(raw(...a)));
  const ph = (n) => `0b9c2f3e-1a2b-4c5d-8e9f-0123456789ab/${n}.jpg`;
  const rows = [
    { id: 1, user_id: 'me', kind: 'photo', created_at: '2026-12-01T10:00:00Z', payload: { photos: [ph('a'), ph('b')] }, reactions: [{ user_id: 'x' }], realmojis: [{ user_id: 'x' }], comments: [{ id: 1 }, { id: 2 }] },
    { id: 2, user_id: 'lea', kind: 'mat', created_at: '2026-12-05T10:00:00Z', payload: {} },
    { id: 3, user_id: 'me', kind: 'mat', created_at: '2026-12-03T10:00:00Z', payload: {} },
    { id: 3, user_id: 'me', kind: 'mat', created_at: '2026-12-03T10:00:00Z', payload: {} },
  ];
  const v = myPostsView(rows, 'me');
  assert.deepStrictEqual(v.map((p) => p.id), [3, 1]);
  assert.deepStrictEqual(v[1].counts, { oss: 1, reactions: 1, comments: 2, photos: 2 });
  assert.deepStrictEqual(v[0].counts, { oss: 0, reactions: 0, comments: 0, photos: 0 });
  assert.deepStrictEqual(myPostsView(null, 'me'), []);
});

test('supprimer un post : il disparaît de tous les fils gardés dans le téléphone', () => {
  const { dropPost: raw } = S();
  const dropPost = (...a) => JSON.parse(JSON.stringify(raw(...a)));
  assert.deepStrictEqual(dropPost([{ id: 1 }, { id: 2 }], 1), [{ id: 2 }]);
  assert.deepStrictEqual(dropPost({ rows: [{ id: 1 }, { id: 2 }], names: ['n'] }, '2'), { rows: [{ id: 1 }], names: ['n'] });
  assert.strictEqual(dropPost(null, 1), null);
});

test('photo de profil depuis l\'onglet Profil : créer un compte, choisir un pseudo, ajouter ou changer', () => {
  const { myPhotoAction } = S();
  const ph = '0b9c2f3e-1a2b-4c5d-8e9f-0123456789ab/a1.jpg';
  assert.strictEqual(myPhotoAction(null, null), 'signup');
  assert.strictEqual(myPhotoAction({ user: { id: 'x' } }, null), 'pseudo');
  assert.strictEqual(myPhotoAction({ user: { id: 'x' } }, { pseudo: 'lea', photo: null }), 'add');
  assert.strictEqual(myPhotoAction({ user: { id: 'x' } }, { pseudo: 'lea', photo: ph }), 'change');
  assert.strictEqual(myPhotoAction({ user: { id: 'x' } }, { pseudo: 'lea', photo: '../x.jpg' }), 'add');
});
