-- BJJ Prep : partie sociale (amis, classement, fil d'activité, réactions « Oss », défis).
-- À coller dans Supabase : SQL Editor → New query → Run (après schema.sql). À relancer après chaque mise à jour du fichier.
-- On peut le relancer sans risque : il ne casse rien de ce qui existe.

/* ---------- Profils publics (visibles par soi et ses amis) ---------- */
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  pseudo text not null check (pseudo ~ '^[A-Za-z0-9_.-]{3,20}$'),
  friend_code text not null unique check (friend_code ~ '^OSS-[A-Z0-9]{6}$'),
  stats jsonb not null default '{}'::jsonb check (pg_column_size(stats) < 8000),
  updated_at timestamptz not null default now()
);
create unique index if not exists profiles_pseudo_unique on public.profiles (lower(pseudo));

/* ---------- Amitiés (une ligne par paire, la plus petite id d'abord) ---------- */
create table if not exists public.friendships (
  user_a uuid not null references auth.users (id) on delete cascade,
  user_b uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);

create or replace function public.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where (f.user_a = (select auth.uid()) and f.user_b = other)
       or (f.user_b = (select auth.uid()) and f.user_a = other)
  );
$$;

alter table public.profiles enable row level security;
drop policy if exists "voir son profil et ceux de ses amis" on public.profiles;
create policy "voir son profil et ceux de ses amis" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()) or public.is_friend(user_id));
drop policy if exists "créer son profil" on public.profiles;
create policy "créer son profil" on public.profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "modifier son profil" on public.profiles;
create policy "modifier son profil" on public.profiles
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.friendships enable row level security;
drop policy if exists "voir ses amitiés" on public.friendships;
create policy "voir ses amitiés" on public.friendships
  for select to authenticated using ((select auth.uid()) in (user_a, user_b));

/* ---------- Demandes d'amis : l'autre doit accepter ---------- */
create table if not exists public.friend_requests (
  from_user uuid not null default auth.uid() references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);
alter table public.friend_requests enable row level security;
drop policy if exists "voir ses demandes" on public.friend_requests;
create policy "voir ses demandes" on public.friend_requests
  for select to authenticated using ((select auth.uid()) in (from_user, to_user));
drop policy if exists "annuler ou refuser une demande" on public.friend_requests;
create policy "annuler ou refuser une demande" on public.friend_requests
  for delete to authenticated using ((select auth.uid()) in (from_user, to_user));

-- Envoyer une demande avec le code d'un ami. Si lui m'avait déjà demandé, on devient amis tout de suite.
-- Renvoie {status: sent | friends | already, user_id, pseudo} ou {error: ...}.
create or replace function public.add_friend(code text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  other uuid;
  pseudo_other text;
begin
  if me is null then return json_build_object('error', 'not_authenticated'); end if;
  if not exists (select 1 from public.profiles where user_id = me) then return json_build_object('error', 'no_profile'); end if;
  select p.user_id, p.pseudo into other, pseudo_other from public.profiles p where p.friend_code = upper(trim(code));
  if other is null then return json_build_object('error', 'not_found'); end if;
  if other = me then return json_build_object('error', 'self'); end if;
  if exists (select 1 from public.friendships f where f.user_a = least(me, other) and f.user_b = greatest(me, other)) then
    return json_build_object('status', 'already', 'user_id', other, 'pseudo', pseudo_other);
  end if;
  if (select count(*) from public.friendships f where me in (f.user_a, f.user_b)) >= 200 then
    return json_build_object('error', 'too_many');
  end if;
  if exists (select 1 from public.friend_requests r where r.from_user = other and r.to_user = me) then
    delete from public.friend_requests r where r.from_user = other and r.to_user = me;
    insert into public.friendships (user_a, user_b) values (least(me, other), greatest(me, other)) on conflict do nothing;
    return json_build_object('status', 'friends', 'user_id', other, 'pseudo', pseudo_other);
  end if;
  if (select count(*) from public.friend_requests r where r.from_user = me) >= 50 then
    return json_build_object('error', 'too_many_requests');
  end if;
  insert into public.friend_requests (from_user, to_user) values (me, other) on conflict do nothing;
  return json_build_object('status', 'sent', 'user_id', other, 'pseudo', pseudo_other);
end;
$$;

-- Mes demandes reçues et envoyées, avec le pseudo de l'autre (les profils ne sont visibles qu'entre amis).
create or replace function public.list_friend_requests() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
    'user_id', case when r.to_user = (select auth.uid()) then r.from_user else r.to_user end,
    'pseudo', p.pseudo,
    'incoming', r.to_user = (select auth.uid()),
    'created_at', r.created_at
  ) order by r.created_at desc), '[]'::json)
  from public.friend_requests r
  join public.profiles p on p.user_id = case when r.to_user = (select auth.uid()) then r.from_user else r.to_user end
  where (select auth.uid()) in (r.from_user, r.to_user);
