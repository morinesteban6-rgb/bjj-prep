const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const FILES = ['settings.js', 'generator.js', 'history.js', 'summary.js', 'mat.js', 'ranks.js', 'strength.js', 'rewards.js', 'streak.js', 'chests.js', 'cards.js', 'account.js', 'social.js'];
const S = () => loadScripts(FILES, ['pseudoOk', 'makeFriendCode', 'friendCodeFrom', 'publicStats', 'leaderboard', 'sanitizeSettings', 'friendLink'], { URLSearchParams });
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
