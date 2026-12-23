-- Login and roles. Plain Postgres, so it can move to any host, including one in India.
-- Personal details (Aadhaar, birth date, phone, documents) are left out on purpose until
-- the client confirms where member data must be stored.

create table district_associations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

-- One row per person or office that can sign in.
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and email like '%_@_%'),
  username text check (username = lower(username) and username not like '%@%'),
  full_name text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  last_login_at timestamptz,
  unique (email),
  unique (username)
);

-- One person can hold several roles, and each role is approved on its own.
create table user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  role text not null check (role in (
    'admin',
    'district_association',
    'archer',
    'coach',
    'team_official',
    'technical_official',
    'escort_attendant',
    'fan'
  )),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'rejected', 'suspended')),
  -- The association this role belongs to, which also approves it.
  district_association_id uuid references district_associations (id),
  reject_reason text,
  reviewed_by uuid references users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, role),
  check (role <> 'district_association' or district_association_id is not null)
);

create index user_roles_review_queue on user_roles (district_association_id, status);

-- Only a hash of the login cookie is stored, so a leaked table cannot be used to sign in.
create table sessions (
  token_hash text primary key,
  user_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index sessions_by_user on sessions (user_id);

-- Counts tries per network, exactly. The key is a hash, so no visitor address is stored.
create table attempts (
  key_hash text primary key,
  count integer not null,
  started_at timestamptz not null default now()
);
