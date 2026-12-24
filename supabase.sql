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
