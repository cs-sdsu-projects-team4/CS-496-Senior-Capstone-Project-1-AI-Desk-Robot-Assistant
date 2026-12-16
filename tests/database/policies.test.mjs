import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

// An ephemeral embedded PostgreSQL engine. No external database or credentials.
// The auth.uid() fixture models verified Supabase identities, not JWT validation.
const db = new PGlite();
const a = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const b = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
try {
  await db.exec(`
    create schema auth;
    create role anon;
    create role authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
    insert into auth.users values ('${a}'), ('${b}');
  `);
  for (const name of ['001_hosted_history.sql','002_hosted_profile.sql']) {
    await db.exec(await readFile(new URL('../../migrations/' + name, import.meta.url), 'utf8'));
  }
  await db.exec(`
    insert into public.talo_exchanges (user_id,question,answer,provider) values
      ('${a}','Alice question','Alice answer','openrouter'),
      ('${b}','Bob question','Bob answer','gemini');
    insert into public.talo_profiles values ('${a}','Alice'),('${b}','Bob');

  `);
  await db.exec(await readFile(new URL('../../migrations/003_conversations.sql', import.meta.url),'utf8'));
  const owned=(await db.query('select id,user_id from talo_conversations')).rows;
  await db.exec('set role authenticated');
  assert.equal((await db.query('select current_user as role')).rows[0].role,'authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[a]);
  assert.equal((await db.query('select * from talo_conversations')).rows.length,1);
  const other=owned.find(c=>c.user_id===b).id;
  await assert.rejects(db.query('insert into talo_exchanges(user_id,conversation_id,question,answer,provider) values($1,$2,$3,$4,$5)',[a,other,'forged','forged','openrouter']),e=>e.code==='23503');
  let rows=(await db.query('select question from public.talo_exchanges')).rows;
  assert.deepEqual(rows,[{question:'Alice question'}]);
  assert.equal((await db.query('select display_name from public.talo_profiles')).rows[0].display_name,'Alice');
  await assert.rejects(db.query('insert into public.talo_exchanges(user_id,question,answer,provider) values($1,$2,$3,$4)',[b,'forged','forged','openrouter']),error=>error.code==='42501');
  await assert.rejects(db.query('insert into public.talo_profiles(user_id,display_name) values($1,$2) on conflict(user_id) do update set display_name=excluded.display_name',[b,'forged']),error=>error.code==='42501');
  await db.query('update public.talo_profiles set display_name=$1 where user_id=$2',['Alice updated',a]);
  assert.equal((await db.query('select display_name from public.talo_profiles')).rows[0].display_name,'Alice updated');
  assert.equal((await db.query('update public.talo_profiles set display_name=$1 where user_id=$2',['forged',b])).affectedRows,0);
  await assert.rejects(db.query('delete from public.talo_exchanges'),error=>error.code==='42501');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[b]);
  assert.deepEqual((await db.query('select question from public.talo_exchanges')).rows,[{question:'Bob question'}]);
  assert.equal((await db.query('select display_name from public.talo_profiles')).rows[0].display_name,'Bob');
  await db.query("select set_config('request.jwt.claim.sub','',false)");
  assert.equal((await db.query('select * from public.talo_exchanges')).rows.length,0);
  await db.exec('reset role; set role anon;');
  await assert.rejects(db.query('select * from public.talo_exchanges'),error=>error.code==='42501');
  await assert.rejects(db.query('select * from public.talo_profiles'),error=>error.code==='42501');
  console.log('PostgreSQL RLS: cross-account reads/writes, profile upserts, anonymous access and deletion restrictions passed.');
} finally { await db.close(); }
