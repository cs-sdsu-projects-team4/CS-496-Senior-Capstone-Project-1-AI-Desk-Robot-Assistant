-- Apply in the new Talo Supabase project, not the blood-donation project.
-- No service-role key is needed by Talo: requests carry the signed-in user's JWT.
create table if not exists public.talo_exchanges (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  question text not null check (char_length(question) between 1 and 4000),
  answer text not null check (char_length(answer) between 1 and 40000),
  provider text not null check (provider in ('openrouter', 'gemini')),
  created_at timestamptz not null default now()
);
alter table public.talo_exchanges enable row level security;
revoke all on public.talo_exchanges from anon, authenticated;
grant select, insert on public.talo_exchanges to authenticated;
grant usage, select on sequence public.talo_exchanges_id_seq to authenticated;
create policy "Read own exchanges" on public.talo_exchanges for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own exchanges" on public.talo_exchanges for insert to authenticated with check ((select auth.uid()) = user_id);
create index if not exists talo_exchanges_user_created on public.talo_exchanges (user_id, created_at desc, id desc);