$$;

-- Accepter ou refuser une demande reçue.
create or replace function public.answer_friend_request(other uuid, accept boolean) returns json
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then return json_build_object('error', 'not_authenticated'); end if;
  if not exists (select 1 from public.friend_requests r where r.from_user = other and r.to_user = me) then
    return json_build_object('error', 'not_found');
  end if;
  if accept and (select count(*) from public.friendships f where me in (f.user_a, f.user_b)) >= 200 then
    return json_build_object('error', 'too_many');
  end if;
  delete from public.friend_requests r where r.from_user = other and r.to_user = me;
  if accept then
    insert into public.friendships (user_a, user_b) values (least(me, other), greatest(me, other)) on conflict do nothing;
    return json_build_object('status', 'friends');
  end if;
  return json_build_object('status', 'declined');
end;
$$;

create or replace function public.remove_friend(other uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships
  where user_a = least((select auth.uid()), other) and user_b = greatest((select auth.uid()), other);
$$;

/* ---------- Fil d'activité ---------- */
create table if not exists public.activities (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (length(key) between 1 and 80),
  kind text not null check (kind in ('session', 'mat', 'belt', 'medal', 'card', 'flame', 'challenge', 'photo')),
  payload jsonb not null default '{}'::jsonb check (pg_column_size(payload) < 4000),
  created_at timestamptz not null default now(),
  unique (user_id, key)
);
create index if not exists activities_user_time on public.activities (user_id, created_at desc);
-- Étape 117 : posts « juste une photo » (kind photo).
alter table public.activities drop constraint if exists activities_kind_check;
alter table public.activities add constraint activities_kind_check check (kind in ('session', 'mat', 'belt', 'medal', 'card', 'flame', 'challenge', 'photo'));
-- Qui voit chaque publication : moi seul, mes amis, tout le monde (étape 92).
alter table public.activities add column if not exists visibility text not null default 'friends';
do $$ begin
  alter table public.activities add constraint activities_visibility_check check (visibility in ('private', 'friends', 'public'));
exception when duplicate_object then null;
end $$;
create index if not exists activities_public_time on public.activities (created_at desc) where visibility = 'public';

alter table public.activities enable row level security;
drop policy if exists "voir son fil et celui de ses amis" on public.activities;
create policy "voir son fil et celui de ses amis" on public.activities
  for select to authenticated using (
    user_id = (select auth.uid())
    or visibility = 'public'
    or (visibility = 'friends' and public.is_friend(user_id))
  );
drop policy if exists "publier dans son fil" on public.activities;
create policy "publier dans son fil" on public.activities
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "retirer de son fil" on public.activities;
create policy "retirer de son fil" on public.activities
  for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists "changer qui voit" on public.activities;
create policy "changer qui voit" on public.activities
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Pseudo et ceinture des auteurs de publications « tout le monde » (les profils restent réservés aux amis).
/* ---------- Photo de profil (stockage privé « avatars », un dossier par compte) ---------- */
alter table public.profiles add column if not exists photo text;
do $$ begin
  alter table public.profiles add constraint profiles_photo_check check (photo is null or photo ~ ('^' || user_id::text || '/[a-z0-9]{1,24}\.jpg$'));
exception when duplicate_object then null;
end $$;

drop function if exists public.public_names(uuid[]);
create or replace function public.public_names(ids uuid[])
returns table (user_id uuid, pseudo text, belt text, photo text)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.pseudo, p.stats -> 'belt' ->> 'belt', p.photo
  from public.profiles p
  where p.user_id = any (ids[1:100])
    and exists (select 1 from public.activities a where a.user_id = p.user_id and a.visibility = 'public');
$$;

-- Qui voit la photo d'un compte : ses amis, et tout le monde s'il a publié en public.
create or replace function public.avatar_visible(owner text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when owner ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    public.is_friend(owner::uuid)
    or exists (select 1 from public.activities a where a.user_id = owner::uuid and a.visibility = 'public')
  else false end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 524288, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 524288, allowed_mime_types = array['image/jpeg'];

drop policy if exists "avatars : voir" on storage.objects;
create policy "avatars : voir" on storage.objects for select to authenticated using (
  bucket_id = 'avatars' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or public.avatar_visible((storage.foldername(name))[1])
  )
);
drop policy if exists "avatars : envoyer dans son dossier" on storage.objects;
create policy "avatars : envoyer dans son dossier" on storage.objects for insert to authenticated with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "avatars : supprimer les siennes" on storage.objects;
create policy "avatars : supprimer les siennes" on storage.objects for delete to authenticated using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
);

