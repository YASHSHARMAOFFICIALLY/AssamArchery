-- The association asked for this role on 26 December 2026.
alter table user_roles drop constraint user_roles_role_check;
alter table user_roles add constraint user_roles_role_check check (role in (
  'admin',
  'district_association',
  'archer',
  'coach',
  'team_official',
  'technical_official',
  'escort_attendant',
  'fan',
  'executive_member'
));
