-- BJJ Prep : table des données de chaque compte.
-- À coller dans Supabase : SQL Editor → New query → Run. On peut le relancer sans risque.

create table if not exists public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Chacun ne voit et ne modifie que sa propre ligne.
alter table public.user_data enable row level security;

drop policy if exists "lire ses données" on public.user_data;
create policy "lire ses données" on public.user_data
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "créer ses données" on public.user_data;
create policy "créer ses données" on public.user_data
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "modifier ses données" on public.user_data;
create policy "modifier ses données" on public.user_data
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- L'heure de mise à jour est donnée par le serveur (sert à savoir qui a changé quoi).
create or replace function public.user_data_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists user_data_touch on public.user_data;
create trigger user_data_touch before insert or update on public.user_data
  for each row execute function public.user_data_touch();

grant select, insert, update on public.user_data to authenticated;

-- Supprimer son compte depuis l'appli (exigé par l'App Store et Google Play).
-- Efface l'utilisateur ; ses données, profil, amitiés, publications, Oss, défis et achats partent avec
-- (toutes les tables pointent vers auth.users avec « on delete cascade »).
create or replace function public.delete_my_account() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then return jsonb_build_object('error', 'not_authenticated'); end if;
  delete from auth.users where id = me;
  return jsonb_build_object('status', 'deleted');
end;
$$;
revoke execute on function public.delete_my_account() from anon, public;
grant execute on function public.delete_my_account() to authenticated;