/* ---------- Réactions selfie (une par personne et par post) et commentaires ---------- */
-- Le pseudo de l'auteur est recopié à l'écriture : un inconnu qui réagit à un post public a un nom à afficher.
create or replace function public.copy_my_pseudo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.user_id := auth.uid();
  new.pseudo := coalesce((select p.pseudo from public.profiles p where p.user_id = auth.uid()), '?');
  return new;
end $$;

create table if not exists public.realmojis (
  activity_id bigint not null references public.activities (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pseudo text not null default '?',
  kind text not null check (kind in ('oss', 'feu', 'fort', 'bravo', 'record')),
  photo text not null,
  created_at timestamptz not null default now(),
  primary key (activity_id, user_id),
  check (photo ~ ('^' || user_id::text || '/[a-z0-9]{1,24}\.jpg$'))
);
alter table public.realmojis enable row level security;
drop policy if exists "voir les réactions" on public.realmojis;
create policy "voir les réactions" on public.realmojis
  for select to authenticated using (exists (select 1 from public.activities a where a.id = activity_id));
drop policy if exists "réagir à ce que je vois" on public.realmojis;
create policy "réagir à ce que je vois" on public.realmojis
  for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.activities a where a.id = activity_id));
drop policy if exists "changer sa réaction" on public.realmojis;
create policy "changer sa réaction" on public.realmojis
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "retirer sa réaction" on public.realmojis;
create policy "retirer sa réaction" on public.realmojis
  for delete to authenticated using (user_id = (select auth.uid()));
drop trigger if exists realmojis_pseudo on public.realmojis;
create trigger realmojis_pseudo before insert or update on public.realmojis for each row execute function public.copy_my_pseudo();

create table if not exists public.comments (
  id bigint generated always as identity primary key,
  activity_id bigint not null references public.activities (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pseudo text not null default '?',
  body text not null check (length(btrim(body)) between 1 and 280),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists comments_activity_time on public.comments (activity_id, created_at);
alter table public.comments enable row level security;
drop policy if exists "voir les commentaires" on public.comments;
create policy "voir les commentaires" on public.comments
  for select to authenticated using (not hidden and exists (select 1 from public.activities a where a.id = activity_id));
drop policy if exists "commenter ce que je vois" on public.comments;
create policy "commenter ce que je vois" on public.comments
  for insert to authenticated with check (user_id = (select auth.uid()) and not hidden and exists (select 1 from public.activities a where a.id = activity_id));
-- Supprimer : son commentaire, ou n'importe quel commentaire sous son propre post.
drop policy if exists "supprimer un commentaire" on public.comments;
create policy "supprimer un commentaire" on public.comments
  for delete to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.activities a where a.id = activity_id and a.user_id = (select auth.uid()))
  );
