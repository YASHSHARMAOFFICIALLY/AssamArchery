-- What went wrong on the website, for the Health tab. The same problem is one row that counts, until an admin marks
-- it as solved. The texts hold numbers of payments and files, never the answers of a member.
create table problems (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  detail text not null,
  count integer not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  solved_at timestamptz,
  solved_by uuid references users (id) on delete set null
);
create unique index problems_one_open on problems (kind, detail) where solved_at is null;

-- One row for each night in which the nightly job reached its end.
create table nightly_runs (
  day date primary key,
  finished_at timestamptz not null default now(),
  file_count integer not null,
  file_bytes bigint not null
);

-- Why the last try to pay this order did not work, in the words of Razorpay.
alter table payments add column last_failure text;
