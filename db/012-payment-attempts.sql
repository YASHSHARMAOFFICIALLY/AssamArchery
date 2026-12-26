-- Tries to pay this order that Razorpay sent back. One order can have several tries, and only one of them counts.
alter table payments add column refunded_ids text[] not null default '{}';
-- The last night this order was looked up at Razorpay. The longest wait comes first.
alter table payments add column checked_at timestamptz;