drop trigger if exists comments_pseudo on public.comments;
create trigger comments_pseudo before insert on public.comments for each row execute function public.copy_my_pseudo();

-- Signaler un commentaire : caché pour tout le monde après 3 signalements.
create table if not exists public.comment_reports (
  comment_id bigint not null references public.comments (id) on delete cascade,
  reporter uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter)
);
alter table public.comment_reports enable row level security;
drop policy if exists "signaler un commentaire que je vois" on public.comment_reports;
create policy "signaler un commentaire que je vois" on public.comment_reports for insert to authenticated with check (
  reporter = (select auth.uid()) and exists (select 1 from public.comments c where c.id = comment_id and c.user_id <> (select auth.uid()))
);
create or replace function public.comment_reports_hide() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.comment_reports r where r.comment_id = new.comment_id) >= 3 then
    update public.comments set hidden = true where id = new.comment_id;
  end if;
  return new;
end $$;
drop trigger if exists comment_reports_hide on public.comment_reports;
create trigger comment_reports_hide after insert on public.comment_reports for each row execute function public.comment_reports_hide();

/* ---------- Photos de séance (stockage privé « posts », 4 par publication) ---------- */
-- Seul l'auteur range ses photos dans sa publication, et seulement des photos de son dossier.
create or replace function public.set_post_photos(activity bigint, photos text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'non connecté'; end if;
  if coalesce(array_length(photos, 1), 0) > 4 then raise exception '4 photos au plus'; end if;
  if exists (select 1 from unnest(photos) ph where ph !~ ('^' || me::text || '/[a-z0-9]{1,24}\.jpg$')) then raise exception 'photo refusée'; end if;
  update public.activities set payload = jsonb_set(payload, '{photos}', to_jsonb(coalesce(photos, '{}'::text[])))
  where id = activity and user_id = me;
  if not found then raise exception 'publication introuvable'; end if;
end $$;

-- Une photo de séance se voit comme sa publication (moi seul, amis, tout le monde).
create or replace function public.post_photo_visible(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.activities a
    where (
        (a.payload -> 'photos' ? path and split_part(path, '/', 1) = a.user_id::text)
        or exists (select 1 from public.realmojis r where r.activity_id = a.id and r.photo = path)
      )
      and (a.user_id = (select auth.uid()) or a.visibility = 'public' or (a.visibility = 'friends' and public.is_friend(a.user_id)))
  );
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posts', 'posts', false, 1572864, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1572864, allowed_mime_types = array['image/jpeg'];

drop policy if exists "posts : voir" on storage.objects;
create policy "posts : voir" on storage.objects for select to authenticated using (
  bucket_id = 'posts' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.post_photo_visible(name))
);
drop policy if exists "posts : envoyer dans son dossier" on storage.objects;
create policy "posts : envoyer dans son dossier" on storage.objects for insert to authenticated with check (
  bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "posts : supprimer les siennes" on storage.objects;
create policy "posts : supprimer les siennes" on storage.objects for delete to authenticated using (
  bucket_id = 'posts' and (storage.foldername(name))[1] = (select auth.uid())::text
);

/* ---------- Signalements (une publication masquée pour tous après 3 signalements) ---------- */
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  activity_id bigint not null references public.activities (id) on delete cascade,
  reporter uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text not null check (reason in ('photo', 'texte', 'spam', 'autre')),
  created_at timestamptz not null default now(),
  unique (activity_id, reporter)
);
alter table public.reports enable row level security;
drop policy if exists "signaler ce que je vois" on public.reports;
create policy "signaler ce que je vois" on public.reports for insert to authenticated with check (
  reporter = (select auth.uid()) and exists (select 1 from public.activities a where a.id = activity_id and a.user_id <> (select auth.uid()))
);

