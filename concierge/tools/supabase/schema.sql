-- Mey Society · private client area
-- Paste this whole file into Supabase → SQL Editor → New query → Run. Safe to run again.
-- Change the admin email on the last line if you want to log in to the admin panel with another address.

create table if not exists public.admins (email text primary key);
create table if not exists public.allowed_emails (email text primary key, created_at timestamptz not null default now());
create table if not exists public.itineraries (
  id text primary key,
  email text not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists itineraries_email on public.itineraries (email);

alter table public.admins enable row level security;
alter table public.allowed_emails enable row level security;
alter table public.itineraries enable row level security;

create or replace function public.my_email() returns text language sql stable
as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admins where email = public.my_email()) $$;

create or replace function public.is_allowed() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.allowed_emails where email = public.my_email()) $$;

-- admins: each admin can only see their own row (used to know whether to open the admin panel)
drop policy if exists admins_self on public.admins;
create policy admins_self on public.admins for select to authenticated using (email = public.my_email());

-- verified emails: only admins read and write them
drop policy if exists allowed_admin on public.allowed_emails;
create policy allowed_admin on public.allowed_emails for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- itineraries: a verified client reads only their own; admins read and write everything
drop policy if exists itin_client_read on public.itineraries;
create policy itin_client_read on public.itineraries for select to authenticated
  using (email = public.my_email() and public.is_allowed());
drop policy if exists itin_admin on public.itineraries;
create policy itin_admin on public.itineraries for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- table permissions for signed-in users (newer Supabase projects grant none by default); RLS above still decides which rows
grant usage on schema public to authenticated;
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.allowed_emails to authenticated;
grant select, insert, update, delete on public.itineraries to authenticated;

-- Nobody outside the verified list (or the admins) can even get an account, so no login code is ever sent to them.
create or replace function public.only_verified_emails() returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.allowed_emails where email = lower(new.email))
     and not exists (select 1 from public.admins where email = lower(new.email)) then
    raise exception 'Email no verificado por Mey Society';
  end if;
  return new;
end $$;
drop trigger if exists only_verified on auth.users;
create trigger only_verified before insert on auth.users for each row execute function public.only_verified_emails();

-- admin of the panel
insert into public.admins (email) values (lower('Mey.society@protonmail.com')) on conflict do nothing;
