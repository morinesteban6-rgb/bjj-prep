const { test } = require('node:test');
const assert = require('node:assert');
const { loadScripts } = require('./helpers/load');

const A = () => loadScripts(['account.js'], ['SUPA_URL', 'syncPlan', 'payloadHash', 'mergePayloads', 'authErrorText', 'parseAuthHash', 'emailOk', 'syncStatusText'], { URLSearchParams });

test('adresse du projet Supabase sans le chemin de l\'API', () => {
  assert.strictEqual(A().SUPA_URL, 'https://itedcprusrumkzujexpt.supabase.co');
});

test('e-mail : forme simple vérifiée avant d\'appeler le serveur', () => {
  const { emailOk } = A();
  assert.ok(emailOk('jean@club.fr'));
  assert.ok(emailOk('  Jean.Dupont+jjb@gmail.com '));
  assert.ok(!emailOk('jean'));
  assert.ok(!emailOk('jean@club'));
  assert.ok(!emailOk(''));
});

test('empreinte des données : change quand les données changent, pas selon l\'ordre des clés', () => {
  const { payloadHash } = A();
  const a = payloadHash({ history: [{ id: 1 }], settings: { unit: 'kg', level: 'debutant' } });
  assert.strictEqual(a, payloadHash({ settings: { level: 'debutant', unit: 'kg' }, history: [{ id: 1 }] }));
  assert.notStrictEqual(a, payloadHash({ history: [{ id: 2 }], settings: { unit: 'kg', level: 'debutant' } }));
});

test('plan de synchro selon ce qui a changé de chaque côté', () => {
  const { syncPlan } = A();
  const remote = { updated_at: 't2' };
  assert.strictEqual(syncPlan({ remote: null, localHash: 'h', state: {}, localEmpty: false }), 'push');
  assert.strictEqual(syncPlan({ remote, localHash: 'h', state: {}, localEmpty: true }), 'pull', 'nouveau téléphone');
  assert.strictEqual(syncPlan({ remote, localHash: 'h', state: {}, localEmpty: false }), 'merge', 'premier lien avec des données des deux côtés');
  const state = { hash: 'h', remoteAt: 't2' };
  assert.strictEqual(syncPlan({ remote, localHash: 'h', state }), 'none');
  assert.strictEqual(syncPlan({ remote, localHash: 'h2', state }), 'push');
  assert.strictEqual(syncPlan({ remote: { updated_at: 't3' }, localHash: 'h', state }), 'pull');
  assert.strictEqual(syncPlan({ remote: { updated_at: 't3' }, localHash: 'h2', state }), 'merge');
});

test('fusion : rien de perdu, le téléphone gagne sur les doublons, réglages les plus récents', () => {
  const { mergePayloads } = A();
  const local = {
    settings: { unit: 'kg', configured: true }, settingsAt: 200,
    history: [{ id: 'a', startedAt: 1 }, { id: 'b', startedAt: 3, v: 'local' }],
    mats: [{ id: 'm1', startedAt: 5 }],
    weights: [{ date: '2026-12-01', kg: 80 }],
    exNotes: { x: 'local' }, templates: [{ id: 't1' }],
    chests: null,
  };
  const remote = {
    settings: { unit: 'lb', configured: true }, settingsAt: 100,
    history: [{ id: 'b', startedAt: 3, v: 'remote' }, { id: 'c', startedAt: 2 }],
    mats: [{ id: 'm2', startedAt: 4 }],
    weights: [{ date: '2026-12-01', kg: 79 }, { date: '2026-11-01', kg: 82 }],
    exNotes: { x: 'remote', y: 'remote' }, templates: [{ id: 't2' }],
    chests: '{"opened":3}',
  };
  const m = mergePayloads(local, remote);
  assert.strictEqual(m.history.map((h) => h.id).join(), 'a,c,b');
  assert.strictEqual(m.history.find((h) => h.id === 'b').v, 'local');
  assert.strictEqual(m.mats.map((x) => x.id).join(), 'm2,m1');
  assert.strictEqual(m.weights.map((w) => `${w.date}:${w.kg}`).join(), '2026-11-01:82,2026-12-01:80');
  assert.strictEqual(JSON.stringify(m.exNotes), '{"x":"local","y":"remote"}');
  assert.strictEqual(m.templates.map((t) => t.id).join(), 't1,t2');
  assert.strictEqual(m.settings.unit, 'kg');
  assert.strictEqual(m.chests, '{"opened":3}', 'ce que seul le serveur a est gardé');
  assert.strictEqual(mergePayloads({ ...local, settingsAt: 50 }, remote).settings.unit, 'lb');
});

test('messages d\'erreur du serveur en français', () => {
  const { authErrorText } = A();
  assert.match(authErrorText({ error_code: 'invalid_credentials' }), /mot de passe incorrect/);
  assert.match(authErrorText({ msg: 'Invalid login credentials' }), /mot de passe incorrect/);
  assert.match(authErrorText({ error_code: 'user_already_exists' }), /existe déjà/);
  assert.match(authErrorText({ error_code: 'email_not_confirmed' }), /Confirme ton e-mail/);
  assert.match(authErrorText({ error_code: 'weak_password' }), /6 caractères/);
  assert.match(authErrorText({ error_code: 'over_email_send_rate_limit' }), /Trop d'essais/);
  assert.match(authErrorText(null), /connexion/);
});

test('retour d\'un lien reçu par e-mail : session lue dans l\'adresse', () => {
  const { parseAuthHash } = A();
  const s = parseAuthHash('#access_token=abc&expires_in=3600&refresh_token=r1&token_type=bearer&type=recovery', 1000);
  assert.strictEqual([s.access_token, s.refresh_token, s.expires_at, s.type].join(), 'abc,r1,4600,recovery');
  assert.strictEqual(parseAuthHash('#profil', 1000), null);
  assert.strictEqual(parseAuthHash('#error=access_denied&error_code=otp_expired', 1000).error, 'otp_expired');
});

test('état de la synchro affiché', () => {
  const { syncStatusText } = A();
  assert.strictEqual(syncStatusText({ at: new Date('2026-12-18T14:05:00').getTime() }, new Date('2026-12-18T15:00:00')), 'Synchronisé aujourd\'hui à 14:05');
  assert.strictEqual(syncStatusText({ at: new Date('2026-12-17T09:30:00').getTime() }, new Date('2026-12-18T15:00:00')), 'Synchronisé le 17/12 à 09:30');
  assert.strictEqual(syncStatusText({ error: 'offline' }, new Date()), 'Pas de connexion : la synchro reprendra toute seule.');
  assert.strictEqual(syncStatusText({}, new Date()), 'Pas encore synchronisé.');
});
