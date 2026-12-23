-- Tournaments, the members each district enters, and how each district travels.
create table tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  level text not null,
  venue text not null,
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  -- Last day for entries, in Indian time.
  entry_deadline date not null check (entry_deadline <= start_date),
  categories text[] not null,
  -- Archers allowed per district, category and gender.
  max_archers int not null check (max_archers > 0),
  notes text not null default '',
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table entries (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments (id) on delete restrict,
  user_role_id uuid not null references user_roles (id) on delete cascade,
  entered_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (tournament_id, user_role_id)
);
create index entries_user_role on entries (user_role_id);

create table transport (
  tournament_id uuid not null references tournaments (id) on delete cascade,
  district_association_id uuid not null references district_associations (id) on delete cascade,
  answers jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tournament_id, district_association_id)
);
