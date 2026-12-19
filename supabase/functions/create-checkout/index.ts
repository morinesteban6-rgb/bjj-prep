// Supabase Edge Function « create-checkout » : renvoie l'adresse du paiement Stripe d'un pack de pièces.
// Secrets à définir (Supabase > Edge Functions > Secrets) : STRIPE_SECRET_KEY, APP_URL.
import { handleCheckout } from '../_shared/coins.mjs';

Deno.serve((req) => handleCheckout(req, Deno.env.toObject(), fetch));
