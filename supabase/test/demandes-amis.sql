\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into public.profiles (user_id, pseudo, friend_code) values (:'A', 'lea_bjj', 'OSS-AAAAAA');
select set_config('request.jwt.claim.sub', :'B', false);
insert into public.profiles (user_id, pseudo, friend_code) values (:'B', 'tom92', 'OSS-BBBBBB');
-- Tom envoie une demande à Léa
select public.add_friend('oss-aaaaaa') ->> 'status' as tom_add;
select public.add_friend('OSS-AAAAAA') ->> 'status' as tom_add_again;
select count(*) as friendships from public.friendships;
select public.is_friend(:'A') as tom_sees_lea_friend;
select count(*) as tom_sees_lea_profile from public.profiles where user_id = :'A';
select public.list_friend_requests() as tom_list;
-- Léa voit la demande et l'accepte
select set_config('request.jwt.claim.sub', :'A', false);
select public.list_friend_requests() as lea_list;
select public.answer_friend_request(:'B', true) ->> 'status' as lea_answer;
select count(*) as friendships from public.friendships;
select count(*) as requests_left from public.friend_requests;
select public.add_friend('OSS-BBBBBB') ->> 'status' as lea_add_already;
-- refus
select public.remove_friend(:'B');
select set_config('request.jwt.claim.sub', :'B', false);
select public.add_friend('OSS-AAAAAA') ->> 'status' as tom_again;
select set_config('request.jwt.claim.sub', :'A', false);
select public.answer_friend_request(:'B', false) ->> 'status' as lea_decline;
select count(*) as friendships from public.friendships;
-- demandes croisées : Léa demande, Tom utilise le code de Léa => amis direct
select public.add_friend('OSS-BBBBBB') ->> 'status' as lea_request;
select set_config('request.jwt.claim.sub', :'B', false);
select public.add_friend('OSS-AAAAAA') ->> 'status' as tom_cross;
-- Tom annule une demande envoyée (suppression autorisée)
select public.remove_friend(:'A');
select public.add_friend('OSS-AAAAAA') ->> 'status' as tom_new;
delete from public.friend_requests where from_user = :'B' and to_user = :'A';
select count(*) as after_cancel from public.friend_requests;
-- erreurs
select public.add_friend('OSS-ZZZZZZ') ->> 'error' as not_found, public.add_friend('OSS-BBBBBB') ->> 'error' as self;
