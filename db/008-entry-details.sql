-- What an entry was made for. A member may move to another district or category later, but the entry
-- stays with the district that made it. The result_ columns of file 007 are no longer used.
alter table entries
  add column category text,
  add column gender text,
  add column district_association_id uuid references district_associations (id) on delete set null;

-- A result kept the district of its day. Only entries without a result use the district of today.
-- scripts/fill-entries.mjs does the same after a release, for entries the old code made meanwhile.
update entries
set category = coalesce(result_category, details->>'playingCategory'),
  gender = coalesce(result_gender, details->>'gender'),
  district_association_id = coalesce(
    (select id from district_associations where name = result_district),
    user_roles.district_association_id
  )
from user_roles
where user_roles.id = entries.user_role_id;
