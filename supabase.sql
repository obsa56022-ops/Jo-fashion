-- JO-FASHION database setup. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create or replace function public.is_jo_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.admin_users where user_id=auth.uid()); $$;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  description text default '',
  price numeric(12,2) not null check(price>=0),
  stock integer not null default 0 check(stock>=0),
  sizes text[] not null default '{}',
  colors text[] not null default '{}',
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text not null,
  address text not null,
  payment_method text not null,
  payment_note text default '',
  payment_proof_path text,
  items jsonb not null,
  total numeric(12,2) not null check(total>=0),
  status text not null default 'pending' check(status in ('pending','confirmed','paid','rejected','completed')),
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
drop policy if exists "Admins manage admin users" on public.admin_users;
create policy "Admins manage admin users" on public.admin_users for select to authenticated using (public.is_jo_admin());
drop policy if exists "Public read active products" on public.products;
create policy "Public read active products" on public.products for select to anon,authenticated using (is_active or public.is_jo_admin());
drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products" on public.products for all to authenticated using (public.is_jo_admin()) with check (public.is_jo_admin());
drop policy if exists "Public place orders" on public.orders;
create policy "Public place orders" on public.orders for insert to anon,authenticated with check (status='pending');
drop policy if exists "Admins read and manage orders" on public.orders;
create policy "Admins read and manage orders" on public.orders for all to authenticated using (public.is_jo_admin()) with check (public.is_jo_admin());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,6291456,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('payment-proofs','payment-proofs',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;

drop policy if exists "Public view product images" on storage.objects;
create policy "Public view product images" on storage.objects for select to anon,authenticated using (bucket_id='product-images');
drop policy if exists "Admins upload product images" on storage.objects;
create policy "Admins upload product images" on storage.objects for insert to authenticated with check (bucket_id='product-images' and public.is_jo_admin());
drop policy if exists "Admins update product images" on storage.objects;
create policy "Admins update product images" on storage.objects for update to authenticated using (bucket_id='product-images' and public.is_jo_admin()) with check (bucket_id='product-images' and public.is_jo_admin());
drop policy if exists "Admins delete product images" on storage.objects;
create policy "Admins delete product images" on storage.objects for delete to authenticated using (bucket_id='product-images' and public.is_jo_admin());

drop policy if exists "Anyone upload payment proof" on storage.objects;
create policy "Anyone upload payment proof" on storage.objects for insert to anon,authenticated with check (bucket_id='payment-proofs');
drop policy if exists "Admins view payment proof" on storage.objects;
create policy "Admins view payment proof" on storage.objects for select to authenticated using (bucket_id='payment-proofs' and public.is_jo_admin());
drop policy if exists "Admins delete payment proof" on storage.objects;
create policy "Admins delete payment proof" on storage.objects for delete to authenticated using (bucket_id='payment-proofs' and public.is_jo_admin());

-- SECURITY NOTE: public checkout inserts are open to the internet. Add CAPTCHA/rate limiting
-- and server-side price/stock validation before accepting real payments at scale.


-- Homepage settings and moderated customer reviews.
create table if not exists public.site_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check(length(customer_name) between 2 and 80),
  rating integer not null check(rating between 1 and 5),
  comment text not null check(length(comment) between 2 and 600),
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
alter table public.reviews enable row level security;
drop policy if exists "Public read hero setting" on public.site_settings;
create policy "Public read hero setting" on public.site_settings for select to anon,authenticated using (key='hero_image_url');
drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings for all to authenticated using (public.is_jo_admin()) with check (public.is_jo_admin());
drop policy if exists "Public submit reviews" on public.reviews;
create policy "Public submit reviews" on public.reviews for insert to anon,authenticated with check (is_approved=false);
drop policy if exists "Public read approved reviews" on public.reviews;
create policy "Public read approved reviews" on public.reviews for select to anon,authenticated using (is_approved=true or public.is_jo_admin());
drop policy if exists "Admins manage reviews" on public.reviews;
create policy "Admins manage reviews" on public.reviews for all to authenticated using (public.is_jo_admin()) with check (public.is_jo_admin());


-- Multi-image homepage hero slideshow (upload 10+ images in Admin > Hero Slideshow).
create table if not exists public.hero_slides (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  storage_path text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.hero_slides enable row level security;
drop policy if exists "Public read active hero slides" on public.hero_slides;
create policy "Public read active hero slides" on public.hero_slides for select to anon,authenticated using (is_active or public.is_jo_admin());
drop policy if exists "Admins manage hero slides" on public.hero_slides;
create policy "Admins manage hero slides" on public.hero_slides for all to authenticated using (public.is_jo_admin()) with check (public.is_jo_admin());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('hero-images','hero-images',true,8388608,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
drop policy if exists "Public view hero images" on storage.objects;
create policy "Public view hero images" on storage.objects for select to anon,authenticated using (bucket_id='hero-images');
drop policy if exists "Admins upload hero images" on storage.objects;
create policy "Admins upload hero images" on storage.objects for insert to authenticated with check (bucket_id='hero-images' and public.is_jo_admin());
drop policy if exists "Admins update hero images" on storage.objects;
create policy "Admins update hero images" on storage.objects for update to authenticated using (bucket_id='hero-images' and public.is_jo_admin()) with check (bucket_id='hero-images' and public.is_jo_admin());
drop policy if exists "Admins delete hero images" on storage.objects;
create policy "Admins delete hero images" on storage.objects for delete to authenticated using (bucket_id='hero-images' and public.is_jo_admin());

-- IMPORTANT: PostgreSQL table privileges are separate from RLS policies.
-- These GRANT statements fix PostgREST: permission denied for table reviews.
grant usage on schema public to anon, authenticated;
grant select, insert on table public.reviews to anon, authenticated;
grant update, delete on table public.reviews to authenticated;

-- Reassert the intended RLS rules (GRANT does not bypass RLS).
alter table public.reviews enable row level security;
drop policy if exists "Public submit reviews" on public.reviews;
create policy "Public submit reviews" on public.reviews
  for insert to anon, authenticated
  with check (is_approved = false);
drop policy if exists "Public read approved reviews" on public.reviews;
create policy "Public read approved reviews" on public.reviews
  for select to anon, authenticated
  using (is_approved = true or public.is_jo_admin());
drop policy if exists "Admins manage reviews" on public.reviews;
create policy "Admins manage reviews" on public.reviews
  for all to authenticated
  using (public.is_jo_admin())
  with check (public.is_jo_admin());


-- PostgreSQL table privileges for hero slideshow (RLS policies alone are not enough).
grant usage on schema public to anon, authenticated;
grant select on table public.hero_slides to anon, authenticated;
grant insert, update, delete on table public.hero_slides to authenticated;

-- Reassert public-read/admin-write RLS policies for hero slides.
alter table public.hero_slides enable row level security;
drop policy if exists "Public read active hero slides" on public.hero_slides;
create policy "Public read active hero slides" on public.hero_slides
  for select to anon, authenticated
  using (is_active = true or public.is_jo_admin());
drop policy if exists "Admins manage hero slides" on public.hero_slides;
create policy "Admins manage hero slides" on public.hero_slides
  for all to authenticated
  using (public.is_jo_admin())
  with check (public.is_jo_admin());


-- Human-friendly sequential order numbers. Existing orders are numbered oldest first.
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
