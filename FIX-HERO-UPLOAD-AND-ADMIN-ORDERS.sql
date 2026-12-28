-- JO-FASHION: fix hero slideshow uploads and storage permissions.
-- Run this entire script in Supabase SQL Editor as project owner.

-- Ensure the hero slide table exists.
create table if not exists public.hero_slides (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  storage_path text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Table privileges + RLS.
grant usage on schema public to anon, authenticated;
grant select on table public.hero_slides to anon, authenticated;
grant insert, update, delete on table public.hero_slides to authenticated;
alter table public.hero_slides enable row level security;
drop policy if exists "Public read active hero slides" on public.hero_slides;
create policy "Public read active hero slides" on public.hero_slides
  for select to anon, authenticated
  using (is_active = true or public.is_jo_admin());
drop policy if exists "Admins manage hero slides" on public.hero_slides;
create policy "Admins manage hero slides" on public.hero_slides
  for all to authenticated
  using (public.is_jo_admin()) with check (public.is_jo_admin());

-- Create/update the public image bucket used by admin.js.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hero-images', 'hero-images', true, 8388608,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- Storage object permissions: visitors can view; only registered JO admins can upload/change/delete.
drop policy if exists "Public view hero images" on storage.objects;
create policy "Public view hero images" on storage.objects
  for select to anon, authenticated using (bucket_id = 'hero-images');
drop policy if exists "Admins upload hero images" on storage.objects;
create policy "Admins upload hero images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'hero-images' and public.is_jo_admin());
drop policy if exists "Admins update hero images" on storage.objects;
create policy "Admins update hero images" on storage.objects
  for update to authenticated
  using (bucket_id = 'hero-images' and public.is_jo_admin())
  with check (bucket_id = 'hero-images' and public.is_jo_admin());
drop policy if exists "Admins delete hero images" on storage.objects;
create policy "Admins delete hero images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'hero-images' and public.is_jo_admin());

-- Keep order number sequence available for the checkout insert.
grant usage, select on sequence public.orders_order_no_seq to anon, authenticated;
