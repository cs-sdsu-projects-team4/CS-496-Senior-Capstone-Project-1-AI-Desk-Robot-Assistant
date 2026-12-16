-- Persistent preferred name, isolated by the same authenticated owner as history.
create table if not exists public.talo_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40)
);
alter table public.talo_profiles enable row level security;
revoke all on public.talo_profiles from anon, authenticated;
grant select, insert, update on public.talo_profiles to authenticated;
create policy "Read own profile" on public.talo_profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own profile" on public.talo_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own profile" on public.talo_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
