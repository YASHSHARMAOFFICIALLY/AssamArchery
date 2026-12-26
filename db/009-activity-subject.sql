-- Whom a line is about: a registration (user_roles), or a person (users) for a password reset. Deleting that
-- registration or person then finds exactly their lines. No foreign key, because the line stays.
-- Older lines have no id and are still found by their text.
alter table activity add column subject_id uuid;
create index activity_subject on activity (subject_id);
