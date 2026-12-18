begin;
create schema if not exists club;
revoke all on schema club from public, anon, authenticated;
create table if not exists club.state(id integer primary key check(id=1), events jsonb not null default '[]');
alter table club.state enable row level security;
revoke all on club.state from public, anon, authenticated;
insert into club.state(id) values(1) on conflict do nothing;
commit;
