const { test } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { loadScripts } = require('./helpers/load');

const M = () => import(pathToFileURL(path.join(__dirname, '../supabase/functions/_shared/coins.mjs')).href);
const sign = (payload, secret, t) => `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')}`;
const UID = '00000000-0000-0000-0000-00000000000a';

test('packs : du plus petit au plus gros, plus de pièces par euro quand on prend gros ; même liste dans l\'appli', async () => {
  const { COIN_PACKS } = await M();
  assert.ok(COIN_PACKS.length >= 4);
  for (let i = 1; i < COIN_PACKS.length; i++) {
    assert.ok(COIN_PACKS[i].cents > COIN_PACKS[i - 1].cents);
    assert.ok(COIN_PACKS[i].coins / COIN_PACKS[i].cents >= COIN_PACKS[i - 1].coins / COIN_PACKS[i - 1].cents);
  }
  const app = loadScripts(['chests.js', 'pay.js'], ['COIN_PACKS']).COIN_PACKS;
  assert.strictEqual(JSON.stringify(app), JSON.stringify(COIN_PACKS), 'pay.js et le serveur ont les mêmes packs');
});

test('signature Stripe : vraie acceptée ; fausse, vieille ou absente refusée', async () => {
  const { verifyStripeSignature } = await M();
  const body = '{"id":"evt_1"}';
  const now = 1766160000;
  assert.strictEqual(await verifyStripeSignature(body, sign(body, 'whsec_x', now), 'whsec_x', now + 10), true);
  assert.strictEqual(await verifyStripeSignature(body, sign(body, 'autre', now), 'whsec_x', now), false);
  assert.strictEqual(await verifyStripeSignature(body + ' ', sign(body, 'whsec_x', now), 'whsec_x', now), false);
  assert.strictEqual(await verifyStripeSignature(body, sign(body, 'whsec_x', now), 'whsec_x', now + 3600), false, 'trop vieux');
  assert.strictEqual(await verifyStripeSignature(body, '', 'whsec_x', now), false);
  assert.strictEqual(await verifyStripeSignature(body, sign(body, 'whsec_x', now), '', now), false, 'sans secret configuré');
});

test('évènements : paiement réussi = achat (pièces prises du pack côté serveur) ; remboursement ; le reste ignoré', async () => {
  const { purchaseFromEvent } = await M();
  const session = { id: 'cs_1', mode: 'payment', payment_status: 'paid', client_reference_id: UID, payment_intent: 'pi_1', amount_total: 499, currency: 'eur', metadata: { pack: 'p7000', coins: '999999' } };
  const ok = purchaseFromEvent({ type: 'checkout.session.completed', data: { object: session } });
  assert.deepStrictEqual(ok, { kind: 'purchase', row: { user_id: UID, stripe_session: 'cs_1', payment_intent: 'pi_1', pack: 'p7000', coins: 7000, amount_cents: 499, currency: 'eur' } });
  assert.strictEqual(purchaseFromEvent({ type: 'checkout.session.completed', data: { object: { ...session, payment_status: 'unpaid' } } }), null, 'pas encore payé');
  assert.strictEqual(purchaseFromEvent({ type: 'checkout.session.async_payment_succeeded', data: { object: session } }).kind, 'purchase');
  assert.strictEqual(purchaseFromEvent({ type: 'checkout.session.completed', data: { object: { ...session, metadata: { pack: 'faux' } } } }), null);
  assert.strictEqual(purchaseFromEvent({ type: 'checkout.session.completed', data: { object: { ...session, client_reference_id: 'pas-un-uuid' } } }), null);
  assert.deepStrictEqual(purchaseFromEvent({ type: 'charge.refunded', data: { object: { payment_intent: 'pi_1', refunded: true } } }), { kind: 'refund', paymentIntent: 'pi_1' });
  assert.strictEqual(purchaseFromEvent({ type: 'charge.refunded', data: { object: { payment_intent: 'pi_1', refunded: false } } }), null, 'remboursement partiel : on garde');
  assert.strictEqual(purchaseFromEvent({ type: 'customer.created', data: { object: {} } }), null);
});

test('session de paiement : montant et pièces pris du pack, retour vers l\'appli, renonciation au droit de rétractation', async () => {
  const { checkoutForm } = await M();
  assert.strictEqual(checkoutForm({ pack: 'faux', userId: UID, appUrl: 'https://x.github.io/bjj-prep/' }), null);
  const f = new URLSearchParams(checkoutForm({ pack: 'p2500', userId: UID, appUrl: 'https://x.github.io/bjj-prep/' }));
  assert.strictEqual(f.get('mode'), 'payment');
  assert.strictEqual(f.get('line_items[0][price_data][unit_amount]'), '199');
  assert.strictEqual(f.get('line_items[0][price_data][currency]'), 'eur');
  assert.match(f.get('line_items[0][price_data][product_data][name]'), /2 500 pièces/);
  assert.strictEqual(f.get('client_reference_id'), UID);
  assert.strictEqual(f.get('metadata[pack]'), 'p2500');
  assert.strictEqual(f.get('success_url'), 'https://x.github.io/bjj-prep/?achat=ok');
  assert.strictEqual(f.get('cancel_url'), 'https://x.github.io/bjj-prep/?achat=annule');
  assert.match(f.get('custom_text[submit][message]'), /rétractation/);
});

