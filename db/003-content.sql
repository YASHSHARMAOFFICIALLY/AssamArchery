-- News, notices, events, documents, photos and other things the association publishes.
create table content (
  id uuid primary key default gen_random_uuid(),
  -- The kinds and their fields are listed in src/lib/content.ts.
  kind text not null,
  answers jsonb not null,
  -- Uploaded files: { field: { key, type } }.
  files jsonb not null default '{}',
  updated_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index content_kind on content (kind, created_at desc);
