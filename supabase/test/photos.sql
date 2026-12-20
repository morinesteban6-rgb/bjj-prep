\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
set role authenticated;
-- Léa et Tom amis ; Max inconnu (profil sans amis)
select set_config('request.jwt.claim.sub', :'B', false);
select public.add_friend('OSS-AAAAAA') ->> 'status';
select set_config('request.jwt.claim.sub', :'A', false);
select public.answer_friend_request(:'B', true) ->> 'status';
select set_config('request.jwt.claim.sub', :'C', false);
insert into public.profiles (user_id, pseudo, friend_code) values (:'C', 'max', 'OSS-CCCCCC');
-- Photo de profil : dans son dossier seulement
select set_config('request.jwt.claim.sub', :'A', false);
insert into storage.objects (bucket_id, name) values ('avatars', :'A' || '/a1.jpg');
do $$ begin
  insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-00000000000b/pirate.jpg');
  raise exception 'photo dans le dossier d''un autre acceptée !';
exception when insufficient_privilege then raise notice 'dossier d''un autre refusé : OK';
end $$;
update public.profiles set photo = :'A' || '/a1.jpg' where user_id = :'A';
do $$ begin
  update public.profiles set photo = '00000000-0000-0000-0000-00000000000b/a1.jpg' where user_id = '00000000-0000-0000-0000-00000000000a';
  raise exception 'photo d''un autre en profil !';
exception when check_violation then raise notice 'photo de profil à soi : OK';
end $$;
-- Tom (ami) voit la photo de Léa ; Max non, tant qu'elle n'a rien publié en public
select set_config('request.jwt.claim.sub', :'B', false);
select 'tom_avatar=' || count(*) from storage.objects where bucket_id = 'avatars';
select set_config('request.jwt.claim.sub', :'C', false);
select 'max_avatar=' || count(*) from storage.objects where bucket_id = 'avatars';
-- Photos de séance : un post « amis » avec une photo, un post « juste une photo » public
select set_config('request.jwt.claim.sub', :'A', false);
insert into storage.objects (bucket_id, name) values ('posts', :'A' || '/p1.jpg'), ('posts', :'A' || '/p2.jpg');
insert into public.activities (user_id, key, kind, visibility) values (:'A', 'm:1', 'mat', 'friends');
select public.set_post_photos((select id from public.activities where key = 'm:1'), array[:'A' || '/p1.jpg']);
insert into public.activities (user_id, key, kind, payload, visibility) values (:'A', 'p:1', 'photo', jsonb_build_object('caption', 'Open mat', 'photos', jsonb_build_array(:'A' || '/p2.jpg')), 'public');
do $$ begin
  perform public.set_post_photos((select id from public.activities where key = 'm:1'), array['00000000-0000-0000-0000-00000000000b/x.jpg']);
  raise exception 'photo d''un autre rangée !';
exception when raise_exception then
  if sqlerrm like '%refusée%' then raise notice 'photo d''un autre refusée : OK'; else raise; end if;
end $$;
do $$ begin
  perform public.set_post_photos((select id from public.activities where key = 'm:1'), array['00000000-0000-0000-0000-00000000000a/a.jpg','00000000-0000-0000-0000-00000000000a/b.jpg','00000000-0000-0000-0000-00000000000a/c.jpg','00000000-0000-0000-0000-00000000000a/d.jpg','00000000-0000-0000-0000-00000000000a/e.jpg']);
  raise exception '5 photos acceptées !';
exception when raise_exception then
  if sqlerrm like '%4 photos%' then raise notice '4 photos au plus : OK'; else raise; end if;
end $$;
select set_config('request.jwt.claim.sub', :'B', false);
select 'tom_posts=' || string_agg(name, ',' order by name) from storage.objects where bucket_id = 'posts';
select set_config('request.jwt.claim.sub', :'C', false);
select 'max_posts=' || string_agg(name, ',' order by name) from storage.objects where bucket_id = 'posts';
-- Max a maintenant accès à l'avatar de Léa (elle a publié en public)
select 'max_avatar_apres=' || count(*) from storage.objects where bucket_id = 'avatars';
-- Max ne peut pas exposer la photo « amis » de Léa en la citant dans son propre post public
insert into public.activities (user_id, key, kind, payload, visibility) values (:'C', 'p:vol', 'photo', jsonb_build_object('photos', jsonb_build_array(:'A' || '/p1.jpg')), 'public');
select 'max_vol=' || count(*) from storage.objects where bucket_id = 'posts' and name like '%p1.jpg';
-- Signalements : pas son propre post ; 3 signalements le passent en « moi seul »
insert into public.reports (activity_id, reason) select id, 'photo' from public.activities where key = 'p:1';
do $$ begin
  insert into public.reports (activity_id, reason) select id, 'spam' from public.activities where key = 'p:vol';
  raise exception 'signaler son propre post accepté !';
exception when insufficient_privilege then raise notice 'pas son propre post : OK';
end $$;
select set_config('request.jwt.claim.sub', :'B', false);
insert into public.reports (activity_id, reason) select id, 'photo' from public.activities where key = 'p:1';
reset role;
insert into auth.users values ('00000000-0000-0000-0000-00000000000d', 'zoe');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
insert into public.reports (activity_id, reason) select id, 'texte' from public.activities where key = 'p:1';
select set_config('request.jwt.claim.sub', :'A', false);
select 'apres_3=' || visibility from public.activities where key = 'p:1';
