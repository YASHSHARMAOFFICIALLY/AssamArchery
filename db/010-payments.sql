-- The yearly fee, paid through Razorpay. Money is in paise, as Razorpay counts it.
-- The last day that is paid for. Empty for someone who never paid.
alter table user_roles add column paid_until date;

create table payments (
  -- Also the receipt number at Razorpay, so asking twice for the same order gives the same order.
  id uuid primary key default gen_random_uuid(),
  -- A deleted registration leaves the payment, because accounts must stay complete. It holds no name.
  user_role_id uuid references user_roles (id) on delete set null,
  member_id text not null,
  role text not null,
  amount integer not null check (amount > 0),
  -- The Razorpay key in use. An order of the test key does not exist for the live key.
  key_id text not null,
  status text not null default 'open' check (status in ('open', 'replaced', 'paid', 'refunded')),
  order_id text unique,
  payment_id text unique,
  valid_until date,
  created_at timestamptz not null default now(),
  -- The last time the member opened the payment window.
  opened_at timestamptz not null default now(),
  paid_at timestamptz
);

-- One open order for each registration, so two windows cannot take the fee twice.
create unique index payments_one_open on payments (user_role_id) where status = 'open';
create index payments_by_registration on payments (user_role_id);
