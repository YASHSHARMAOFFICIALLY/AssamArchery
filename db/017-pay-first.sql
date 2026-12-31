-- The fee is paid before the approval. "rejected" means sent back for correction, and the fee stays valid.
-- "refused" is final, and the fee goes back.
alter table user_roles drop constraint user_roles_status_check;
alter table user_roles add constraint user_roles_status_check
  check (status in ('pending', 'active', 'rejected', 'suspended', 'refused'));
-- Someone who waits for approval has no member number yet.
alter table payments alter column member_id drop not null;
-- Money of this order goes back, also if it arrives later or the registration is deleted.
alter table payments add column refund_due boolean not null default false;
