-- BJJ Prep : partie sociale (amis, classement, fil d'activité, réactions « Oss », défis).
-- À coller une seule fois dans Supabase : SQL Editor → New query → Run (après schema.sql).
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

-- Ajouter un ami avec son code (donner son code = accepter).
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
  if (select count(*) from public.friendships f where me in (f.user_a, f.user_b)) >= 200 then
    return json_build_object('error', 'too_many');
  end if;
  insert into public.friendships (user_a, user_b) values (least(me, other), greatest(me, other)) on conflict do nothing;
  return json_build_object('user_id', other, 'pseudo', pseudo_other);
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
  kind text not null check (kind in ('session', 'mat', 'belt', 'medal', 'card', 'flame', 'challenge')),
  payload jsonb not null default '{}'::jsonb check (pg_column_size(payload) < 4000),
  created_at timestamptz not null default now(),
  unique (user_id, key)
);
create index if not exists activities_user_time on public.activities (user_id, created_at desc);

alter table public.activities enable row level security;
drop policy if exists "voir son fil et celui de ses amis" on public.activities;
create policy "voir son fil et celui de ses amis" on public.activities
  for select to authenticated using (user_id = (select auth.uid()) or public.is_friend(user_id));
drop policy if exists "publier dans son fil" on public.activities;
create policy "publier dans son fil" on public.activities
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "retirer de son fil" on public.activities;
create policy "retirer de son fil" on public.activities
  for delete to authenticated using (user_id = (select auth.uid()));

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
grant select, insert, delete on public.activities to authenticated;
grant select, insert, delete on public.reactions to authenticated;
grant select, insert, update on public.challenges to authenticated;
revoke execute on function public.is_friend(uuid) from anon, public;
revoke execute on function public.add_friend(text) from anon, public;
revoke execute on function public.remove_friend(uuid) from anon, public;
grant execute on function public.is_friend(uuid) to authenticated;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
