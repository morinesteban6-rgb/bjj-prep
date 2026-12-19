-- BJJ Prep : pièces achetées en vrai argent (boutique payante, paiement Stripe).
-- À lancer dans Supabase > SQL Editor, après schema.sql. Relançable sans risque.
--
-- Seul le serveur de paiement (fonction stripe-webhook, clé service_role) écrit dans cette table,
-- une fois le paiement confirmé par Stripe. L'appli ne peut que lire ses propres achats.

create table if not exists public.coin_purchases (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_session text not null unique,          -- un paiement = une ligne, même si Stripe renvoie l'évènement
  payment_intent text,
  pack text not null,
  coins integer not null check (coins > 0),
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'eur',
  refunded boolean not null default false,      -- remboursé : les pièces ne comptent plus
  created_at timestamptz not null default now()
);
create index if not exists coin_purchases_user on public.coin_purchases (user_id);
create index if not exists coin_purchases_intent on public.coin_purchases (payment_intent);

alter table public.coin_purchases enable row level security;
drop policy if exists "achats : chacun voit les siens" on public.coin_purchases;
create policy "achats : chacun voit les siens" on public.coin_purchases
  for select to authenticated using (user_id = auth.uid());

revoke all on public.coin_purchases from anon, authenticated;
grant select on public.coin_purchases to authenticated;
grant all on public.coin_purchases to service_role;

-- Total des pièces achetées (hors remboursements) par le joueur connecté.
create or replace function public.my_coins() returns integer
language sql stable security invoker set search_path = public as $$
  select coalesce(sum(coins), 0)::integer from public.coin_purchases where user_id = auth.uid() and not refunded
$$;
revoke all on function public.my_coins() from public, anon;
grant execute on function public.my_coins() to authenticated;
