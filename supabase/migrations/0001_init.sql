-- A schema of its own, so Supabase's public data API never serves it
create schema if not exists moon;
revoke all on schema moon from public;
create table moon.people (id text primary key, name text, locked_until bigint not null default 0, created bigint not null);
-- contacts someone has proven are theirs
create table moon.contacts (hash text primary key, person text not null references moon.people(id) on delete cascade, sealed text not null, kind text not null, verified bigint not null);
create index on moon.contacts(person);
-- target is a keyed fingerprint of the other person's contact: the contact itself is never stored
create table moon.notes (id text primary key, person text not null references moon.people(id) on delete cascade, target text not null, to_name text not null, body text not null, status text not null, created bigint not null);
create unique index one_note on moon.notes(person) where status='sealed';
create index on moon.notes(person);
create index on moon.notes(target);
create table moon.matches (a text primary key references moon.notes(id) on delete cascade, b text not null unique references moon.notes(id) on delete cascade, moon bigint not null);
create index on moon.matches(moon);
create table moon.outbox (person text not null references moon.people(id) on delete cascade, moon bigint not null, tries int not null default 0, claimed bigint not null default 0, sent bigint, primary key(person,moon));
create table moon.codes (contact text primary key, code text not null, tries int not null default 0, expires bigint not null);
create table moon.sessions (token text primary key, person text not null references moon.people(id) on delete cascade, expires bigint not null);
create index on moon.sessions(person);
create table moon.hits (k text primary key, n int not null, expires bigint not null);
create table moon.moons_done (moon bigint primary key, at bigint not null);
-- a second lock: no one but the server's own connection can read a row
do $$ declare t text; begin for t in select tablename from pg_tables where schemaname='moon' loop execute format('alter table moon.%I enable row level security', t); end loop; end $$;
