-- Run this file in Supabase Dashboard > SQL Editor > New query > Run.
-- Fixes: permission denied for table reviews

grant usage on schema public to anon, authenticated;
grant select, insert on table public.reviews to anon, authenticated;
grant update, delete on table public.reviews to authenticated;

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