create or replace function public.reports_hide() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports r where r.activity_id = new.activity_id) >= 3 then
    update public.activities set visibility = 'private' where id = new.activity_id;
  end if;
  return new;
end $$;
drop trigger if exists reports_hide on public.reports;
create trigger reports_hide after insert on public.reports for each row execute function public.reports_hide();

/* ---------- Réactions « Oss » ---------- */
create table if not exists public.reactions (
  activity_id bigint not null references public.activities (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (activity_id, user_id)
);

alter table public.reactions enable row level security;
drop policy if exists "voir les oss" on public.reactions;
create policy "voir les oss" on public.reactions
  for select to authenticated using (exists (select 1 from public.activities a where a.id = activity_id));
drop policy if exists "donner un oss" on public.reactions;
create policy "donner un oss" on public.reactions
  for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.activities a where a.id = activity_id));
drop policy if exists "retirer son oss" on public.reactions;
create policy "retirer son oss" on public.reactions
  for delete to authenticated using (user_id = (select auth.uid()));

/* ---------- Défis entre amis ---------- */
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('activities', 'days', 'mat')),
  target int not null check (target between 1 and 1000),
  week text not null check (week ~ '^\d{4}-\d{2}-\d{2}$'),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'done')),
  winner uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);

alter table public.challenges enable row level security;
drop policy if exists "voir ses défis" on public.challenges;
create policy "voir ses défis" on public.challenges
  for select to authenticated using ((select auth.uid()) in (from_user, to_user));
drop policy if exists "lancer un défi à un ami" on public.challenges;
create policy "lancer un défi à un ami" on public.challenges
  for insert to authenticated with check (from_user = (select auth.uid()) and public.is_friend(to_user));
drop policy if exists "répondre à ses défis" on public.challenges;
create policy "répondre à ses défis" on public.challenges
  for update to authenticated using ((select auth.uid()) in (from_user, to_user))
  with check ((select auth.uid()) in (from_user, to_user));

/* ---------- Droits ---------- */
grant select, insert, update on public.profiles to authenticated;
grant select on public.friendships to authenticated;
grant select, delete on public.friend_requests to authenticated;
grant select, insert, delete on public.activities to authenticated;
revoke update on public.activities from authenticated;
grant update (visibility) on public.activities to authenticated;
grant select, insert, delete on public.reactions to authenticated;
grant select, insert, update on public.challenges to authenticated;
revoke execute on function public.is_friend(uuid) from anon, public;
revoke execute on function public.add_friend(text) from anon, public;
revoke execute on function public.remove_friend(uuid) from anon, public;
grant execute on function public.is_friend(uuid) to authenticated;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
revoke execute on function public.public_names(uuid[]) from anon, public;
grant execute on function public.public_names(uuid[]) to authenticated;
revoke execute on function public.list_friend_requests() from anon, public;
revoke execute on function public.answer_friend_request(uuid, boolean) from anon, public;
grant execute on function public.list_friend_requests() to authenticated;
grant execute on function public.answer_friend_request(uuid, boolean) to authenticated;
revoke execute on function public.avatar_visible(text) from anon, public;
grant execute on function public.avatar_visible(text) to authenticated;
revoke execute on function public.set_post_photos(bigint, text[]) from anon, public;
grant execute on function public.set_post_photos(bigint, text[]) to authenticated;
revoke execute on function public.post_photo_visible(text) from anon, public;
grant execute on function public.post_photo_visible(text) to authenticated;
revoke execute on function public.reports_hide() from anon, public, authenticated;
grant insert on public.reports to authenticated;
grant select, insert, update, delete on public.realmojis to authenticated;
grant select, insert, delete on public.comments to authenticated;
grant insert on public.comment_reports to authenticated;
revoke execute on function public.copy_my_pseudo() from anon, public, authenticated;
revoke execute on function public.comment_reports_hide() from anon, public, authenticated;
