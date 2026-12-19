\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
set role authenticated;
-- Léa et Tom amis (Tom a envoyé, Léa accepte)
select set_config('request.jwt.claim.sub', :'B', false);
select public.add_friend('OSS-AAAAAA') ->> 'status';
select set_config('request.jwt.claim.sub', :'A', false);
select public.answer_friend_request(:'B', true) ->> 'status';
-- Léa publie (comme l'app : on_conflict ignore)
insert into public.activities (user_id, key, kind, payload, created_at) values (:'A', 'm:1', 'mat', '{"minutes":90}', now()) on conflict (user_id, key) do nothing;
insert into public.activities (user_id, key, kind, payload, created_at) values (:'A', 'm:1', 'mat', '{"minutes":90}', now()) on conflict (user_id, key) do nothing;
select count(*) as lea_acts from public.activities;
select set_config('request.jwt.claim.sub', :'B', false);
select count(*) as tom_sees from public.activities;
insert into public.reactions (activity_id, user_id) select id, :'B' from public.activities limit 1;
select count(*) as oss from public.reactions;
-- défi de Tom à Léa, Léa accepte et réclame
insert into public.challenges (from_user, to_user, kind, target, week) values (:'B', :'A', 'activities', 3, '2026-12-14');
select set_config('request.jwt.claim.sub', :'A', false);
update public.challenges set status = 'accepted' where status = 'pending';
update public.challenges set winner = :'A', status = 'done' where winner is null and status = 'accepted' returning status;
update public.challenges set winner = :'B', status = 'done' where winner is null and status = 'accepted' returning status;
-- Max (inconnu) ne voit rien et ne peut pas défier Léa
select set_config('request.jwt.claim.sub', :'C', false);
insert into public.profiles (user_id, pseudo, friend_code) values (:'C', 'max', 'OSS-CCCCCC');
select count(*) as max_acts from public.activities;
select count(*) as max_profiles from public.profiles;
select count(*) as max_requests from public.friend_requests;
do $$ begin
  insert into public.challenges (from_user, to_user, kind, target, week) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 'days', 3, '2026-12-14');
  raise exception 'défi non ami accepté !';
exception when insufficient_privilege then raise notice 'défi non ami refusé : OK';
end $$;
do $$ begin
  insert into public.friend_requests (from_user, to_user) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
  raise exception 'insert direct accepté !';
exception when insufficient_privilege then raise notice 'demande directe refusée : OK';
end $$;
