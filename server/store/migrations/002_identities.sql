-- A sign-in a player can come back by (docs/BACKEND.md, build step 3). The provider is 'discord'. No token and no email is kept.
create table identities (
  id uuid primary key,
  account_id uuid not null references accounts (id) on delete cascade,
  provider text not null,
  provider_user_id text not null,
  display_name text,
  avatar_hash text,
  created_at timestamptz not null default now(),
  unique (provider, provider_user_id)
);
create index identities_account on identities (account_id);
