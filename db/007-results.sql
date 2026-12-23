-- Results of a tournament. They are public only after an admin says so.
alter table tournaments add column are_results_public boolean not null default false;

alter table entries
  add column place int check (place between 1 and 999),
  add column score int check (score between 0 and 9999),
  -- Kept from the day of the result, because a member may change these later.
  add column result_category text,
  add column result_gender text,
  add column result_district text;
