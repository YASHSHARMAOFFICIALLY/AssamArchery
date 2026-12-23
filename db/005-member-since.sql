-- The day of the first approval. reviewed_at changes with every later decision.
alter table user_roles add column member_since timestamptz;
update user_roles set member_since = reviewed_at where member_id is not null;
