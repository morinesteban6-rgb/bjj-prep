\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
set role authenticated;
select set_config('request.jwt.claim.sub', :'B', false);
select public.add_friend('OSS-AAAAAA') ->> 'status';
select set_config('request.jwt.claim.sub', :'A', false);
select public.answer_friend_request(:'B', true) ->> 'status';
select set_config('request.jwt.claim.sub', :'C', false);
insert into public.profiles (user_id, pseudo, friend_code) values (:'C', 'max', 'OSS-CCCCCC');
-- Léa : un post amis, un post public
select set_config('request.jwt.claim.sub', :'A', false);
insert into public.activities (user_id, key, kind, visibility) values (:'A', 'h:1', 'session', 'friends'), (:'A', 'p:1', 'photo', 'public');
-- Tom réagit avec un selfie au post amis ; le pseudo est recopié, son selfie se voit avec le post
select set_config('request.jwt.claim.sub', :'B', false);
insert into storage.objects (bucket_id, name) values ('posts', :'B' || '/r1.jpg');
insert into public.realmojis (activity_id, kind, photo, pseudo) select id, 'feu', :'B' || '/r1.jpg', 'pirate' from public.activities where key = 'h:1';
select 'tom_reaction=' || pseudo || ':' || kind from public.realmojis;
do $$ begin
  insert into public.realmojis (activity_id, kind, photo) select id, 'feu', '00000000-0000-0000-0000-00000000000a/x.jpg' from public.activities where key = 'p:1';
  raise exception 'selfie d''un autre accepté !';
exception when check_violation then raise notice 'selfie à soi : OK';
end $$;
do $$ begin
  insert into public.realmojis (activity_id, kind, photo) select id, 'lol', '00000000-0000-0000-0000-00000000000b/r2.jpg' from public.activities where key = 'p:1';
  raise exception 'réaction inconnue acceptée !';
exception when check_violation then raise notice 'réaction inconnue refusée : OK';
end $$;
select set_config('request.jwt.claim.sub', :'A', false);
select 'lea_voit_selfie=' || count(*) from storage.objects where bucket_id = 'posts' and name = :'B' || '/r1.jpg';
-- Max (inconnu) ne voit ni la réaction ni le selfie du post amis, ne peut pas réagir dessus
select set_config('request.jwt.claim.sub', :'C', false);
select 'max_reactions=' || count(*) from public.realmojis;
select 'max_selfie=' || count(*) from storage.objects where bucket_id = 'posts' and name = :'B' || '/r1.jpg';
do $$ begin
  insert into public.realmojis (activity_id, kind, photo) select id, 'oss', '00000000-0000-0000-0000-00000000000c/r.jpg' from public.activities where key = 'h:1';
  if found then raise exception 'réaction sur un post invisible !'; end if;
  raise notice 'pas de réaction invisible : OK';
exception when insufficient_privilege then raise notice 'pas de réaction invisible : OK';
end $$;
-- Commentaires : Max commente le post public, Tom le post amis
insert into public.comments (activity_id, body) select id, 'Belle photo' from public.activities where key = 'p:1';
do $$ begin
  insert into public.comments (activity_id, body) select id, '   ' from public.activities where key = 'p:1';
  raise exception 'commentaire vide accepté !';
exception when check_violation then raise notice 'commentaire vide refusé : OK';
end $$;
select set_config('request.jwt.claim.sub', :'B', false);
insert into public.comments (activity_id, body) select id, 'Oss !' from public.activities where key = 'h:1';
select 'tom_voit=' || string_agg(pseudo || ':' || body, ',' order by id) from public.comments;
select set_config('request.jwt.claim.sub', :'C', false);
select 'max_voit=' || string_agg(pseudo || ':' || body, ',' order by id) from public.comments;
-- Tom ne peut pas supprimer le commentaire de Max ; Léa (autrice du post) le peut
select set_config('request.jwt.claim.sub', :'B', false);
delete from public.comments where body = 'Belle photo';
select set_config('request.jwt.claim.sub', :'A', false);
select 'encore=' || count(*) from public.comments where body = 'Belle photo';
-- 3 signalements cachent le commentaire de Tom
insert into public.comment_reports (comment_id) select id from public.comments where body = 'Oss !';
do $$ begin
  insert into public.comment_reports (comment_id) select id from public.comments where body = 'Belle photo' and false;
end $$;
delete from public.comments where body = 'Belle photo';
select 'apres_suppr=' || count(*) from public.comments where body = 'Belle photo';
reset role;
insert into auth.users values ('00000000-0000-0000-0000-00000000000d', 'zoe'), ('00000000-0000-0000-0000-00000000000e', 'ugo');
update public.activities set visibility = 'public' where key = 'h:1';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
insert into public.comment_reports (comment_id) select id from public.comments where body = 'Oss !';
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
insert into public.comment_reports (comment_id) select id from public.comments where body = 'Oss !';
select 'cache=' || count(*) from public.comments where body = 'Oss !';
