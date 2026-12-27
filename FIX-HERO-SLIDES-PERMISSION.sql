-- Run in Supabase SQL Editor to fix: permission denied for table hero_slides
-- Requires the hero_slides table and public.is_jo_admin() function to exist.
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
  using (public.is_jo_admin())
  with check (public.is_jo_admin());