const ENV = { SUPABASE_URL: 'https://p.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_x', STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_x', APP_URL: 'https://x.github.io/bjj-prep/' };
function fakeFetch(routes) {
  const calls = [];
  const f = async (url, opts = {}) => {
    calls.push({ url, opts });
    const r = routes.find(([re]) => re.test(url));
    const [status, body] = r ? r[1](url, opts) : [404, {}];
    return new Response(JSON.stringify(body), { status });
  };
  f.calls = calls;
  return f;
}

test('create-checkout : connecté + pack connu = adresse Stripe ; sinon refusé', async () => {
  const { handleCheckout } = await M();
  const ok = fakeFetch([[/auth\/v1\/user/, () => [200, { id: UID }]], [/api\.stripe\.com/, () => [200, { url: 'https://checkout.stripe.com/c/1' }]]]);
  const req = (body, auth = 'Bearer jwt') => new Request('https://f/create-checkout', { method: 'POST', headers: { Authorization: auth, apikey: 'pub', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const res = await handleCheckout(req({ pack: 'p1000' }), ENV, ok);
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).url, 'https://checkout.stripe.com/c/1');
  const stripe = ok.calls.find((c) => /stripe/.test(c.url));
  assert.strictEqual(stripe.opts.headers.Authorization, 'Bearer sk_test_x');
  assert.strictEqual(new URLSearchParams(stripe.opts.body).get('client_reference_id'), UID, 'le joueur vient du jeton, pas du corps');
  assert.strictEqual((await handleCheckout(req({ pack: 'faux' }), ENV, ok)).status, 400);
  const nobody = fakeFetch([[/auth\/v1\/user/, () => [401, {}]]]);
  assert.strictEqual((await handleCheckout(req({ pack: 'p1000' }, ''), ENV, nobody)).status, 401);
  assert.strictEqual((await handleCheckout(req({ pack: 'p1000' }), { ...ENV, STRIPE_SECRET_KEY: '' }, ok)).status, 503);
  assert.strictEqual((await handleCheckout(new Request('https://f', { method: 'OPTIONS' }), ENV, ok)).headers.get('Access-Control-Allow-Origin'), '*');
});

test('stripe-webhook : signé = écrit dans coin_purchases (sans doublon) ; pas signé = rien ; base en panne = 500', async () => {
  const { handleWebhook } = await M();
  const now = 1766160000;
  const event = { type: 'checkout.session.completed', data: { object: { id: 'cs_9', mode: 'payment', payment_status: 'paid', client_reference_id: UID, payment_intent: 'pi_9', amount_total: 999, currency: 'eur', metadata: { pack: 'p15000' } } } };
  const body = JSON.stringify(event);
  const req = (sig) => new Request('https://f/stripe-webhook', { method: 'POST', headers: { 'Stripe-Signature': sig }, body });
  const db = fakeFetch([[/coin_purchases/, () => [201, {}]]]);
  const res = await handleWebhook(req(sign(body, 'whsec_x', now)), ENV, db, now);
  assert.strictEqual(res.status, 200);
  const call = db.calls[0];
  assert.match(call.url, /coin_purchases\?on_conflict=stripe_session$/);
  assert.match(call.opts.headers.Prefer, /ignore-duplicates/);
  assert.strictEqual(call.opts.headers.apikey, 'sb_secret_x');
  assert.strictEqual(call.opts.headers.Authorization, undefined, 'clé sb_secret : pas dans Authorization');
  assert.strictEqual(JSON.parse(call.opts.body).coins, 15000);
  const none = fakeFetch([]);
  assert.strictEqual((await handleWebhook(req(sign(body, 'pirate', now)), ENV, none, now)).status, 400);
  assert.strictEqual(none.calls.length, 0);
  const down = fakeFetch([[/coin_purchases/, () => [500, {}]]]);
  assert.strictEqual((await handleWebhook(req(sign(body, 'whsec_x', now)), ENV, down, now)).status, 500);
  // remboursement
  const refund = JSON.stringify({ type: 'charge.refunded', data: { object: { payment_intent: 'pi_9', refunded: true } } });
  const db2 = fakeFetch([[/coin_purchases/, () => [200, {}]]]);
  const r2 = await handleWebhook(new Request('https://f', { method: 'POST', headers: { 'Stripe-Signature': sign(refund, 'whsec_x', now) }, body: refund }), { ...ENV, SUPABASE_SERVICE_ROLE_KEY: 'eyJ.jwt' }, db2, now);
  assert.strictEqual(r2.status, 200);
  assert.strictEqual(db2.calls[0].opts.method, 'PATCH');
  assert.match(db2.calls[0].url, /payment_intent=eq\.pi_9/);
  assert.strictEqual(db2.calls[0].opts.headers.Authorization, 'Bearer eyJ.jwt');
});

test('appli : prix en euros, bonus des gros packs, ce qui bloque un achat', () => {
  const { fmtEuros, packBonus, payBlockers, COIN_PACKS } = loadScripts(['chests.js', 'pay.js'], ['fmtEuros', 'packBonus', 'payBlockers', 'COIN_PACKS']);
  assert.deepStrictEqual([fmtEuros(99), fmtEuros(1999), fmtEuros(500)], ['0,99 €', '19,99 €', '5,00 €']);
  assert.strictEqual(packBonus(COIN_PACKS[0]), 0);
  assert.ok(packBonus(COIN_PACKS.at(-1)) > 40);
  const ok = { enabled: true, logged: true, ageGroup: '18_29', consent: true, parent: false };
  assert.deepStrictEqual([...payBlockers(ok)], []);
  assert.deepStrictEqual([...payBlockers({ ...ok, enabled: false })], ['disabled']);
  assert.deepStrictEqual([...payBlockers({ ...ok, logged: false, consent: false })], ['login', 'consent']);
  assert.deepStrictEqual([...payBlockers({ ...ok, ageGroup: 'lt18' })], ['parent']);
  assert.deepStrictEqual([...payBlockers({ ...ok, ageGroup: 'lt18', parent: true })], []);
});
