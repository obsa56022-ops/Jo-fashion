-- JO-FASHION: human-friendly sequential order numbers (000001, 000002, ...)
-- Safe to run on an existing orders table. Run in Supabase SQL Editor.
create sequence if not exists public.orders_order_no_seq;
alter table public.orders add column if not exists order_no bigint;

-- Give existing orders stable numbers in creation order, without changing UUID primary keys.
with numbered as (
  select id, row_number() over (order by created_at asc, id asc) as rn
  from public.orders
  where order_no is null
)
update public.orders o
set order_no = numbered.rn
from numbered
where o.id = numbered.id;

select setval(
  'public.orders_order_no_seq',
  greatest(coalesce((select max(order_no) from public.orders), 0), 1),
  coalesce((select max(order_no) from public.orders), 0) > 0
);

alter table public.orders
  alter column order_no set default nextval('public.orders_order_no_seq');
alter table public.orders alter column order_no set not null;
create unique index if not exists orders_order_no_unique on public.orders(order_no);
grant usage, select on sequence public.orders_order_no_seq to anon, authenticated;
