-- Run records (docs/BACKEND.md, build step 4): what the server saw of a finished round. Only the server's round code writes here (RND-26).
-- A player with no account is kept in the record (account_id null) and is on no board.
create table run_records (
  id uuid primary key,
  room_code text not null,
  mode text not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  players int not null check (players between 1 and 10),
  floors jsonb not null default '[]'
);
create table run_players (
  run_id uuid not null references run_records (id) on delete cascade,
  place int not null,
  account_id uuid references accounts (id) on delete set null,
  name text not null,
  char int not null default 0,
  ms int not null check (ms >= 0),
  downs int not null default 0,
  deaths int not null default 0,
  revives int not null default 0,
  shots int not null default 0,
  score int not null default 0,
  primary key (run_id, place)
);
create index run_players_account on run_players (account_id);
create index run_records_board on run_records (mode, players);
