-- Accounts, their sessions and the flags they hold (docs/BACKEND.md, build steps 1 and 2).
-- A session's id is the SHA-256 of the id in the player's cookie, so a copy of this table opens nobody's session.
create table accounts (
  id uuid primary key,
  display_name text,
  kind text not null default 'anonymous' check (kind in ('anonymous', 'linked')),
  adult_confirmed_at timestamptz,
  banned_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create table sessions (
  id text primary key,
  account_id uuid not null references accounts (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now()
);
create index sessions_account on sessions (account_id);
create index sessions_expiry on sessions (expires_at);
create table flags (
  account_id uuid not null references accounts (id) on delete cascade,
  flag text not null,
  set_at timestamptz not null default now(),
  primary key (account_id, flag)
);
