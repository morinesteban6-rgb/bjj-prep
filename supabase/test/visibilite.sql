\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
set role authenticated;
-- Léa et Tom amis ; Max inconnu
select set_config('request.jwt.claim.sub', :'B', false);
select public.add_friend('OSS-AAAAAA') ->> 'status';
select set_config('request.jwt.claim.sub', :'A', false);
select public.answer_friend_request(:'B', true) ->> 'status';
-- Léa publie trois choses : pour elle, pour ses amis, pour tout le monde
insert into public.activities (user_id, key, kind, visibility) values (:'A', 'h:1', 'session', 'private'), (:'A', 'h:2', 'session', 'friends'), (:'A', 'm:3', 'mat', 'public');
select 'lea=' || count(*) from public.activities;
select set_config('request.jwt.claim.sub', :'B', false);
select 'tom=' || string_agg(key, ',' order by key) from public.activities;
select set_config('request.jwt.claim.sub', :'C', false);
insert into public.profiles (user_id, pseudo, friend_code) values (:'C', 'max', 'OSS-CCCCCC');
select 'max=' || string_agg(key, ',' order by key) from public.activities;
select 'max_profiles=' || count(*) from public.profiles;
-- Max voit le pseudo de Léa (elle a publié pour tout le monde), pas celui de Tom
select 'noms=' || string_agg(pseudo, ',' order by pseudo) from public.public_names(array[:'A', :'B']::uuid[]);
-- Max peut donner un Oss à la publication publique, pas aux autres
insert into public.reactions (activity_id, user_id) select id, :'C' from public.activities where key = 'm:3';
do $$ begin
  insert into public.reactions (activity_id, user_id) select id, '00000000-0000-0000-0000-00000000000c' from public.activities where key = 'h:2';
  if found then raise exception 'oss sur un post amis accepté !'; end if;
  raise notice 'oss caché : OK';
end $$;
-- Max ne peut pas changer la visibilité du post de Léa
update public.activities set visibility = 'private' where key = 'm:3';
select set_config('request.jwt.claim.sub', :'A', false);
select 'encore_public=' || visibility from public.activities where key = 'm:3';
-- Léa passe son post « amis » en « moi seul » : Tom ne le voit plus
update public.activities set visibility = 'private' where key = 'h:2';
select set_config('request.jwt.claim.sub', :'B', false);
select 'tom_apres=' || string_agg(key, ',' order by key) from public.activities;
-- Valeur inconnue refusée
select set_config('request.jwt.claim.sub', :'A', false);
do $$ begin
  insert into public.activities (user_id, key, kind, visibility) values ('00000000-0000-0000-0000-00000000000a', 'x', 'session', 'secret');
  raise exception 'visibilité inconnue acceptée !';
exception when check_violation then raise notice 'visibilité inconnue refusée : OK';
end $$;
-- Léa ne peut toucher qu'à la visibilité (pas réécrire le contenu)
do $$ begin
  update public.activities set payload = '{"minutes":999}' where key = 'm:3';
  raise exception 'payload modifié !';
exception when insufficient_privilege then raise notice 'contenu figé : OK';
end $$;
