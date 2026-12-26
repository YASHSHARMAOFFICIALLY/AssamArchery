-- A member who is entered in a tournament cannot be deleted, not even when the entry is made at that very moment.
alter table entries
  drop constraint entries_user_role_id_fkey,
  add constraint entries_user_role_id_fkey foreign key (user_role_id) references user_roles (id);
