\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
-- le serveur de paiement enregistre des achats
set role service_role;
insert into public.coin_purchases (user_id, stripe_session, payment_intent, pack, coins, amount_cents) values
  (:'A', 'cs_1', 'pi_1', 'p1000', 1000, 99), (:'A', 'cs_2', 'pi_2', 'p7000', 7000, 499), (:'B', 'cs_3', 'pi_3', 'p2500', 2500, 199);
insert into public.coin_purchases (user_id, stripe_session, pack, coins, amount_cents) values (:'A', 'cs_1', 'p1000', 1000, 99) on conflict (stripe_session) do nothing;
update public.coin_purchases set refunded = true where payment_intent = 'pi_2';
-- Léa voit ses achats, pas ceux de Tom
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
select 'lea_total=' || public.my_coins();
select 'lea_rows=' || count(*) from public.coin_purchases;
-- Léa ne peut pas s'offrir des pièces
do $$ begin
  insert into public.coin_purchases (user_id, stripe_session, pack, coins, amount_cents) values ('00000000-0000-0000-0000-00000000000a', 'cs_x', 'p1000', 99999, 0);
  raise notice 'insert_accepted';
exception when insufficient_privilege then raise notice 'insert_refused'; end $$;
do $$ begin
  update public.coin_purchases set coins = 99999;
  raise notice 'update_accepted';
exception when insufficient_privilege then raise notice 'update_refused'; end $$;
select 'lea_total_after=' || public.my_coins();
select set_config('request.jwt.claim.sub', :'B', false);
select 'tom_total=' || public.my_coins();
reset role;
set role anon;
do $$ begin perform public.my_coins(); raise notice 'anon_ok'; exception when insufficient_privilege then raise notice 'anon_refused'; end $$;
