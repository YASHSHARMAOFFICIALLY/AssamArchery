-- Each count has its own end, because the links for a forgotten password also have a limit for a whole day.
alter table attempts add column expires_at timestamptz not null default now() + interval '15 minutes';
