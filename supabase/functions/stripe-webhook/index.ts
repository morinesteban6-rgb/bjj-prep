// Supabase Edge Function « stripe-webhook » : Stripe y annonce les paiements et remboursements.
// Secret à définir : STRIPE_WEBHOOK_SECRET (Stripe > Développeurs > Webhooks). Déployée sans vérification de JWT.
import { handleWebhook } from '../_shared/coins.mjs';

Deno.serve((req) => handleWebhook(req, Deno.env.toObject(), fetch));
