-- Links for a forgotten password. Only a scrambled form of the link is stored, so this table opens no account.
create table password_resets (
  token_hash text primary key,
  user_id uuid not null references users (id) on delete cascade,
  expires_at timestamptz not null
);
create index password_resets_user on password_resets (user_id);
