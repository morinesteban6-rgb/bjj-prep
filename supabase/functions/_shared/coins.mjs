// BJJ Prep : ce que les fonctions de paiement partagent (packs de pièces, Stripe).
// Module sans dépendance : marche dans Deno (Supabase Edge Functions) et dans Node (tests).
// La liste des packs est recopiée dans pay.js (affichage) ; un test vérifie qu'elles sont identiques.

export const COIN_PACKS = [
  { id: 'p1000', coins: 1000, cents: 99 },
  { id: 'p2500', coins: 2500, cents: 199 },
  { id: 'p7000', coins: 7000, cents: 499 },
  { id: 'p15000', coins: 15000, cents: 999 },
  { id: 'p32000', coins: 32000, cents: 1999 },
];
export const packById = (id) => COIN_PACKS.find((p) => p.id === id) || null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Signature d'un évènement Stripe (en-tête Stripe-Signature : « t=…,v1=… ») : HMAC-SHA256 de « t.corps ».
// Refusée si plus vieille que tolerance secondes (rejeu).
export async function verifyStripeSignature(payload, header, secret, nowSec = Math.floor(Date.now() / 1000), tolerance = 300) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=')).filter((kv) => kv.length === 2));
  const t = Number(parts.t);
  const sigs = header.split(',').filter((kv) => kv.startsWith('v1=')).map((kv) => kv.slice(3));
  if (!Number.isFinite(t) || !sigs.length || Math.abs(nowSec - t) > tolerance) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = hex(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${payload}`)));
  return sigs.some((s) => sameText(s, expected));
}

// Ce qu'un évènement Stripe change : un achat à enregistrer, un remboursement, ou rien.
// Les pièces viennent toujours de la liste des packs du serveur, jamais de l'évènement.
export function purchaseFromEvent(event) {
  const o = event && event.data && event.data.object;
  if (!o) return null;
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const pack = packById(o.metadata && o.metadata.pack);
    if (o.mode !== 'payment' || o.payment_status !== 'paid' || !pack || !UUID.test(o.client_reference_id || '')) return null;
    return {
      kind: 'purchase',
      row: {
        user_id: o.client_reference_id,
        stripe_session: o.id,
        payment_intent: o.payment_intent || null,
        pack: pack.id,
        coins: pack.coins,
        amount_cents: o.amount_total ?? pack.cents,
        currency: o.currency || 'eur',
      },
    };
  }
  if (event.type === 'charge.refunded' && o.refunded === true && o.payment_intent) return { kind: 'refund', paymentIntent: o.payment_intent };
  return null;
}

// Formulaire de création d'une session Stripe Checkout pour un pack (ou null si le pack n'existe pas).
export function checkoutForm({ pack, userId, appUrl }) {
  const p = packById(pack);
  if (!p) return null;
  const f = new URLSearchParams({
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': String(p.cents),
    'line_items[0][price_data][product_data][name]': `${thousands(p.coins)} pièces BJJ Prep`,
    client_reference_id: userId,
    'metadata[pack]': p.id,
    'metadata[user_id]': userId,
    'payment_intent_data[metadata][pack]': p.id,
    success_url: `${appUrl}?achat=ok`,
    cancel_url: `${appUrl}?achat=annule`,
    locale: 'fr',
    'custom_text[submit][message]': 'Les pièces sont livrées tout de suite : en payant, tu demandes cette livraison immédiate et tu renonces à ton droit de rétractation de 14 jours.',
  });
  return f.toString();
}

/* ---------- Les deux fonctions (env et fetch passés en paramètre : testables hors de Supabase) ---------- */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
// Clé serveur : une ancienne clé service_role (JWT) va aussi dans Authorization, une nouvelle « sb_secret_… » non.
const serverHeaders = (key) => ({ apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json' });

// create-checkout : le joueur connecté choisit un pack, on lui renvoie l'adresse du paiement Stripe.
export async function handleCheckout(req, env, fetchFn = fetch) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);
  if (!env.STRIPE_SECRET_KEY || !env.APP_URL) return reply({ error: 'not_configured' }, 503);
  const auth = req.headers.get('Authorization') || '';
  const apikey = req.headers.get('apikey') || env.SUPABASE_ANON_KEY || '';
  const who = await fetchFn(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey } });
  if (!auth || !who.ok) return reply({ error: 'not_authenticated' }, 401);
  const user = await who.json();
  let body = null;
  try { body = await req.json(); } catch { /* corps illisible */ }
  const form = body && user && user.id ? checkoutForm({ pack: body.pack, userId: user.id, appUrl: env.APP_URL }) : null;
  if (!form) return reply({ error: 'unknown_pack' }, 400);
  const res = await fetchFn('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) return reply({ error: 'stripe' }, 502);
  return reply({ url: data.url });
}

// stripe-webhook : Stripe prévient d'un paiement (ou d'un remboursement) ; on l'écrit dans coin_purchases.
// En cas d'erreur de la base, on répond 500 : Stripe renverra l'évènement plus tard.
export async function handleWebhook(req, env, fetchFn = fetch, nowSec = Math.floor(Date.now() / 1000)) {
  if (req.method !== 'POST') return new Response('method', { status: 405 });
  const payload = await req.text();
  if (!(await verifyStripeSignature(payload, req.headers.get('Stripe-Signature'), env.STRIPE_WEBHOOK_SECRET || '', nowSec))) {
    return new Response('bad signature', { status: 400 });
  }
  let change = null;
  try { change = purchaseFromEvent(JSON.parse(payload)); } catch { return new Response('bad json', { status: 400 }); }
  if (!change) return new Response('ignored');
  const headers = serverHeaders(env.SUPABASE_SERVICE_ROLE_KEY || '');
  const res = change.kind === 'purchase'
    ? await fetchFn(`${env.SUPABASE_URL}/rest/v1/coin_purchases?on_conflict=stripe_session`, {
      method: 'POST', headers: { ...headers, Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(change.row),
    })
    : await fetchFn(`${env.SUPABASE_URL}/rest/v1/coin_purchases?payment_intent=eq.${encodeURIComponent(change.paymentIntent)}`, {
      method: 'PATCH', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify({ refunded: true }),
    });
  if (!res.ok) return new Response('db', { status: 500 });
  return new Response('ok');
}
