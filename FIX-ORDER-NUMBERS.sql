-- JO-FASHION: short sequential order numbers (00001, 00002, ...)
-- Run this in Supabase SQL Editor if order_no has not been created yet.
create sequence if not exists public.orders_order_no_seq;
alter table public.orders add column if not exists order_no bigint;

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
create unique index if not exists orders_order_no_unique
  on public.orders(order_no);
grant usage, select on sequence public.orders_order_no_seq to anon, authenticated;
