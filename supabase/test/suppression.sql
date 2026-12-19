\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
set role authenticated;
-- Léa a des données, un profil, un ami, une publication
select set_config('request.jwt.claim.sub', :'A', false);
insert into public.user_data (user_id, data) values (:'A', '{"x":1}');
select set_config('request.jwt.claim.sub', :'B', false);
select public.add_friend('OSS-AAAAAA') ->> 'status';
select set_config('request.jwt.claim.sub', :'A', false);
select public.answer_friend_request(:'B', true) ->> 'status';
insert into public.activities (user_id, key, kind) values (:'A', 'h:suppr', 'session');
-- Léa supprime son compte : tout part
select 'suppr=' || (public.delete_my_account() ->> 'status');
reset role;
select 'users=' || count(*) from auth.users where id = :'A';
select 'data=' || count(*) from public.user_data where user_id = :'A';
select 'profil=' || count(*) from public.profiles where user_id = :'A';
select 'amis=' || count(*) from public.friendships;
select 'posts=' || count(*) from public.activities where user_id = :'A';
-- Tom est toujours là ; sans connexion, rien n'est supprimé
select 'tom=' || count(*) from auth.users where id = :'B';
set role authenticated;
select set_config('request.jwt.claim.sub', '', false);
select 'anonyme=' || (public.delete_my_account() ->> 'error');
reset role;
select 'tom_apres=' || count(*) from auth.users where id = :'B';
set role anon;
do $$ begin
  perform public.delete_my_account();
  raise exception 'anon a pu appeler !';
exception when insufficient_privilege then raise notice 'anon refusé : OK';
end $$;
