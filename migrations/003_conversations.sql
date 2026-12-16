-- Preserve existing exchanges in one legacy chat per account; never delete history.
begin;
create table if not exists public.talo_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
alter table public.talo_conversations enable row level security;
revoke all on public.talo_conversations from anon, authenticated;
grant select, insert on public.talo_conversations to authenticated;
create policy "Read own conversations" on public.talo_conversations for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own conversations" on public.talo_conversations for insert to authenticated with check ((select auth.uid()) = user_id);
alter table public.talo_exchanges add column if not exists conversation_id uuid;
insert into public.talo_conversations (user_id,title)
select distinct user_id,'Earlier conversations' from public.talo_exchanges where conversation_id is null;
update public.talo_exchanges e set conversation_id=c.id
from public.talo_conversations c where e.user_id=c.user_id and e.conversation_id is null and c.title='Earlier conversations';
-- Keep already deployed clients working during the rollout.
create function public.talo_assign_conversation() returns trigger language plpgsql
set search_path=public,pg_temp as $$
begin
  if new.conversation_id is null then
    select id into new.conversation_id from public.talo_conversations
      where user_id=new.user_id and title='Earlier conversations' order by created_at limit 1;
    if new.conversation_id is null then
      insert into public.talo_conversations(user_id,title) values(new.user_id,'Earlier conversations') returning id into new.conversation_id;
    end if;
  end if;
  return new;
end;
$$;
create trigger talo_exchange_conversation before insert on public.talo_exchanges
for each row execute function public.talo_assign_conversation();
alter table public.talo_exchanges alter column conversation_id set not null;
alter table public.talo_exchanges add constraint talo_exchange_owned_conversation foreign key (user_id,conversation_id) references public.talo_conversations(user_id,id);
create index if not exists talo_conversations_user_created on public.talo_conversations(user_id,created_at desc);
create index if not exists talo_exchanges_conversation on public.talo_exchanges(user_id,conversation_id,created_at,id);
commit;
